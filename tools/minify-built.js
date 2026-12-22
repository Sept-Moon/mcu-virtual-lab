#!/usr/bin/env node
/* 发布构建压缩：把构建产物里的内联 <style> / <script> 用 esbuild 压小。
   页面仍是单文件离线 HTML；不改变 HTML 结构、文本和脚本之间的全局名字。
   用法：node tools/minify-built.js index.html [hardware.html ...]
   环境变量 MCU_BUILD_NO_MINIFY=1 可跳过（调试源码时用）。 */
'use strict';
const fs = require('fs');
const path = require('path');

if (process.env.MCU_BUILD_NO_MINIFY === '1') {
  console.log('MCU_BUILD_NO_MINIFY=1，跳过内联脚本/样式压缩');
  process.exit(0);
}
let esbuild;
try {
  esbuild = require('esbuild');
} catch (err) {
  console.log('未找到 esbuild，跳过构建压缩（npm ci 后可用）');
  process.exit(0);
}

const files = process.argv.slice(2);
if (!files.length) {
  console.error('用法：node tools/minify-built.js <html...>');
  process.exit(1);
}

for (const file of files) {
  const abs = path.resolve(file);
  let html = fs.readFileSync(abs, 'utf8');
  const before = Buffer.byteLength(html, 'utf8');
  let styleCount = 0;
  let scriptCount = 0;

  html = html.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, (whole, open, body, close) => {
    if (!body.trim()) return whole;
    const out = esbuild.transformSync(body, {
      loader: 'css',
      minify: true,
      target: 'chrome120',
      legalComments: 'inline'
    });
    styleCount += 1;
    return open + out.code.trim() + close;
  });

  html = html.replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script>)/gi, (whole, open, body, close) => {
    if (!body.trim()) return whole;
    const out = esbuild.transformSync(body, {
      loader: 'js',
      minify: true,
      target: 'es2020',
      legalComments: 'inline'
    });
    scriptCount += 1;
    return open + out.code.trim() + close;
  });

  fs.writeFileSync(abs, html, 'utf8');
  const after = Buffer.byteLength(html, 'utf8');
  console.log('压缩 ' + path.basename(abs) + '：' + (before / 1024).toFixed(1) + ' KB -> '
    + (after / 1024).toFixed(1) + ' KB（' + styleCount + ' 段样式 / ' + scriptCount + ' 段脚本，省 '
    + Math.round((1 - after / before) * 100) + '%）');
}