/* 快照差异对比 / 恢复撤销 / 问题面板筛选后跳转的真实界面回归。
   用法：node tools/check-snapshot-diff-ui.js */
'use strict';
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

const BAD_CODE = [
  'void main() {',
  '  undefinedVar = 1;',
  '  anotherMissing = 2;',
  '  P2 = thirdMissing;',
  '}'
].join('\n');

(async () => {
  const browser = await puppeteer.launch({ headless: 'new' });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 940 });
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href, { waitUntil: 'load' });
  await sleep(500);

  await page.evaluate(() => {
    localStorage.setItem('c51.snapshots', JSON.stringify([
      { name: '定时器秒表完成版', time: '2026-12-22 20:14:03', data: { files: [{ path: 'main.c', content: 'void main(){ while(1){} }' }] } },
      { name: '中断实验初稿', time: '2026-12-21 18:02:47', data: { files: [{ path: 'main.c', content: 'void t0() interrupt 1 {}' }] } }
    ]));
  });
  await page.reload({ waitUntil: 'load' });
  await sleep(500);
  await page.evaluate(src => {
    const el = document.getElementById('code');
    el.value = src;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, BAD_CODE);
  await sleep(200);

  /* 打开快照面板 */
  await page.click('#src-badge');
  await sleep(200);
  await page.evaluate(() => {
    const it = [...document.querySelectorAll('#src-menu button')].find(b => b.textContent.trim() === '工程快照…');
    if (it) it.click();
  });
  await sleep(300);

  const rowBtns = await page.evaluate(() => {
    const row = document.querySelector('#snap-list .snap-row');
    return row ? [...row.querySelectorAll('button')].map(b => b.textContent.trim()) : [];
  });
  ok(rowBtns.includes('恢复') && rowBtns.includes('对比'), '快照行含「恢复」与「对比」按钮：' + rowBtns.join('/'));

  /* 差异对比 */
  await page.evaluate(() => {
    const row = document.querySelector('#snap-list .snap-row');
    const btn = [...row.querySelectorAll('button')].find(b => b.textContent.trim() === '对比');
    btn.click();
  });
  await sleep(300);
  const diff = await page.evaluate(() => ({
    open: document.getElementById('dlg-snap-diff').classList.contains('on'),
    summary: document.getElementById('snap-diff-summary').textContent.trim(),
    rows: document.querySelectorAll('#snap-diff-list .diff-row').length,
    badges: [...document.querySelectorAll('#snap-diff-list .diff-badge')].map(b => b.textContent.trim())
  }));
  ok(diff.open, '差异对比弹窗打开');
  ok(/新增 \d+ · 删除 \d+ · 修改 \d+ · 未变 \d+/.test(diff.summary), '差异汇总格式正确：' + diff.summary);
  ok(diff.rows >= 1, '至少展示一条差异文件：' + diff.rows);
  ok(diff.badges.some(b => b === '修改'), '差异含「修改」标记：' + diff.badges.join('/'));

  /* 切换另一侧为第二个快照 */
  await page.evaluate(() => {
    const sel = document.getElementById('snap-diff-other');
    sel.value = '1';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await sleep(250);
  const diffOther = await page.evaluate(() => ({
    sideA: document.getElementById('snap-diff-side-a').textContent.trim(),
    rows: document.querySelectorAll('#snap-diff-list .diff-row').length
  }));
  ok(diffOther.rows >= 1, '切换对比对象后仍展示差异：' + diffOther.rows);
  await page.click('#snap-diff-close');
  await sleep(200);

  /* 恢复确认弹窗 */
  await page.evaluate(() => {
    const row = document.querySelector('#snap-list .snap-row');
    const btn = [...row.querySelectorAll('button')].find(b => b.textContent.trim() === '恢复');
    btn.click();
  });
  await sleep(300);
  const confirm = await page.evaluate(() => ({
    open: document.getElementById('dlg').classList.contains('on'),
    msg: document.getElementById('dlg-msg').textContent.trim()
  }));
  ok(confirm.open, '恢复二次确认弹窗打开');
  ok(confirm.msg.indexOf('替换当前工程') >= 0 && confirm.msg.indexOf('撤销') >= 0, '确认文案说明替换与可撤销：' + confirm.msg);
  await page.click('#dlg-cancel');
  await sleep(200);

  /* 真正恢复 → 多步撤销：连续恢复两个快照，可逐步退回；刷新后历史仍在 */
  const beforeRestore = await page.evaluate(() => document.getElementById('code').value);
  async function restoreRow(index) {
    await page.evaluate((idx) => {
      const rows = [...document.querySelectorAll('#snap-list .snap-row')];
      const btn = [...rows[idx].querySelectorAll('button')].find(b => b.textContent.trim() === '恢复');
      btn.click();
    }, index);
    await sleep(300);
    await page.click('#dlg-ok');
    await sleep(400);
  }
  async function undoCount() {
    return page.evaluate(() => {
      const raw = localStorage.getItem('c51.restore-undo');
      try { return raw ? JSON.parse(raw).entries.length : 0; } catch (e) { return 0; }
    });
  }

  await restoreRow(0); /* 恢复 S1 */
  ok((await page.evaluate(() => document.getElementById('code').value)).indexOf('void main(){ while(1){} }') >= 0, '第一次恢复后工作区为 S1 内容');
  await restoreRow(1); /* 再恢复 S2 */
  let restored = await page.evaluate(() => document.getElementById('code').value);
  ok(restored.indexOf('void t0() interrupt 1 {}') >= 0, '第二次恢复后工作区为 S2 内容');
  let undoBtn = await page.evaluate(() => {
    const b = document.getElementById('snap-undo');
    return !!b && !b.hidden && b.textContent.trim() === '撤销恢复';
  });
  ok(undoBtn, '恢复后出现「撤销恢复」按钮');
  ok(await undoCount() === 2, '两步退路已持久化：' + (await undoCount()));

  await page.reload({ waitUntil: 'load' });
  await sleep(500);
  const afterReload = await page.evaluate(() => {
    const b = document.getElementById('snap-undo');
    return { visible: !!b && !b.hidden, code: document.getElementById('code').value };
  });
  ok(afterReload.visible, '刷新后撤销按钮仍可见（历史未丢）');
  ok(afterReload.code.indexOf('void t0() interrupt 1 {}') >= 0, '刷新后工作区仍是 S2 内容');

  /* 第一次撤销：退回 S1，历史还留一步 */
  await page.evaluate(() => document.getElementById('snap-undo').click());
  await sleep(400);
  const afterUndo1 = await page.evaluate(() => ({
    code: document.getElementById('code').value,
    hidden: document.getElementById('snap-undo').hidden
  }));
  ok(afterUndo1.code.indexOf('void main(){ while(1){} }') >= 0, '第一次撤销退回 S1 内容');
  ok(!afterUndo1.hidden, '第一次撤销后仍可继续撤销');
  ok(await undoCount() === 1, '第一次撤销后剩一步退路');

  /* 第二次撤销：退回最初代码，退路清空 */
  await page.evaluate(() => document.getElementById('snap-undo').click());
  await sleep(400);
  const afterUndo2 = await page.evaluate(() => ({
    code: document.getElementById('code').value,
    hidden: document.getElementById('snap-undo').hidden,
    persisted: localStorage.getItem('c51.restore-undo')
  }));
  ok(afterUndo2.code === beforeRestore, '第二次撤销回到最初代码');
  ok(afterUndo2.hidden, '撤销到底后按钮隐藏');
  ok(!afterUndo2.persisted, '退路清空后持久化记录已移除');

  /* 问题面板：关键词筛选 + 上一个 / 下一个 + x/y */
  await page.evaluate(() => { const m = document.getElementById('dlg-snap'); if (m) m.classList.remove('on'); });
  await sleep(200);
  await page.click('#btn-run');
  await sleep(900);
  const collapsed = await page.evaluate(() => {
    const t = document.getElementById('btn-build-toggle');
    return t && t.textContent.trim() === '展开';
  });
  if (collapsed) { await page.click('#btn-build-toggle'); await sleep(250); }

  async function setProblemQuery(text) {
    await page.evaluate((t) => {
      const q = document.querySelector('.prob-search');
      q.value = t;
      q.dispatchEvent(new Event('input', { bubbles: true }));
    }, text);
    await sleep(250);
  }
  async function problemRows() {
    return page.evaluate(() => ({
      rows: document.querySelectorAll('#build-problems .prob-row:not(.prob-head)').length,
      count: document.querySelector('.prob-count').textContent.trim(),
      active: document.querySelectorAll('#build-problems .prob-row.active').length,
      marks: document.querySelectorAll('#build-problems .prob-mark').length,
      empty: !!document.querySelector('#build-problems .prob-empty'),
      lines: [...document.querySelectorAll('#build-problems .prob-row:not(.prob-head) .msg')].map(m => m.textContent.trim())
    }));
  }

  await setProblemQuery('undefinedVar');
  await page.evaluate(() => {
    const b = document.querySelector('.prob-next');
    if (b && !b.disabled) b.click();
  });
  await sleep(250);
  const filtered = await problemRows();
  ok(filtered.rows === 1, '关键词筛选后只剩匹配问题：' + filtered.rows);
  ok(/^\d+ \/ \d+/.test(filtered.count), '指示器显示当前 x/y：' + filtered.count);
  ok(/共 \d+/.test(filtered.count), '筛选指示器显示总数：' + filtered.count);
  ok(filtered.active === 1, '跳转后当前行高亮唯一');
  ok(filtered.marks >= 1, '命中片段有高亮标记：' + filtered.marks);

  /* 多关键词 AND：文件名 + 说明同时命中才保留 */
  await setProblemQuery('main.c undefinedVar');
  const multi = await problemRows();
  ok(multi.rows === 1, '多关键词 AND 后唯一命中：' + multi.rows);

  /* 行号搜索：纯数字匹配对应行 */
  await setProblemQuery('2');
  const byLine = await problemRows();
  ok(byLine.rows >= 1, '按行号搜索有命中：' + byLine.rows);

  /* 无匹配：显示空状态，导航禁用 */
  await setProblemQuery('zzzqqqnomatch');
  const none = await problemRows();
  ok(none.rows === 0 && none.empty, '无匹配时显示空状态：' + none.rows);

  /* 清空搜索：恢复完整列表 */
  await setProblemQuery('');
  const restoredList = await problemRows();
  ok(restoredList.rows >= 2, '清空搜索后恢复全部问题：' + restoredList.rows);
  ok(!restoredList.empty, '清空后无空状态提示');

  /* 上一个回到第一条边界：循环模式下不报错 */
  await page.evaluate(() => { const b = document.querySelector('.prob-prev'); if (b && !b.disabled) b.click(); });
  await sleep(200);
  const prevCount = await page.evaluate(() => document.querySelector('.prob-count').textContent.trim());
  ok(/^\d+ \/ \d+/.test(prevCount), '上一个后指示器仍有效：' + prevCount);

  ok(errs.length === 0, '无页面脚本报错' + (errs.length ? '：' + errs.join(' | ') : ''));
  await browser.close();
  console.log(failed ? `\n结果：${failed} 项失败` : '\n结果：全部通过');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
