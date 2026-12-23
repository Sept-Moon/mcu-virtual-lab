/* 展示文档图片引用检查：扫描 README.md / README.en.md 与 docs 目录下全部 .md 文件里的
 * Markdown 图片和 <img src="...">，确认仓库内相对路径真实存在、图片不是空白文件；
 * 并核对中英文 README 引用的截图集合一致，避免一侧漏图。
 * 纯 Node 实现，不依赖浏览器，CI 里几秒钟跑完。
 * 用法：node tools/check-docs-images.js
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const MD_FILES = ['README.md', 'README.en.md'];
const DOCS_DIR = path.join(ROOT, 'docs');

/* 截图最小字节数：低于该值视为空图/损坏图（正常面板截图为几十 KB 量级） */
const MIN_IMAGE_BYTES = 256;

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
const small = [];
const seen = new Set();
const refsByFile = {};

function check(file) {
  const text = fs.readFileSync(file, 'utf8');
  const relFile = path.relative(ROOT, file).replace(/\\/g, '/');
  const refs = [];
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
    refs.push(clean);
    if (!fs.existsSync(resolved)) {
      missing.push({ file: relFile, ref: clean });
    } else {
      const size = fs.statSync(resolved).size;
      if (size < MIN_IMAGE_BYTES) small.push({ file: relFile, ref: clean, size });
    }
  }
  refsByFile[relFile] = refs;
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

/* 双语 README 截图集合一致性 */
const zh = new Set(refsByFile['README.md'] || []);
const en = new Set(refsByFile['README.en.md'] || []);
const onlyZh = [...zh].filter(r => !en.has(r));
const onlyEn = [...en].filter(r => !zh.has(r));

const failures = [];
if (missing.length) failures.push({ kind: '断图', items: missing });
if (small.length) failures.push({ kind: '空图/损坏图', items: small });
if (onlyZh.length) failures.push({ kind: '英文 README 漏图', items: onlyZh.map(ref => ({ file: 'README.en.md', ref })) });
if (onlyEn.length) failures.push({ kind: '中文 README 漏图', items: onlyEn.map(ref => ({ file: 'README.md', ref })) });

if (failures.length === 0) {
  console.log('图片引用检查：README 与 docs 内全部图片路径存在、非空，中英文 README 截图一致');
  process.exit(0);
}

for (const group of failures) {
  console.log('图片引用检查：' + group.kind + ' ' + group.items.length + ' 处');
  for (const item of group.items) {
    const sizeNote = item.size != null ? '（' + item.size + ' B）' : '';
    console.log('  FAIL  ' + item.file + '  ->  ' + item.ref + sizeNote);
  }
}
process.exit(1);
