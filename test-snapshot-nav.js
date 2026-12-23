/* 快照重命名 / 导入导出 / 持久化兼容，以及问题面板上下错误跳转的回归测试。
   运行：node test-snapshot-nav.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vmModule = require('vm');

const Snap = require('./src/snapshots.js');
const Nav = require('./src/prob-nav.js');

let n = 0;
function ok(cond, name) { assert.ok(cond, name); n++; console.log('  ✓ ' + name); }
function eq(actual, expected, name) { assert.strictEqual(actual, expected, name); n++; console.log('  ✓ ' + name); }

function entry(name, code) {
  return {
    name: name,
    time: '2026-12-23 10:00:00',
    data: { files: [{ path: 'main.c', content: code }] }
  };
}

/* ---------- 名称校验 ---------- */
console.log('快照名称校验');
{
  const v = Snap.validateName('  例程 A  ', ['例程 B']);
  eq(v.ok, true, '清洗后名称可用');
  eq(v.name, '例程 A', '去掉首尾空白');

  const empty = Snap.validateName('   ', []);
  eq(empty.ok, false, '空白名不通过');
  eq(empty.error, 'empty', '报错类型为 empty');

  const dup = Snap.validateName('例程 A', ['例程 A', '例程 B']);
  eq(dup.ok, false, '重名不通过');
  eq(dup.error, 'duplicate', '报错类型为 duplicate');

  const self = Snap.validateName('例程 A', ['例程 A'], '例程 A');
  eq(self.ok, true, '重命名时排除自身原名');

  const long = Snap.validateName('一'.repeat(41), []);
  eq(long.ok, false, '超长名不通过');
  eq(long.error, 'too-long', '报错类型为 too-long');

  eq(Snap.cleanName('a\tb\nc'), 'a b c', '制表/换行压成空格');
}

/* ---------- 导入解析 ---------- */
console.log('导入解析与 schema 校验');
{
  const pkg = Snap.buildExport([entry('例程 1', 'void main(){}')]);
  const res = Snap.parseImport(pkg);
  eq(res.entries.length, 1, '包装对象能解析出条目');
  eq(res.entries[0].name, '例程 1', '保留条目名称');
  eq(res.entries[0].data.files[0].content, 'void main(){}', '保留工程文件内容');
  eq(res.skipped, 0, '有效条目不计入跳过');

  const legacy = Snap.parseImport(JSON.stringify([entry('旧快照', 'P2 = 0;')]));
  eq(legacy.entries.length, 1, '旧版裸数组（历史 localStorage）可读');
  eq(legacy.entries[0].name, '旧快照', '裸数组条目名称保留');

  const badJson = Snap.parseImport('{ not json');
  eq(badJson.entries.length, 0, '损坏 JSON 不产出条目');
  eq(badJson.errors[0], 'invalid-json', '报错类型为 invalid-json');

  const badFormat = Snap.parseImport({ format: 'something-else', version: 1, snapshots: [] });
  eq(badFormat.errors[0], 'bad-format', '格式不符报 bad-format');

  const badVersion = Snap.parseImport({ format: Snap.FORMAT, version: 99, snapshots: [] });
  eq(badVersion.errors[0], 'bad-version', '版本过新报 bad-version');

  const badSchema = Snap.parseImport({ format: Snap.FORMAT, version: 1 });
  eq(badSchema.errors[0], 'bad-schema', '缺少条目字段报 bad-schema');

  const mixed = Snap.parseImport([
    entry('正常', 'a = 1;'),
    { name: '坏条目' },
    { name: '缺文件', data: {} }
  ]);
  eq(mixed.entries.length, 1, '损坏条目被跳过');
  eq(mixed.skipped, 2, '跳过计数正确');
  assert(mixed.errors.indexOf('bad-entry') >= 0, '记录 bad-entry 错误');

  const noName = Snap.parseImport([{ time: 't', data: { files: [{ path: 'main.c', content: 'x' }] } }]);
  eq(noName.entries[0].name, '快照 1', '缺名称时给默认名');
}

