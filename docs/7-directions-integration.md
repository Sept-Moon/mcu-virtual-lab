# 七个方向接入方案（2026-12-19）

基线：`eedc3a5`（2.3.26）。原则：全部本地做完并验证，不推送、不升版本；不改仿真内核；
界面里不出现任何品牌/工具商字样（只把库当实现细节）。工作量按 1 人时 ≈ 1 小时估算。

| # | 方向 | 选型 | 接法 | 主要改动文件 | 预估 | 风险 |
|---|---|---|---|---|---|---|
| ① | 时序波形 | uPlot | 时序图页加「总览」按钮，弹窗里用 uPlot 画整段运行的阶梯波形（缩放 / 图例 / 游标）；原 canvas 逻辑不动 | `src/vendor/uplot.*`、`build.py`、`src/index.template.html`、`src/app.js`、`src/style.css` | 3–4 h | 低（新增路径，旧路径零改动） |
| ② | 视觉 / token | open-props | 把 `easings` / `shadows` 两个子集内联进页面（在自有样式之前）；`--ease` 改为引用 `--ease-3`，新动效用其 easing 曲线 | `src/vendor/open-props.*`、`build.py`、`src/index.template.html`、`src/style.css` | 0.5–1 h | 低（`:where(html)` 零优先级，不覆盖既有样式） |
| ③ | 动效 / 互动 | anime.js | 内联 anime v3（~17 KB）；toast 浮出改用它做 translateY + opacity，`prefers-reduced-motion` 时跳过 | `src/vendor/anime.min.js`、`build.py`、`src/app.js` | 1–2 h | 低（只影响提示条入场） |
| ④ | 画布 / 编辑器 | CodeMirror 6 | 用 esbuild 把 CM6 打成单文件 IIFE 内联；把 `#code` textarea 换成 CM 编辑器，外面包一层适配对象兼容 `codeEl` API | `src/vendor/codemirror.bundle.js`、`src/app.js`、`src/style.css`、`build.py` | 6–10 h | 高（123 处 `codeEl.*`，自研历史/补全/查找/行号都依赖 textarea） |
| ⑤ | 波形交互参考 | Vaporview | 照它的「滚轮/触控板缩放 + 平移」给时序图加 Ctrl/⌘+滚轮以指针为中心缩放（普通滚轮保持滚动） | `src/app.js`（scope 事件区） | 1–2 h | 低（无改动测试依赖） |
| ⑥ | 仿真架构参考 | avr8js | 阅读其「CPU 核 + 胶水层 + 外设模型 + 显示」分层与单步测试写法，整理成 `docs/references-avr8js.md` 对照我们的 VM；不引代码 | `docs/references-avr8js.md` | 0.5 h | 无 |
| ⑦ | 质量工具 | axe-core | 新增 `tools/check-a11y.js`，用 puppeteer 把 axe 注入 `index.html`/`hardware.html` 跑 WCAG 2.x 审计；`npm run test:a11y` | `tools/check-a11y.js`、`package.json` | 1–2 h | 低（只读页面，不改产品代码） |

## 本轮落地顺序

1. ② open-props（纯 CSS，先做，验证样式不回退）
2. ③ anime.js（toast 动效）
3. ⑤ Vaporview 式缩放
4. ① uPlot 总览
5. ⑦ axe-core
6. ⑥ avr8js 参考笔记
7. ④ CodeMirror 6（最大件，前 6 项回归通过后单开）

## 回归清单（每步后都跑）

`npm run build`、`npm run lint`、`npm test`、`npm run test:desktop`、`node tools/check-armboard-ui.js`、
`node tools/check-c51-board.js`；新增：`npm run test:a11y`。
## 本轮结果（2026-12-19，本地，未推送）

