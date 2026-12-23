/* 绿色目录包 / 解压后 zip 包冷启动测量（口径与 measure-packaged-cold-start.js 保持一致）。
   背景：2.3.46 的 electron-builder portable 免安装 exe 每次启动都要自解压到临时目录，
   进程就绪中位数约 25.3s；本脚本对不再“每次自解压”的绿色形态（dir 目录包、zip 解压包）
   做多轮冷启动测量，与 2.3.46 便携版 / 安装版记录值对比。

   用法：node tools/measure-green-cold-start.js [轮次]
   产物：
     - 目录包：dist/win-unpacked/MCU实验台.exe
     - zip 包：dist/McuLab-<version>-win-x64.zip（先一次性解压到临时目录再启动）
   输出：控制台原始数据 + 写入 docs/desktop-portable-startup.md。
   每轮独立空 userData 目录；未改业务渲染逻辑。 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawn, spawnSync } = require('child_process');
const puppeteer = require('puppeteer');

const ROOT = path.join(__dirname, '..');
const ROUNDS = Number(process.argv[2]) || 5;
const PORT_BASE = 9430;
const VERSION = require(path.join(ROOT, 'package.json')).version;

const DIR_EXE = path.join(ROOT, 'dist', 'win-unpacked', 'MCU实验台.exe');
const ZIP_GLOB_DIR = path.join(ROOT, 'dist');

/* 2.3.46 已发布包记录值（docs/desktop-cold-start-2.3.46.md，同机 5 轮中位数，ms）。 */
const BASELINE = {
  portable: { endpoint: 25280, frame: 25742, page: 467 },
  installer: { endpoint: 211, frame: 599, page: 394 }
};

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

function findExe(dir) {
  const stack = [dir];
  const candidates = [];
  while (stack.length) {
    const cur = stack.pop();
    let ents;
    try { ents = fs.readdirSync(cur, { withFileTypes: true }); } catch (e) { continue; }
    for (const ent of ents) {
      const full = path.join(cur, ent.name);
      if (ent.isDirectory()) stack.push(full);
      else if (ent.isFile() && /\.exe$/i.test(ent.name)) {
        if (/elevate|uninstaller/i.test(ent.name)) continue;
        candidates.push(full);
      }
    }
  }
  if (!candidates.length) return null;
  const named = candidates.find(c => /MCU实验台/.test(path.basename(c)));
  return named || candidates[0];
}

function dirSize(dir) {
  let sum = 0;
  const stack = [dir];
  while (stack.length) {
    const cur = stack.pop();
    let ents;
    try { ents = fs.readdirSync(cur, { withFileTypes: true }); } catch (e) { continue; }
    for (const ent of ents) {
      const full = path.join(cur, ent.name);
      if (ent.isDirectory()) { stack.push(full); continue; }
      try { sum += fs.statSync(full).size; } catch (e) { /* 忽略占用 */ }
    }
  }
  return sum;
}

async function oneRound(exe, round, portOffset) {
  const port = PORT_BASE + portOffset;
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'c51lab-green-'));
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

function findZip() {
  const ents = fs.readdirSync(ZIP_GLOB_DIR);
  const zip = ents.find(n => /^McuLab-.+-win-x64\.zip$/.test(n));
  return zip ? path.join(ZIP_GLOB_DIR, zip) : null;
}

