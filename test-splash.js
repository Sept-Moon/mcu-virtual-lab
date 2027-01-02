/* 启动画面接入回归：网页版与桌面版启动层、跳过、减弱动态、无 WebGL 回退与自动跳过。
   运行：node test-splash.js */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const puppeteer = require('puppeteer');
const { pathToFileURL } = require('url');
const { launchDesktop, wait } = require('./tools/desktop-harness');

const ROOT = __dirname;
const VERSION = require('./package.json').version;
const INDEX_URL = pathToFileURL(path.join(ROOT, 'index.html')).href;
const SHOT_WEB = path.join(os.tmpdir(), 'mcu-splash-integrated-web.png');
const SHOT_DESKTOP = path.join(os.tmpdir(), 'mcu-splash-integrated-desktop.png');
const CHROME = path.join(os.homedir(), '.cache', 'puppeteer', 'chrome', 'win64-157.0.8103.78',
  'chrome-win64', 'chrome.exe');

function launchBrowser() {
  const opts = {
    headless: 'new',
    args: [
      '--enable-webgl', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader', '--force-device-scale-factor=1'
    ]
  };
  if (fs.existsSync(CHROME)) opts.executablePath = CHROME;
  return puppeteer.launch(opts);
}

function forceVisibleSplash(page) {
  return page.evaluateOnNewDocument(() => {
    try {
      Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false, configurable: true });
    } catch (e) {}
  });
}

async function waitSplashHidden(page, timeout) {
  await page.waitForFunction(() => {
    const el = document.getElementById('mcu-splash');
    const api = window.MCUSplash;
    return (!el || el.hidden || getComputedStyle(el).display === 'none')
      && (!api || api.active === false);
  }, { timeout: timeout || 9000 });
}

async function waitRimGlow(page, timeout) {
  await page.waitForFunction(() => {
    const el = document.getElementById('mcu-splash');
    const api = window.MCUSplash;
    if (!el || el.hidden || !api || !api.active) return false;
    return el.dataset.fx === 'rim' && parseFloat(el.dataset.shine || '0') > 0.5;
  }, { timeout: timeout || 10000, polling: 16 });
}

function recordSplashFx(page) {
  return page.evaluateOnNewDocument(() => {
    window.__fxLog = [];
    document.addEventListener('DOMContentLoaded', () => {
      const el = document.getElementById('mcu-splash');
      if (!el) return;
      const push = () => {
        const fx = el.dataset.fx;
        if (fx && window.__fxLog[window.__fxLog.length - 1] !== fx) window.__fxLog.push(fx);
      };
      push();
      new MutationObserver(push).observe(el, { attributes: true, attributeFilter: ['data-fx'] });
    });
  });
}

async function isOverlayGoneAt(page, selector) {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return false;
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!(hit && (hit === el || hit.contains(hit)));
  }, selector);
}