/* ---------- 合并去重 ---------- */
console.log('合并、去重与自动改名');
{
  const existing = [entry('例程 1', 'void main(){}'), entry('例程 2', 'P2 = 0;')];
  const same = Snap.mergeInto(existing, [entry('重复', 'void main(){}')]);
  eq(same.added, 0, '内容相同的条目不重复加入');
  eq(same.skippedDup, 1, '重复计数为 1');
  eq(same.merged.length, 2, '现有条目数量不变');

  const clash = Snap.mergeInto(existing, [entry('例程 1', 'a = 2;'), entry('新例程', 'b = 3;')]);
  eq(clash.added, 2, '两条不同内容都加入');
  eq(clash.renamed.length, 1, '同名冲突触发一次自动改名');
  eq(clash.renamed[0].to, '例程 1 2', '自动加序号改名');
  assert(clash.merged.some(e => e.name === '例程 1 2'), '改名后条目在列表中');
  assert(clash.merged.some(e => e.name === '新例程'), '不冲突条目保留原名');

  const eight = Array.from({ length: 8 }, (_, i) => entry('旧 ' + i, 'x' + i));
  const capped = Snap.mergeInto(eight, [entry('新 A', '1'), entry('新 B', '2'), entry('新 C', '3')]);
  eq(capped.merged.length, Snap.MAX_SNAPSHOTS, '超过上限时截断到 8 个');

  const kept = Snap.mergeInto(existing, []);
  eq(kept.merged.length, 2, '空导入不动现有快照');
  eq(kept.merged[0].name, '例程 1', '现有条目顺序保留');
}

/* ---------- 旧持久化数据兼容 ---------- */
console.log('旧 localStorage 数据兼容');
{
  /* 旧版直接存在 localStorage 里的裸数组条目 */
  const oldStore = [
    { name: '去年例程', time: '2025-01-01 08:00:00', data: { files: [{ path: 'main.c', content: 'P1 = 0;' }] } },
    { name: '期中作业', time: '2025-06-01 08:00:00', data: { files: [{ path: 'main.c', content: 'P2 = 1;' }] } }
  ];
  const parsed = Snap.parseImport(JSON.stringify(oldStore));
  const merged = Snap.mergeInto([], parsed.entries);
  eq(merged.merged.length, 2, '旧数据两条都读回');
  const contents = merged.merged.map(e => e.data.files[0].content);
  assert(contents.indexOf('P1 = 0;') >= 0, '旧条目文件内容不变');
  assert(contents.indexOf('P2 = 1;') >= 0, '第二条旧条目内容不变');
  const names = merged.merged.map(e => e.name);
  assert(names.indexOf('去年例程') >= 0 && names.indexOf('期中作业') >= 0, '旧条目名称不变');
}

/* ---------- 快照差异对比 ---------- */
console.log('快照差异对比');
{
  const a = {
    files: [
      { path: 'main.c', content: 'void main() {\n  P1 = 0;\n}' },
      { path: 'note.txt', content: 'hello' }
    ]
  };
  const b = {
    files: [
      { path: 'main.c', content: 'void main() {\n  P1 = 1;\n}' },
      { path: 'new.c', content: 'int x;' }
    ]
  };
  const d = Snap.diffProjects(a, b);
  eq(d.summary.added, 1, '新增文件识别');
  eq(d.summary.removed, 1, '移除文件识别');
  eq(d.summary.changed, 1, '修改文件识别');
  eq(d.summary.unchanged, 0, '无未变文件');
  const main = d.files.find(f => f.path === 'main.c');
  eq(main.status, 'changed', 'main.c 标记为修改');
  assert(main.linesAdded >= 1 && main.linesRemoved >= 1, '改动行有增有删');
  assert(main.hunks.some(h => h.type === 'add' && h.text === '  P1 = 1;'), '差异含新增行');
  assert(main.hunks.some(h => h.type === 'del' && h.text === '  P1 = 0;'), '差异含移除行');
  eq(d.files.find(f => f.path === 'new.c').status, 'added', '新文件标记新增');
  eq(d.files.find(f => f.path === 'note.txt').status, 'removed', '缺文件标记移除');

  const same = Snap.diffProjects(a, a);
  eq(same.summary.added, 0, '相同工程无新增');
  eq(same.summary.removed, 0, '相同工程无移除');
  eq(same.summary.changed, 0, '相同工程无修改');
  eq(same.summary.unchanged, 2, '相同工程全部未变');

  const toler = Snap.diffProjects(null, { files: [] });
  eq(toler.summary.totalFrom, 0, '缺数据按空工程处理');
  eq(toler.files.length, 0, '缺数据不产出文件');

  const ld = Snap.lineDiff('a\nb\nc', 'a\nx\nc');
  eq(ld.added, 1, '行差异新增一行');
  eq(ld.removed, 1, '行差异移除一行');
}

