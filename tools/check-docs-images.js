/* 展示文档图片引用检查：扫描 README.md / README.en.md 与 docs 目录下全部 .md 文件里的
 * Markdown 图片和 <img src="...">，确认仓库内相对路径真实存在，避免 README 出现断图。
 * 纯 Node 实现，不依赖浏览器，CI 里几秒钟跑完。
 * 用法：node tools/check-docs-images.js
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const MD_FILES = ['README.md', 'README.en.md'];
const DOCS_DIR = path.join(ROOT, 'docs');

const IMG_MD_RE = /!\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
const IMG_HTML_RE = /<img[^>]+src="([^"]+)"/gi;

const SKIP_PROTO = /^(https?:|mailto:|#|data:)/i;

function walk(dir, out) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.name.endsWith('.md')) out.push(full);
  }
}

const missing = [];
const seen = new Set();

function check(file) {
  const text = fs.readFileSync(file, 'utf8');
  const relFile = path.relative(ROOT, file).replace(/\\/g, '/');
  let m;

  IMG_MD_RE.lastIndex = 0;
  while ((m = IMG_MD_RE.exec(text)) !== null) collect(m[1]);

  IMG_HTML_RE.lastIndex = 0;
  while ((m = IMG_HTML_RE.exec(text)) !== null) collect(m[1]);

  function collect(ref) {
    if (SKIP_PROTO.test(ref)) return;
    const clean = ref.split('#')[0].split('?')[0];
    if (!clean) return;
    const resolved = path.resolve(path.dirname(file), clean);
    const key = relFile + ' -> ' + clean;
    if (seen.has(key)) return;
    seen.add(key);
    if (!fs.existsSync(resolved)) {
      missing.push({ file: relFile, ref: clean });
    }
  }
}

for (const f of MD_FILES) {
  const full = path.join(ROOT, f);
  if (fs.existsSync(full)) check(full);
}
if (fs.existsSync(DOCS_DIR)) {
  const docs = [];
  walk(DOCS_DIR, docs);
  for (const full of docs) check(full);
}

if (missing.length === 0) {
  console.log('图片引用检查：README 与 docs 内全部图片路径存在，无断图');
  process.exit(0);
}

console.log('图片引用检查：发现 ' + missing.length + ' 处缺失');
for (const item of missing) {
  console.log('  FAIL  ' + item.file + '  ->  ' + item.ref);
}
process.exit(1);