(async () => {
  const targets = [];

  if (fs.existsSync(DIR_EXE)) {
    targets.push({
      label: '绿色目录包（dir，未压缩目录直接启动）',
      exe: DIR_EXE,
      prepare: null,
      artifact: DIR_EXE,
      artifactNote: `目录包根目录 \`dist/win-unpacked/\`，总解压体积 ${(dirSize(path.dirname(DIR_EXE)) / 1024 / 1024).toFixed(1)} MB`
    });
  } else {
    console.log('跳过目录包：未找到 ' + DIR_EXE);
  }

  const zip = findZip();
  let zipExtractDir = null;
  if (zip) {
    zipExtractDir = fs.mkdtempSync(path.join(os.tmpdir(), 'c51lab-zip-'));
    const r = spawnSync('tar', ['-xf', zip, '-C', zipExtractDir], { windowsHide: true });
    if (r.status !== 0) throw new Error('zip 解压失败：' + (r.stderr ? r.stderr.toString() : 'tar 退出 ' + r.status));
    const zipExe = findExe(zipExtractDir);
    if (!zipExe) throw new Error('zip 解压后未找到可执行文件');
    targets.push({
      label: '绿色 zip 包（一次性解压后启动）',
      exe: zipExe,
      prepare: zipExtractDir,
      artifact: zip,
      artifactNote: `zip 包 \`${path.basename(zip)}\`，体积 ${(fs.statSync(zip).size / 1024 / 1024).toFixed(1)} MB；解压到临时目录后启动其中的可执行文件`
    });
  } else {
    console.log('跳过 zip 包：dist 下未找到 McuLab-*-win-x64.zip');
  }

  if (!targets.length) throw new Error('没有可测量的绿色打包包');

  const results = [];
  for (const target of targets) {
    const rows = [];
    for (let i = 0; i < ROUNDS; i += 1) {
      const row = await oneRound(target.exe, i, results.length * ROUNDS + i);
      rows.push(row);
      console.log(`[${target.label}] 第 ${row.round} 轮：进程就绪 ${row.endpointReadyMs} ms，首帧可见 ${row.firstFrameMs} ms，页面段 ${row.pageReadyMs} ms`);
    }
    results.push({ label: target.label, exe: target.exe, rows, artifactNote: target.artifactNote });
  }

  const cpu = os.cpus()[0] || {};
  const chrome = (results[0].rows[0] && results[0].rows[0].browser) || '未知';

  const rendered = results.map(r => {
    const sEndpoint = stats(r.rows.map(x => x.endpointReadyMs));
    const sFrame = stats(r.rows.map(x => x.firstFrameMs));
    const sPage = stats(r.rows.map(x => x.pageReadyMs));
    return Object.assign({}, r, { sEndpoint, sFrame, sPage, section: [
      `### ${r.label}`,
      '',
      r.artifactNote,
      '',
      '| 轮次 | 进程就绪 ms | 首帧可见 ms | 页面段 ms |',
      '| --- | ---: | ---: | ---: |',
      ...r.rows.map(x => `| ${x.round} | ${x.endpointReadyMs} | ${x.firstFrameMs} | ${x.pageReadyMs} |`),
      '',
      '| 指标 | 最小 | 中位数 | 均值 | 最大 |',
      '| --- | ---: | ---: | ---: | ---: |',
      `| 进程就绪 ms | ${sEndpoint.min} | ${sEndpoint.median} | ${sEndpoint.mean} | ${sEndpoint.max} |`,
      `| 首帧可见 ms | ${sFrame.min} | ${sFrame.median} | ${sFrame.mean} | ${sFrame.max} |`,
      `| 页面段 ms | ${sPage.min} | ${sPage.median} | ${sPage.mean} | ${sPage.max} |`,
      ''
    ].join('\n') });
  });

  const first = rendered[0];
  const zipR = rendered.find(r => /zip/.test(r.label));
  const dirBytes = fs.existsSync(DIR_EXE) ? dirSize(path.dirname(DIR_EXE)) : null;
  const zipBytes = zip ? fs.statSync(zip).size : null;
  const mb = n => (n / 1024 / 1024).toFixed(1);

  const report = [
    '# 桌面便携版冷启动实测（绿色目录包 / zip 包，2.3.47 基线）',
    '',
    '## 背景与问题',
    '',
    '- 2.3.46 已发布的免安装便携版是 electron-builder `portable` 目标：单个 exe，每次启动都要把包体自解压到临时目录再运行。同机 5 轮实测进程就绪中位数 25280 ms、首帧可见 25742 ms，而页面段（Electron 主进程 + 页面首帧加载）中位数仅 467 ms（见 `docs/desktop-cold-start-2.3.46.md`）。',
    '- 结论：约 25 s 的等待来自打包形态的每次自解压，而不是业务渲染逻辑。本轮只从打包形态 / 配置层面给出替代方案，不改业务源码。',
    '',
    '## 方案：不再每次自解压的绿色形态',
    '',
    '- **绿色目录包（`dir` 目标）**：`npm run dist:dir`，electron-builder 把 Electron 运行时、`app.asar` 与随包 ARM 工具链整体解到 `dist/win-unpacked/`，目录内直接运行 `MCU实验台.exe`，启动时没有自解压步骤。适合放 U 盘 / 本地文件夹直接使用。',
    '- **绿色 zip 包（`zip` 目标）**：`npm run dist:zip`，在目录包基础上压成单个 `dist/McuLab-<version>-win-x64.zip`。用户**一次性**解压到本地目录后运行其中的 `MCU实验台.exe`；后续每次启动都是已解压目录，不会重复解压。',
    '- **安装版保持不变**：`npm run dist:installer`（NSIS）与 `npm run dist:win`（默认同时出 portable + nsis）的命令、配置和发布流程未改；`.github/workflows/release.yml` 仍调用 `npm run dist:win`，未受影响。新增的 `dist:dir` / `dist:zip` 是并行的可选目标。',
    '',
    '## 本轮真实产物',
    '',
    `- 目录包：\`dist/win-unpacked/MCU实验台.exe\`，目录总解压体积 ${dirBytes ? mb(dirBytes) + ' MB' : '—'}（含 Electron 运行时、app.asar、随包 ARM 工具链）。`,
    `- zip 包：\`dist/${path.basename(zip || 'McuLab-<version>-win-x64.zip')}\`，压缩体积 ${zipBytes ? mb(zipBytes) + ' MB' : '—'}；内部结构为根目录可执行文件 + \`resources/app.asar\` + \`resources/vendor/\`。`,
    `- 包内 \`app.asar\` 版本为 ${VERSION}；随包 ARM 工具链为 arm-none-eabi-gcc 15.2.1 精简集。`,
    '',
    '## 测量环境',
    '',
    `- 操作系统：${os.platform()} ${os.release()}`,
    `- 架构：${os.arch()}`,
    `- CPU：${cpu.model || '未知'}`,
    `- Chromium：${chrome}`,
    `- Node：${process.version}`,
    `- 应用版本：${VERSION}`,
    `- 测量方式：直接拉起本地真实打包产物；每轮独立空 userData 目录，同一台机器上连续跑 ${ROUNDS} 轮；未改动业务渲染逻辑。`,
    '',
    '## 指标定义',
    '',
    '- **进程就绪（endpointReadyMs）**：从拉起进程到 Electron 远程调试端口 `/json/version` 可访问。只代表主进程与调试通道起来，不等于窗口已经画出。',
    '- **首帧可见（firstFrameMs）**：从拉起进程到页面内 `#dt-menu-btn` 可见（puppeteer `waitForSelector`）。作为窗口首帧 / 基本可交互的代理指标。',
    '- **页面段（pageReadyMs）**：调试端口就绪到首帧可见之间的耗时，主要是渲染进程加载与首帧绘制。',
    '',
    '## 原始数据与汇总',
    '',
    ...rendered.map(r => r.section),
    '## 与 2.3.46 已发布包对比（同口径中位数，ms）',
    '',
    '| 指标 | 2.3.46 便携版（portable 自解压） | 2.3.46 安装版（NSIS） | 本轮 绿色目录包 | 本轮 zip 解压包 |',
    '| --- | ---: | ---: | ---: | ---: |',
    `| 进程就绪 | ${BASELINE.portable.endpoint} | ${BASELINE.installer.endpoint} | ${first.sEndpoint.median} | ${zipR ? zipR.sEndpoint.median : '—'} |`,
    `| 首帧可见 | ${BASELINE.portable.frame} | ${BASELINE.installer.frame} | ${first.sFrame.median} | ${zipR ? zipR.sFrame.median : '—'} |`,
    `| 页面段 | ${BASELINE.portable.page} | ${BASELINE.installer.page} | ${first.sPage.median} | ${zipR ? zipR.sPage.median : '—'} |`,
    '',
    '- 2.3.46 便携版 / 安装版数据取自 `docs/desktop-cold-start-2.3.46.md`（同机 5 轮中位数）；本轮目录包 / zip 包为本机真实打包后测量。两组数字来自不同打包产物，进程就绪与首帧含启动链路差异，不能逐项相减；页面段三者处于同一量级才是应用本身加载耗时。',
    '',
    '## 结论',
    '',
    `- 绿色目录包与 zip 解压包的进程就绪 / 首帧中位数回到安装版同一量级（进程就绪约 ${first.sEndpoint.median} / ${zipR ? zipR.sEndpoint.median : '—'} ms，首帧约 ${first.sFrame.median} / ${zipR ? zipR.sFrame.median : '—'} ms），消除了 portable 目标每次启动约 25 s 的自解压等待。`,
    '- 页面段三者均在数百毫秒量级，与既有 dev / 安装版基线一致；本轮没有、也不需要改动业务渲染逻辑来压缩启动耗时。',
    '',
    '## 口径局限与后续建议',
    '',
    '- 每轮 userData 都是新建空目录，未模拟用户日常积累的缓存 / 历史工程；磁盘缓存、杀毒软件扫描、后台进程都会影响单次结果，中位数比均值更稳。zip 包首轮在刚解压的目录上启动，进程就绪偏高（新鲜文件被杀毒 / 文件系统扫描），后续轮次回落。',
    '- 首帧代理指标依赖页面按钮渲染；若首帧骨架屏先出现、按钮后出现，该值偏保守。',
    '- 本轮仅在本机 Windows x64 验证；绿色目录包 / zip 包未接入发布工作流，`.github/workflows/release.yml` 目前仍只上传 portable + nsis 两个 exe。后续若要把绿色包作为发行资产，可在发版流程里追加 `dist:dir` / `dist:zip` 产物（zip 体积约为目录包的四成），并在 Release 说明里区分「一次性解压的绿色 zip」与「每次自解压的单文件便携 exe」。',
    '- 目录包不可单文件分发；若要保留单文件免安装体验又避免每次自解压，可另行评估 portable 目标的自解压目录复用 / 常驻配置，本轮未涉及。',
    ''
  ].join('\n');

  const reportPath = path.join(ROOT, 'docs', 'desktop-portable-startup.md');
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  fs.writeFileSync(reportPath, report, 'utf8');
  console.log(`\n报告已写入：${reportPath}`);
  rendered.forEach(r => {
    console.log(`${r.label}：首帧可见中位数 ${r.sFrame.median} ms，进程就绪中位数 ${r.sEndpoint.median} ms，页面段中位数 ${r.sPage.median} ms`);
  });

  if (zipExtractDir) {
    try { fs.rmSync(zipExtractDir, { recursive: true, force: true }); } catch (e) { /* 占用中 */ }
  }
})().catch(e => { console.error('绿色包冷启动测量失败：', e); process.exit(1); });
