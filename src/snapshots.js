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

  /* 文件路径 → 内容 的索引；容错：缺 files / 坏条目都按空工程处理 */
  function fileMap(data) {
    var map = {};
    var files = data && Array.isArray(data.files) ? data.files : [];
    files.forEach(function (f) {
      if (f && typeof f.path === 'string' && f.path) {
        map[f.path] = String(f.content == null ? '' : f.content);
      }
    });
    return map;
  }

  /* 按行做最小编辑对比（LCS）。返回 { hunks, added, removed }；
     hunks 元素 { type: 'same'|'add'|'del', text }，截断到 80 条避免大工程撑爆弹窗。 */
  function lineDiff(aText, bText) {
    var A = String(aText == null ? '' : aText).split('\n');
    var B = String(bText == null ? '' : bText).split('\n');
    var tooLarge = A.length > 1500 || B.length > 1500;
    if (tooLarge) {
      return { hunks: [], added: 0, removed: 0, truncated: true };
    }
    var m = A.length, n = B.length;
    var dp = [];
    for (var i = 0; i <= m; i++) dp.push(new Array(n + 1).fill(0));
    for (var x = 1; x <= m; x++) {
      for (var y = 1; y <= n; y++) {
        dp[x][y] = A[x - 1] === B[y - 1] ? dp[x - 1][y - 1] + 1
          : Math.max(dp[x - 1][y], dp[x][y - 1]);
      }
    }
    var back = [];
    var p = m, q = n;
    while (p > 0 || q > 0) {
      if (p > 0 && q > 0 && A[p - 1] === B[q - 1]) {
        back.push({ type: 'same', text: A[p - 1] }); p--; q--;
      } else if (q > 0 && (p === 0 || dp[p][q - 1] >= dp[p - 1][q])) {
        back.push({ type: 'add', text: B[q - 1] }); q--;
      } else {
        back.push({ type: 'del', text: A[p - 1] }); p--;
      }
    }
    back.reverse();
    var added = 0, removed = 0;
    back.forEach(function (h) {
      if (h.type === 'add') added++;
      else if (h.type === 'del') removed++;
    });
    var truncated = back.length > 80;
    return { hunks: truncated ? back.slice(0, 80) : back, added: added, removed: removed, truncated: truncated };
  }

  /* 对比两份工程数据：from → to 的增 / 删 / 改 / 未变。
     纯结构对比，不读 DOM；缺字段按空工程处理。
     返回 { summary: { totalFrom, totalTo, added, removed, changed, unchanged },
            files: [{ path, status, linesAdded, linesRemoved, hunks, truncated }] } */
  function diffProjects(from, to) {
    var a = fileMap(from), b = fileMap(to);
    var paths = Object.keys(a).concat(Object.keys(b)).filter(function (p, idx, arr) {
      return arr.indexOf(p) === idx;
    }).sort();
    var files = [];
    var summary = { totalFrom: Object.keys(a).length, totalTo: Object.keys(b).length,
      added: 0, removed: 0, changed: 0, unchanged: 0 };
    paths.forEach(function (path) {
      var inA = Object.prototype.hasOwnProperty.call(a, path);
      var inB = Object.prototype.hasOwnProperty.call(b, path);
      var entry = { path: path, status: 'unchanged', linesAdded: 0, linesRemoved: 0, hunks: [], truncated: false };
      if (inA && !inB) {
        entry.status = 'removed';
        summary.removed++;
      } else if (!inA && inB) {
        entry.status = 'added';
        summary.added++;
      } else if (a[path] !== b[path]) {
        var d = lineDiff(a[path], b[path]);
        entry.status = 'changed';
        entry.linesAdded = d.added;
        entry.linesRemoved = d.removed;
        entry.hunks = d.hunks;
        entry.truncated = !!d.truncated;
        summary.changed++;
      } else {
        summary.unchanged++;
      }
      files.push(entry);
    });
    return { summary: summary, files: files };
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

  /* ---------------- 恢复撤销栈（多步历史，可持久化到 localStorage） ----------------
     栈按时间顺序保留最近若干次「恢复前」的工程，栈尾为当前可撤销目标。
     条数上限 MAX_UNDO，总大小上限 MAX_UNDO_BYTES；损坏数据兜底为空。 */
  var UNDO_FORMAT = 'c51lab-restore-undo';
  var UNDO_VERSION = 2;
  var MAX_UNDO = 8;
  var MAX_UNDO_BYTES = 1024 * 1024;

  function validUndoEntry(entry) {
    return entry && typeof entry === 'object' &&
      typeof entry.name === 'string' && entry.name &&
      entry.data && typeof entry.data === 'object' && Array.isArray(entry.data.files);
  }

  function cloneUndoEntry(entry) {
    return { name: String(entry.name), data: entry.data };
  }

  /* 过滤坏条目并截断到 MAX_UNDO；返回新数组，不改动入参 */
  function normalizeUndoEntries(list) {
    var out = [];
    if (!Array.isArray(list)) return out;
    for (var i = 0; i < list.length; i++) {
      if (!validUndoEntry(list[i])) continue;
      out.push(cloneUndoEntry(list[i]));
      if (out.length >= MAX_UNDO) break;
    }
    return out;
  }

  function undoPayloadBytes(list) {
    try { return JSON.stringify({ entries: list }).length; }
    catch (e) { return Number.MAX_SAFE_INTEGER; }
  }

  /* 新建栈包装；入参可为单条目或条目数组 */
  function buildUndoStack(entries) {
    var list = normalizeUndoEntries(Array.isArray(entries) ? entries
      : (validUndoEntry(entries) ? [entries] : []));
    return {
      format: UNDO_FORMAT,
      version: UNDO_VERSION,
      savedAt: new Date().toISOString(),
      entries: list
    };
  }

  /* 推入一条恢复前退路：保留连续历史，不做内容去重。
     条数超限丢最旧；总大小超限也从最旧开始丢，直到只剩一条。
     返回 { entries, dropped }。 */
  function pushUndoEntry(entries, entry) {
    var list = normalizeUndoEntries(entries);
    if (!validUndoEntry(entry)) return { entries: list, dropped: 0 };
    list.push(cloneUndoEntry(entry));
    var dropped = 0;
    while (list.length > MAX_UNDO) { list.shift(); dropped++; }
    while (list.length > 1 && undoPayloadBytes(list) > MAX_UNDO_BYTES) {
      list.shift(); dropped++;
    }
    return { entries: list, dropped: dropped };
  }

  /* 容错解析：兼容 v1 单条包装、旧版裸条目、旧版裸数组；坏条目丢弃，永不抛异常。 */
  function parseUndoStack(raw) {
    var list = null;
    if (typeof raw === 'string') {
      try { raw = JSON.parse(raw); } catch (e) { return { entries: [] }; }
    }
    if (Array.isArray(raw)) {
      list = raw;
    } else if (raw && typeof raw === 'object') {
      if (raw.format && raw.format !== UNDO_FORMAT) return { entries: [] };
      if (raw.version != null && Number(raw.version) > UNDO_VERSION) return { entries: [] };
      list = Array.isArray(raw.entries) ? raw.entries
        : (validUndoEntry(raw) ? [raw] : null);
    }
    if (!Array.isArray(list)) return { entries: [] };
    return { entries: normalizeUndoEntries(list) };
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
    validEntry: validEntry,
    diffProjects: diffProjects,
    lineDiff: lineDiff,
    UNDO_FORMAT: UNDO_FORMAT,
    UNDO_VERSION: UNDO_VERSION,
    MAX_UNDO: MAX_UNDO,
    MAX_UNDO_BYTES: MAX_UNDO_BYTES,
    validUndoEntry: validUndoEntry,
    buildUndoStack: buildUndoStack,
    pushUndoEntry: pushUndoEntry,
    parseUndoStack: parseUndoStack
  };
}));
