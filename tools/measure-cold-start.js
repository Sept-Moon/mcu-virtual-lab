/* 桌面冷启动基线测量：dev 模式 Electron 从拉起进程到首帧可见 / 可交互的耗时。
   只测量，不打包、不安装；每轮使用独立空 userData 目录，避免单实例锁和缓存干扰。
   用法：node tools/measure-cold-start.js [轮次]
   输出：控制台原始数据 + 写入 docs/desktop-cold-start-2.3.45.md（由本脚本生成）。 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawn, spawnSync } = require('child_process');
const ELECTRON = require('electron');
const ELECTRON_VERSION = require('electron/package.json').version;
const puppeteer = require('puppeteer');

const ROOT = path.join(__dirname, '..');
const ROUNDS = Number(process.argv[2]) || 5;
const PORT_BASE = 9400;

function getJson(url) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, res => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', c => { body += c; });
      res.on('end', () => res.statusCode === 200 ? resolve(JSON.parse(body)) : reject(new Error('HTTP ' + res.statusCode)));
    });
    req.on('error', reject);
    req.setTimeout(1500, () => req.destroy(new Error('timeout')));
  });
}

async function waitEndpoint(url, timeout) {
  const deadline = Date.now() + timeout;
  let last;
  while (Date.now() < deadline) {
    try { await getJson(url); return; }
    catch (e) { last = e; await new Promise(r => setTimeout(r, 150)); }
  }
  throw last || new Error('调试端口超时');
}

async function oneRound(round) {
  const port = PORT_BASE + round;
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'c51lab-cold-'));
  const t0 = Date.now();
  let child;
  let stderr = '';
  try {
    child = spawn(ELECTRON, [ROOT], {
      cwd: ROOT,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: Object.assign({}, process.env, {
        C51_DEBUG_PORT: String(port),
        C51_USER_DATA_DIR: userDataDir
      })
    });
    child.stderr.on('data', c => { stderr += c.toString(); if (stderr.length > 4000) stderr = stderr.slice(-4000); });

    await waitEndpoint(`http://127.0.0.1:${port}/json/version`, 30000);
    const t1 = Date.now();

    const browser = await puppeteer.connect({ browserURL: `http://127.0.0.1:${port}`, defaultViewport: null });
    let page = null;
    const deadline = Date.now() + 15000;
    while (Date.now() < deadline) {
      const pages = await browser.pages();
      page = pages.find(p => /\/index\.html(?:\?|#|$)/.test(p.url())) || pages[0];
      if (page) break;
      await new Promise(r => setTimeout(r, 120));
    }
    if (!page) throw new Error('未找到应用页面');
    await page.waitForSelector('#dt-menu-btn', { visible: true, timeout: 15000 });
    const t2 = Date.now();

    await browser.disconnect();
    return {
      round: round + 1,
      endpointReadyMs: t1 - t0,
      firstFrameMs: t2 - t0,
      pageReadyMs: t2 - t1
    };
  } finally {
    if (child) {
      try { child.kill(); } catch (e) { /* ignore */ }
      await new Promise(resolve => {
        if (child.exitCode !== null) return resolve();
        let done = false;
        const finish = () => { if (!done) { done = true; resolve(); } };
        child.once('exit', finish);
        setTimeout(() => {
          try { spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true }); } catch (e) { /* ignore */ }
          finish();
        }, 1200);
      });
    }
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch (e) { /* Windows 可能仍占用 */ }
  }
}

function stats(nums) {
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
  return { min: sorted[0], median: Math.round(median * 10) / 10, mean: Math.round(mean * 10) / 10, max: sorted[sorted.length - 1] };
}

(async () => {
  const rows = [];
  for (let i = 0; i < ROUNDS; i += 1) {
    const row = await oneRound(i);
    rows.push(row);
    console.log(`第 ${row.round} 轮：进程就绪 ${row.endpointReadyMs} ms，首帧可见 ${row.firstFrameMs} ms，页面段 ${row.pageReadyMs} ms`);
  }
  const sEndpoint = stats(rows.map(r => r.endpointReadyMs));
  const sFrame = stats(rows.map(r => r.firstFrameMs));

  const cpu = os.cpus()[0] || {};
  const env = {
    platform: os.platform() + ' ' + os.release(),
    arch: os.arch(),
    cpu: cpu.model || '未知',
    electron: ELECTRON_VERSION,
    node: process.version,
    chrome: process.versions.chrome || '未知'
  };

  const report = [
    '# 桌面冷启动基线（2.3.45 分支 feat/ide-snapshot-nav）',
    '',
    '## 测量环境',
    '',
    `- 操作系统：${env.platform}`,
    `- 架构：${env.arch}`,
    `- CPU：${env.cpu}`,
    `- Electron：${env.electron}（Chromium ${env.chrome}）`,
    `- Node：${env.node}`,
    `- 测量方式：dev 模式直接 electron . 拉起；每轮独立空 userData 目录，不打包、不安装；同一台机器上连续跑 ${ROUNDS} 轮。`,
    '',
    '## 指标定义',
    '',
    '- **进程就绪（endpointReadyMs）**：从 `spawn` 到 Electron 远程调试端口 `/json/version` 可访问。只代表主进程与调试通道起来，不等于窗口已经画出。',
    '- **首帧可见（firstFrameMs）**：从 `spawn` 到页面内 `#dt-menu-btn` 可见（puppeteer `waitForSelector`）。作为窗口首帧 / 基本可交互的代理指标，不等于全部业务加载完成。',
    '- **页面段（pageReadyMs）**：调试端口就绪到首帧可见之间的耗时，主要是渲染进程加载与首帧绘制。',
    '',
    '## 原始数据',
    '',
    '| 轮次 | 进程就绪 ms | 首帧可见 ms | 页面段 ms |',
    '| --- | ---: | ---: | ---: |',
    ...rows.map(r => `| ${r.round} | ${r.endpointReadyMs} | ${r.firstFrameMs} | ${r.pageReadyMs} |`),
    '',
    '## 汇总',
    '',
    `| 指标 | 最小 | 中位数 | 均值 | 最大 |`,
    `| --- | ---: | ---: | ---: | ---: |`,
    `| 进程就绪 ms | ${sEndpoint.min} | ${sEndpoint.median} | ${sEndpoint.mean} | ${sEndpoint.max} |`,
    `| 首帧可见 ms | ${sFrame.min} | ${sFrame.median} | ${sFrame.mean} | ${sFrame.max} |`,
    '',
    '## 口径与局限',
    '',
    '- 这是**开发模式源码启动**的基线，不是打包安装包后的冷启动；打包后的体积、压缩与启动链路不同，数字不能直接外推到正式版。',
    '- 每轮 userData 都是新建空目录，未模拟用户日常使用积累的缓存 / 历史工程；磁盘缓存、杀毒软件扫描、后台进程都会影响单次结果，中位数比均值更稳。',
    '- 首帧代理指标依赖页面按钮渲染；若首帧骨架屏先出现、按钮后出现，该值偏保守。',
    '- 本环境测量时未做打包与安装，符合“只测基线”的要求。',
    ''
  ].join('\n');

  const reportPath = path.join(ROOT, 'docs', 'desktop-cold-start-2.3.45.md');
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  fs.writeFileSync(reportPath, report, 'utf8');
  console.log(`\n报告已写入：${reportPath}`);
  console.log(`首帧可见中位数 ${sFrame.median} ms，均值 ${sFrame.mean} ms；进程就绪中位数 ${sEndpoint.median} ms，均值 ${sEndpoint.mean} ms`);
})().catch(e => { console.error('冷启动测量失败：', e); process.exit(1); });