- ① uPlot：scope 面板新增「总览」按钮 + 波形总览弹窗（`scopeUplotData / openScopeOverview / closeScopeOverview`，样式 `.up-dlg / .up-host`）；uPlot 1.6.32 内联（51 KB），index.html 1481.2 KB。
- ② open-props：`easings` + `shadows` 内联（8.6 KB），`--ease` 指向 `--ease-3`。
- ③ anime.js：v3.2.2 内联（17 KB），toast 入场 translateY+opacity，prefers-reduced-motion 跳过。
- ⑤ Vaporview 式缩放：scope 页 Ctrl/⌘+滚轮以指针为锚点缩放（0.8×/1.25×，≤4000 px/ms，≤fit 回到「适应」）。
- ⑥ avr8js：见 `docs/references-avr8js.md`。
- ⑦ axe-core：`tools/check-a11y.js`（npm run test:a11y）。首轮：index 5 条 + hardware 1 条 serious/critical 待办（target-size×2、aria-required-children、color-contrast×N、label-content-name-mismatch、svg-img-alt）；默认只报告，`--strict` 才退出 1。
- ④ CodeMirror 6：本轮未做，需单开（6–10 h / 高风险）。
- 新增 devDependencies：uplot 1.6.32、animejs 3.2.2、axe-core 4.14.1、open-props 1.7.23、codemirror 6.0.2、@codemirror/{state,view,commands,search,lang-cpp}、esbuild 0.28.2。

### 无障碍修复（同日）

- `#tabs` 的 tab 按钮补 `role="tab"` + `aria-selected`（`renderTabs`）。
- `#chip-btn` 的 `aria-label` 改为含可见芯片名（模板初值 + `syncChipPicker` 同步）。
- `buildBoard()` 的 svg `role="img"` 补 `aria-label="开发板"`。
- `.nav-caret` 加 `min-width:24px`、`padding:8px 6px`（触控目标 ≥24×24）；
- 深色主题 `.p-row.on` 文字提亮到 `#62b3ff`（4.43 → ≥4.5）；hardware `.danger` `#ff453a` → `#ff5d54`。
- `tools/check-a11y.js` 等待 500ms → 2000ms（避开入场动效瞬时低对比度）；现在 `node tools/check-a11y.js --strict` 零违规通过。


### ④ CodeMirror 6 接入（同日，完成）

- 新增 `src/vendor/codemirror-entry.js`（高亮/语言/扩展入口）、`src/vendor/codemirror.bundle.js`（esbuild 打包，375.7 KB，内联后 index.html 1864.7 KB）；`npm run build:cm` 可重新打包。
- `build.py` 增加 `CODEMIRROR` 占位符；模板 `.code-box` 内增加 `<div id="cm-host"></div>`。
- `src/app.js`：`initCodeMirror()` 创建 EditorView（cpp + syntaxHighlighting(自定义 .hl-* 配色) + drawSelection + tabSize 4 + 可编辑 Compartment），并把 CM 的 contentDOM 设成 `id="code"`，用 `Object.defineProperties` 挂上 value / selectionStart / selectionEnd / scrollTop / scrollLeft / readOnly / clientHeight / clientWidth / scrollWidth 与 textarea 同名属性；旧的自研高亮层 `#hl` 与旧 textarea 在 CM 模式下从 DOM 移除；外部 `codeEl.value = x` 的 19 处赋值改为静默的 `setCodeValue(x)`，用户键入走 updateListener → `onEditorInput()`（测试脚本合成的 input 事件仍走旧监听）；滚动事件挂到 `view.scrollDOM` 同步行号栏/标记层。
- `src/style.css` 末尾新增 `#cm-host` 样式块：覆盖旧 `#code` 选择器的透明字/绝对定位，保持字号、行高 23px（窄屏 27px）、padding 12px 与旧编辑器一致。
- 未改动：自动补全（cursor 坐标改用 `view.coordsAtPos`）、查找替换、撤销栈、行号/断点/错误行/当前行标记层、自动缩进/括号配对按键逻辑全部原样工作；CM 不引入 keymap 与内置 history，快捷键仍走原有实现。
- 回归：build / lint / npm test / test:desktop(23) / check-c51-board(23) / check-armboard-ui(35) / check-a11y --strict / check-softkeys-ui(12) / check-slots-ui(28) / check-lvd-ui(12) 全绿。
