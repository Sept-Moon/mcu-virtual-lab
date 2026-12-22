/* 英文界面（i18n）回归：切换、持久化、报告按钮与确认弹窗、开发板丝印、引脚板 / 电路页 iframe 同步 */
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

  /* 3. 报告按钮提示与确认弹窗英文（旧版 Markdown 导出流程） */
  const repTip = await page.evaluate(() => document.getElementById('btn-report').title);
  ok(repTip === 'Export lab report: code + diagnostics + run state (Markdown)', '报告按钮提示英文');
  await page.evaluate(() => document.getElementById('btn-report').click());
  await sleep(450);
  const rp = await page.evaluate(() => ({
    open: document.getElementById('dlg').classList.contains('on'),
    title: document.getElementById('dlg-title').textContent.trim(),
    msg: document.getElementById('dlg-msg').textContent.trim(),
    ok: document.getElementById('dlg-ok').textContent.trim()
  }));
  ok(rp.open && rp.title === 'Export lab report' && rp.ok === 'Generate report', '报告确认弹窗标题与按钮英文');
  ok(rp.msg.indexOf('Markdown report') >= 0 && !/[\u4e00-\u9fa5]/.test(rp.msg), '报告确认弹窗说明英文');
  await page.evaluate(() => document.getElementById('dlg-cancel').click());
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

  /* 5b. 英文界面下的 STC8H USB 卡片与协议分析仪 */
  await page.evaluate(() => document.querySelector('[data-page="code"]').click());
  await sleep(300);
  await page.evaluate(() => document.getElementById('src-badge').click());
  await sleep(220);
  const menuEn = await page.evaluate(() => [...document.querySelectorAll('#src-menu button')].map(b => b.textContent));
  ok(menuEn.some(t => t.indexOf('USB enumeration + EP1') >= 0), '英文工程菜单列出 USB 枚举 + EP1 示例');
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('#src-menu button')].find(x => x.textContent.indexOf('USB enumeration + EP1') >= 0);
    if (b) b.click();
  });
  await sleep(1400);
  await page.evaluate(() => document.querySelector('[data-page="board"]').click());
  await sleep(300);
  await page.evaluate(() => {
    const b = document.querySelector('#board-view-tabs button[data-view="native"]');
    if (b) b.click();
  });
  await sleep(550);
  let usbEn = await page.evaluate(() => ({
    chip: document.getElementById('chip-select').value,
    ctrlTitle: document.querySelector('#usb-ctrl-fold > summary b').textContent.trim(),
    traceTitle: document.querySelector('#usb-trace-fold > summary b').textContent.trim(),
    traceCount: document.getElementById('usb-trace-count').textContent.trim(),
    traceShown: document.getElementById('usb-trace-shown').textContent.trim(),
    ctrlState: document.getElementById('usb-ctrl-state').textContent.trim(),
    copyBtn: document.getElementById('usb-ctrl-copy').textContent.trim(),
    presetLabel: document.querySelector('#usb-ctrl-presets .usb-ctrl-presets-label').textContent.trim(),
    recentLabel: document.querySelector('#usb-ctrl-recent .usb-ctrl-presets-label').textContent.trim(),
    presets: [...document.querySelectorAll('#usb-ctrl-presets button')].map(b => b.textContent.trim()),
    rows: document.querySelectorAll('#usb-trace-list .usb-tr').length,
    usbOut: document.getElementById('usb-out').textContent.trim(),
    cardHidden: document.getElementById('dev-usb-card').hidden,
    cardW: Math.round(document.getElementById('dev-usb-card').getBoundingClientRect().width)
  }));
  ok(usbEn.chip === 'stc8h8k64u' && usbEn.ctrlTitle === 'Host control requests'
    && usbEn.traceTitle === 'Protocol analyzer' && usbEn.copyBtn === 'Copy result'
    && usbEn.presetLabel === 'Presets' && usbEn.recentLabel === 'Recent'
    && usbEn.presets.includes('Vendor IN') && usbEn.presets.includes('Vendor OUT')
    && /^\d+ transactions$/.test(usbEn.traceCount) && usbEn.traceShown === 'Showing all'
    && usbEn.rows > 0 && usbEn.ctrlState === 'Ready',
    '英文 STC8H USB 卡片标题/按钮/计数均已翻译：' + JSON.stringify(usbEn));
  const usbZh = await page.evaluate(() => {
    const root = document.getElementById('dev-usb-card');
    const bad = new Set();
    const skip = 'script,style,noscript,pre,code,textarea,option';
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      const t = n.nodeValue.trim();
      if (!/[\u4e00-\u9fa5]/.test(t)) continue;
      const el = n.parentElement;
      if (!el || el.closest(skip)) continue;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none') continue;
      bad.add(t);
    }
    return [...bad];
  });
  ok(usbZh.length === 0, '英文 STC8H USB 卡片无残留中文' + (usbZh.length ? '：' + usbZh.slice(0, 20).join(' / ') : ''));
  await page.evaluate(() => document.getElementById('usb-ctrl-custom').open = true);
  await sleep(120);
  await page.evaluate(() => {
    window.__copiedCtrlEn = '';
    try {
      if (navigator.clipboard) {
        navigator.clipboard.writeText = function (t) { window.__copiedCtrlEn = t; return Promise.resolve(); };
      }
    } catch (e) {}
  });
  await page.evaluate(() => document.querySelector('[data-usb-ctrl="status"]').click());
  await sleep(700);
  await page.evaluate(() => document.getElementById('usb-ctrl-copy').click());
  await sleep(260);
  const ctrlEn = await page.evaluate(() => ({
    result: document.getElementById('usb-ctrl-result').textContent.trim(),
    hint: document.getElementById('usb-ctrl-copy-hint').textContent.trim(),
    copied: window.__copiedCtrlEn || '',
    disabled: document.getElementById('usb-ctrl-copy').disabled
  }));
  ok(/^Last: GET_STATUS · (ACK|STALL)/.test(ctrlEn.result) && !/[\u4e00-\u9fa5]/.test(ctrlEn.result)
    && ctrlEn.hint === 'Result copied' && ctrlEn.copied === ctrlEn.result && !ctrlEn.disabled,
    '英文 USB 控制结果与「Copy result」提示翻译：' + JSON.stringify(ctrlEn));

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