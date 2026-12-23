/* 快照管理（重命名 / 导入导出）与问题面板上下错误跳转的真实界面截图。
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
  '  anotherMissing = 2',
  '  P2 = thirdMissing;',
  '}'
].join('\n');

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

  /* 2. 问题面板（深色）：写入含多条错误的代码，点一次「下一个」展示当前行高亮 */
  await page.click('#snap-close');
  await sleep(200);
  await page.evaluate(src => {
    const el = document.getElementById('code');
    el.value = src;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, BAD_CODE);
  await sleep(300);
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
