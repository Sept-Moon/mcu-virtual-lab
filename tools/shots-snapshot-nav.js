/* 快照管理（重命名 / 导入导出 / 差异对比 / 恢复撤销）与问题面板筛选后上下错误跳转的真实界面截图。
   用法：node tools/shots-snapshot-nav.js，产物写入 docs/screenshots/。 */
const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'docs', 'screenshots');
const fileUrl = name => pathToFileURL(path.join(ROOT, name)).href;
const sleep = ms => new Promise(r => setTimeout(r, ms));

const BAD_CODE = [
  'void main() {',
  '  undefinedVar = 1;',
  '  anotherMissing = 2;',
  '  P2 = thirdMissing;',
  '}'
].join('\n');

function snapRowButton(page, label) {
  return page.evaluate(l => {
    const row = document.querySelector('#snap-list .snap-row');
    const btn = row && [...row.querySelectorAll('button')].find(b => b.textContent.trim() === l);
    if (btn) btn.click();
  }, label);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({ headless: 'new' });

  /* 1. 快照对话框（深色主题）：两条预置快照，可见重命名 / 导出 / 导入按钮 */
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 940, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(fileUrl('index.html'), { waitUntil: 'load' });
  await sleep(500);
  await page.evaluate(() => {
    localStorage.setItem('c51.theme', 'dark');
    localStorage.setItem('c51.snapshots', JSON.stringify([
      { name: '定时器秒表完成版', time: '2026-12-22 20:14:03', data: { files: [{ path: 'main.c', content: 'void main(){ while(1){} }' }] } },
      { name: '中断实验初稿', time: '2026-12-21 18:02:47', data: { files: [{ path: 'main.c', content: 'void t0() interrupt 1 {}' }] } }
    ]));
  });
  await page.reload({ waitUntil: 'load' });
  await sleep(600);
  await page.evaluate(src => {
    const el = document.getElementById('code');
    el.value = src;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, BAD_CODE);
  await sleep(200);
  await page.click('#src-badge');
  await sleep(200);
  await page.evaluate(() => {
    const items = [...document.querySelectorAll('#src-menu button')];
    const it = items.find(b => b.textContent.trim() === '工程快照…');
    if (it) it.click();
  });
  await sleep(300);
  await page.screenshot({ path: path.join(OUT, 'snapshots-dark.png') });
  let size = fs.statSync(path.join(OUT, 'snapshots-dark.png')).size;
  console.log('snapshots-dark.png  ' + (size / 1024).toFixed(0) + ' KB');

  /* 1b. 差异对比：第一条快照对比当前工程，展示增 / 删 / 改行 */
  await snapRowButton(page, '对比');
  await sleep(300);
  const diffInfo = await page.evaluate(() => ({
    open: document.getElementById('dlg-snap-diff').classList.contains('on'),
    summary: document.getElementById('snap-diff-summary').textContent.trim(),
    rows: document.querySelectorAll('#snap-diff-list .diff-row').length
  }));
  console.log('差异对比：' + JSON.stringify(diffInfo));
  await page.screenshot({ path: path.join(OUT, 'snap-diff-dark.png') });
  size = fs.statSync(path.join(OUT, 'snap-diff-dark.png')).size;
  console.log('snap-diff-dark.png  ' + (size / 1024).toFixed(0) + ' KB');

  /* 1c. 恢复确认弹窗：二次确认，不真正覆盖（点取消） */
  await page.click('#snap-diff-close');
  await sleep(200);
  await snapRowButton(page, '恢复');
  await sleep(300);
  const confirmInfo = await page.evaluate(() => ({
    open: document.getElementById('dlg').classList.contains('on'),
    msg: document.getElementById('dlg-msg').textContent.trim()
  }));
  console.log('恢复确认：' + JSON.stringify(confirmInfo));
  await page.screenshot({ path: path.join(OUT, 'snap-restore-confirm.png') });
  size = fs.statSync(path.join(OUT, 'snap-restore-confirm.png')).size;
  console.log('snap-restore-confirm.png  ' + (size / 1024).toFixed(0) + ' KB');
  await page.click('#dlg-cancel');
  await sleep(200);

  /* 2. 问题面板（深色）：写入含多条错误的代码，点一次「下一个」展示当前行高亮 */
  await page.click('#snap-close');
  await sleep(200);
  await page.click('#btn-run');
  await sleep(900);
  /* 展开输出区，露出问题列表 */
  const collapsed = await page.evaluate(() => {
    const t = document.getElementById('btn-build-toggle');
    return t && t.textContent.trim() === '展开';
  });
  if (collapsed) {
    await page.click('#btn-build-toggle');
    await sleep(250);
  }
  await page.evaluate(() => {
    const b = document.querySelector('.prob-next');
    if (b && !b.disabled) b.click();
  });
  await sleep(300);
  const probCount = await page.evaluate(() =>
    document.querySelectorAll('#build-problems .prob-row.err').length);
  console.log('问题条数（错误）: ' + probCount);
  await page.screenshot({ path: path.join(OUT, 'problems-dark.png') });
  size = fs.statSync(path.join(OUT, 'problems-dark.png')).size;
  console.log('problems-dark.png  ' + (size / 1024).toFixed(0) + ' KB');

  /* 2b. 关键词筛选后跳转：搜索框过滤，上一个 / 下一个按筛选结果顺序移动，显示 x/y */
  await page.evaluate(() => {
    const q = document.querySelector('.prob-search');
    q.value = 'undefinedVar';
    q.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await sleep(250);
  await page.evaluate(() => {
    const b = document.querySelector('.prob-next');
    if (b && !b.disabled) b.click();
  });
  await sleep(250);
  const filteredInfo = await page.evaluate(() => ({
    rows: document.querySelectorAll('#build-problems .prob-row').length,
    count: document.querySelector('.prob-count').textContent.trim()
  }));
  console.log('筛选后：' + JSON.stringify(filteredInfo));
  await page.screenshot({ path: path.join(OUT, 'problems-filtered.png') });
  size = fs.statSync(path.join(OUT, 'problems-filtered.png')).size;
  console.log('problems-filtered.png  ' + (size / 1024).toFixed(0) + ' KB');

  /* 3. 浅色主题问题面板：确认深浅色下按钮与高亮都可读 */
  await page.click('#btn-theme');
  await sleep(300);
  await page.screenshot({ path: path.join(OUT, 'problems-light.png') });
  size = fs.statSync(path.join(OUT, 'problems-light.png')).size;
  console.log('problems-light.png  ' + (size / 1024).toFixed(0) + ' KB');

  if (errors.length) {
    console.error('页面错误: ' + errors.join(' | '));
    process.exit(1);
  }
  await browser.close();
})().catch(e => { console.error('截图失败:', e); process.exit(1); });
