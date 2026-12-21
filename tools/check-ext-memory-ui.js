/* 2.3.36 STC8 扩展口 P4~P7 上板与存储器容量/XRAM 越界检查的浏览器验收。 */
const puppeteer = require('puppeteer');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.join(__dirname, '..');
const URL = pathToFileURL(path.join(ROOT, 'index.html')).href + '#page=board';
const sleep = ms => new Promise(r => setTimeout(r, ms));

let pass = 0;
function ok(cond, msg) {
  if (!cond) throw new Error('FAIL: ' + msg);
  pass++;
  console.log('PASS ' + msg);
}

const CODE = `unsigned char buf[16];
unsigned int cnt;
void main() {
  unsigned char xdata *p;
  P4 = 0x55; P5 = 0x0F; P6 = 0xF0; P7 = 0x00;
  p = (unsigned char xdata *)0x1FFF; *p = 0xA5;
  p = (unsigned char xdata *)0x2000; *p = 0x5A;
  while (1) { }
}`;

async function switchChip(page, id) {
  await page.click('#chip-btn');
  await sleep(160);
  await page.click('#chip-menu .chip-opt[data-chip-id="' + id + '"]');
  await sleep(320);
  await page.click('#chip-new');
  await sleep(600);
}

(async () => {
  const browser = await puppeteer.launch({ headless: 'new' });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => {
      if (m.type() !== 'error') return;
      const t = m.text();
      if (t.indexOf('manifest.webmanifest') >= 0 || t.indexOf('ERR_FAILED') >= 0) return;
      errors.push('console: ' + t);
    });
    await page.goto(URL, { waitUntil: 'load' });
    await sleep(700);
    await page.evaluate(() => {
      const b = document.querySelector('[data-page="board"]') || document.querySelector('a[href="#page=board"]');
      if (b) b.click();
    });
    await sleep(300);
    await switchChip(page, 'stc8a8k64s4a12');

    const pre = await page.evaluate(() => ({
      extVis: document.getElementById('ext-board-group').getAttribute('visibility'),
      pins: document.querySelectorAll('#ext-board-group circle[r="1.55"]').length,
      memHidden: document.getElementById('dev-memory-card').hidden
    }));
    ok(pre.extVis === 'visible' && pre.pins === 32, 'STC8 板面出现 4×8=32 个扩展口引脚，实际 ' + pre.pins + ' 个圆');
    ok(pre.memHidden === false, 'STC8 侧栏出现「存储器与容量」卡片');

    await page.evaluate(src => {
      const el = document.getElementById('code');
      el.value = src;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, CODE);
    await sleep(400);
    await page.evaluate(() => document.getElementById('btn-run').click());
    await sleep(900);

    const info = await page.evaluate(() => {
      const g = document.getElementById('ext-board-group');
      const dots = Array.from(g.querySelectorAll('circle')).filter(c => c.getAttribute('r') === '1.55')
        .map(c => c.getAttribute('fill'));
      const t = id => { const e = document.getElementById(id); return e ? e.textContent : null; };
      return {
        hi: dots.filter(f => f === '#5bd6ff').length,
        lo: dots.filter(f => f === '#0e1d33').length,
        out: t('extport-out'), p4: t('ext-p4'), p4bits: t('ext-p4-bits'), p7: t('ext-p7'),
        note: t('extport-note'), memOut: t('mem-out'), flash: t('mem-flash'), iram: t('mem-iram'),
        xram: t('mem-xram'), stat: t('mem-static'), stack: t('mem-stack'),
        used: t('mem-xram-used'), high: t('mem-xram-high'), memNote: t('mem-note')
      };
    });
    ok(info.hi === 12 && info.lo === 20, 'P4=55/P5=0F/P6=F0/P7=00 点亮 12 个高电平点、20 个低电平点，实际 '
      + info.hi + '/' + info.lo);
    ok(info.out === '4 组' && info.p4 === '0x55' && info.p4bits === '0101 0101' && info.p7 === '0x00',
      '扩展口卡片与 P4~P7 字节/位图同步');
    ok(/实时同步/.test(info.note), '扩展口卡片说明写明与板面排针同步');
    ok(info.flash === '64 KB' && info.iram === '256 B' && info.xram === '8 KB',
      '容量显示 64 KB Flash / 256 B IRAM / 8 KB XRAM');
    ok(info.stat === '18 B' && info.stack === '2 B', '静态变量 18 B、栈峰值 2 B（局部指针），实际 '
      + info.stat + ' / ' + info.stack);
    ok(info.used === '1 B' && info.high === '0x1FFF' && /越界 2 次/.test(info.memOut) && /0x2000/.test(info.memNote),
      'XRAM 已用 1 B、最高 0x1FFF，越界 0x2000 被记录并提示（实际 out=' + info.memOut
        + ' used=' + info.used + ' high=' + info.high + '）');

    const pt = await page.evaluate(() => {
      const svg = document.querySelector('#board svg');
      const p = svg.createSVGPoint();
      p.x = 608.5; p.y = 360;
      const sp = p.matrixTransform(svg.getScreenCTM());
      return { x: sp.x, y: sp.y };
    });
    await page.mouse.move(pt.x, pt.y);
    await sleep(250);
    const tip = await page.evaluate(() => document.getElementById('board-tip').textContent);
    ok(/P4\.0：高电平 1/.test(tip), '悬停 P4.0 显示实时电平提示：' + tip);

    await page.evaluate(() => document.querySelector('[data-view="pin"]').click());
    await sleep(350);
    await page.evaluate(() => document.querySelector('[data-view="native"]').click());
    await sleep(350);

    await switchChip(page, 'stc15f2k60s2');
    const s15 = await page.evaluate(() => ({
      extVis: document.getElementById('ext-board-group').getAttribute('visibility'),
      rows: ['p4', 'p5', 'p6', 'p7'].map(k => !document.getElementById('ext-row-' + k).hidden),
      flash: document.getElementById('mem-flash').textContent,
      xram: document.getElementById('mem-xram').textContent
    }));
    ok(s15.extVis === 'hidden', '切到 STC15 后板面扩展排针隐藏');
    ok(s15.rows.join(',') === 'true,true,false,false', 'STC15 扩展口卡片只显示 P4/P5 两行');
    ok(s15.flash === '60 KB' && s15.xram === '1.75 KB', 'STC15 容量显示 60 KB Flash / 1.75 KB XRAM');

    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
    await sleep(400);
    const narrow = await page.evaluate(() => ({
      doc: document.documentElement.scrollWidth, view: document.documentElement.clientWidth
    }));
    ok(narrow.doc <= narrow.view + 1, '390 宽不横向溢出（' + narrow.doc + '/' + narrow.view + '）');
    ok(errors.length === 0, '全程无页面错误' + (errors.length ? '：' + errors.join(' | ') : ''));
    console.log('\nSTC8 扩展口与存储容量验收：' + pass + ' 项全过');
  } catch (e) {
    console.error('\n' + e.message);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();