/* ---------- 恢复撤销栈：多步历史 / 容错 / 旧格式迁移 ---------- */
console.log('恢复撤销栈多步历史');
{
  const mk = (name, code) => ({ name, data: { files: [{ path: 'main.c', content: code }] } });
  const a = mk('改前 A', 'P1 = 0;');
  const b = mk('改前 B', 'P1 = 1;');
  const c = mk('改前 C', 'P1 = 2;');

  /* 单条目入参保持旧调用兼容 */
  const one = Snap.buildUndoStack(a);
  eq(one.entries.length, 1, '单条目入参落一条退路');
  eq(one.format, Snap.UNDO_FORMAT, '撤销栈格式标记正确');
  eq(one.version, Snap.UNDO_VERSION, '撤销栈版本号正确');

  /* 多条目：按时间顺序保留，栈尾为最新退路 */
  const stack = Snap.buildUndoStack([a, b, c]);
  eq(stack.entries.length, 3, '三条退路都保留');
  eq(stack.entries[0].name, '改前 A', '最旧退路在栈底');
  eq(stack.entries[2].name, '改前 C', '最新退路在栈尾');

  const parsed = Snap.parseUndoStack(JSON.stringify(stack));
  eq(parsed.entries.length, 3, '持久化记录能读回');
  eq(parsed.entries[2].data.files[0].content, 'P1 = 2;', '退路工程文件保留');

  /* 条数超限：丢最旧，保留栈尾 MAX_UNDO 条 */
  let hist = [];
  for (let i = 0; i < Snap.MAX_UNDO + 2; i++) hist = Snap.pushUndoEntry(hist, mk('工程 ' + i, 'x' + i)).entries;
  eq(hist.length, Snap.MAX_UNDO, '条数上限截断到 MAX_UNDO');
  eq(hist[0].name, '工程 2', '超限后最旧两条被丢弃');
  eq(hist[hist.length - 1].name, '工程 ' + (Snap.MAX_UNDO + 1), '栈尾保留最新退路');

  /* 坏条目推入被忽略，历史不变 */
  const before = hist.length;
  hist = Snap.pushUndoEntry(hist, { name: '坏' }).entries;
  eq(hist.length, before, '非法条目不进入历史');

  /* 总容量上限：超大工程占用容量时从最旧开始淘汰，至少保留一条 */
  const huge = mk('超大工程', 'x'.repeat(1100000));
  const big = Snap.pushUndoEntry([a, b], huge);
  ok(big.entries.length >= 1, '超限时仍至少保留一条退路');
  ok(big.dropped >= 2, '超限淘汰了旧条目');

  /* 损坏 JSON / 坏格式 / 坏版本兜底为空 */
  eq(Snap.parseUndoStack('{ bad json').entries.length, 0, '损坏 JSON 返回空栈');
  eq(Snap.parseUndoStack({ format: 'other', version: 1, entries: [] }).entries.length, 0, '格式不符返回空栈');
  eq(Snap.parseUndoStack({ format: Snap.UNDO_FORMAT, version: 99, entries: [] }).entries.length, 0, '版本过新返回空栈');

  /* 旧数据兼容：v1 单条包装、裸条目、裸数组 */
  const v1 = { format: Snap.UNDO_FORMAT, version: 1, savedAt: '...', entries: [a] };
  eq(Snap.parseUndoStack(JSON.stringify(v1)).entries.length, 1, '旧 v1 包装可读并迁移');
  eq(Snap.parseUndoStack(a).entries.length, 1, '旧版裸条目可读');
  const legacyArr = Snap.parseUndoStack([a, { name: '坏' }]);
  eq(legacyArr.entries.length, 1, '旧版裸数组丢弃坏条目');

  /* 坏条目（缺 files / 缺名）过滤 */
  const mixed = Snap.parseUndoStack({ entries: [a, { name: 'x', data: {} }, { data: { files: [] } }] });
  eq(mixed.entries.length, 1, '损坏条目被过滤');

  eq(Snap.parseUndoStack(null).entries.length, 0, '空输入返回空栈');
  eq(Snap.parseUndoStack(undefined).entries.length, 0, 'undefined 输入返回空栈');
}

