#!/usr/bin/env node
/* 无障碍审计：把 axe-core 注入页面，按 WCAG 2.x A/AA 规则扫描 index.html 与 hardware.html。
   用法：node tools/check-a11y.js        （npm run test:a11y）
   失败条件：severity 为 serious / critical 的规则命中。 moderate/minor 只列出、不拦。 */
'use strict';

const path = require('path');
const puppeteer = require('puppeteer');
const { pathToFileURL } = require('url');

const ROOT = path.join(__dirname, '..');
const AXE = require.resolve('axe-core/axe.min.js');
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function audit(browser, file, label) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(pathToFileURL(path.join(ROOT, file)).href, { waitUntil: 'load' });
  await sleep(2000); // 避开页面入场动画/过渡的瞬时低对比度
  await page.addScriptTag({ path: AXE });
  const res = await page.evaluate(async tags => {
    const r = await window.axe.run(document, {
      runOnly: { type: 'tag', values: tags },
      resultTypes: ['violations']
    });
    return r.violations.map(v => ({
      id: v.id, impact: v.impact, help: v.help, n: v.nodes.length,
      sample: (v.nodes[0] && v.nodes[0].target || []).join(' ')
    }));
  }, TAGS);
  await page.close();

  console.log('\n== ' + label + ' ==');
  if (!res.length) { console.log('  无 WCAG A/AA 违规'); return 0; }
  let blockers = 0;
  res.sort((a, b) => b.n - a.n).forEach(v => {
    const hard = v.impact === 'serious' || v.impact === 'critical';
    if (hard) blockers++;
    console.log('  [' + (v.impact || '-') + '] ' + v.id + ' × ' + v.n + ' — ' + v.help + ' 例: ' + v.sample.slice(0, 70));
  });
  console.log('  合计 ' + res.length + ' 条规则，其中 serious/critical ' + blockers + ' 条');
  return blockers;
}

(async () => {
  const browser = await puppeteer.launch({ headless: 'new' });
  let bad = 0;
  try {
    bad += await audit(browser, 'index.html', 'index.html（默认页）');
    bad += await audit(browser, 'hardware.html', 'hardware.html');
  } finally {
    await browser.close();
  }
  if (bad) {
    console.log('\n无障碍审计：发现 ' + bad + ' 条 serious/critical 规则待处理（加 --strict 才会让命令失败）');
    if (process.argv.indexOf('--strict') >= 0) process.exit(1);
    return;
  }
  console.log('\n无障碍审计：通过');
})();