(async () => {
  let browser;
  let desktop;
  let count = 0;
  const pass = name => { count += 1; console.log('PASS  ' + name); };
  const pageErrors = [];
  function watch(page, label) {
    page.on('pageerror', err => pageErrors.push(label + ': ' + (err && err.message ? err.message : err)));
  }

  try {
    browser = await launchBrowser();

    /* 1. 网页版：正常加载 → 极简启动画面 → 金属高光/青色描边 → 自动淡出 → 主界面可交互 */
    {
      const page = await browser.newPage();
      watch(page, 'web-main');
      await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
      await forceVisibleSplash(page);
      await recordSplashFx(page);
      await page.goto(INDEX_URL + '?nosplash=0', { waitUntil: 'domcontentloaded' });
      const initial = await page.evaluate(() => {
        const el = document.getElementById('mcu-splash');
        const api = window.MCUSplash;
        const canvas = document.getElementById('mcu-splash-canvas');
        return {
          exists: !!el,
          visible: !!el && !el.hidden,
          active: !!(api && api.active),
          label: el ? el.getAttribute('aria-label') : '',
          hasTextUi: !!document.querySelector('.mcu-splash-ui, .mcu-splash-title, .mcu-splash-ver'),
          fallbackGradUnits: (document.getElementById('mcu-fb-mark') || { getAttribute: function () { return null; } }).getAttribute('gradientUnits'),
          hasCanvas: !!canvas,
          canvasDirect: !!(canvas && canvas.parentElement === el),
          fallbackHidden: (() => {
            const fb = document.querySelector('.mcu-splash-fallback');
            return !!fb && getComputedStyle(fb).display === 'none';
          })(),
          webdriver: navigator.webdriver
        };
      });
      assert.ok(initial.exists && initial.visible && initial.active, '网页版加载应显示启动画面：' + JSON.stringify(initial));
      assert.strictEqual(initial.label, 'MCU 虚拟实验台启动中');
      assert.strictEqual(initial.hasTextUi, false, '启动画面应只保留徽章动效，不再显示标题/进度条/版本号');
      assert.strictEqual(initial.fallbackGradUnits, 'userSpaceOnUse', '静态回退图标渐变同样要用 userSpaceOnUse');
      assert.ok(initial.hasCanvas && initial.canvasDirect, '启动画面应使用独立定位的一张 2D 动画画布');
      assert.strictEqual(initial.fallbackHidden, true, '动画画布可用时不应显示静态回退徽标');
      assert.strictEqual(initial.webdriver, false, '测试页应模拟真实用户环境');
      await waitRimGlow(page);
      const mid = await page.evaluate(() => {
        const el = document.getElementById('mcu-splash');
        const canvas = document.getElementById('mcu-splash-canvas');
        const stage = document.querySelector('.mcu-splash-stage');
        let lit = 0;
        let teal = 0;
        if (canvas && canvas.width > 0) {
          const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
          for (let i = 0; i < data.length; i += 4) {
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            const a = data[i + 3];
            if (a > 30) {
              lit += 1;
              if (g > 140 && b > 140 && g - r > 25 && b - r > 20) teal += 1;
            }
          }
        }
        return {
          active: !!(window.MCUSplash && window.MCUSplash.active),
          fx: el ? el.dataset.fx : '',
          fxLog: Array.isArray(window.__fxLog) ? window.__fxLog.slice() : [],
          canvasShown: !!canvas && getComputedStyle(canvas).display !== 'none',
          canvasSize: canvas ? canvas.width : 0,
          stageShown: !!stage && getComputedStyle(stage).display !== 'none',
          lit: lit,
          teal: teal
        };
      });
      assert.ok(mid.active, '青色描边高光阶段启动画面应仍在展示');
      assert.ok(mid.canvasShown && mid.stageShown && mid.canvasSize > 0, '动画阶段应显示 2D 画布：' + JSON.stringify(mid));
      assert.ok(mid.fx === 'rim', '应进入高光阶段，实际 fx=' + mid.fx);
      assert.ok(mid.fxLog.indexOf('wire') >= 0 && mid.fxLog.indexOf('fill') >= 0 && mid.fxLog.indexOf('rim') > mid.fxLog.indexOf('fill'),
        '完整启动应依次经过线稿、斜向扫入、青色高光三个阶段：' + JSON.stringify(mid.fxLog));
      assert.ok(mid.teal > 200 && mid.lit > 500, '高光阶段画布应绘出青色图标/外圈描边，实际 teal=' + mid.teal + ' lit=' + mid.lit);
      await page.screenshot({ path: SHOT_WEB });
      await waitSplashHidden(page);
      assert.ok(await isOverlayGoneAt(page, '#btn-run'), '淡出后主界面按钮应可直接点中');
      pass('网页版：启动画面出现、线稿/扫入/青色高光动效、自动淡出、主界面可交互');

      const beforeLight = await page.evaluate(() => document.documentElement.classList.contains('light'));
      await page.click('#btn-theme');
      await page.waitForFunction(prev => document.documentElement.classList.contains('light') !== prev, {}, beforeLight);
      pass('网页版：启动结束后鼠标点击可操作主界面（主题切换）');
      await page.close();
    }

    /* 1.5 网页版：A+C 浮升落位转场（提前预热图块 → 单弧线归位+分层浮入 → 清理现场） */
    {
      const page = await browser.newPage();
      watch(page, 'web-morph');
      await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
      await forceVisibleSplash(page);
      await page.goto(INDEX_URL + '?nosplash=0', { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => {
        const t = document.getElementById('mcu-splash-morph');
        return !!(t && document.querySelector('.mcu-splash-morph-end'));
      }, { timeout: 5000, polling: 20 });
      const early = await page.evaluate(() => {
        const t = document.getElementById('mcu-splash-morph');
        const r = t.getBoundingClientRect();
        return {
          tag: t.tagName,
          w: Math.round(r.width),
          h: Math.round(r.height),
          z: getComputedStyle(t).zIndex,
          op: Number(getComputedStyle(t).opacity),
          veilExists: !!document.querySelector('.mcu-splash-veil'),
          prep: document.documentElement.classList.contains('splash-prep')
        };
      });
      assert.strictEqual(early.tag, 'CANVAS', '飞行图块应提前重绘成 2D 画布');
      assert.ok(early.w >= 100 && early.h >= 100, '飞行图块应为稳定徽章尺寸：' + JSON.stringify(early));
      assert.strictEqual(early.op, 0, '展示阶段预热飞行徽章必须保持透明，不能挡住线稿与扫入：' + JSON.stringify(early));
      assert.strictEqual(early.veilExists, false, '预热阶段不应提前出现遮罩');
      assert.strictEqual(early.prep, false, '预热阶段主界面不应进入隐藏预置态');
      await page.waitForFunction(() => document.documentElement.classList.contains('splash-leaving'), { timeout: 10000, polling: 20 });
      const during = await page.evaluate(() => {
        const t = document.getElementById('mcu-splash-morph');
        const end = document.querySelector('.mcu-splash-morph-end');
        const splash = document.getElementById('mcu-splash');
        const canvas = document.getElementById('mcu-splash-canvas');
        return {
          hasTile: !!(t && t.parentNode),
          hasEndTile: !!(end && end.parentNode),
          morphMode: splash ? splash.dataset.morph : '',
          splashFading: !!(splash && splash.classList.contains('morph-fading') && !splash.hidden),
          innerCanvasHidden: !!(canvas && getComputedStyle(canvas).visibility === 'hidden'),
          z: t ? Number(getComputedStyle(t).zIndex) : 0,
          sz: splash ? Number(getComputedStyle(splash).zIndex) : 0
        };
      });
      assert.ok(during.hasTile && during.hasEndTile, '退场起跑时应同时存在飞行徽章与终点外观层：' + JSON.stringify(during));
      assert.strictEqual(during.morphMode, 'ac', '当前默认转场应为 A+C 浮升落位');
      assert.ok(during.splashFading && during.innerCanvasHidden, '起跑时原启动层画布应隐藏、底光柔和淡出：' + JSON.stringify(during));
      assert.ok(during.z > during.sz, '飞行图块必须位于淡出中的启动层上方：' + JSON.stringify(during));
      const flightCheck = await page.evaluate(async () => {
        const t0 = performance.now();
        const w0 = document.getElementById('mcu-splash-morph').getBoundingClientRect().width;
        let minW = w0, maxW = w0, maxCompErr = 0, samples = 0;
        await new Promise(resolve => {
          function step() {
            const t = document.getElementById('mcu-splash-morph');
            const e = document.querySelector('.mcu-splash-morph-end');
            const logo = document.querySelector('.page-head .brand-logo');
            const elapsed = performance.now() - t0;
            if (!t || elapsed > 580) { resolve(); return; }
            const w = t.getBoundingClientRect().width;
            minW = Math.min(minW, w);
            maxW = Math.max(maxW, w);
            if (e && logo) {
              const to = Number(getComputedStyle(t).opacity);
              const eo = Number(getComputedStyle(e).opacity);
              const lo = Number(getComputedStyle(logo).opacity);
              if (lo < 0.01 && ((to > 0.02 && to < 0.98) || (eo > 0.02 && eo < 0.98))) {
                maxCompErr = Math.max(maxCompErr, Math.abs(to + eo - 1));
              }
            }
            samples++;
            requestAnimationFrame(step);
          }
          requestAnimationFrame(step);
        });
        return { minW, maxW, maxCompErr, samples };
      });
      assert.ok(flightCheck.samples >= 8 && flightCheck.minW >= 20, '飞行中图标尺寸不应塌缩：' + JSON.stringify(flightCheck));
      assert.ok(flightCheck.maxW <= early.w * 1.06 + 1, '飞行中图标上浮膨胀不应超过 6%：' + JSON.stringify(flightCheck));
      assert.ok(flightCheck.maxCompErr < 0.05, '材质叠化时两层透明度之和应互补接近 1：' + JSON.stringify(flightCheck));
      await waitSplashHidden(page, 6000);
      const after = await page.evaluate(() => {
        const html = document.documentElement;
        const logo = document.querySelector('.page-head .brand-logo');
        const mainEl = document.querySelector('main');
        return {
          tileGone: !document.getElementById('mcu-splash-morph') && !document.querySelector('.mcu-splash-morph-end'),
          veilGone: !document.querySelector('.mcu-splash-veil'),
          clean: !html.classList.contains('splash-on') && !html.classList.contains('splash-leaving') && !html.classList.contains('splash-prep'),
          logoOpacity: logo ? getComputedStyle(logo).opacity : '',
          mainTransform: mainEl ? getComputedStyle(mainEl).transform : '',
          splashHidden: !!(document.getElementById('mcu-splash') || {}).hidden
        };
      });
      assert.ok(after.tileGone && after.veilGone, '转场结束后飞行图层与遮罩应移除：' + JSON.stringify(after));
      assert.ok(after.clean && after.splashHidden, '转场结束后根状态与启动层应复位：' + JSON.stringify(after));
      assert.strictEqual(after.logoOpacity, '1', '转场结束后品牌位图标应完全显示');
      assert.ok(after.mainTransform === 'none' || after.mainTransform === 'matrix(1, 0, 0, 1, 0, 0)', '转场结束后主工作区不应残留位移变换：' + after.mainTransform);
      pass('网页版：A+C 浮升落位转场预热、单弧线交接与结束清理正常');
      await page.close();
    }

    /* 2. 网页版：点击启动画面可提前跳过 */
    {
      const page = await browser.newPage();
      watch(page, 'web-click-skip');
      await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
      await forceVisibleSplash(page);
      await page.goto(INDEX_URL, { waitUntil: 'domcontentloaded' });
      assert.ok(await page.evaluate(() => !!(window.MCUSplash && window.MCUSplash.active)), '启动画面应处于展示中');
      const t0 = Date.now();
      await page.mouse.click(640, 400);
      await waitSplashHidden(page, 2000);
      const cost = Date.now() - t0;
      assert.ok(cost < 1200, '点击跳过后应在 1.2s 内结束，实际 ' + cost + 'ms');
      pass('网页版：点击启动画面可提前跳过（' + cost + 'ms）');
      await page.close();
    }

    /* 3. 网页版：减弱动态偏好走静态徽标并快速收尾 */
    {
      const page = await browser.newPage();
      watch(page, 'web-reduced');
      await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
      await forceVisibleSplash(page);
      await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
      await page.goto(INDEX_URL, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => {
        const el = document.getElementById('mcu-splash');
        return !!(el && el.classList.contains('no-canvas'));
      }, { timeout: 3000 });
      const reduced = await page.evaluate(() => {
        const splash = document.getElementById('mcu-splash');
        const fb = document.querySelector('.mcu-splash-fallback');
        const canvas = document.querySelector('.mcu-splash-canvas');
        return {
          active: !!(window.MCUSplash && window.MCUSplash.active),
          noCanvas: splash.classList.contains('no-canvas'),
          fallbackShown: fb ? getComputedStyle(fb).display !== 'none' : false,
          canvasHidden: canvas ? getComputedStyle(canvas).display === 'none' : false
        };
      });
      assert.ok(reduced.active, '减弱动态下仍应有启动画面');
      assert.ok(reduced.noCanvas, '减弱动态下不启动动画，直接使用静态徽标回退');
      assert.ok(reduced.fallbackShown, '减弱动态下应显示静态金属徽标');
      assert.ok(reduced.canvasHidden, '减弱动态下应隐藏动画画布');
      const t0 = Date.now();
      await waitSplashHidden(page, 2500);
      const cost = Date.now() - t0;
      assert.ok(cost < 1800, '减弱动态应更快结束，实际 ' + cost + 'ms');
      pass('网页版：prefers-reduced-motion 静态展示并快速收尾（' + cost + 'ms）');
      await page.close();
    }

    /* 4. 网页版：2D 画布不可用时回退到静态徽标，仍能正常进入主界面 */
    {
      const page = await browser.newPage();
      watch(page, 'web-fallback');
      await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
      await forceVisibleSplash(page);
      await page.evaluateOnNewDocument(() => {
        const orig = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type) {
          if (this && this.id === 'mcu-splash-canvas' && String(type).toLowerCase() === '2d') return null;
          return orig.apply(this, arguments);
        };
      });
      await page.goto(INDEX_URL, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => {
        const el = document.getElementById('mcu-splash');
        return el && el.classList.contains('no-canvas');
      }, { timeout: 3000 });
      const fallback = await page.evaluate(() => {
        const fb = document.querySelector('.mcu-splash-fallback');
        const layer = document.querySelector('.mcu-splash-stage');
        return !!fb && getComputedStyle(fb).display !== 'none'
          && !!layer && getComputedStyle(layer).display === 'none'
          && getComputedStyle(document.querySelector('.mcu-splash-canvas')).display === 'none';
      });
      assert.ok(fallback, '2D 画布不可用时应隐藏动画舞台并显示静态徽标');
      await waitSplashHidden(page, 6000);
      pass('网页版：画布不可用时自动回退静态徽标，不阻塞启动');
      await page.close();
    }

    /* 5. 自动化环境默认不展示启动画面（既有 UI 回归不受影响） */
    {
      const page = await browser.newPage();
      watch(page, 'web-automation');
      await page.goto(INDEX_URL, { waitUntil: 'domcontentloaded' });
      const auto = await page.evaluate(() => ({
        webdriver: navigator.webdriver,
        splash: !!document.getElementById('mcu-splash'),
        active: !!(window.MCUSplash && window.MCUSplash.active)
      }));
      assert.strictEqual(auto.webdriver, true, '默认无头测试页应带 webdriver 标记');
      assert.ok(!auto.splash && !auto.active, '自动化环境应跳过并移除启动画面：' + JSON.stringify(auto));
      pass('网页版：自动化环境自动跳过启动画面');
      await page.close();
    }

    /* 6. 桌面版：冷启动未带跳过参数；重载验证 Electron 中启动画面同样出现并淡出 */
    {
      desktop = await launchDesktop({ width: 1440, height: 900, settleMs: 0, splash: true });
      const page = desktop.page;
      watch(page, 'desktop');
      const initial = await page.evaluate(() => ({
        url: location.href,
        exists: !!document.getElementById('mcu-splash'),
        active: !!(window.MCUSplash && window.MCUSplash.active),
        hidden: !!(document.getElementById('mcu-splash') || {}).hidden
      }));
      assert.ok(initial.exists && initial.url.indexOf('nosplash=1') === -1,
        '桌面版正常启动应加载启动画面（未注入跳过参数）：' + JSON.stringify(initial));
      await page.reload({ waitUntil: 'domcontentloaded' });
      const start = await page.evaluate(() => {
        const el = document.getElementById('mcu-splash');
        const api = window.MCUSplash;
        return {
          exists: !!el,
          visible: !!el && !el.hidden,
          active: !!(api && api.active),
          hasCanvas: !!(document.getElementById('mcu-splash-canvas') && document.querySelector('.mcu-splash-stage')),
          hasTextUi: !!document.querySelector('.mcu-splash-ui, .mcu-splash-title, .mcu-splash-ver'),
          desktop: !!(window.c51Desktop && window.c51Desktop.isDesktop)
        };
      });
      assert.ok(start.exists && start.visible && start.active,
        'Electron 中重载后应显示启动画面：' + JSON.stringify(start));
      assert.ok(start.hasCanvas, '桌面版应有 2D 动画舞台参与重建过渡');
      assert.strictEqual(start.hasTextUi, false, '桌面版启动画面同样不显示标题/进度条/版本号');
      assert.ok(start.desktop, '应保持桌面版标记');
      await waitRimGlow(page, 10000);
      await wait(40);
      await page.screenshot({ path: SHOT_DESKTOP });
      await page.waitForFunction(() => !!document.getElementById('mcu-splash-morph'), { timeout: 5000, polling: 20 });
      await waitSplashHidden(page, 9000);
      const desktopAfter = await page.evaluate(() => ({
        tileGone: !document.getElementById('mcu-splash-morph'),
        veilGone: !document.querySelector('.mcu-splash-veil'),
        markOpacity: getComputedStyle(document.querySelector('.desktop-chrome .dt-mark')).opacity
      }));
      assert.ok(desktopAfter.tileGone && desktopAfter.veilGone, '桌面版转场结束后应清理图块与遮罩：' + JSON.stringify(desktopAfter));
      assert.strictEqual(desktopAfter.markOpacity, '1', '桌面版转场结束后标题栏图标应完全显示');
      assert.ok(await isOverlayGoneAt(page, '#dt-menu-btn'), '桌面版淡出后标题栏按钮应可直接点中');
      await page.click('#dt-menu-btn');
      await page.waitForSelector('#desktop-menu:not([hidden])');
      assert.strictEqual(await page.evaluate(() => window.c51Desktop.getAppInfo().then(i => i.version)), VERSION);
      pass('桌面版：Electron 启动画面出现、徽章动效正常、淡出后菜单可操作');
      await desktop.stop();
      desktop = null;
    }

    assert.deepStrictEqual(pageErrors, [], '页面不应有未捕获错误：' + JSON.stringify(pageErrors));
    console.log('\n启动画面接入回归通过：' + count + ' 项');
    console.log('截图：' + SHOT_WEB);
    console.log('截图：' + SHOT_DESKTOP);
  } catch (e) {
    console.error('FAIL  启动画面接入回归：' + (e && e.stack ? e.stack : e));
    process.exitCode = 1;
  } finally {
    if (desktop) await desktop.stop();
    if (browser) await browser.close();
  }
})();
