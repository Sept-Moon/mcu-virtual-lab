# 视觉问题修复记录

- 日期：2026-12-18
- 范围：`index.html` / `hardware.html` 及其源文件
- 状态：**仅本地修改，未提交、未推送、未部署**
- 构建：改的是 `src/`，已用 `python3 build.py` 重新生成根目录的 `index.html`、`hardware.html`

改动文件：

| 文件 | 说明 |
| --- | --- |
| [src/style.css](file:///workspace/src/style.css) | 主题变量、对比度、移动端留白、语法高亮 |
| [src/app.js](file:///workspace/src/app.js) | 时序图 canvas 双主题配色、编译状态文字颜色、切主题重绘 |
| [src/index.template.html](file:///workspace/src/index.template.html) | 首屏 theme-color 与浅色首屏同步 |
| [src/hardware.html](file:///workspace/src/hardware.html) | 电路实验台“安全范围”提示配色 |
| [manifest.webmanifest](file:///workspace/manifest.webmanifest) | PWA 背景色 / 主题色 |
| `index.html` / `hardware.html` | 由上面源文件重新构建生成 |

---

## 一、P0：浅色主题下功能性缺陷

### 1. 板载器件卡片在浅色主题是「深底黑字」

- 原因：`html.ios` 定义 `--surface: #1a1f2a`，卡片用 `var(--surface, ...)`，但 `html.ios.light` 漏了覆盖，卡片仍是深色，正文却是黑色，实测对比度 **1.27:1**。
- 修改：[style.css L3321-L3322](file:///workspace/src/style.css#L3321-L3322) 在浅色变量块补 `--surface: #eef2f7`。
- 效果：黑字压在 `#eef2f7` 上约 **18.7:1**，卡片与白色面板之间仍有一层浅灰层次。

### 2. 时序图波形不跟随主题

- 原因：波形是 canvas 画的，网格、通道名、时间刻度、波形颜色都写死成深色主题的浅色值；浅色主题下画布是白底，结果标签约 **1.05:1**、波形约 **1.59:1**，几乎看不见。
- 修改：[app.js L8784-L8810](file:///workspace/src/app.js#L8784-L8810) 新增 `scopeIsLight()` + `scopePalette()`，按主题返回两套颜色；`drawScope` / `drawScopeOverlay` 内所有硬编码颜色改为读调色板（[L8825](file:///workspace/src/app.js#L8825)、[L8968](file:///workspace/src/app.js#L8968)）。
- 另外：[app.js L7656](file:///workspace/src/app.js#L7656) 在切换主题后主动重绘一次 canvas，否则停在时序图页切主题会保持旧配色。
- 效果（浅色）：时间刻度 **4.75:1**、通道名 **5.73:1**、波形 **4.33:1**；深色主题仍为原来的冰蓝示波器观感。光标 A/B 和悬停读数的浮层也改成浅色底深字。

### 3. 浅色主题顶部小胶囊「隐形」

- 原因：`.head-btn`（分享 / ?）是 `rgba(255,255,255,.09)`，主题开关轨道是 `rgba(255,255,255,.07)`，浅色页面没有覆盖，白底上只剩图标和文字。
- 修改：[style.css L3064-L3071](file:///workspace/src/style.css#L3064-L3071) 新增 `html.light` 覆盖：浅灰实底、hover 加深、开关轨道 `rgba(36,56,68,.10)`。
- 效果：分享 / ? / 主题开关在浅色下重新成为可识别的胶囊控件。

### 4. 首次打开的状态栏颜色与主题相反

- 原因：`<meta name="theme-color">` 写死浅色 `#f2f2f7`，而默认主题是深色；只有用户手动点过开关才会纠正。`manifest.webmanifest` 的背景色 / 主题色也和实际底色对不上。
- 修改：
  - [index.template.html L6](file:///workspace/src/index.template.html#L6) 默认改为 `#0a0c11`；
  - [index.template.html L34-L35](file:///workspace/src/index.template.html#L34-L35) 读取到本地浅色偏好时，首屏就把 meta 改成 `#f2f2f7`；
  - [manifest.webmanifest L9-L10](file:///workspace/manifest.webmanifest#L9-L10) `background_color` / `theme_color` 统一为 `#0a0c11`；
  - [app.js L7654](file:///workspace/src/app.js#L7654) 切主题时的深色值由 `#000000` 改为 `#0a0c11`。

---

## 二、对比度与可读性

### 5. 深色主题选中态白字对比度不足

- 原来导航「IDE」、分段「功能板 / 工程 / 全程 / 适应」的滑块是亮蓝 `#4da3ff` + 白字，只有 **2.63:1**（样式文件顶部注释自己写的是实心面要用 `#0a6fd0`）。
- 修改：[style.css L3302](file:///workspace/src/style.css#L3302) `--seg-on: var(--accent-fill)`，即滑块改用 `#0a6fd0`。
- 效果：白字对比度 **5.00:1**，并且与「运行」按钮同色，主操作层级更一致。浅色主题本来就是 `#0063d1`（5.67:1），未受影响。

### 6. 次级文字太淡（浅色尤其严重）

- 浅色 `--muted` 从 `rgba(60,60,67,.62)` 提到 `.76`（[style.css L3315](file:///workspace/src/style.css#L3315)），深色 `--faint` 从 `.36` 提到 `.46`（[L3276](file:///workspace/src/style.css#L3276)），浅色 `--faint` 提到 `.46`（[L3316](file:///workspace/src/style.css#L3316)）。
- 具体元素：
  - 「速度」「芯片」改为 `--muted`（[style.css L657](file:///workspace/src/style.css#L657)、[L677](file:///workspace/src/style.css#L677)）；
  - 「芯片」字号 9px → 11px（[L3624-L3625](file:///workspace/src/style.css#L3624-L3625)）；
  - 编辑器底栏（`main.c`、行/列、毫秒）改 `--muted`，文件大小提示由 `--a-5` 提到 `--a-4`；
  - 讲义分组计数（`15 讲`）改 `--muted`；
  - 时序图底栏由 10px + faint 改为 13px + muted（[L4052-L4057](file:///workspace/src/style.css#L4052-L4057)）；
  - 面板标题右侧提示改 `--muted`（[L3655-L3659](file:///workspace/src/style.css#L3655-L3659)）。
- 效果：浅色下导航、暂停/进入/越过/跳出/复位等文字从 **3.27:1** 提到约 **4.98:1**；深色下同类文字从 3.0:1 提到 4.1:1。

### 7. 浅色语法高亮被 iOS 浅色色板覆盖成过浅

- 原因：`html.light .hl-*` 本来有一套可读的深色值，但后面的 `html.ios.light .hl-*` 又把数字改成 `#ff9500`、字符串 `#34c759`，白底上只有 **2.2:1**。
- 修改：[style.css L3874-L3882](file:///workspace/src/style.css#L3874-L3882) 保持同一色相压深：数字 `#a35200`（5.58:1）、字符串 `#177d3a`（5.21:1）、关键字 `#8b3bc0`（6.03:1）、注释 `#6f6f76`。
- 同时 [app.js L9512-L9519](file:///workspace/src/app.js#L9512-L9519) 的 `setBuildSum` 不再用内联的深色主题色 `#4ad79c` / `#ff8f7e`，改为按主题取色（浅色 `#137a3d` / `#b3261e`）。
- 浅色控制台的成功/弱化日志也单独加深（[style.css L4048-L4049](file:///workspace/src/style.css#L4048-L4049)）。

---

## 三、布局与语义

### 8. 移动端头部占用过高

- 修改：窄屏下 `html.ios .page-head` / `.appbar` 的纵向留白收紧（[style.css L4182-L4188](file:///workspace/src/style.css#L4182-L4188)）；`.head-btn` 在移动端补一点内边距（[L2895](file:///workspace/src/style.css#L2895)）。
- 效果：390×844 下 appbar 高度 **145px → 131px**，编辑器首屏多出约 14px。结构没有重排，仍是四行。

### 9. 电路实验台「✓ 电流在安全范围」被画成警告

- 原来用 `.warn-box`（黄色警示）显示“安全”，第一眼容易误读为告警。
- 修改：新增 `.readout .warn-box.ok` 通过色样式（[hardware.html L365](file:///workspace/src/hardware.html#L365)），并补浅色专用覆盖（[L367](file:///workspace/src/hardware.html#L367)、iOS 浅色 [L1050](file:///workspace/src/hardware.html#L1050)），安全结论元素改用 `warn-box ok`（[L5737](file:///workspace/src/hardware.html#L5737)）。
- 效果：安全结论为绿色，超流仍然是红色 danger，颜色语义和文案一致；浅色下结论文字用深绿 `#15803d`，避免 `#34c759` 压在淡绿底上只有 2.2:1。

---

## 四、改前 / 改后对比

| 位置 | 改前 | 改后 |
| --- | --- | --- |
| 浅色板载器件卡片文字 | 1.27:1 | 18.68:1 |
| 浅色时序图通道名 | ≈1.05:1 | 5.73:1 |
| 浅色时序图时间刻度 | ≈1.05:1 | 4.75:1 |
| 浅色时序图波形 | ≈1.59:1 | 4.33:1 |
| 深色选中滑块白字 | 2.63:1 | 5.00:1 |
| 浅色次级文字（导航/单步/底栏） | 3.27:1 | 4.98:1 |
| 深色次级文字 | ≈3.0:1 | 4.13:1 |
| 浅色代码数字 / 字符串 | 2.2:1 | 5.58:1 / 5.21:1 |
| 移动端 appbar 高度（390 宽） | 145px | 131px |

验证方式：无头 Chrome 打开构建产物，在 1440 / 1280 / 1024 / 390 / 360 宽度和深色 / 浅色两套主题下逐页截图；用 DOM 计算样式 + WCAG 公式复算文字对比度；切主题后确认 canvas 立即重绘。除 `file://` 下 `manifest.webmanifest` 的 CORS 提示（改动前就存在）外，控制台没有新增报错。

### 截图对照

截图方式：同一份脚本分别跑改动前的提交 `4530b26` 和当前工作区，同尺寸、同主题、同数据，左右拼接。

| 场景 | 截图 |
| --- | --- |
| 浅色 · 开发板页（板载器件卡片） | ![浅色开发板页](screenshots/visual-fixes/01-light-board.png) |
| 浅色 · 代码编辑器（语法高亮 + 顶部胶囊） | ![浅色代码编辑器](screenshots/visual-fixes/02-light-ide.png) |
| 浅色 · 时序图（波形 / 通道名 / 刻度） | ![浅色时序图](screenshots/visual-fixes/03-light-scope.png) |
| 浅色 · 电路实验台「安全范围」提示（3× 放大） | ![电路实验台安全提示](screenshots/visual-fixes/04-circuit-safe-hint.png) |
| 深色 · 顶部选中态滑块 | ![深色选中态](screenshots/visual-fixes/05-dark-nav-active.png) |
| 移动端 390×844 · 首屏头部 | ![移动端首屏](screenshots/visual-fixes/06-mobile-header.png) |

---

## 五、小字文案收敛

判断标准：状态行只报事实，提示语最多一句，讲义要点长短交错，删掉“本质是 / 也就是说 / 最直观”这类填充词。技术事实、寄存器名、数值一律不动。

### UI 小字

| 位置 | 改前 | 改后 |
| --- | --- | --- |
| 时序图标题右侧（全程） | 整次运行完整波形 · 点击图放光标量时间 · 可导出 PNG / CSV | 点击图表放光标 |
| 时序图（波形密） | 整次运行完整波形 · 密集处点 200 ms 看细节 · 点击图放光标量时间 | 波形较密，可切 200 ms |
| 时序图（局部放大） | 最近 1 s 的局部放大 · 点「全程」看整次运行 | 最近 1 s，点「全程」返回 |
| 串口未运行（4 处） | 程序没在运行——先点「运行」，收到的字节才会进 S2BUF。 | 未运行：先点「运行」，字节才会进 S2BUF。 |
| 运行中改了代码 | 运行中 · 代码已修改（当前仍是旧程序） | 运行中 · 旧程序 |
| 首屏欢迎日志 | 三行，第三行“从空白的 main.c 开始写代码；硬件实验在「开发板」，快捷键看右上角 ?” | 删掉第三行，只留快捷键一行 |
| 空白工程日志 | 空白工程：写好 main.c 后点「编译」或「运行」。 | 空白工程。先写 main.c，再按 F5 运行。 |
| 时序图空态 | 标题 + 两行解释（“下次点运行自动清空重画；暂停后继续算同一次运行”） | 标题 + 一行（“点「运行」或按 F5，这里会记下整次运行的引脚变化”） |
| 画布 tooltip | 单击放 A 光标，再点一下放 B 光标量时间差，双击清除；移动鼠标可读任意时刻的端口值 | 单击放 A 光标，再点放 B 量时间差；双击清除 |
| 电路实验台连线帮助 | 一个引脚拖到另一个引脚就能连线；单击导线选中、Delete 删除（Alt+单击直接删）。滚轮缩放，空格 + 拖动平移。 | 拖两个引脚连线；单击导线选中、Delete 删除。滚轮缩放，空格拖动平移。 |
| 画布中心提示 | 从左边点一个元件开始搭电路 / 滚轮缩放 · 空格 + 拖动平移 | 点左边的元件放到画布 / 滚轮缩放，空格拖动 |
| 画布标题右侧（自由搭建） | 自由搭建 · 从左边元件库取元件 | 自由搭建（与中心提示重复，删掉） |
| 元件参数 / 实时计算空态 | 选中画布上的元件或导线，这里显示它的详情；搭好电路后，这里显示电压、电流和功率 | 选中元件或导线后显示详情；搭好电路后显示电压、电流、功率 |
| 逻辑分析仪空态 | 点运行后，P0~P3 各脚电平实时显示（红=低电平 0，灰=高电平 1） | 运行后实时显示 P0~P3 电平；红=0，灰=1 |
| 飞线提示（2 处） | 点两个引脚就能拉一根飞线（如 P2.0 → P3.2）。也可以用滚轮放大到芯片上再点。 | 点两个引脚拉一根飞线，如 P2.0 → P3.2 |
| 面包板空态 / 多板提示 | 面包板还没插元件：从左边「实物元件」拖一个到孔上，再用杜邦线把电池接进来。 | 面包板是空的。从左边拖元件插到孔上，再用杜邦线接电池。 |
| 实物元件 / 杜邦线帮助 | 点一下放到画布；选中后按 Delete / Backspace，或点右栏「删除这个元件」，R 旋转 90°。 | 点一下放到画布；选中后 Delete 删除，R 旋转 90°。 |
| 瞬态 / 逻辑分析仪小注 | 把电容、电感按时间推进…；记录程序写端口… | 电容电感按时间推进…；记录端口写入… |
| 编译 note（Delay / 中断） | 用“——”补一句解释 | 改成冒号，前半句结论、后半句细节 |

### 讲义要点

前 15 讲（8051 基础）的 `points` 整体重写，数量从 4 条压到 3–4 条短句，去掉“本质是 / 最直观 / 通常 / 所以 / 否则会”造成的同构节奏。例：

| 改前 | 改后 |
| --- | --- |
| 流水灯的本质是让唯一的 0 在 8 个端口位之间轮流出现。 | 唯一的 0 在 8 个端口位之间轮转。 |
| 用一张 8 项的图案表最直观：每项只有一位为 0，查表后写入 P2 即可。 | 8 项图案表，每项一位为 0，查表写 P2。 |
| 闪烁由“亮、等待、灭、等待”四步循环组成，等待时间决定闪烁快慢。 | 亮、等、灭、等，四步循环；等待时间决定快慢。 |
| 需要精确计时时应改用定时器，软件延时只适合对时间要求不高的场合。 | 要精确计时就换定时器。 |
| 机械按键会抖动，读到低电平后隔十几毫秒再确认一次。 | 按键会抖，读到低电平隔十几毫秒再确认。 |

进阶讲（16–32 讲）本身是寄存器级笔记，信息密度高，只做了 4 处定点替换，例如把“也就是说上电时低电压标志本来就是 1”改成“上电时 LVDF 本来就是 1”。

改动后 `node test-lessons.js` 全部 193 项通过（讲义没有被换芯片、改例程或丢字段）。

### 截图对照

截图方式：同一份脚本分别跑改文案前的提交 `0c59779` 和当前工作区，同尺寸、同主题；UI 小字用元素级截图，避免裁切误差。

| 场景 | 截图 |
| --- | --- |
| 讲义要点（第 1 讲） | ![讲义要点](screenshots/visual-fixes/07-notes-copy.png) |
| 时序图标题提示（200 ms 态） | ![时序图提示](screenshots/visual-fixes/08-scope-hint-copy.png) |
| 时序图空态（三行变两行） | ![时序图空态](screenshots/visual-fixes/09-scope-empty-copy.png) |
| 编译输出 · 空白工程提示 | ![编译输出](screenshots/visual-fixes/10-build-log-copy.png) |
| 电路实验台 · 连线帮助 | ![连线帮助](screenshots/visual-fixes/11-wiring-help-copy.png) |
| 电路画布 · 中心提示 | ![画布提示](screenshots/visual-fixes/12-canvas-hint-copy.png) |
| 元件参数 · 空态 | ![元件参数空态](screenshots/visual-fixes/13-empty-param-copy.png) |

---

## 六、这次没有改的部分

这些属于设计取舍或改动面较大，先留着，需要的话再单独做：

1. **移动端顶部仍是四行**，5 个单步按钮还是 32×32（低于 44px 触控建议），暂停/复位禁用态仍偏淡。
2. **开发板丝印在 1024 宽仍偏小**：SVG viewBox 760×680、字号 4.8–6.2，实际渲染约 3.5px，需要按容器宽度隐藏次要丝印。
3. **时序图单通道时泳道仍浮在画布中间**，上下留白偏多。
4. **电路实验台的画布在浅色主题下仍是深色底板**（面板已跟随浅色），属于“仪器画布保持深色”的取舍，没有动。
5. **空工程首次点「运行」的报错体验**：错误详情默认折叠，编辑器没有空态引导。
6. 深色 `--faint`（4.13:1）和浅色 `--faint`（2.45:1）仍低于 WCAG AA 4.5:1，只用作装饰性提示；若要求全站 AA，需要统一再调一档。

## 七、回滚

第一轮视觉修复已在提交 `07c33b2` 里；本轮的文案改动（`src/app.js`、`src/lessons.js`、`src/index.template.html`、`src/hardware.html` 及重新构建的 `index.html` / `hardware.html`）尚未提交。只想撤销文案时执行：

```bash
git checkout -- src/app.js src/lessons.js src/index.template.html src/hardware.html
python3 build.py
```
