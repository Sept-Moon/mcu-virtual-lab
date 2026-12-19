import { EditorState, Compartment } from '@codemirror/state';
import { EditorView, drawSelection } from '@codemirror/view';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags as t } from '@lezer/highlight';
import { cpp } from '@codemirror/lang-cpp';

/* 高亮类名沿用原自研高亮的 .hl-*，style.css 里的配色直接生效 */
const c51Highlight = HighlightStyle.define([
  { tag: [t.comment, t.lineComment, t.blockComment], class: 'hl-c' },
  { tag: [t.string, t.special(t.string), t.regexp], class: 'hl-s' },
  { tag: [t.processingInstruction, t.macroName, t.meta], class: 'hl-p' },
  { tag: [t.number, t.integer, t.float], class: 'hl-n' },
  { tag: [t.keyword, t.controlKeyword, t.definitionKeyword, t.operatorKeyword, t.modifier, t.moduleKeyword, t.self], class: 'hl-k' },
  { tag: [t.typeName, t.standard(t.typeName), t.standard(t.variableName)], class: 'hl-t' },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], class: 'hl-f' }
]);

window.CM = {
  EditorState,
  Compartment,
  EditorView,
  drawSelection,
  HighlightStyle,
  syntaxHighlighting,
  cpp,
  tags: t,
  c51Highlight
};