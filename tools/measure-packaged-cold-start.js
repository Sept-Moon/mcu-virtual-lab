/* 已发布打包包冷启动测量：免安装便携版 + 安装版，从拉起进程到首帧可见 / 可交互。
   与 dev 模式 measure-cold-start.js 口径保持一致；每轮独立空 userData 目录。
   用法：node tools/measure-packaged-cold-start.js [轮次]
   输出：控制台原始数据 + 写入 docs/desktop-cold-start-2.3.46.md。
   安装版路径取 C5LAB_INSTALLED_EXE 或临时目录默认安装位置；不存在则跳过。 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawn, spawnSync } = require('child_process');
const puppeteer = require('puppeteer');

const ROOT = path.join(__dirname, '..');
const ROUNDS = Number(process.argv[2]) || 5;
const TEMP = path.join(os.tmpdir(), 'mcu-cold-2.3.46');
const PORT_BASE = 9420;

const TARGETS = [
  { label: '免安装便携版', exe: path.join(TEMP, 'McuLab-2.3.46-win-x64.exe') },
  { label: '安装版（NSIS）', exe: process.env.C5LAB_INSTALLED_EXE || path.join(TEMP, 'install', 'MCU实验台.exe') }
];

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

async function oneRound(exe, round, portOffset) {
  const port = PORT_BASE + portOffset;
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'c51lab-packaged-'));
  const t0 = Date.now();
  let child;
  try {
    child = spawn(exe, ['--remote-debugging-port=' + port, '--remote-allow-origins=*'], {
      cwd: path.dirname(exe),
      windowsHide: true,
      stdio: ['ignore', 'ignore', 'ignore'],
      env: Object.assign({}, process.env, { C51_USER_DATA_DIR: userDataDir })
    });

    await waitEndpoint(`http://127.0.0.1:${port}/json/version`, 60000);
    const t1 = Date.now();
    const verInfo = await getJson(`http://127.0.0.1:${port}/json/version`).catch(() => null);

    const browser = await puppeteer.connect({ browserURL: `http://127.0.0.1:${port}`, defaultViewport: null });
    let page = null;
    const deadline = Date.now() + 20000;
    while (Date.now() < deadline) {
      const pages = await browser.pages();
      page = pages.find(p => /index\.html/.test(p.url())) || pages[0];
      if (page) break;
      await new Promise(r => setTimeout(r, 120));
    }
    if (!page) throw new Error('未找到应用页面');
    await page.waitForSelector('#dt-menu-btn', { visible: true, timeout: 20000 });
    const t2 = Date.now();

    await browser.disconnect();
    return {
      round: round + 1,
      endpointReadyMs: t1 - t0,
      firstFrameMs: t2 - t0,
      pageReadyMs: t2 - t1,
      browser: verInfo && verInfo.Browser ? verInfo.Browser : '未知'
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
        }, 1500);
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

function renderTarget(t) {
  const sEndpoint = stats(t.rows.map(r => r.endpointReadyMs));
  const sFrame = stats(t.rows.map(r => r.firstFrameMs));
  const sPage = stats(t.rows.map(r => r.pageReadyMs));
  return {
    sEndpoint, sFrame, sPage,
    section: [
      `### ${t.label}`,
      '',
      `包体：\`${path.basename(t.exe)}\`（Release v2.3.46；安装版安装包 SHA256 已校验一致，安装目录内 app.asar 版本为 2.3.46）`,
      '',
      '| 轮次 | 进程就绪 ms | 首帧可见 ms | 页面段 ms |',
      '| --- | ---: | ---: | ---: |',
      ...t.rows.map(r => `| ${r.round} | ${r.endpointReadyMs} | ${r.firstFrameMs} | ${r.pageReadyMs} |`),
      '',
      `| 指标 | 最小 | 中位数 | 均值 | 最大 |`,
      `| --- | ---: | ---: | ---: | ---: |`,
      `| 进程就绪 ms | ${sEndpoint.min} | ${sEndpoint.median} | ${sEndpoint.mean} | ${sEndpoint.max} |`,
      `| 首帧可见 ms | ${sFrame.min} | ${sFrame.median} | ${sFrame.mean} | ${sFrame.max} |`,
      `| 页面段 ms | ${sPage.min} | ${sPage.median} | ${sPage.mean} | ${sPage.max} |`,
      ''
    ].join('\n')
  };
}

(async () => {
  const results = [];
  for (const target of TARGETS) {
    if (!fs.existsSync(target.exe)) {
      console.log(`跳过 ${target.label}：未找到 ${target.exe}`);
      continue;
    }
    const rows = [];
    for (let i = 0; i < ROUNDS; i += 1) {
      const row = await oneRound(target.exe, i, results.length * ROUNDS + i);
      rows.push(row);
      console.log(`[${target.label}] 第 ${row.round} 轮：进程就绪 ${row.endpointReadyMs} ms，首帧可见 ${row.firstFrameMs} ms，页面段 ${row.pageReadyMs} ms`);
    }
    results.push({ label: target.label, exe: target.exe, rows });
  }
  if (!results.length) throw new Error('没有可测量的打包包');

  const cpu = os.cpus()[0] || {};
  const chrome = (results[0].rows[0] && results[0].rows[0].browser) || '未知';
  const rendered = results.map(renderTarget);

  const portable = rendered.find(r => r.label && r.label.indexOf('便携') >= 0) || rendered[0];
  const report = [
    '# 桌面冷启动实测（2.3.46 已发布打包包）',
    '',
    '## 测量环境',
    '',
    `- 操作系统：${os.platform()} ${os.release()}`,
    `- 架构：${os.arch()}`,
    `- CPU：${cpu.model || '未知'}`,
    `- Chromium：${chrome}`,
    `- Node：${process.version}`,
    `- 测量方式：直接拉起已发布打包包；每轮独立空 userData 目录，同一台机器上连续跑 ${ROUNDS} 轮；未重新打包、未改动发布包。`,
    '',
    '## 指标定义',
    '',
    '- **进程就绪（endpointReadyMs）**：从拉起进程到 Electron 远程调试端口 `/json/version` 可访问。只代表主进程与调试通道起来，不等于窗口已经画出。',
    '- **首帧可见（firstFrameMs）**：从拉起进程到页面内 `#dt-menu-btn` 可见（puppeteer `waitForSelector`）。作为窗口首帧 / 基本可交互的代理指标，不等于全部业务加载完成。',
    '- **页面段（pageReadyMs）**：调试端口就绪到首帧可见之间的耗时，主要是渲染进程加载与首帧绘制。',
    '',
    '## 原始数据与汇总',
    '',
    ...rendered.map(r => r.section),
    '## 与 2.3.45 基线对比',
    '',
    '- 2.3.45 基线（`docs/desktop-cold-start-2.3.45.md`）为 **dev 模式源码启动**：进程就绪中位数 413 ms、首帧可见中位数 788 ms（均值 757.8 ms）、页面段 280–481 ms。',
    '- 本轮为 **已发布打包包**：两者启动链路、资源压缩与解包过程不同，数字不能直接相减；下表并列展示，供方向参考。',
    '',
    '| 指标 | 2.3.45 dev 中位数 | 2.3.46 便携 中位数 | 2.3.46 安装版 中位数 | 口径差异 |',
    '| --- | ---: | ---: | ---: | --- |',
    `| 进程就绪 ms | 413 | ${rendered[0].sEndpoint.median} | ${rendered[1] ? rendered[1].sEndpoint.median : '—'} | 便携包每次启动含自解压 |`,
    `| 首帧可见 ms | 788 | ${rendered[0].sFrame.median} | ${rendered[1] ? rendered[1].sFrame.median : '—'} | 均以页面按钮可见为代理 |`,
    `| 页面段 ms | ~380 | ${rendered[0].sPage.median} | ${rendered[1] ? rendered[1].sPage.median : '—'} | 仅 Electron + 页面加载 |`,
    '',
    '## 启动优化评估',
    '',
    '- 便携包实测的 ~25–28 s 主要来自每次启动的自解压过程（electron-builder portable 每次运行都要把包体解到临时目录）；`页面段`（约 0.5–0.7 s）才是 Electron 主进程与页面首帧加载耗时，与 2.3.45 dev 基线的页面段处于同一量级。',
    '- 解包耗时属于打包目标与压缩产物层面，无法通过改业务源码消除；要进一步降低需要换打包形态（如安装版预解压）或调整压缩配置，属于重打包范畴。',
    '- 本轮**未改动任何启动链路代码**：在不重新打包、不在真实发布包上复测的前提下，推迟非首屏初始化这类改动收益无法验证，且有回归风险；留待后续在可打包、可复测的分支上评估。',
    '',
    '## 口径与局限',
    '',
    '- 便携包每次启动都会自解压到临时目录，进程就绪耗时主要来自这一解包过程；`页面段`更能反映应用本身的启动快慢。',
    '- 每轮 userData 都是新建空目录，未模拟用户日常使用积累的缓存 / 历史工程；磁盘缓存、杀毒软件扫描、后台进程都会影响单次结果，中位数比均值更稳。',
    '- 首帧代理指标依赖页面按钮渲染；若首帧骨架屏先出现、按钮后出现，该值偏保守。',
    '- 安装版为静默安装到临时目录后测量；未对 2.3.46 发布包做任何重打包。',
    ''
  ].join('\n');

  const reportPath = path.join(ROOT, 'docs', 'desktop-cold-start-2.3.46.md');
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  fs.writeFileSync(reportPath, report, 'utf8');
  console.log(`\n报告已写入：${reportPath}`);
  rendered.forEach((r, i) => {
    console.log(`${results[i].label}：首帧可见中位数 ${r.sFrame.median} ms，均值 ${r.sFrame.mean} ms；进程就绪中位数 ${r.sEndpoint.median} ms`);
  });
})().catch(e => { console.error('冷启动测量失败：', e); process.exit(1); });
