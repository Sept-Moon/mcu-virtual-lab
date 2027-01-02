/* 启动画面控制器：负责展示时长、跳过、图标落位转场与动画场景帧调度。
   2D 动画场景在 src/splash.js（打包到 src/vendor/splash.bundle.js）里注册 onFrame 渲染；
   主程序初始化结束后调用 window.MCUSplash.ready()，控制器等到最短展示时间后，
   把提前重绘并预热好的图标图块沿弧线缩小飞入主界面的品牌位，主界面分层浮入。 */
(function () {
  'use strict';
  var el = document.getElementById('mcu-splash');
  var root = document.documentElement;
  var noop = function () {};

  if (!el) {
    window.MCUSplash = {
      active: false,
      reduceMotion: false,
      ready: noop,
      sceneReady: noop,
      elapsed: function () { return 0; },
      onFrame: noop,
      onDone: noop,
      finish: noop
    };
    return;
  }

  var skipQuery = /(?:\?|&)nosplash=1(?:&|$)/.test(String(window.location.search || ''));
  var skipStored = false;
  try { skipStored = window.localStorage.getItem('c51.splash') === '0'; } catch (e) {}
  var skipAutomation = false;
  try { skipAutomation = !!navigator.webdriver; } catch (e) {}
  var reduceMotion = false;
  try {
    reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  } catch (e) {}

  if (skipQuery || skipStored || skipAutomation) {
    el.hidden = true;
    if (el.parentNode) el.parentNode.removeChild(el);
    window.MCUSplash = {
      active: false,
      reduceMotion: false,
      ready: noop,
      sceneReady: noop,
      elapsed: function () { return 0; },
      onFrame: noop,
      onDone: noop,
      finish: noop
    };
    return;
  }

  root.classList.add('splash-on');

  var frames = [];
  var doneCallbacks = [];
  var active = true;
  var isReady = false;
  var sceneReadyFlag = false;
  var animMs = 0;
  var lastTickAt = 0;
  var finishing = false;
  var hidden = false;
  var rafId = 0;
  var exitTimer = 0;
  var startAt = performance.now();
  /* 线稿描边 → 金属切面扫入 → 落在金属态约 1.7s，再展示高光与青色描边到 2.82s 稳定，
     2.90s 起把稳定帧交接到主界面；主页未就绪时停在稳定实体态等待，3.6s 兜底 */
  var minShowMs = reduceMotion ? 420 : 2900;
  var maxWaitMs = 3600;
  var fadeMs = reduceMotion ? 0 : 280;
  var PREP_AT_MS = 2825;
  var MORPH_MS = 680;
  var EXIT_MS = 700;
  var morph = null;
  var tile = null;

  function elapsed() { return animMs / 1000; }

  function markSceneReady() {
    if (sceneReadyFlag || !active) return;
    sceneReadyFlag = true;
    lastTickAt = 0;
  }

  function emitFrame() {
    var state = {
      elapsed: animMs / 1000,
      reduceMotion: reduceMotion
    };
    for (var i = 0; i < frames.length; i++) {
      try { frames[i](state); } catch (err) { /* 单帧渲染异常不阻塞启动 */ }
    }
  }

  function hideNow() {
    if (hidden) return;
    hidden = true;
    active = false;
    finishing = true;
    if (exitTimer) {
      window.clearTimeout(exitTimer);
      exitTimer = 0;
    }
    var m = morph;
    if (m && m.endOverlay && m.endOverlay.parentNode) {
      m.endOverlay.parentNode.removeChild(m.endOverlay);
    }
    if (tile) {
      if (tile.endOverlay && tile.endOverlay.parentNode) tile.endOverlay.parentNode.removeChild(tile.endOverlay);
      if (tile.overlay && tile.overlay.parentNode) tile.overlay.parentNode.removeChild(tile.overlay);
    }
    root.classList.remove('splash-on', 'splash-leaving', 'splash-prep');
    if (m && m.anims) {
      for (var a = 0; a < m.anims.length; a++) {
        try { m.anims[a].cancel(); } catch (err) {}
      }
    }
    el.classList.remove('is-leaving', 'morph-out', 'morph-fading');
    el.hidden = true;
    morph = null;
    tile = null;
    el.setAttribute('aria-hidden', 'true');
    window.removeEventListener('keydown', onKeyDown, true);
    var list = doneCallbacks.slice();
    doneCallbacks.length = 0;
    frames.length = 0;
    for (var i = 0; i < list.length; i++) {
      try { list[i](); } catch (err) {}
    }
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    var rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.arcTo(x + w, y, x + w, y + rr, rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
    ctx.lineTo(x + rr, y + h);
    ctx.arcTo(x, y + h, x, y + h - rr, rr);
    ctx.lineTo(x, y + rr);
    ctx.arcTo(x, y, x + rr, y, rr);
    ctx.closePath();
  }

  function traceMark(ctx) {
    ctx.beginPath();
    ctx.moveTo(125, 44.92);
    ctx.lineTo(192.97, 83.98);
    ctx.lineTo(192.97, 162.11);
    ctx.lineTo(125, 201.17);
    ctx.lineTo(57.03, 162.11);
    ctx.lineTo(57.03, 83.98);
    ctx.closePath();
    ctx.moveTo(125, 123.05);
    ctx.lineTo(125, 44.92);
    ctx.moveTo(125, 123.05);
    ctx.lineTo(57.03, 162.11);
    ctx.moveTo(125, 123.05);
    ctx.lineTo(192.97, 162.11);
  }

  /* 把稳定实体帧里的青色图标直接画进预热画布：飞行时只动一张 2D 纹理，不再跑 SVG 滤镜 */
  function paintMark(ctx, size) {
    var k = size / 250;
    ctx.save();
    ctx.scale(k, k);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.lineWidth = 12.5;

    ctx.save();
    ctx.shadowColor = 'rgba(56,214,226,0.50)';
    ctx.shadowBlur = 15;
    ctx.strokeStyle = 'rgba(63,225,235,0.22)';
    traceMark(ctx);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.shadowColor = 'rgba(72,238,238,0.55)';
    ctx.shadowBlur = 7;
    ctx.strokeStyle = 'rgba(63,225,235,0.28)';
    traceMark(ctx);
    ctx.stroke();
    ctx.restore();

    var grad = ctx.createLinearGradient(57, 45, 193, 201);
    grad.addColorStop(0, '#9dfbf8');
    grad.addColorStop(0.46, '#5ee7e7');
    grad.addColorStop(1, '#2ccbd9');
    ctx.save();
    ctx.shadowColor = 'rgba(94,231,231,0.32)';
    ctx.shadowBlur = 2.2;
    ctx.strokeStyle = grad;
    traceMark(ctx);
    ctx.stroke();
    ctx.restore();

    /* 稳定帧同样带一层青色辉光，和启动动画最后一帧保持一致，避免落位前突然变暗 */
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.16;
    ctx.shadowColor = 'rgba(63,225,235,0.95)';
    ctx.shadowBlur = 11;
    ctx.strokeStyle = '#3fe1eb';
    traceMark(ctx);
    ctx.stroke();
    ctx.restore();
    ctx.restore();
  }

  function findBrandTarget() {
    var desktop = root.classList.contains('desktop');
    var sel = desktop ? '.desktop-chrome .dt-mark' : '.page-head .brand-logo';
    var node = document.querySelector(sel);
    if (node) return node;
    return document.querySelector('.page-head .brand-logo') || document.querySelector('.desktop-chrome .dt-mark');
  }

  /* 提前在启动层后面画好飞行图块：脱离 WebGL 读回与临时建层，
     底板、内圈高光、斜向拉丝光带与青色图标按启动稳定帧重绘，整个展示期间待在合成层里预热 */
  function paintTile(canvas) {
    /* 与启动动画同样走 CPU 光栅化：避免渐变/阴影在 GPU 2D 画布上触发首帧长回刷 */
    var ctx = canvas.getContext('2d', { alpha: true, willReadFrequently: true });
    if (!ctx) return false;
    var size = canvas.width;
    var k = size / 250;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.scale(k, k);

    roundRectPath(ctx, 0, 0, 250, 250, 54.7);
    ctx.save();
    ctx.clip();
    var bg = ctx.createLinearGradient(0, 0, 0, 250);
    bg.addColorStop(0, '#303d4a');
    bg.addColorStop(0.46, '#28343f');
    bg.addColorStop(0.8, '#1b242f');
    bg.addColorStop(1, '#171d25');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 250, 250);
    var side = ctx.createLinearGradient(0, 0, 250, 0);
    side.addColorStop(0, 'rgba(112,146,172,0.07)');
    side.addColorStop(0.42, 'rgba(112,146,172,0.01)');
    side.addColorStop(0.58, 'rgba(0,0,0,0.04)');
    side.addColorStop(1, 'rgba(0,0,0,0.30)');
    ctx.fillStyle = side;
    ctx.fillRect(0, 0, 250, 250);
    var topLight = ctx.createRadialGradient(46, 34, 0, 46, 34, 155);
    topLight.addColorStop(0, 'rgba(138,166,190,0.06)');
    topLight.addColorStop(0.55, 'rgba(100,128,150,0.015)');
    topLight.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = topLight;
    ctx.fillRect(0, 0, 250, 250);
    var topBevel = ctx.createLinearGradient(0, 0, 0, 16);
    topBevel.addColorStop(0, 'rgba(174,202,224,0.30)');
    topBevel.addColorStop(0.45, 'rgba(150,178,200,0.12)');
    topBevel.addColorStop(1, 'rgba(150,178,200,0)');
    ctx.fillStyle = topBevel;
    ctx.fillRect(0, 0, 250, 16);
    ctx.beginPath();
    ctx.moveTo(0, -30);
    ctx.lineTo(74, -30);
    ctx.lineTo(30, 280);
    ctx.lineTo(-44, 280);
    ctx.closePath();
    var sheen = ctx.createLinearGradient(0, 0, 74, 0);
    sheen.addColorStop(0, 'rgba(207,237,245,0)');
    sheen.addColorStop(0.35, 'rgba(207,237,245,0.016)');
    sheen.addColorStop(0.62, 'rgba(226,251,255,0.034)');
    sheen.addColorStop(0.86, 'rgba(207,237,245,0.012)');
    sheen.addColorStop(1, 'rgba(207,237,245,0)');
    ctx.fillStyle = sheen;
    ctx.fill();
    ctx.restore();

    ctx.save();
    roundRectPath(ctx, 0, 0, 250, 250, 54.7);
    ctx.clip();
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.05;
    ctx.globalAlpha = 0.68;
    var rimHigh = ctx.createLinearGradient(6, 6, 168, 112);
    rimHigh.addColorStop(0, 'rgba(234,248,255,0.55)');
    rimHigh.addColorStop(0.42, 'rgba(194,220,237,0.26)');
    rimHigh.addColorStop(1, 'rgba(155,185,204,0)');
    ctx.strokeStyle = rimHigh;
    ctx.beginPath();
    ctx.moveTo(4.6, 106);
    ctx.lineTo(4.6, 55.3);
    ctx.arc(55.3, 55.3, 50.7, Math.PI, Math.PI * 1.5, false);
    ctx.lineTo(168, 4.6);
    ctx.stroke();
    var rimLow = ctx.createLinearGradient(250, 250, 110, 164);
    rimLow.addColorStop(0, 'rgba(143,169,188,0.30)');
    rimLow.addColorStop(0.5, 'rgba(96,121,139,0.12)');
    rimLow.addColorStop(1, 'rgba(96,121,139,0)');
    ctx.strokeStyle = rimLow;
    ctx.beginPath();
    ctx.moveTo(245.4, 142);
    ctx.lineTo(245.4, 194.7);
    ctx.arc(194.7, 194.7, 50.7, 0, Math.PI * 0.5, false);
    ctx.lineTo(104, 245.4);
    ctx.stroke();
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = 1.0;
    var edge = ctx.createLinearGradient(0, 0, 250, 250);
    edge.addColorStop(0, 'rgba(216,234,245,0.86)');
    edge.addColorStop(0.16, 'rgba(169,193,211,0.72)');
    edge.addColorStop(0.34, 'rgba(112,135,154,0.58)');
    edge.addColorStop(0.56, 'rgba(66,81,94,0.50)');
    edge.addColorStop(0.78, 'rgba(41,50,59,0.54)');
    edge.addColorStop(1, 'rgba(25,32,39,0.64)');
    ctx.strokeStyle = edge;
    roundRectPath(ctx, 1, 1, 248, 248, 53.8);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
    paintMark(ctx, size);
    return true;
  }

  function measureStage() {
    var stage = document.querySelector('.mcu-splash-stage');
    if (!stage) return null;
    var sr = stage.getBoundingClientRect();
    if (sr.width < 24 || sr.height < 24) return null;
    return {
      tw: sr.width * 250 / 330,
      th: sr.height * 250 / 330,
      left: sr.left + sr.width * 40 / 330,
      top: sr.top + sr.height * 40 / 330
    };
  }

  function ensureTile() {
    if (tile) return tile;
    var g = measureStage();
    if (!g) return null;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var cw = Math.max(1, Math.round(g.tw * dpr));
    var ch = Math.max(1, Math.round(g.th * dpr));
    /* 先在 CPU 画布上绘制（渐变与辉光在软件光栅化下最稳），再一次性拷进 GPU 画布提前上传纹理，
       转场时只动已经预热的合成层，不再触发首帧缓存回刷 */
    var scratch = document.createElement('canvas');
    scratch.width = cw;
    scratch.height = ch;
    if (!paintTile(scratch)) return null;
    var canvas = document.createElement('canvas');
    canvas.id = 'mcu-splash-morph';
    canvas.className = 'mcu-splash-morph';
    /* 预热的飞行徽章仅作预热与退场使用，展示段（线稿/扫入/高光）必须保持不可见，
       否则会盖在启动画布上方把线稿描边和扫入光效挡住 */
    canvas.style.opacity = '0';
    canvas.width = cw;
    canvas.height = ch;
    var gpu = canvas.getContext('2d');
    if (!gpu) return null;
    gpu.drawImage(scratch, 0, 0);
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.left = g.left + 'px';
    canvas.style.top = g.top + 'px';
    canvas.style.width = g.tw + 'px';
    canvas.style.height = g.th + 'px';
    document.body.appendChild(canvas);
    tile = { overlay: canvas, left: g.left, top: g.top, tw: g.tw, th: g.th, endOverlay: null };
    var targetNode = findBrandTarget();
    var endKind = targetNode && targetNode.classList.contains('dt-mark') ? 'desktop' : 'web';
    tile.endOverlay = ensureEndTile(tile, endKind);
    return tile;
  }

  /* 终点外观画布：与落点真实图标同底色、同线宽、同几何比例，飞行后段与其等比叠化，
     落地时两者像素级一致，不再出现“亮灰方块叠深底小图标”的重影 */
  function paintEndIcon(canvas, kind) {
    var ctx = canvas.getContext('2d', { alpha: true, willReadFrequently: true });
    if (!ctx) return false;
    var size = canvas.width;
    var k = size / 250;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.scale(k, k);
    if (kind !== 'desktop') {
      roundRectPath(ctx, 0, 0, 250, 250, 54.7);
      ctx.fillStyle = '#14161b';
      ctx.fill();
    }
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#5ee7e7';
    ctx.lineWidth = kind === 'desktop' ? 15.625 : 12.5;
    traceMark(ctx);
    ctx.stroke();
    ctx.restore();
    return true;
  }

  function ensureEndTile(tileObj, kind) {
    var overlay = tileObj.overlay;
    var scratch = document.createElement('canvas');
    scratch.width = overlay.width;
    scratch.height = overlay.height;
    if (!paintEndIcon(scratch, kind)) return null;
    var canvas = document.createElement('canvas');
    canvas.className = 'mcu-splash-morph-end';
    canvas.width = overlay.width;
    canvas.height = overlay.height;
    var gpu = canvas.getContext('2d');
    if (!gpu) return null;
    gpu.drawImage(scratch, 0, 0);
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.left = tileObj.left + 'px';
    canvas.style.top = tileObj.top + 'px';
    canvas.style.width = tileObj.tw + 'px';
    canvas.style.height = tileObj.th + 'px';
    canvas.style.opacity = '0';
    document.body.appendChild(canvas);
    return canvas;
  }

  /* 贝塞尔缓动求值（横坐标反解时间参数），用于把“整条弧线 + 单一速度曲线”采样成稠密关键帧 */
  function makeCubicBezier(x1, y1, x2, y2) {
    function bx(t) { var u = 1 - t; return 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t; }
    function by(t) { var u = 1 - t; return 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t; }
    return function (x) {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      var lo = 0, hi = 1, t = x;
      for (var i = 0; i < 22; i++) {
        t = (lo + hi) / 2;
        if (bx(t) < x) lo = t; else hi = t;
      }
      return by(t);
    };
  }
  var flightEase = makeCubicBezier(0.42, 0, 0.18, 1);

  function buildFlightFrames(m, dx, dy, sc) {
    var N = 56;
    var p1x = dx * 0.10;
    var p1y = dy * 0.08 - m.tw * 0.14;
    var p2x = dx * 0.76;
    var p2y = dy * 0.97;
    var v1 = 1.03;
    var v2 = sc + (1 - sc) * 0.36;
    var list = [];
    for (var i = 0; i <= N; i++) {
      var off = i / N;
      var s = i === N ? 1 : flightEase(off);
      var u = 1 - s;
      var x = 3 * u * u * s * p1x + 3 * u * s * s * p2x + s * s * s * dx;
      var y = 3 * u * u * s * p1y + 3 * u * s * s * p2y + s * s * s * dy;
      var bs = u * u * u + 3 * u * u * s * v1 + 3 * u * s * s * v2 + s * s * s * sc;
      list.push({
        offset: off,
        transform: i === 0
          ? 'translate3d(0px, 0px, 0) scale(1)'
          : 'translate3d(' + x.toFixed(2) + 'px, ' + y.toFixed(2) + 'px, 0) scale(' + bs.toFixed(4) + ')'
      });
    }
    return list;
  }

  function prepareMorph() {
    if (morph || finishing || !active || reduceMotion) return null;
    if (!sceneReadyFlag || el.classList.contains('no-canvas')) return null;
    var t = ensureTile();
    var target = findBrandTarget();
    if (!t || !target) return null;
    var overlay = t.overlay;
    var g = measureStage();
    if (g) {
      if (Math.abs(g.left - t.left) > 0.5 || Math.abs(g.top - t.top) > 0.5) {
        overlay.style.left = g.left + 'px';
        overlay.style.top = g.top + 'px';
        t.left = g.left;
        t.top = g.top;
      }
      if (Math.abs(g.tw - t.tw) > 0.5 || Math.abs(g.th - t.th) > 0.5) {
        overlay.style.width = g.tw + 'px';
        overlay.style.height = g.th + 'px';
        t.tw = g.tw;
        t.th = g.th;
      }
    }
    var kind = target.classList.contains('dt-mark') ? 'desktop' : 'web';
    var endOverlay = t.endOverlay || ensureEndTile(t, kind);
    t.endOverlay = endOverlay;
    if (endOverlay) {
      endOverlay.style.left = t.left + 'px';
      endOverlay.style.top = t.top + 'px';
      endOverlay.style.width = t.tw + 'px';
      endOverlay.style.height = t.th + 'px';
    }
    var lr = target.getBoundingClientRect();
    var dx = (lr.left + lr.width / 2) - (t.left + t.tw / 2);
    var dy = (lr.top + lr.height / 2) - (t.top + t.th / 2);
    var sc = Math.max(0.01, (lr.width || 22) / t.tw);
    morph = {
      overlay: overlay,
      endOverlay: endOverlay,
      targetNode: target,
      kind: kind,
      veil: null,
      anims: [],
      preparedAt: performance.now(),
      left: t.left,
      top: t.top,
      tw: t.tw,
      th: t.th,
      dx: dx,
      dy: dy,
      sc: sc,
      framesT: buildFlightFrames({ tw: t.tw }, dx, dy, sc)
    };
    root.classList.add('splash-prep');
    return morph;
  }

  function startMorph() {
    if (!morph) return false;
    finishing = true;
    active = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    var m = morph;
    var overlay = m.overlay;
    var endOverlay = m.endOverlay;
    var target = findBrandTarget() || m.targetNode;
    if (target) {
      var lr = target.getBoundingClientRect();
      if (lr.width > 1) {
        var dx = (lr.left + lr.width / 2) - (m.left + m.tw / 2);
        var dy = (lr.top + lr.height / 2) - (m.top + m.th / 2);
        var sc = Math.max(0.01, lr.width / m.tw);
        if (Math.abs(dx - m.dx) > 0.5 || Math.abs(dy - m.dy) > 0.5 || Math.abs(sc - m.sc) > 0.001) {
          m.dx = dx; m.dy = dy; m.sc = sc;
          m.framesT = buildFlightFrames({ tw: m.tw }, dx, dy, sc);
        }
      }
    }
    root.classList.remove('splash-on');
    root.classList.add('splash-leaving');
    el.classList.remove('morph-out');
    el.classList.add('morph-fading');
    el.dataset.morph = 'ac';
    var anims = [];
    function pushAnim(a) { if (a) anims.push(a); }
    try {
      /* C 的图标归位主线：一条向上托起后缓缓放平的单弧线 + 单一 ease-in-out 速度曲线，全程不停车 */
      pushAnim(overlay.animate(m.framesT, { duration: MORPH_MS, easing: 'linear', fill: 'forwards' }));
      if (endOverlay) {
        pushAnim(endOverlay.animate(m.framesT, { duration: MORPH_MS, easing: 'linear', fill: 'forwards' }));
      }
      /* 同一变换下的材质叠化（底座与辉光渐渐沉淀成目标图标准确外观），互补透明度亮度不闪。
         必须显式写到 offset: 1，否则 WAAPI 会在 offset 1 补出元素原始 opacity 让徽章尾段重新淡入 */
      pushAnim(overlay.animate([
        { opacity: 1, offset: 0, easing: 'linear' },
        { opacity: 1, offset: 0.32, easing: 'linear' },
        { opacity: 0, offset: 0.86, easing: 'linear' },
        { opacity: 0, offset: 1, easing: 'linear' }
      ], { duration: MORPH_MS, easing: 'linear', fill: 'forwards' }));
      if (endOverlay) {
        pushAnim(endOverlay.animate([
          { opacity: 0, offset: 0, easing: 'linear' },
          { opacity: 0, offset: 0.32, easing: 'linear' },
          { opacity: 1, offset: 0.86, easing: 'linear' },
          { opacity: 1, offset: 0.996, easing: 'step-end' },
          { opacity: 0, offset: 1, easing: 'linear' }
        ], { duration: MORPH_MS, easing: 'linear', fill: 'forwards' }));
      }
      /* 落地同一帧交接给真实图标：终点画布隐藏与真实图标显示在同一动画时刻切换，零重叠 */
      if (target) {
        pushAnim(target.animate([
          { opacity: 0, offset: 0 },
          { opacity: 0, offset: 0.996, easing: 'step-end' },
          { opacity: 1, offset: 1 }
        ], { duration: MORPH_MS, easing: 'linear', fill: 'forwards' }));
      }
      /* A 的底板柔和褪去（启动层底光与背景一起淡出，不叠第二张黑遮罩，也不瞬间黑布切走）。
         注意：不对带 backdrop-filter 毛玻璃面板的 main/顶栏做位移或透明度动画，
         实测提成合成层会在转场第 ~110ms 触发 40ms 级重绘掉帧；保持主页原位由底光自然揭开最稳。 */
      pushAnim(el.animate([
        { opacity: 1 },
        { opacity: 0 }
      ], { duration: 580, easing: 'cubic-bezier(.25, .8, .25, 1)', fill: 'forwards' }));
    } catch (err) { /* 不支持 WAAPI 时按计时器收尾 */ }
    m.anims = anims;
    exitTimer = window.setTimeout(function () {
      exitTimer = 0;
      hideNow();
    }, EXIT_MS + 20);
    return true;
  }

  function finish() {
    if (!active || finishing) return;
    if (reduceMotion) {
      finishing = true;
      active = false;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      hideNow();
      return;
    }
    if (morph && startMorph()) return;
    finishing = true;
    active = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    el.classList.add('is-leaving');
    root.classList.add('splash-leaving');
    root.classList.remove('splash-on');
    if (fadeMs === 0) {
      hideNow();
      return;
    }
    window.setTimeout(hideNow, fadeMs + 30);
  }

  function tick(now) {
    if (!active) return;
    /* 等动画场景或静态回退就绪后再起算展示时间，避免慢设备上初始化把展示时间吃光 */
    if (!sceneReadyFlag) {
      if (now - startAt >= 1600) {
        el.classList.add('no-canvas');
        markSceneReady();
      } else {
        rafId = requestAnimationFrame(tick);
        return;
      }
    }
    /* 用“帧间隔封顶”的动画时钟推进：冷启动时浏览器或主程序偶发 300–700ms 卡顿，
       恢复后继续把线稿/扫入/高光演完，而不是按真实时间直接跳到最后几帧 */
    if (!lastTickAt) lastTickAt = now;
    var dt = now - lastTickAt;
    lastTickAt = now;
    if (dt < 0) dt = 0;
    else if (dt > 50) dt = 50;
    animMs += dt;
    if (!tile && !reduceMotion && !el.classList.contains('no-canvas')) ensureTile();
    emitFrame();
    var e = animMs;
    if (!morph && e >= PREP_AT_MS && !reduceMotion) prepareMorph();
    if (e >= minShowMs && (isReady || e >= maxWaitMs)) {
      /* 预截帧后的下一帧再退场，确保主页隐藏态/预热层已经提交，防止低帧率设备丢失分层过渡 */
      if (morph && now - morph.preparedAt < 12) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      finish();
      return;
    }
    rafId = requestAnimationFrame(tick);
  }

  function onKeyDown(ev) {
    if (ev.key === 'Escape' || ev.key === 'Enter' || ev.key === ' ') {
      if (ev.preventDefault) ev.preventDefault();
      finish();
    }
  }
  el.addEventListener('pointerdown', function (ev) {
    if (ev && ev.preventDefault) ev.preventDefault();
    finish();
  });
  window.addEventListener('keydown', onKeyDown, true);

  window.MCUSplash = {
    get active() { return active; },
    reduceMotion: reduceMotion,
    ready: function () { isReady = true; },
    sceneReady: markSceneReady,
    elapsed: elapsed,
    onFrame: function (fn) { if (active && typeof fn === 'function') frames.push(fn); },
    onDone: function (fn) {
      if (typeof fn !== 'function') return;
      if (hidden) {
        try { fn(); } catch (err) {}
      } else {
        doneCallbacks.push(fn);
      }
    },
    finish: finish
  };

  rafId = requestAnimationFrame(tick);
})();
