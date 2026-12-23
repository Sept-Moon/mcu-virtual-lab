/* 问题面板上一个 / 下一个错误的导航索引规则（纯逻辑，不依赖 DOM）。
   count: 当前过滤后的问题条数；current: 当前选中下标，-1 表示尚未选中；
   dir: 1 = 下一个，-1 = 上一个；wrap: true 首尾循环，false 到边界返回 null。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.C51ProbNav = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function navigate(count, current, dir, wrap) {
    if (count <= 0) return null;
    var cur = current < 0 ? (dir > 0 ? -1 : count) : current;
    var next = cur + dir;
    if (wrap) {
      if (next < 0) next = count - 1;
      if (next >= count) next = 0;
      return next;
    }
    if (next < 0 || next >= count) return null;
    return next;
  }

  function disabled(count) {
    return count <= 0;
  }

  /* 问题搜索：空白切词、去重、转小写；多关键词按 AND 匹配。纯逻辑，不依赖 DOM。 */
  function tokenize(query) {
    var tokens = String(query == null ? '' : query)
      .toLowerCase().split(/\s+/).filter(Boolean);
    var seen = {};
    return tokens.filter(function (t) {
      if (seen[t]) return false;
      seen[t] = true;
      return true;
    });
  }

  /* 单条问题是否命中全部关键词：纯数字词同时匹配行号；其余匹配说明或文件名。 */
  function matchProblem(p, tokens) {
    if (!tokens || !tokens.length) return true;
    var msg = String(p && p.msg == null ? '' : p.msg).toLowerCase();
    var file = String(p && p.file == null ? '' : p.file).toLowerCase();
    var line = String(p && p.line == null ? '' : p.line);
    for (var i = 0; i < tokens.length; i++) {
      var t = tokens[i];
      var hit = /^\d+$/.test(t)
        ? (line === t || msg.indexOf(t) >= 0 || file.indexOf(t) >= 0)
        : (msg.indexOf(t) >= 0 || file.indexOf(t) >= 0);
      if (!hit) return false;
    }
    return true;
  }

  /* 先按级别、再按关键词过滤；problems 为问题数组，level ∈ all/error/warn。 */
  function filterProblems(problems, tokens, level) {
    return (problems || []).filter(function (p) {
      if (level && level !== 'all' && p.level !== level) return false;
      return matchProblem(p, tokens);
    });
  }

  return { navigate: navigate, disabled: disabled, tokenize: tokenize,
    matchProblem: matchProblem, filterProblems: filterProblems };
}));