/* ---------- 问题搜索：分词 / AND / 行号 ---------- */
console.log('问题搜索增强');
{
  const probs = [
    { level: 'error', file: 'main.c', line: 3, msg: 'undefinedVar is not defined' },
    { level: 'error', file: 'other.c', line: 7, msg: 'anotherMissing undeclared' },
    { level: 'warn', file: 'main.c', line: 9, msg: 'uninitialized variable x' }
  ];
  eq(Nav.tokenize('  Main.C  undefinedVar  ').join(','), 'main.c,undefinedvar', '分词转小写去空白');
  eq(Nav.tokenize('a a b').length, 2, '重复关键词去重');

  assert(Nav.matchProblem(probs[0], ['undefinedvar']), '单词命中说明');
  assert(Nav.matchProblem(probs[0], ['main.c']), '单词命中文件名');
  assert(Nav.matchProblem(probs[0], ['3']), '纯数字命中行号');
  assert(!Nav.matchProblem(probs[0], ['undefinedvar', 'other.c']), '多关键词 AND：文件名不命中');
  assert(Nav.matchProblem(probs[0], ['main.c', 'undefinedvar']), '多关键词 AND 同时命中');
  assert(!Nav.matchProblem(probs[0], ['99']), '行号不命中');

  eq(Nav.filterProblems(probs, [], 'all').length, 3, '空关键词不过滤');
  eq(Nav.filterProblems(probs, [], 'error').length, 2, '级别筛选错误');
  eq(Nav.filterProblems(probs, [], 'warn').length, 1, '级别筛选警告');
  eq(Nav.filterProblems(probs, Nav.tokenize('main.c undefinedvar'), 'all').length, 1, '多关键词 + 级别组合后唯一命中');
  eq(Nav.filterProblems(probs, Nav.tokenize('nomatch'), 'all').length, 0, '无匹配返回空');
}

/* ---------- 问题面板导航 ---------- */
console.log('上一个 / 下一个错误导航');
{
  eq(Nav.disabled(0), true, '无诊断时导航禁用');
  eq(Nav.disabled(3), false, '有诊断时导航可用');

  eq(Nav.navigate(0, -1, 1, true), null, '空列表下一个返回 null');
  eq(Nav.navigate(0, -1, -1, true), null, '空列表上一个返回 null');

  /* 循环模式 */
  eq(Nav.navigate(3, -1, 1, true), 0, '未选中时下一个跳到第一条');
  eq(Nav.navigate(3, -1, -1, true), 2, '未选中时上一个跳到最后一条');
  eq(Nav.navigate(3, 0, 1, true), 1, '下一个顺移');
  eq(Nav.navigate(3, 2, 1, true), 0, '末尾下一个循环回第一条');
  eq(Nav.navigate(3, 0, -1, true), 2, '开头上一个循环到末尾');

  /* 非循环模式：首尾返回 null */
  eq(Nav.navigate(3, 0, -1, false), null, '第一条上一个返回 null');
  eq(Nav.navigate(3, 2, 1, false), null, '最后一条下一个返回 null');
  eq(Nav.navigate(3, 1, 1, false), 2, '中间位置正常前进');
  eq(Nav.navigate(3, 1, -1, false), 0, '中间位置正常后退');
}

