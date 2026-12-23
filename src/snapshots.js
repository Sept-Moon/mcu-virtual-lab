/* 工程快照的纯逻辑：名称校验、导入解析、合并去重、导出包装。
   不依赖 DOM / localStorage，浏览器页面与 Node 测试共用同一份规则。
   快照条目结构（与旧版 localStorage 记录保持兼容）：
   { name: string, time: string, data: projectData() } */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.C51Snapshots = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var FORMAT = 'c51lab-snapshots';
  var VERSION = 1;
  var MAX_NAME = 40;
  var MAX_SNAPSHOTS = 8;

  /* 名称清洗：把制表/换行压成空格，去掉首尾空白；不做大小写归一，避免误判重名 */
  function cleanName(name) {
    return String(name == null ? '' : name).replace(/[\t\r\n]+/g, ' ').trim();
  }

  /* 校验快照名称。existingNames: 已占用的名称列表；excludeName: 重命名时排除自身原名。
     返回 { ok, name, error }；error ∈ 'empty' | 'too-long' | 'duplicate'。 */
  function validateName(name, existingNames, excludeName) {
    var n = cleanName(name);
    if (!n) return { ok: false, error: 'empty', name: '' };
    if (n.length > MAX_NAME) return { ok: false, error: 'too-long', name: n };
    for (var i = 0; i < existingNames.length; i++) {
      if (existingNames[i] === n && existingNames[i] !== excludeName) {
        return { ok: false, error: 'duplicate', name: n };
      }
    }
    return { ok: true, name: n };
  }

  /* 条目内容指纹：只看文件路径与内容，名称/时间不参与；用于导入去重 */
  function entryKey(entry) {
    var files = entry && entry.data && entry.data.files;
    if (!Array.isArray(files)) return '';
    var parts = files.map(function (f) {
      return (f && f.path || '') + '|' + (f && f.content || '');
    }).sort();
    return parts.join('|');
  }

  function validEntry(entry) {
    return entry && typeof entry === 'object' && entry.data && typeof entry.data === 'object' &&
      Array.isArray(entry.data.files);
  }

  /* 解析导入文件。接受两种形态：
     1) 包装对象 { format, version, snapshots: [...] }（新版导出）；
     2) 旧版裸数组（历史 localStorage 记录、早期导出）。
     永不抛异常：坏文件返回 { entries: [], skipped, errors: [errorKey] }。
     errorKey ∈ 'invalid-json' | 'bad-format' | 'bad-version' | 'bad-schema' | 'bad-entry'。 */
  function parseImport(payload) {
    var errors = [];
    var raw = payload;
    if (typeof payload === 'string') {
      try { raw = JSON.parse(payload); }
      catch (e) { return { entries: [], skipped: 0, errors: ['invalid-json'] }; }
    }
    var list = null;
    if (Array.isArray(raw)) {
      list = raw;
    } else if (raw && typeof raw === 'object') {
      if (raw.format && raw.format !== FORMAT) return { entries: [], skipped: 0, errors: ['bad-format'] };
      if (raw.version != null && Number(raw.version) > VERSION) return { entries: [], skipped: 0, errors: ['bad-version'] };
      list = Array.isArray(raw.snapshots) ? raw.snapshots
        : (Array.isArray(raw.entries) ? raw.entries : null);
      if (!list) return { entries: [], skipped: 0, errors: ['bad-schema'] };
    } else {
      return { entries: [], skipped: 0, errors: ['bad-schema'] };
    }

    var entries = [], skipped = 0;
    list.forEach(function (entry, idx) {
      if (!validEntry(entry)) { skipped++; errors.push('bad-entry'); return; }
      var nm = cleanName(entry.name) || ('快照 ' + (idx + 1));
      entries.push({
        name: nm,
        time: typeof entry.time === 'string' ? entry.time : '',
        data: entry.data
      });
    });
    return { entries: entries, skipped: skipped, errors: errors };
  }

  function cloneEntry(entry) {
    return { name: entry.name, time: entry.time, data: entry.data };
  }

  /* 合并 incoming 到 existing：
     - 内容指纹相同 → 跳过（去重）；
     - 名称冲突 → 自动加序号改名（如「例程 2」）；
     - 超过 MAX_SNAPSHOTS 时丢弃尾部最旧的条目。
     返回 { merged, added, skippedDup, renamed: [{ from, to }] }。 */
  function mergeInto(existing, incoming) {
    var merged = (existing || []).map(cloneEntry);
    var used = {};
    var seenKeys = {};
    merged.forEach(function (e) {
      used[e.name] = true;
      var k = entryKey(e);
      if (k) seenKeys[k] = true;
    });

    var added = 0, skippedDup = 0, renamed = [];
    incoming.forEach(function (entry) {
      var k = entryKey(entry);
      if (k && seenKeys[k]) { skippedDup++; return; }
      var name = entry.name;
      if (used[name]) {
        var base = name, suffix = 2;
        while (used[base + ' ' + suffix]) suffix++;
        name = base + ' ' + suffix;
        renamed.push({ from: entry.name, to: name });
      }
      used[name] = true;
      if (k) seenKeys[k] = true;
      merged.unshift({ name: name, time: entry.time, data: entry.data });
      added++;
    });

    if (merged.length > MAX_SNAPSHOTS) merged.length = MAX_SNAPSHOTS;
    return { merged: merged, added: added, skippedDup: skippedDup, renamed: renamed };
  }

  /* 打包导出文件内容（不直接触发下载） */
  function buildExport(entries) {
    return {
      format: FORMAT,
      version: VERSION,
      exportedAt: new Date().toISOString(),
      snapshots: (entries || []).map(function (e) {
        return { name: e.name, time: e.time, data: e.data };
      })
    };
  }

  return {
    FORMAT: FORMAT,
    VERSION: VERSION,
    MAX_NAME: MAX_NAME,
    MAX_SNAPSHOTS: MAX_SNAPSHOTS,
    cleanName: cleanName,
    validateName: validateName,
    parseImport: parseImport,
    mergeInto: mergeInto,
    buildExport: buildExport,
    entryKey: entryKey,
    validEntry: validEntry
  };
}));
