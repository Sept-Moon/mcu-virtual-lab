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

  return { navigate: navigate, disabled: disabled };
}));