/* ---------- 应用启动冒烟：新模块缺省时 app 不崩，快照仍按旧格式读写 ---------- */
console.log('应用启动冒烟（vm 桩）');
{
  class El {
    constructor(tag) {
      this.tag = tag; this.children = []; this.attrs = {}; this.style = {};
      this.dataset = {}; this._text = ''; this._html = '';
      this.className = ''; this.scrollTop = 0; this.scrollHeight = 0;
      this.handlers = {}; this.parentNode = null; this.hidden = false;
      const self = this;
      const has = c => (' ' + self.className + ' ').indexOf(' ' + c + ' ') >= 0;
      this.classList = {
        contains: has,
        add: c => { if (!has(c)) self.className = (self.className ? self.className + ' ' : '') + c; },
        remove: c => { self.className = (' ' + self.className + ' ').replace(' ' + c + ' ', ' ').trim(); },
        toggle: (c, on) => { const want = on === undefined ? !has(c) : !!on; if (want) self.classList.add(c); else self.classList.remove(c); }
      };
    }
    setAttribute(k, v) { this.attrs[k] = v; }
    getAttribute(k) { return this.attrs[k]; }
    appendChild(c) { this.children.push(c); c.parentNode = this; return c; }
    insertBefore(c, ref) {
      const i = this.children.indexOf(ref);
      if (i < 0) this.children.push(c); else this.children.splice(i, 0, c);
      c.parentNode = this;
      return c;
    }
    addEventListener(t, fn) { (this.handlers[t] = this.handlers[t] || []).push(fn); }
    querySelectorAll() { return []; }
    querySelector() { return null; }
    focus() {}
    click() {}
    set textContent(v) { this._text = String(v); }
    get textContent() { return this._text; }
    set innerHTML(v) { this._html = String(v); this.children = []; }
    get innerHTML() { return this._html; }
    get childNodes() { return this.children; }
    set value(v) { this._value = v; }
    get value() { return this._value === undefined ? '' : this._value; }
    get selectionStart() { return this._selS || 0; }
    get selectionEnd() { return this._selE || 0; }
    set selectionStart(v) { this._selS = v; }
    set selectionEnd(v) { this._selE = v; }
  }
  const registry = {};
  const store = {};
  const sandbox = {
    console,
    document: {
      body: new El('body'),
      getElementById: id => registry[id] || (registry[id] = new El('div')),
      createElement: t => new El(t),
      createElementNS: (ns, t) => new El(t),
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: () => {}
    },
    requestAnimationFrame: () => 0,
    localStorage: {
      getItem: k => Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null,
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: k => { delete store[k]; },
      clear() { Object.keys(store).forEach(k => delete store[k]); }
    },
    setTimeout: fn => 0, clearTimeout: () => {},
    addEventListener() {}, location: { hash: '' }, navigator: {},
    atob: s => Buffer.from(String(s), 'base64').toString('binary'),
    btoa: s => Buffer.from(String(s), 'binary').toString('base64'),
    TextDecoder: global.TextDecoder, TextEncoder: global.TextEncoder,
    unescape: global.unescape, escape: global.escape
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.C51_GEOM = JSON.parse(fs.readFileSync(path.join(__dirname, 'src', 'c51-geom.json'), 'utf-8'));
  const ctx = vmModule.createContext(sandbox);
  for (const f of ['vm.js', 'hw.js', 'encoding.js', 'app.js']) {
    vmModule.runInContext(fs.readFileSync(path.join(__dirname, 'src', f), 'utf-8'), ctx, { filename: f });
  }
  ok(registry['btn-snap'], '快照按钮已挂载');
  ok(registry['snap-import'], '导入按钮已挂载');
  ok(registry['snap-export-all'], '导出全部按钮已挂载');
  ok(registry['snap-file'], '隐藏文件选择框已挂载');

  registry['snap-name'].value = '冒烟快照';
  registry['snap-save'].onclick();
  const saved = JSON.parse(store['c51.snapshots'] || '[]');
  eq(saved.length, 1, '快照写入旧兼容数组格式');
  eq(saved[0].name, '冒烟快照', '保存的快照名称正确');
  assert(saved[0].data && Array.isArray(saved[0].data.files), '快照带工程文件数据');
}

console.log('\n快照与问题导航测试通过，共 ' + n + ' 项');
