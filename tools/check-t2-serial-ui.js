/* 2.3.37 STC15 T2 外部计数卡片 / UART1 接收丢帧统计的浏览器验收。 */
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

const CODE = `unsigned char ovf;
void T2ISR() interrupt 12 { ovf++; }
void main() {
  SCON = 0x50; TMOD = 0x20; TH1 = 0xFD; TR1 = 1;
  T2_CT = 1; T2H = 0xFF; T2L = 0xF0;
  IE2 |= 0x04; EA = 1; AUXR |= 0x10;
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

    const before = await page.evaluate(() => ({
      t2Hidden: document.getElementById('dev-t2-card').hidden
    }));
    ok(before.t2Hidden === true, '默认 STC89 不显示 T2 外部计数卡片');

    await switchChip(page, 'stc15f2k60s2');
    const pre = await page.evaluate(() => ({
      hidden: document.getElementById('dev-t2-card').hidden,
      head: document.querySelector('#dev-t2-card .dev-head b').textContent.trim(),
      pin: document.getElementById('t2-pin').textContent,
      note: document.getElementById('t2-note').textContent
    }));
    ok(pre.hidden === false, 'STC15 开发板出现「定时器 T2 · 外部计数」卡片');
    ok(pre.head === '定时器 T2 · 外部计数' && pre.pin === 'P3.1/T2',
      'T2 卡片标题与引脚显示 P3.1/T2');
    ok(/T2_CT=0/.test(pre.note), '未运行时卡片说明 T2_CT=0 定时模式');

    await page.evaluate(src => {
      const el = document.getElementById('code');
      el.value = src;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, CODE);
    await sleep(400);
    await page.evaluate(() => document.getElementById('btn-run').click());
    await sleep(900);

    const running = await page.evaluate(() => {
      const t = id => { const e = document.getElementById(id); return e ? e.textContent.trim() : null; };
      return {
        out: t('t2-out'), count: t('t2-count'), reload: t('t2-reload'),
        ovf: t('t2-ovf'), edges: t('t2-edges'), note: t('t2-note')
      };
    });
    ok(running.out === '计数中' && running.count === '0xFFF0' && running.reload === '0xFFF0',
      '运行后 T2 卡片显示计数中、初值/重装 0xFFF0（实际 ' + running.out + '/' + running.count + '/' + running.reload + '）');
    ok(running.ovf === '0' && running.edges === '0' && /正在对 P3\.1\/T2 下降沿计数/.test(running.note),
      '未注入脉冲前溢出 0、边沿 0，说明显示正在对 P3.1/T2 下降沿计数');

    await page.evaluate(() => {
      const b = document.getElementById('btn-t2-pulse');
      for (let i = 0; i < 3; i++) b.click();
    });
    await sleep(250);
    const afterPulse = await page.evaluate(() => ({
      count: document.getElementById('t2-count').textContent.trim(),
      edges: document.getElementById('t2-edges').textContent.trim(),
      ovf: document.getElementById('t2-ovf').textContent.trim()
    }));
    ok(afterPulse.count === '0xFFF3' && afterPulse.edges === '3' && afterPulse.ovf === '0',
      '单步脉冲 3 次：计数 0xFFF3、边沿 3、溢出 0');

    await page.evaluate(() => {
      const b = document.getElementById('btn-t2-pulse');
      for (let i = 0; i < 13; i++) b.click();
    });
    await sleep(300);
    const afterOverflow = await page.evaluate(() => ({
      count: document.getElementById('t2-count').textContent.trim(),
      edges: document.getElementById('t2-edges').textContent.trim(),
      ovf: document.getElementById('t2-ovf').textContent.trim()
    }));
    ok(afterOverflow.ovf === '1' && afterOverflow.count === '0xFFF0' && afterOverflow.edges === '16',
      '累计 16 个下降沿后溢出 1 次并重装 0xFFF0（实际 ' + JSON.stringify(afterOverflow) + '）');

    await page.evaluate(() => {
      const sw = document.getElementById('t2-src-on');
      sw.checked = true;
      sw.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await sleep(500);
    const srcOn = await page.evaluate(() => ({
      checked: document.getElementById('t2-src-on').checked,
      state: document.getElementById('t2-src-state').textContent.trim(),
      edges: +document.getElementById('t2-edges').textContent.trim(),
      ovf: +document.getElementById('t2-ovf').textContent.trim()
    }));
    ok(srcOn.checked && srcOn.state === '开' && srcOn.edges > 16,
      '1 kHz 脉冲源打开后边沿持续增长（边沿 ' + srcOn.edges + '）');
    await page.evaluate(() => {
      const sw = document.getElementById('t2-src-on');
      sw.checked = false;
      sw.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await sleep(200);

    /* 串口：输入 3 字节，程序不读 SBUF/清 RI → 收 1 丢 2，卡片实时显示统计 */
    await page.evaluate(() => {
      const c = document.querySelector('[data-page="code"]') || document.querySelector('a[href="#page=code"]');
      if (c) c.click();
    });
    await sleep(300);
    await page.evaluate(() => {
      const t = document.querySelector('#bottom-tabs button[data-tab="serial"]');
      if (t) t.click();
    });
    await sleep(250);
    await page.evaluate(() => {
      const inp = document.getElementById('serial-tx');
      inp.value = 'ABC';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('btn-serial-send').click();
    });
    await sleep(1900);
    const serial = await page.evaluate(() => {
      const st = document.getElementById('serial-rx-stat');
      return {
        hidden: st.hidden, text: st.textContent.trim(), warn: st.classList.contains('is-warn'),
        feHidden: document.getElementById('serial-fe-wrap').hidden,
        feState: document.getElementById('serial-fe-state').textContent.trim(),
        title: st.title
      };
    });
    ok(serial.hidden === false && serial.text === '收 1 · 丢帧 2' && serial.warn === true,
      '串口卡实时显示「收 1 · 丢帧 2」并标红警告（实际 ' + JSON.stringify(serial.text) + '）');
    ok(serial.feHidden === false && /FE/.test(serial.feState),
      'STC15 串口卡保留错误帧控件与 FE 状态');
    ok(/统计/.test(serial.title), '接收统计带悬停说明');

    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
    await sleep(250);
    await page.evaluate(() => {
      const b = document.querySelector('[data-page="board"]') || document.querySelector('a[href="#page=board"]');
      if (b) b.click();
    });
    await sleep(300);
    const narrow = await page.evaluate(() => {
      const card = document.getElementById('dev-t2-card');
      const r = card.getBoundingClientRect();
      return { sw: document.documentElement.scrollWidth, iw: window.innerWidth, cardW: r.width, cardR: r.right };
    });
    ok(narrow.sw <= narrow.iw + 1 && narrow.cardW > 100 && narrow.cardR <= narrow.iw + 1,
      '390px 窄屏下 T2 卡片不横向溢出（scrollWidth=' + narrow.sw + '/' + narrow.iw + '）');

    ok(errors.length === 0, '无页面脚本报错' + (errors.length ? '：' + errors.join('; ') : ''));
  } finally {
    await browser.close();
  }
  console.log('\n全部通过（' + pass + ' 项）');
})().catch(err => { console.error(err); process.exit(1); });