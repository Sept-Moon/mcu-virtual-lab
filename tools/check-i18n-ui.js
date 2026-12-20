/* 英文界面（i18n）回归：切换、持久化、报告正文保持中文、开发板丝印、引脚板 / 电路页 iframe 同步 */
const path = require('path');
const { pathToFileURL } = require('url');
const puppeteer = require('puppeteer');

const ROOT = path.resolve(__dirname, '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let failed = 0;
function ok(cond, msg) {
  if (cond) console.log('PASS  ' + msg);
  else { failed++; console.error('FAIL  ' + msg); }
}
function countChinese(frameOrPage, exclude) {
  return frameOrPage.evaluate((ex) => {
    const bad = new Set();
    const skip = 'script,style,noscript,svg,canvas,pre,code,textarea,option' + (ex ? ',' + ex : '');
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      const t = n.nodeValue.trim();
      if (!/[\u4e00-\u9fa5]/.test(t)) continue;
      if (t === '中文') continue;
      const el = n.parentElement;
      if (!el || el.closest(skip)) continue;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none') continue;
      bad.add(t);
    }
    return [...bad];
  }, exclude || '');
}
(async () => {
  const browser = await puppeteer.launch({ headless: 'new' });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 1000 });
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  const url = pathToFileURL(path.join(ROOT, 'index.html')).href;
  await page.goto(url, { waitUntil: 'load' });
  await sleep(500);

  /* 1. 默认中文 */
  let st = await page.evaluate(() => ({
    btn: document.getElementById('btn-lang').textContent.trim(),
    nav: [...document.querySelectorAll('.nav-item')].map(x => x.textContent.trim()),
    lang: document.documentElement.lang
  }));
  ok(st.btn === 'EN' && st.nav.includes('开发板') && st.lang !== 'en', '默认中文界面，按钮显示 EN');

  /* 2. 切换英文 */
  await page.click('#btn-lang');
  await sleep(450);
  st = await page.evaluate(() => ({
    lang: document.documentElement.lang,
    title: document.title,
    btn: document.getElementById('btn-lang').textContent.trim(),
    nav: [...document.querySelectorAll('.nav-item')].map(x => x.textContent.trim()),
    report: document.getElementById('btn-report').textContent.trim(),
    tabs: [...document.querySelectorAll('#bottom-tabs button')].map(x => x.textContent.trim()),
    saved: localStorage.getItem('c51.lang')
  }));
  ok(st.lang === 'en' && st.title === 'MCU Virtual Lab', '切到英文：html lang 与标题更新');
  ok(st.btn === '中文' && st.nav.includes('Board') && st.nav.includes('Circuit Lab'), '切到英文：导航与切换按钮');
  ok(st.report === 'Report' && st.tabs.includes('Build Output'), '切到英文：工程按钮与底部标签');
  ok(st.saved === 'en', '语言选择写入 localStorage');

  const silk = await page.evaluate(() => [...document.querySelectorAll('#board text')]
    .map(x => x.textContent.trim()).filter(t => /[\u4e00-\u9fa5]/.test(t)));
  ok(silk.length === 0, '功能板丝印全部英文（无残留中文）');

  const mainLeft = await countChinese(page, '#lesson-items,#lesson-chapter,#lesson-goal,#lesson-points,#lesson-verdict,#lesson-code,#console,#build-log');
  ok(mainLeft.length === 0, '英文界面主页面壳无残留中文');

  /* 3. 报告外壳英文、纸面仍中文 */
  await page.evaluate(() => document.getElementById('btn-report').click());
  await sleep(500);
  const rp = await page.evaluate(() => ({
    title: document.getElementById('report-title').textContent.trim(),
    text: document.getElementById('report-preview').textContent,
    opts: [...document.querySelectorAll('.report-opts label')].map(x => x.textContent.trim())
  }));
  ok(rp.title === 'Lab Report' && rp.opts.includes('Code') && rp.opts.includes('Run observations'), '报告弹窗外壳与栏目英文');
  ok(rp.text.includes('空白工程') && !rp.text.includes('Blank project'), '英文界面下报告纸面仍用中文（空白工程）');
  await page.evaluate(() => document.getElementById('report-close').click());
  await sleep(250);

  /* 4. 引脚板 iframe 同步 */
  await page.evaluate(() => document.querySelector('[data-page="board"]').click());
  await sleep(300);
  await page.evaluate(() => document.querySelector('#board-view-tabs button[data-view="pin"]').click());
  await sleep(1400);
  let fr = page.frames().find(x => /hardware\.html/.test(x.url()));
  ok(!!fr, '引脚板 iframe 已加载');
  if (fr) {
    const info = await fr.evaluate(() => ({
      lang: document.documentElement.lang,
      hasFull: [...document.querySelectorAll('button')].some(b => b.textContent.trim() === 'Full board'),
      hasOverview: document.body.innerText.includes('40-pin Overview')
    }));
    ok(info.lang === 'en' && info.hasFull && info.hasOverview, '引脚板 iframe 接收英文语言');
    const left = await countChinese(fr, '#pin-lcd, #pin-board, #pin-svg');
    ok(left.length === 0, '引脚板默认视图无残留中文' + (left.length ? '：' + left.slice(0, 5).join(' / ') : ''));
  }

  /* 5. 电路实验台 iframe 同步 */
  await page.evaluate(() => document.querySelector('[data-page="circuit"]').click());
  await sleep(1600);
  fr = page.frames().find(x => /hardware\.html/.test(x.url()));
  if (fr) {
    const info = await fr.evaluate(() => ({
      lang: document.documentElement.lang,
      hasLib: document.body.innerText.includes('Components'),
      hasLive: document.body.innerText.includes('Live Calculation')
    }));
    ok(info.lang === 'en' && info.hasLib && info.hasLive, '电路实验台 iframe 接收英文语言');
    const left = await countChinese(fr, 'svg');
    ok(left.length === 0, '电路实验台默认视图无残留中文' + (left.length ? '：' + left.slice(0, 5).join(' / ') : ''));
  }

  /* 6. 切回中文并刷新验证持久化 */
  await page.evaluate(() => document.querySelector('[data-page="code"]').click());
  await sleep(200);
  await page.evaluate(() => document.getElementById('btn-lang').click());
  await sleep(350);
  st = await page.evaluate(() => ({
    lang: document.documentElement.lang,
    btn: document.getElementById('btn-lang').textContent.trim(),
    nav: [...document.querySelectorAll('.nav-item')].map(x => x.textContent.trim()),
    share: document.getElementById('btn-share').textContent.trim()
  }));
  ok(st.lang === 'zh-CN' && st.btn === 'EN' && st.nav.includes('开发板') && st.share === '分享', '切回中文完全恢复');

  await page.click('#btn-lang');
  await sleep(300);
  await page.reload({ waitUntil: 'load' });
  await sleep(550);
  st = await page.evaluate(() => ({
    lang: document.documentElement.lang,
    nav: [...document.querySelectorAll('.nav-item')].map(x => x.textContent.trim()),
    btn: document.getElementById('btn-lang').textContent.trim()
  }));
  ok(st.lang === 'en' && st.nav.includes('Board') && st.btn === '中文', '刷新后保持英文（localStorage 生效）');
  await page.click('#btn-lang');
  await sleep(250);

  ok(errs.length === 0, '无页面脚本报错' + (errs.length ? '：' + errs.join(' | ') : ''));
  await browser.close();
  console.log(failed ? `\n结果：${failed} 项失败` : '\n结果：全部通过');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });