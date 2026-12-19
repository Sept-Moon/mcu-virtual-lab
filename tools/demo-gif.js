/* 生成 README 顶部的 3–5 秒演示 GIF：
 *   IDE 写代码 → 点运行 → 流水灯 → 切到时序图看波形
 * 用 CDP 录屏抓帧，jpeg-js 解码，缩到 840×510，gifenc 编码成 docs/screenshots/demo.gif
 * 运行：node tools/demo-gif.js
 */
const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const jpeg = require('jpeg-js');
const { GIFEncoder, quantize, applyPalette } = require('gifenc');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'docs', 'screenshots', 'demo.gif');
const sleep = ms => new Promise(r => setTimeout(r, ms));

const FLOW = [
  '#include <REGX52.H>',
  'void Delay(unsigned int n) { while (n--) { } }',
  'void main() {',
  '  unsigned char i;',
  '  while (1) {',
  '    for (i = 0; i < 8; i++) {',
  '      P2 = ~(1 << i);',
  '      Delay(300);',
  '    }',
  '  }',
  '}'
].join('\n');

/* 双线性缩小（RGBA Uint8Array → 目标尺寸 RGBA Buffer） */
function shrink(src, sw, sh, dw, dh) {
  const out = Buffer.alloc(dw * dh * 4);
  const xs = new Float64Array(dw * 4), xw = new Float64Array(dw * 4);
  for (let x = 0; x < dw; x++) {
    const fx = Math.min(sw - 1, Math.max(0, (x + 0.5) * sw / dw - 0.5));
    const x0 = Math.floor(fx), x1 = Math.min(sw - 1, x0 + 1), wx = fx - x0;
    xs[x * 4] = x0 * 4; xw[x * 4] = wx; xs[x * 4 + 1] = x1 * 4;
  }
  const row = new Float32Array(dw * 4);
  for (let y = 0; y < dh; y++) {
    const fy = Math.min(sh - 1, Math.max(0, (y + 0.5) * sh / dh - 0.5));
    const y0 = Math.floor(fy), y1 = Math.min(sh - 1, y0 + 1), wy = fy - y0;
    const r0 = y0 * sw * 4, r1 = y1 * sw * 4;
    for (let x = 0; x < dw; x++) {
      const a = r0 + xs[x * 4], b = r0 + xs[x * 4 + 1], c = r1 + xs[x * 4], d = r1 + xs[x * 4 + 1], w = xw[x * 4];
      const o = x * 4;
      for (let k = 0; k < 3; k++) {
        const top = src[a + k] * (1 - w) + src[b + k] * w;
        const bot = src[c + k] * (1 - w) + src[d + k] * w;
        const v = top * (1 - wy) + bot * wy;
        row[o + k] = v;
      }
      row[o + 3] = 255;
    }
    for (let x = 0; x < dw * 4; x++) out[y * dw * 4 + x] = Math.round(row[x]);
  }
  return out;
}

(async () => {
  const browser = await puppeteer.launch({ headless: 'new' });
  const page = await browser.newPage();
  await page.setViewport({ width: 1120, height: 680, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href + '#page=code', { waitUntil: 'load' });
  await sleep(900);
  await page.evaluate(src => {
    const el = document.getElementById('code');
    el.value = src;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, FLOW);
  await sleep(400);

  const client = await page.target().createCDPSession();
  const frames = [];
  client.on('Page.screencastFrame', ev => {
    frames.push({ data: Buffer.from(ev.data, 'base64'), ts: ev.metadata.timestamp });
    client.send('Page.screencastFrameAck', { sessionId: ev.sessionId }).catch(() => {});
  });
  await client.send('Page.startScreencast', { format: 'jpeg', quality: 62, maxWidth: 1120, maxHeight: 680 });

  await sleep(320);
  await page.click('#btn-run');
  await sleep(2550);
  /* 打开「开发板 ▾」→ 时序图 */
  await page.click('.nav-caret[data-menu="board"]');
  await sleep(340);
  await page.click('.nav-sub[data-page="scope"]');
  await sleep(1550);

  await client.send('Page.stopScreencast').catch(() => {});
  await browser.close();

  if (frames.length < 6) throw new Error('帧太少：' + frames.length);
  const t0 = frames[0].ts, tEnd = frames[frames.length - 1].ts;
  const FPS = 10, step = 1 / FPS;
  const nOut = Math.max(1, Math.round((tEnd - t0) / step));
  console.log(`抓帧 ${frames.length}，时长 ${(tEnd - t0).toFixed(2)} s，输出 ${nOut} 帧 @${FPS}fps`);

  const picked = [];
  let p = 0;
  for (let i = 0; i < nOut; i++) {
    const target = t0 + i * step + step * 0.5;
    while (p + 1 < frames.length && frames[p + 1].ts <= target) p++;
    picked.push(frames[p]);
  }
  const W = 840, H = 510;
  const decoded = picked.map(f => {
    const d = jpeg.decode(f.data, { useTArray: true, formatAsRGBA: true });
    return d.width === W && d.height === H ? d.data : shrink(d.data, d.width, d.height, W, H);
  });

  /* 全局调色板：从中间一帧量化 127 色，全片复用；第 128 号留给透明（逐帧差分） */
  const mid = decoded[Math.floor(decoded.length / 2)];
  const qpal = quantize(mid, 127, { format: 'rgb565' });
  const TIDX = 127;
  const palette = qpal.concat([[0, 0, 0]]);
  const gif = GIFEncoder();
  const delay = Math.round(step * 1000);
  const TOL = 10;
  for (let i = 0; i < decoded.length; i++) {
    const cur = decoded[i];
    const index = applyPalette(cur, qpal, 'rgb565');
    if (i === 0) {
      gif.writeFrame(index, W, H, { palette, delay, repeat: 0 });
    } else {
      const prev = decoded[i - 1];
      for (let p = 0, n = W * H; p < n; p++) {
        const o = p * 4;
        if (Math.abs(cur[o] - prev[o]) <= TOL && Math.abs(cur[o + 1] - prev[o + 1]) <= TOL && Math.abs(cur[o + 2] - prev[o + 2]) <= TOL) index[p] = TIDX;
      }
      gif.writeFrame(index, W, H, { delay, transparent: true, transparentIndex: TIDX, dispose: 1 });
    }
  }
  gif.finish();
  const bytes = Buffer.from(gif.bytes());
  fs.writeFileSync(OUT, bytes);
  console.log(`demo.gif  ${W}x${H}  ${decoded.length} 帧  ${(bytes.length / 1024).toFixed(0)} KB`);
})().catch(e => { console.error('生成演示 GIF 失败:', e); process.exit(1); });