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
  }, { timeout: timeout || 7000 });
}

async function isOverlayGoneAt(page, selector) {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return false;
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!(hit && (hit === el || el.contains(hit)));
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

    /* 1. 网页版：正常加载 → 启动画面 → 自动淡出 → 主界面可交互 */
    {
      const page = await browser.newPage();
      watch(page, 'web-main');
      await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
      await forceVisibleSplash(page);
      await page.goto(INDEX_URL + '?nosplash=0', { waitUntil: 'domcontentloaded' });
      const initial = await page.evaluate(() => {
        const el = document.getElementById('mcu-splash');
        const api = window.MCUSplash;
        return {
          exists: !!el,
          visible: !!el && !el.hidden,
          active: !!(api && api.active),
          ver: (document.getElementById('mcu-splash-ver') || {}).textContent || '',
          title: (document.querySelector('.mcu-splash-title') || {}).textContent || '',
          webdriver: navigator.webdriver
        };
      });
      assert.ok(initial.exists && initial.visible && initial.active, '网页版加载应显示启动画面：' + JSON.stringify(initial));
      assert.strictEqual(initial.ver, VERSION, '启动画面版本应来自 package.json');
      assert.strictEqual(initial.title, 'MCU 虚拟实验台');
      assert.strictEqual(initial.webdriver, false, '测试页应模拟真实用户环境');
      await page.waitForFunction(() => {
        const el = document.getElementById('mcu-splash');
        const api = window.MCUSplash;
        const pct = parseInt((document.getElementById('mcu-splash-pct') || {}).textContent || '0', 10);
        return !!(el && !el.hidden && api && api.active && pct >= 5);
      }, { timeout: 9000 });
      const mid = await page.evaluate(() => ({
        pct: (document.getElementById('mcu-splash-pct') || {}).textContent || '0%',
        active: !!(window.MCUSplash && window.MCUSplash.active),
        canvasShown: !!document.querySelector('.mcu-splash-canvas')
          && getComputedStyle(document.querySelector('.mcu-splash-canvas')).display !== 'none'
      }));
      assert.ok(mid.active, '进度推进时启动画面应仍在展示');
      assert.ok(parseInt(mid.pct, 10) > 0, '进度条应已推进，实际 ' + mid.pct);
      assert.ok(mid.canvasShown, 'WebGL 可用时应显示 3D 画布');
      await wait(260);
      await page.screenshot({ path: SHOT_WEB });
      await waitSplashHidden(page);
      assert.ok(await isOverlayGoneAt(page, '#btn-run'), '淡出后主界面按钮应可直接点中');
      pass('网页版：启动画面出现、进度推进、自动淡出、主界面可交互');

      const beforeLight = await page.evaluate(() => document.documentElement.classList.contains('light'));
      await page.click('#btn-theme');
      await page.waitForFunction(prev => document.documentElement.classList.contains('light') !== prev, {}, beforeLight);
      pass('网页版：启动结束后鼠标点击可操作主界面（主题切换）');
      await page.close();
    }

    /* 2. 网页版：点击启动画面可提前跳过 */
    {
      const page = await browser.newPage();
      watch(page, 'web-click-skip');
      await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
      await forceVisibleSplash(page);
      /* 跳过逻辑与 WebGL 初始化无关；禁用 WebGL 避免软件渲染阻塞点击计时 */
      await page.evaluateOnNewDocument(() => {
        const orig = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type) {
          if (/^(webgl|webgl2|experimental-webgl)$/i.test(String(type))) return null;
          return orig.apply(this, arguments);
        };
      });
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

    /* 3. 网页版：减弱动态偏好走静态展示并快速收尾 */
    {
      const page = await browser.newPage();
      watch(page, 'web-reduced');
      await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
      await forceVisibleSplash(page);
      await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
      await page.goto(INDEX_URL, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => {
        const el = document.getElementById('mcu-splash');
        return !!(el && el.classList.contains('no-webgl'));
      }, { timeout: 3000 });
      const reduced = await page.evaluate(() => {
        const ui = document.querySelector('.mcu-splash-ui');
        return {
          active: !!(window.MCUSplash && window.MCUSplash.active),
          anim: ui ? getComputedStyle(ui).animationName : '',
          opacity: ui ? getComputedStyle(ui).opacity : '',
          noWebgl: document.getElementById('mcu-splash').classList.contains('no-webgl')
        };
      });
      assert.ok(reduced.active, '减弱动态下仍应有启动画面');
      assert.ok(reduced.noWebgl, '减弱动态下不应创建 WebGL，直接使用静态徽标回退');
      assert.strictEqual(reduced.anim, 'none', '减弱动态下标题层不应播放入场动画');
      assert.strictEqual(reduced.opacity, '1', '减弱动态下标题层应直接可见');
      const t0 = Date.now();
      await waitSplashHidden(page, 2500);
      const cost = Date.now() - t0;
      assert.ok(cost < 1800, '减弱动态应更快结束，实际 ' + cost + 'ms');
      pass('网页版：prefers-reduced-motion 静态展示并快速收尾（' + cost + 'ms）');
      await page.close();
    }

    /* 4. 网页版：WebGL 不可用时回退到静态徽标，仍能正常进入主界面 */
    {
      const page = await browser.newPage();
      watch(page, 'web-fallback');
      await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
      await forceVisibleSplash(page);
      await page.evaluateOnNewDocument(() => {
        const orig = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type) {
          if (/^(webgl|webgl2|experimental-webgl)$/i.test(String(type))) return null;
          return orig.apply(this, arguments);
        };
      });
      await page.goto(INDEX_URL, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => {
        const el = document.getElementById('mcu-splash');
        return el && el.classList.contains('no-webgl');
      }, { timeout: 3000 });
      const fallback = await page.evaluate(() => {
        const fb = document.querySelector('.mcu-splash-fallback svg');
        return !!fb && getComputedStyle(document.querySelector('.mcu-splash-canvas')).display === 'none';
      });
      assert.ok(fallback, '无 WebGL 时应隐藏画布并显示静态徽标');
      await waitSplashHidden(page, 5000);
      pass('网页版：无 WebGL 自动回退静态徽标，不阻塞启动');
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
          ver: (document.getElementById('mcu-splash-ver') || {}).textContent || '',
          desktop: !!(window.c51Desktop && window.c51Desktop.isDesktop)
        };
      });
      assert.ok(start.exists && start.visible && start.active,
        'Electron 中重载后应显示启动画面：' + JSON.stringify(start));
      assert.strictEqual(start.ver, VERSION);
      assert.ok(start.desktop, '应保持桌面版标记');
      await page.waitForFunction(() => {
        const el = document.getElementById('mcu-splash');
        const api = window.MCUSplash;
        const pct = parseInt((document.getElementById('mcu-splash-pct') || {}).textContent || '0', 10);
        return !!(el && !el.hidden && api && api.active && pct >= 70);
      }, { timeout: 9000 });
      await wait(60);
      await page.screenshot({ path: SHOT_DESKTOP });
      await waitSplashHidden(page, 7000);
      assert.ok(await isOverlayGoneAt(page, '#dt-menu-btn'), '桌面版淡出后标题栏按钮应可直接点中');
      await page.click('#dt-menu-btn');
      await page.waitForSelector('#desktop-menu:not([hidden])');
      assert.strictEqual(await page.evaluate(() => window.c51Desktop.getAppInfo().then(i => i.version)), VERSION);
      pass('桌面版：Electron 启动画面出现、版本正确、淡出后菜单可操作');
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
