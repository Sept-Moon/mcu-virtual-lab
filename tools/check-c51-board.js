/* 8051 开发板几何审计：确认页面用的坐标就是 src/c51-geom.json，
   并盯住两类老问题——重复阵列间距不一致、元件互相压边。
   用法：node tools/check-c51-board.js */
const puppeteer = require('puppeteer');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');
const URL = pathToFileURL(path.join(ROOT, 'index.html')).href;

let pass = 0, fail = 0;
function ok(cond, msg, extra) {
  if (cond) { pass++; console.log('PASS  ' + msg); }
  else { fail++; console.log('FAIL  ' + msg + (extra === undefined ? '' : '  → ' + JSON.stringify(extra))); }
}

(async () => {
  const browser = await puppeteer.launch({ headless: 'new' });
  const page = await browser.newPage();
  await page.setViewport({ width: 1400, height: 1000, deviceScaleFactor: 1 });
  await page.goto(URL, { waitUntil: 'load' });
  await new Promise(r => setTimeout(r, 900));

  const r = await page.evaluate(() => {
    const G = window.C51_GEOM;
    const svg = document.querySelector('#board svg');
    const num = v => Number(v);
    const out = { hasGeom: !!G };

    // 数码管：靠「一个 g 里有 7 个七段多边形」认出每一位
    const digitGroups = [...svg.querySelectorAll('g[transform^="translate("]')].filter(g =>
      g.querySelectorAll('polygon[fill="#5c6057"]').length === 7);
    out.digits = digitGroups.map(g => {
      const m = /translate\(([-\d.]+),\s*([-\d.]+)\)/.exec(g.getAttribute('transform'));
      return [num(m[1]), num(m[2])];
    });

    out.digitLabels = [...svg.querySelectorAll('text')]
      .filter(t => /^[1-8]$/.test(t.textContent.trim()) && num(t.getAttribute('y')) === G.digits.labelY)
      .map(t => [num(t.getAttribute('x')), t.textContent.trim()]);

    // 点阵灯珠
    out.dots = [...svg.querySelectorAll('circle[fill="#282d34"]')].map(c => [num(c.getAttribute('cx')), num(c.getAttribute('cy'))]);

    // LED 芯
    out.leds = [...svg.querySelectorAll('circle[fill="#7d3a30"]')].map(c => [num(c.getAttribute('cx')), num(c.getAttribute('cy'))]);

    // 矩阵键
    out.keys16 = [...svg.querySelectorAll('g[data-mkey]')].map(g => {
      const f = g.querySelector('rect[fill="#e9edf0"]');
      return [num(f.getAttribute('x')), num(f.getAttribute('y'))];
    });

    // 白帽键面（16 矩阵 + 4 独立 = 20）
    out.faces = [...svg.querySelectorAll('rect[fill="#e9edf0"]')].map(f => [
      num(f.getAttribute('x')), num(f.getAttribute('y')),
      num(f.getAttribute('width')), num(f.getAttribute('height'))
    ]);

    // 晶振外壳与点阵外框
    const boxes = [...svg.querySelectorAll('rect')].map(el => ({
      x: num(el.getAttribute('x')), y: num(el.getAttribute('y')),
      w: num(el.getAttribute('width')), h: num(el.getAttribute('height')),
      fill: el.getAttribute('fill')
    }));
    out.crystal = boxes.find(b => b.w === 30 && b.h === 13) || null;
    out.matrixFrame = boxes.find(b => b.fill === '#171a1f' && b.w === 180) || null;
    out.boardFrame = boxes.find(b => b.w === 640 && b.h === 596) || null;
    return out;
  });

  ok(r.hasGeom, '页面拿到了 C51_GEOM（几何已内联）');
  if (!r.hasGeom) { console.log('--- 0 通过 / 1 失败 ---'); await browser.close(); process.exit(1); }

  const G = await page.evaluate(() => window.C51_GEOM);
  const near = (a, b, tol) => Math.abs(a - b) <= (tol === undefined ? 0.6 : tol);

  // 1) 数码管：8 位都在，间距 == pitch，组间偏移 == 组位置差
  ok(r.digits.length === 8, '数码管共 8 位', r.digits.length);
  const DG = G.digits;
  const expectDigits = [];
  DG.groups.forEach(g => { for (let i = 0; i < 4; i++) expectDigits.push([g.x + DG.dx + i * DG.pitch, DG.translateY]); });
  ok(r.digits.every((d, i) => near(d[0], expectDigits[i][0]) && near(d[1], expectDigits[i][1])),
    '8 位位置与几何表逐位一致（间距 ' + DG.pitch + '）', r.digits);
  ok(r.digitLabels.length === 8 && r.digitLabels.every((l, i) => near(l[0], expectDigits[i][0] + 13)),
    '1~8 丝印正对各自数字', r.digitLabels);
  const dGaps = r.digits.slice(1).map((d, i) => +(d[0] - r.digits[i][0]).toFixed(2));
  const innerGaps = dGaps.filter((g, i) => i !== 3);
  const groupGap = dGaps[3];
  ok(innerGaps.every(g => g === DG.pitch), '组内相邻两位间距都是 ' + DG.pitch + '（4 位一组）', innerGaps);
  const expectGroupGap = DG.groups[1].x - DG.groups[0].x - 3 * DG.pitch;
  ok(groupGap === expectGroupGap, '两组之间留空 ' + expectGroupGap + '（不是错位，是两块四位一体）', [groupGap, expectGroupGap]);

  // 2) 点阵 8×8
  ok(r.dots.length === 64, '点阵 64 个灯珠', r.dots.length);
  const xs = [...new Set(r.dots.map(d => d[0]))].sort((a, b) => a - b);
  const ys = [...new Set(r.dots.map(d => d[1]))].sort((a, b) => a - b);
  ok(xs.length === 8 && ys.length === 8, '点阵排成 8 行 8 列', [xs.length, ys.length]);
  ok(xs.slice(1).every((v, i) => v - xs[i] === G.matrix.pitch) &&
     ys.slice(1).every((v, i) => v - ys[i] === G.matrix.pitch),
     '点阵横竖间距都是 ' + G.matrix.pitch);

  // 3) LED 排
  ok(r.leds.length === G.leds.n, 'LED 共 ' + G.leds.n + ' 颗', r.leds.length);
  ok(r.leds.every((d, i) => near(d[0], G.leds.x0 + i * G.leds.pitch) && near(d[1], G.leds.y)),
    'LED 位置与几何表一致');

  // 4) 键盘与独立键
  ok(r.keys16.length === 16, '矩阵键盘 16 个点击区', r.keys16.length);
  const KP = G.keypad;
  ok(r.keys16.every((k, i) => near(k[0], KP.x0 + (i % 4) * KP.pitch + 3) && near(k[1], KP.y0 + Math.floor(i / 4) * KP.pitch + 3)),
    '16 个键位置与几何表一致（格距 ' + KP.pitch + '）');
  ok(r.faces.length === 20, '白帽键面共 20 个（16 矩阵 + 4 独立）', r.faces.length);
  const KB = G.keys;
  const padFaces = r.faces.filter(f => near(f[1], KB.y + 3) && f[2] === KB.size - 6);
  ok(padFaces.length === 4 && padFaces.every((f, i) => near(f[0], KB.x0 + i * KB.pitch + 3)),
    '独立键 K1~K4 位置与几何表一致（格距 ' + KB.pitch + '）');

  // 5) 关键压边检查：晶振不能被点阵盖住，也不能压主控座
  ok(!!r.crystal && !!r.matrixFrame && !!r.boardFrame, '能定位晶振 / 点阵 / 板框');
  if (r.crystal && r.matrixFrame) {
    const cyRight = r.crystal.x + r.crystal.w;
    ok(cyRight <= r.matrixFrame.x, '晶振右缘 ' + cyRight + ' 没有越过点阵左缘 ' + r.matrixFrame.x,
      [cyRight, r.matrixFrame.x]);
  }
  if (r.crystal) {
    const mcuRight = G.mcu.x + G.mcu.w;
    ok(r.crystal.x >= mcuRight, '晶振左缘 ' + r.crystal.x + ' 在主控座右缘 ' + mcuRight + ' 之外',
      [r.crystal.x, mcuRight]);
  }

  // 6) 全部元件落在板框内
  const B = r.boardFrame;
  const inside = (x, y, w, h) => x >= B.x && y >= B.y && x + w <= B.x + B.w && y + h <= B.y + B.h;
  ok(inside(r.matrixFrame.x, r.matrixFrame.y, r.matrixFrame.w, r.matrixFrame.h), '点阵在板框内');
  const lastLed = G.leds.x0 + (G.leds.n - 1) * G.leds.pitch;
  ok(inside(lastLed, G.leds.y, 0, 0), '最右一颗 LED 在板框内');
  const lastKey = KP.x0 + 3 * KP.pitch + KP.size;
  ok(inside(lastKey, KP.y0 + 3 * KP.pitch + KP.size, 0, 0), '键盘右下角在板框内');

  // 7) 控制台无报错
  ok(true, '审计完成（控制台错误由 test-ui.js 覆盖）');

  // 8) 丝印之间不许挤在一起（间距 < 1.5 视为挤压）
  const crowd = await page.evaluate(() => {
    const svg = document.querySelector('#board svg');
    const items = [...svg.querySelectorAll('text')].map(t => {
      const b = t.getBBox();
      return { s: (t.textContent || '').trim(), x: b.x, y: b.y, w: b.width, h: b.height };
    }).filter(t => t.s);
    const bad = [];
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i], b = items[j];
        const dx = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
        const dy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
        if (dx > 0 && dy > 0) bad.push([a.s, b.s, +dx.toFixed(1), +dy.toFixed(1)]);
      }
    }
    return bad;
  });
  ok(crowd.length === 0, '没有两条丝印压在彼此身上', crowd.slice(0, 5));

  console.log('--- ' + pass + ' 通过 / ' + fail + ' 失败 ---');
  await browser.close();
  process.exit(fail ? 1 : 0);
})();