/* 启动画面控制器：负责进度条、最短展示时间、跳过、淡出与 3D 场景帧调度。
   3D 场景在 src/splash.js（打包到 src/vendor/splash.bundle.js）里注册 onFrame 渲染；
   主程序初始化结束后调用 window.MCUSplash.ready()，控制器随即收尾并淡出。 */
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

  var fillEl = document.getElementById('mcu-splash-fill');
  var pctEl = document.getElementById('mcu-splash-pct');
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
  var sceneReadyAt = 0;
  var finishing = false;
  var completing = false;
  var completeStart = 0;
  var completeFrom = 0;
  var hidden = false;
  var rafId = 0;
  var startAt = performance.now();
  var minShowMs = reduceMotion ? 420 : 1250;
  var maxWaitMs = 3600;
  var completeHoldMs = reduceMotion ? 0 : 190;
  var completeRampMs = reduceMotion ? 0 : 180;
  var fadeMs = reduceMotion ? 0 : 420;
  var progress = 0;
  var lastPct = -1;

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function easeOutCubic(x) {
    x = clamp(x, 0, 1);
    return 1 - Math.pow(1 - x, 3);
  }
  function timelineBase() { return sceneReadyAt || startAt; }
  function elapsed() { return (performance.now() - timelineBase()) / 1000; }

  function markSceneReady() {
    if (sceneReadyFlag || !active) return;
    sceneReadyFlag = true;
    sceneReadyAt = performance.now();
    setProgress(0);
  }

  function setProgress(v) {
    progress = clamp(v, 0, 100);
    if (fillEl) fillEl.style.width = progress.toFixed(1) + '%';
    var pct = Math.round(progress);
    if (pctEl && pct !== lastPct) {
      lastPct = pct;
      pctEl.textContent = pct + '%';
    }
  }
  setProgress(0);

  function emitFrame(now) {
    var base = timelineBase();
    var state = {
      elapsed: (now - base) / 1000,
      intro: reduceMotion ? 1 : easeOutCubic(clamp(((now - base) / 1000) / 1.7, 0, 1)),
      reduceMotion: reduceMotion,
      progress: progress
    };
    for (var i = 0; i < frames.length; i++) {
      try { frames[i](state); } catch (err) { /* 单帧渲染异常不阻塞启动 */ }
    }
  }

  function hideNow() {
    if (hidden) return;
    hidden = true;
    active = false;
    el.hidden = true;
    el.setAttribute('aria-hidden', 'true');
    root.classList.remove('splash-on', 'splash-leaving');
    window.removeEventListener('keydown', onKeyDown, true);
    var list = doneCallbacks.slice();
    doneCallbacks.length = 0;
    frames.length = 0;
    for (var i = 0; i < list.length; i++) {
      try { list[i](); } catch (err) {}
    }
  }

  function finish() {
    if (!active || finishing) return;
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
    /* 等 3D 场景或静态回退就绪后再起算展示时间，避免慢设备上初始化把展示时间吃光 */
    if (!sceneReadyFlag) {
      if (now - startAt >= 1600) {
        hostFallbackForSlowScene();
        markSceneReady();
      } else {
        rafId = requestAnimationFrame(tick);
        return;
      }
    }
    var base = timelineBase();
    var e = (now - base) / 1000;
    if (completing) {
      var cp = completeRampMs === 0 ? 1 : clamp((now - completeStart) / completeRampMs, 0, 1);
      setProgress(completeFrom + (100 - completeFrom) * easeOutCubic(cp));
      if (now - completeStart >= completeRampMs + completeHoldMs) {
        emitFrame(now);
        finish();
        return;
      }
    } else {
      var ramp = clamp((e - 0.22) / 1.12, 0, 1);
      setProgress(90 * (1 - Math.pow(1 - ramp, 2.2)));
      if (e * 1000 >= minShowMs && (isReady || e * 1000 >= maxWaitMs)) {
        completing = true;
        completeStart = now;
        completeFrom = progress;
      }
    }
    emitFrame(now);
    rafId = requestAnimationFrame(tick);
  }

  function hostFallbackForSlowScene() {
    el.classList.add('no-webgl');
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
