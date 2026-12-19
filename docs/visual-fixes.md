# 视觉问题修复记录

- 日期：2026-12-18（2026-12-19 增补画板模拟专项、第二轮全站复查、第三轮深入复查）
- 范围：`index.html` / `hardware.html` 及其源文件
- 状态：第一至第六节已随 2.3.26 推送（最新提交 `8ed9210`）；第七、八节（画板模拟专项、第二轮全站复查）已在本地提交 `ea9ed1a` / `fe0bb70`；第九节（第三轮深入复查）为本地未提交改动；均未推送到远程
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
| 面包板空态 | 面包板还没插元件：从左边「实物元件」拖一个到孔上，再用杜邦线把电池接进来。 | 面包板上还没有元件 |
| 实物元件 / 杜邦线帮助 | 点一下放到画布；选中后按 Delete / Backspace，或点右栏「删除这个元件」，R 旋转 90°。 | 点一下放到画布；选中后 Delete 删除，R 旋转 90°。 |
| 瞬态 / 逻辑分析仪小注 | 把电容、电感按时间推进…；记录程序写端口… | 电容电感按时间推进…；记录端口写入… |
| 编译 note（Delay / 中断） | 用“——”补一句解释 | 改成冒号，前半句结论、后半句细节 |
| 元件库分区标题 | 预置电路（示例）/ 面包板（可多块拼接）/ 实物元件（插进面包板孔）/ 杜邦线（点两个孔连接）/ 点一下放到画布 | 示例电路 / 面包板 / 实物元件 / 杜邦线 / 基础元件 |
| 元件库顺序 | 示例电路在最上，基础元件压到最底 | 基础元件在最上，示例电路其次 |
| 示例电路描述 | 5V 点亮 Vf≈2V 的 LED，R=(VCC−Vf)/If；R1=10k、R2=20k，中间抽头送 ADC；…四张卡句式各不相同 | 5V · Vf 2V · 600Ω；10kΩ / 20kΩ · 抽头 3.33V；统一成规格行 |
| 连线帮助卡片 | 蓝色底卡片 + 粗体「怎么连线」+ 三句说明 | 一行灰色脚注「拖动引脚连线，Delete 删除。」 |
| 面包板帮助 | 「面包板怎么用」长卡片，约 80 字 | 「点两个孔连线。」 |
| 放置 / 模式状态 | 已放置 电阻，点引脚连线；面包板模式：已有 2 块板，点两个孔连杜邦线，元件拖到孔上自动吸附 | 已放置 电阻；面包板模式 · 2 块板 |

### 元件参数面板

右侧编辑栏按「属性检查器」重做：标签只留字段名，输入示例放进 hover 提示；滑杆直接跟在输入框下，不再单独挂「快速调节」；操作统一收进一行；二值状态改成开关；说明压成一句。

| 位置 | 改前 | 改后 |
| --- | --- | --- |
| 电阻 · 阻值 | 阻值（可输入 10k / 4R7） | 阻值，示例放进 title |
| 电阻 · 滑杆 | 单独一行「快速调节」+ 右侧实时值 | 紧跟输入框，拖动时输入框同步 |
| 操作行 | 旋转 90° / 复制 / 整行「删除这个元件」 | 旋转 / 复制 / 删除，三列等宽 |
| 原理图开关 | 蓝色文字按钮「按下（闭合）/ 弹起（断开）」 | 状态 + 开关控件 |
| 导线 | 删除这根导线 | 删除导线 |
| 面包板 | 两句说明 + 「删除这块面包板」整行按钮 | 一句说明 + 旋转 / 删除 |
| 实物滑动开关 | 文字按钮「拨到闭合位置」+ 两行长说明 + 整行删除 + 「也可以按 Delete / Backspace 删除…」 | 状态 + 开关，一句说明，旋转 / 删除 |
| 实物四脚按键 | 文字按钮「按住按键 / 松开按键」 | 状态 + 开关 |
| 数码管 · 公共极 | 公共极接法 + 文字按钮「共阴（COM 接 −）」+ 长说明 | 公共极 + 开关，一句说明 |
| 各实物元件说明 | 「长脚是阳极（A），短脚是阴极（K）；接反了不亮。」等 | 「长脚阳极，短脚阴极。」等一句 |
| 实时计算 · RC | 段落「RC 充电：…点下方按钮模拟充电。」+ 蓝色文字「点我模拟充电」 | 公式行 + 「模拟充电」按钮 |

说明文字统一用 `.param-note`（小号弱化色）。原来复用了 `.formula`，但样式只写在 `.readout .formula` 下，在参数栏里实际是正文大小，看起来像一段没排版的解释。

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
| 元件库 · 电路实验台 | ![元件库电路页](screenshots/visual-fixes/14-library-circuit.png) |
| 元件库 · 面包板 | ![元件库面包板页](screenshots/visual-fixes/15-library-breadboard.png) |
| 元件参数 · 原理图元件 | ![元件参数面板](screenshots/visual-fixes/16-param-panel.png) |
| 元件参数 · 实物元件 / 实时计算 | ![实物元件参数](screenshots/visual-fixes/17-param-wujian.png) |

---

## 六、全站逐页复查

复查范围：IDE（工程 / 大纲 / 编辑器 / 状态栏 / 输出）、讲义、时序图、电路实验台、面包板、引脚级仿真板、画板模拟、参数计算器；浅色主题逐页截图，另外切到 STM32 开发板和运行态各看了一遍。

判断口径沿用上一轮：字段标签只留字段名；状态行只报事实；同类状态用同一种写法；教学长句只出现一次。

### 逐页结果

| 页面 / 栏目 | 发现 | 处理 |
| --- | --- | --- |
| 参数计算器 · 六张卡片 | 说明都以「章节 · 描述」开头；`目标 Vout（反推用）`、`电流上限（反推用）`、`贴片标注（如 103 / 4701 / 4R7）` 三处括号标签；结果里还有「更稳妥」「试试」这类口语 | 去掉章节前缀；标签改成字段名，示例放进 hover 提示；结果改规格行；公式按语义换行 |
| 参数计算器 · 分压结果 | 反推条件写死成「反推 5V→…」，输入 Vin 改掉后文字不跟着变 | 改为读当前 `Vin`，并把 `I=…`、`R1≥…` 补上空格 |
| 画板模拟 · 设计检查表 | `电源入口保护(保险丝/TVS/ESD)`、`晶振靠近XTAL`、`线宽≥6mil` 半角括号、缺空格 | 统一全角括号与单位空格，如 `线宽 ≥ 6 mil` |
| 画板模拟 · 生产文件 | 每行都带「检查：」，`.pdf` 那行「检查：便于手焊/返修」语义也不对 | 去掉「检查：」，只留「名称 · 检查项」；名称压成 Gerber / 钻孔文件 / BOM / 装配图 |
| 画板模拟 · 工程模板 | `按键LED排针`、`4下行口` 缺分隔 | 改成 `按键、LED、排针`、`4 个下行口` |
| 画板模拟 · DRC | 修复按钮写「点我补线」 | 改为「自动补线」，补 title |
| 引脚级仿真板 · 板载外设 | 标题「LCD1602 1602」重复型号；空态一律包括号「（还没有…）」 | 标题只留 `LCD` + 型号选择；串口 / NRF 空态去掉括号 |
| IDE · 编辑器状态栏 | `（未连接）` 由 `setStat()` 统一给所有状态加括号 | 去掉外层括号，状态直接显示 |
| 开发板 / IDE · 右上开关 | `抖动 关`、`声音 关` 用空格，和 `脚名：关`、`逻辑分析仪：关` 不一致 | 统一成 `抖动：关` / `声音：关` / `屏：1602` / `无线：关` |
| 时序图 · 状态栏 | `引脚线 1 条`、`横向 1px/ms（拖下方滚动条看）` | 改为 `通道 1`、`横向 1 px/ms`；光标提示去掉括号 |
| 面包板 · 元件库 / 状态 | 尺寸写 `830 点`，旁边帮助写「点两个孔」；空态状态是「先放一块板」 | 统一为 `830 孔` / `400 孔`；状态改 `面包板模式 · 未放置` |
| 讲义 · STM32 空态 | 一句里塞了「开发板提示 + 导出包 README」 | 压成「讲义只覆盖 8051；STM32 见开发板」 |
| 开发板 · STM32 说明 | 80 字长段，后半句是「切回 8051 才有」 | 压成板载能力 + 可交互引脚 + 一句限制 |
| 开发板 · 风扇卡片 | `ENA 不接 = 两脚驱动` 公式化 | 改成 `ENA 不接时按两线电机驱动` |
| 开发板 · 元件悬停说明 | 两处结尾是「按住它试试」 | 删掉祈使句，只留电气行为 |

### 截图对照

截图方式：同一份脚本分别跑改动前的提交 `0c59779` 和当前工作区；元素级截图，同尺寸、同主题、同滚动位置。

| 场景 | 截图 |
| --- | --- |
| 参数计算器 · 六张卡片 | ![参数计算器](screenshots/visual-fixes/18-calc-copy.png) |
| 画板模拟 · 右栏（检查表 / 生产文件） | ![画板右栏](screenshots/visual-fixes/19-eda-copy.png) |
| 引脚级仿真板 · 板载外设 | ![引脚板外设](screenshots/visual-fixes/20-pin-copy.png) |
| 状态栏与术语 | ![状态与术语](screenshots/visual-fixes/21-status-copy.png) |

---

## 七、画板模拟专项优化

前几轮逐页复查时，画板模拟只处理了文案和括号；这一轮按「元件库 / 属性检查器」同一口径把它整体重做了一遍。

### 问题（改前 / 改后）

| 位置 | 改前 | 改后 |
| --- | --- | --- |
| 左右栏高度分配 | `.eda-side` / `.eda-right` 内三个 `.panel-b` 用 `flex: 1` 平分高度，各区段被压成固定高度：检查表第 8 项、生产文件后两项、第二条 DRC 的说明都被裁掉，而且看不出能滚动 | 左右栏各自整体滚动，区段按内容取高；表头 `position: sticky` 吸顶。13 个元件、8 项检查表、5 项生产文件全部可达（[hardware.html L455-L460](file:///workspace/src/hardware.html#L455-L460)） |
| 工具按钮 | `运行 DRC` / `加网络标签` / `同步到 PCB` / `自动补线` 用 `.ghost`，在 iOS 主题下是裸蓝色文字链接；`自动补线` 还带 inline 样式和 title | 统一为 `.eda-btn` 实体按钮，`运行 DRC` 用 `.primary` 反色；`自动补线` 改 `.eda-btn.sm` 并放进 `.drc-act` 块独占一行（[hardware.html L461-L471](file:///workspace/src/hardware.html#L461-L471)、[L544](file:///workspace/src/hardware.html#L544)、[L8417-L8419](file:///workspace/src/hardware.html#L8417-L8419)） |
| 左栏标题 | `选择工程模板` / `放置元件`，像两句操作提示 | 改为 `工程模板` / `元件库`，和其他面板的名词标题一致（[hardware.html L1727-L1730](file:///workspace/src/hardware.html#L1727-L1730)） |
| 左栏元件 | 双列单行排，窄屏（1024 内嵌）名称和封装折成三行；`USB-C 16P` 偏芯片手册写法；说明多带括号尾注 | ≤1200px 时元件库改单列，一条两行；`USB-C 16P` 改名 `Type-C 母座`；`LIB` 各条说明去掉括号、补齐关键连接与布局事实（[hardware.html L553-L557](file:///workspace/src/hardware.html#L553-L557)、[L2654](file:///workspace/src/hardware.html#L2654)） |
| 网络表 | 空网络引脚直接留空；计数 `8 网络` 缺量词 | 空引脚显示 `未分配引脚`；计数 `8 个网络`（[hardware.html L8331-L8335](file:///workspace/src/hardware.html#L8331-L8335)） |
| DRC 列表 | 每条都重复同一句规则说明，并带 `（短路/开路检查）` 这类括号尾注；空态是 `点「运行 DRC」，按检查表逐项检查` 的长句 | 规则说明只在第一次出现同一规则时显示，并去掉括号；空态改 `尚未运行 DRC`（[hardware.html L1764](file:///workspace/src/hardware.html#L1764)、[L8402-L8410](file:///workspace/src/hardware.html#L8402-L8410)） |
| DRC 汇总 | `DRC 完成：2 错误 / 0 警告` | `DRC 完成 · 2 个错误 · 0 个警告`，与状态栏其他文案同写法 |
| 生产文件 | `.gbr Gerber（各层铜箔/阻焊/丝印/板框）· 检查：层齐全、单位正确、板框闭合` 一行塞三件事，`检查：` 每行重复 | 改成「名称 + 扩展名 + 说明」三列双行：`Gerber` / `.gbr` / `层齐全、单位正确、板框闭合`；`.cpl` 由 `坐标 CPL/Pick&Place` 简化为 `坐标文件`（[hardware.html L547-L552](file:///workspace/src/hardware.html#L547-L552)、[L8448-L8452](file:///workspace/src/hardware.html#L8448-L8452)） |
| 空画布 | 只有深色点阵，没有下一步提示 | 中心加 `.eda-hint` `选左侧模板开始`，选中模板后隐藏（[hardware.html L472-L477](file:///workspace/src/hardware.html#L472-L477)、[L1751](file:///workspace/src/hardware.html#L1751)） |
| 状态栏 | `就绪 · 选一个工程模板开始`、`DRC 完成：…`、`已同步到 PCB：…` 混用冒号与空格 | 统一成 `就绪` / `原理图视图` / `PCB 视图 · 可拖动元件` / `已放置 … · …` / `DRC 完成 · …` |
| 原理图元件名 | 浅色主题下 `.comp-name` 透明度 .4，压在深色画布上偏淡 | 提到 .52（[hardware.html L1172](file:///workspace/src/hardware.html#L1172)） |

### 截图对照

截图方式：直接打开 `hardware.html?theme=light` 并加 `embed` 类模拟 iframe 嵌入，2× DPR；改前 / 改后同一脚本、同尺寸、同交互（加载「51 核心板」并运行 DRC，或保持空态）。

| 场景 | 截图 |
| --- | --- |
| 整体（运行 DRC 后） | ![画板模拟整体](screenshots/visual-fixes/22-eda-panel.png) |
| 左栏与右栏局部 | ![画板模拟左栏与右栏](screenshots/visual-fixes/23-eda-panels.png) |
| 空状态 | ![画板模拟空状态](screenshots/visual-fixes/24-eda-empty.png) |

另外在 1440 / 1024 宽父应用 iframe 内嵌、深色主题、右栏滚动、点击「自动补线」后各复查一遍：1024 宽下元件库单列不折行；滚动时表头吸顶、底部内容可达；补线后状态为 `已为 GND 补线` 并切到 PCB 视图，DRC 列表只剩 `RXD` 一项且说明显示在按钮上方。

---

## 八、第二轮全站复查

这一轮把主应用与硬件页逐页、逐状态（浅色 / 深色、1440 / 1024 / 390 宽、空态 / 运行态 / 弹窗 / 抽屉）重新过了一遍，改动如下。

### 布局与可达性

| 位置 | 改前 | 改后 |
| --- | --- | --- |
| 参数计算器 | `.calc-grid` 在固定高度里被分成两行等高，卡片内容塞进各自 `.panel-b` 内部滚动：1024 宽下「RC 充放电」「三极管」「功耗校验」的输入项被裁掉 | 加 `grid-auto-rows: max-content`，卡片按内容取高，整页滚动，两种宽度下六个卡片字段全部可达（[hardware.html L385-L389](file:///workspace/src/hardware.html#L385-L389)） |
| 引脚级仿真板 · 主区 | `.pin-canvas` 是 `overflow: hidden`，1024 宽下外设卡片被裁 167px、展开逻辑分析仪后被裁 393px，滚不到 | `.pin-canvas` 改 `overflow-y: auto`，`.pin-stage` 最小高度 340→280，主区可滚动查看全部外设（[hardware.html L605-L610](file:///workspace/src/hardware.html#L605-L610)） |
| 引脚级仿真板 · 左栏 | 1024 宽下「运行」被挤成两行；HEX 状态 `.hex-name` 可用宽 0px，只剩「未载…」 | `.run-btn` 与控件按钮 `flex: none; white-space: nowrap`；`.hex-bar` 允许换行，状态独占一行完整显示（[hardware.html L578-L581](file:///workspace/src/hardware.html#L578-L581)、[L593-L596](file:///workspace/src/hardware.html#L593-L596)） |
| 引脚级仿真板 · 头部 | 手机上 4 个视图按钮把「逻辑分析仪：关」挤出边界 | `.pin-canvas > .panel-h` 与 `.pin-tools` 允许换行、右对齐（[hardware.html L606-L607](file:///workspace/src/hardware.html#L606-L607)） |
| 工程槽位弹窗 | 说明文字在 380px 宽度下把「源码」的「码。」挤成孤行 | 补 `html.ios .dlg.dlg-slots { width: min(470px, 92vw); }`（[style.css L4107](file:///workspace/src/style.css#L4107)） |

### 文案与一致性

| 位置 | 改前 | 改后 |
| --- | --- | --- |
| 编译输出 / 状态 | `compiling main.c`、`linking...`、`1 Error(s)`、`0 Error(s), 0 Warning(s)`、`error:` / `hint:` / `note:` 中英混排；建议行出现「建议：补一个入口函数：…」双冒号 | 改为「编译 / 链接… / 1 个错误 / 0 个错误，0 条警告 / 错误： / 提示： / 说明：」，同步状态栏胶囊；`Build target '…'` 行保留并统一括号写法；诊断建议去重冒号（[app.js L10645-L10675](file:///workspace/src/app.js#L10645-L10675)、[diagnostics.js L54](file:///workspace/src/diagnostics.js#L54)） |
| 电路实验台 · 示例电路 | `5V · Vf 2V · 600Ω`、`10kΩ / 20kΩ · 抽头 3.33V`、`10kΩ · 100μF · τ 1s`、`β 100 · Rb 7.5kΩ · Ic 18.7mA`，与右栏「5 V / 600 Ω / 15.00 mW」空格写法不一致 | 统一为数值与单位之间加空格（[hardware.html L3834-L3893](file:///workspace/src/hardware.html#L3834-L3893)） |
| 电路实验台 · 恢复工程 | 预置加载会自动选中限流/分压电阻，但刷新或从其他页回来走 `restoreCircuit` 后右侧参数面板是空的 | 恢复后同样选中首个电阻/元件，参数面板不再空着（[hardware.html L4031-L4033](file:///workspace/src/hardware.html#L4031-L4033)） |
| 面包板 · 实物元件引脚 | `板1 上区 34列 c`，数字与「列」之间没有空格 | 改为 `34 列 c`（[hardware.html L5325](file:///workspace/src/hardware.html#L5325)） |
| 参数计算器 · 色环读数 | 结果首行写「当前 ±5%」，和下面的 3 位/4 位说明对不上 | 改为「精度 ±5%」（[hardware.html L7724](file:///workspace/src/hardware.html#L7724)） |
| 开发板 · 右侧器件 | `XPT2046 模数`（少一个词） | `XPT2046 模数转换`（[index.template.html L439](file:///workspace/src/index.template.html#L439)） |
| 时序图 · 空态与导出 | 空态仍写「本次运行已结束」；「导出 PNG / 导出 CSV」只有 9px，没跑过也能点 | 没跑过时显示「还没有运行」；无波形时导出按钮置灰禁用；按钮升到 11px（[app.js L8764-L8772](file:///workspace/src/app.js#L8764-L8772)、[style.css L2791-L2792](file:///workspace/src/style.css#L2791-L2792)） |
| 时序图 · 画布文字 | 通道名 9.5px、时间刻度 9px，2× 屏仍偏小 | 分别提到 10.5px / 10px（[app.js L9001](file:///workspace/src/app.js#L9001)） |

### 信息层级与首次体验

| 位置 | 改前 | 改后 |
| --- | --- | --- |
| 写代码 · 空白工程 | 编辑器是一整块空白，只能在左下角日志看到一行「空白工程…」 | 编辑器正中加 `.editor-empty` 起步提示：直接写代码按 F5，或从「IDE ▾ › 讲义」载入一讲；输入后自动收起（[index.template.html L268-L269](file:///workspace/src/index.template.html#L268-L269)、[style.css L1949-L1958](file:///workspace/src/style.css#L1949-L1958)） |
| 讲义 · 正文 | 正文只有章节名，没有「第几讲 · 标题」；面板标题叫「本节要点」但里面是全文 | 面板标题改「讲义正文」，正文顶部加 `01 · 点亮第一个 LED` 这类标题；目录长标题补 `title` 悬停提示（[index.template.html L379-L384](file:///workspace/src/index.template.html#L379-L384)、[app.js L2338](file:///workspace/src/app.js#L2338)、[L3783](file:///workspace/src/app.js#L3783)） |

### 截图对照

| 场景 | 截图 |
| --- | --- |
| 参数计算器卡片截断 | ![参数计算器](screenshots/visual-fixes/25-calc-grid.png) |
| 引脚级仿真板 1024 宽布局 | ![引脚级仿真板](screenshots/visual-fixes/26-pin-panel.png) |
| 写代码 · 空白工程提示 | ![空白工程提示](screenshots/visual-fixes/27-ide-empty.png) |
| 讲义 · 正文标题层级 | ![讲义正文标题](screenshots/visual-fixes/28-notes-title.png) |

复查方式：浅色 + 深色主题；1440×900、1024×768（主应用）与 1392×742、1024×700（硬件嵌入）、390×844（手机）；覆盖空白工程、运行成功/失败、调试/串口、工程槽位弹窗、讲义运行判定、开发板运行态、时序图空态/波形态、电路实验台预置/恢复、面包板空态/放板/放元件、引脚板空态/运行/逻辑分析仪展开、参数计算器整页、画板模拟空态/原理图/DRC/PCB。回归：`node tools/check-wording.js` 通过，`node test.js` 142 通过 / 0 失败，`node test-lessons.js` 193 项通过，`node test-ui.js` 通过，其余 11 个回归脚本全部通过。

---

## 九、第三轮深入复查

这一轮接着上一轮遗留项和新的逐页复查，重点处理：STM32 右栏错配、编译报错自动展开、时序图单通道对齐、次要文字对比度、手机端触控与画板模拟首屏、工程树命名。

### 交互与信息结构

| 位置 | 改前 | 改后 |
| --- | --- | --- |
| STM32 工程 · 右栏 | 开发板页右栏仍是 8051 的「端口监视 P0–P3」「寄存器 TMOD / TCON / IE」「变量监视」 | `body.arm-chip` 下隐藏这三个面板，只保留「板载器件」的 STM32 说明与「控制台」（[style.css L5081-L5085](file:///workspace/src/style.css#L5081-L5085)） |
| STM32 工程 · 控制台 | 点「编译」提示「编译没通过，看左下角编译输出里的错误行」；点「运行」只变状态、不解释为什么没跑 | `build()` 的 ARM 分支自动展开「编译输出」说明网页不编译；「编译」按钮改为输出正确指引，不再误报失败（[app.js L10650-L10661](file:///workspace/src/app.js#L10650-L10661)、[L10922-L10929](file:///workspace/src/app.js#L10922-L10929)） |
| 编译失败 · 输出区 | 报错后底栏只显示「1 个错误」，问题列表默认折叠，要点「展开」才看得到报错行与「建议」 | 新增 `revealBuildOnError()`：编译失败自动展开「编译输出」并切到问题列表（[app.js L10167-L10171](file:///workspace/src/app.js#L10167-L10171)、[L10644](file:///workspace/src/app.js#L10644)、[L10659](file:///workspace/src/app.js#L10659)、[L10669](file:///workspace/src/app.js#L10669)、[L10687](file:///workspace/src/app.js#L10687)、[L10814](file:///workspace/src/app.js#L10814)） |
| 时序图 · 单通道 | 一条泳道垂直居中悬在画布中间，上下大片留白 | 泳道统一从绘图区上沿排起，留白放到下方（[app.js L8982-L8983](file:///workspace/src/app.js#L8982-L8983)） |
| 工程树 | `Project: 未命名工程` / `Target 1` / `Source Group 1` 中英混排 | 显示为「工程：未命名工程 / 目标 1 / 源组 1」，新建分组编号递增；数据与 Keil 导出仍保持原名（[app.js L4496-L4507](file:///workspace/src/app.js#L4496-L4507)、[L5185-L5201](file:///workspace/src/app.js#L5185-L5201)、[L5905-L5950](file:///workspace/src/app.js#L5905-L5950)、[test-ui.js L456-L474](file:///workspace/test-ui.js#L456-L474)） |

### 可读性

| 位置 | 改前 | 改后 |
| --- | --- | --- |
| 次要文字 `--faint` | 浅色白底 .46（2.45:1）、深色面板 .46（约 4.0:1）；硬件页浅色 .58（3.3:1） | 主应用浅色 .72（约 4.7:1，达到 AA）、深色 .56（约 5.4:1），`--muted` 浅色同步 .80；硬件页浅色 .72（[style.css L3296-L3297](file:///workspace/src/style.css#L3296-L3297)、[L3337-L3338](file:///workspace/src/style.css#L3337-L3338)、[hardware.html L1317-L1319](file:///workspace/src/hardware.html#L1317-L1319)） |

### 移动端

| 位置 | 改前 | 改后 |
| --- | --- | --- |
| 写代码 · 顶部控件 | 主按钮 34px、单步 32×32、页头按钮 25px、切换开关 46×24；禁用单步图标几乎看不清 | 主按钮 38px、单步 34×36、页头按钮 32px、开关 50×28；禁用态改用 `--muted` + 0.5 不透明度；390 宽仍保持一行（[style.css L5111-L5127](file:///workspace/src/style.css#L5111-L5127)、[L3653](file:///workspace/src/style.css#L3653)、[L4692](file:///workspace/src/style.css#L4692)） |
| 写代码 · 空白工程提示 | 菜单路径「IDE ▾ › 讲义」折行时被拆开；窄屏下文本被 flex 拆成三列 | 提示内容套一层 span，路径加 `nowrap`（[index.template.html L268-L269](file:///workspace/src/index.template.html#L268-L269)、[style.css L1956-L1958](file:///workspace/src/style.css#L1956-L1958)） |
| 画板模拟 · 首屏 | 先看到 916px 高的工程/元件库，画布在 1057px 之外、仅 150px 高；提示写「选左侧模板」；切页还带着上一页滚动位置 | 画布置顶并给 400px 最小高度；提示改「选一个工程模板开始」；选模板/放元件后自动滚回画布；切页回到顶部；窄屏页签缩为「PCB」、底栏状态不再折行（[hardware.html L559-L567](file:///workspace/src/hardware.html#L559-L567)、[L1757-L1765](file:///workspace/src/hardware.html#L1757-L1765)、[L2862](file:///workspace/src/hardware.html#L2862)、[L7912-L7946](file:///workspace/src/hardware.html#L7912-L7946)、[L8411](file:///workspace/src/hardware.html#L8411)） |
| 电路实验台 / 面包板 | 选示例电路或放第一块面包板后画布还在下面，要自己往下找 | 窄屏下选示例、放面包板后平滑滚到画布；首屏默认加载不再触发滚动（[hardware.html L3931-L3956](file:///workspace/src/hardware.html#L3931-L3956)、[L6051](file:///workspace/src/hardware.html#L6051)） |

### 截图对照

| 场景 | 截图 |
| --- | --- |
| STM32 右栏与编译指引 | ![STM32 右栏](screenshots/visual-fixes/29-stm32-side.png) |
| 编译失败自动展开输出 | ![编译失败输出](screenshots/visual-fixes/30-build-errors.png) |
| 工程树命名 | ![工程树命名](screenshots/visual-fixes/31-tree-labels.png) |
| 手机端顶部控件 | ![手机端顶部控件](screenshots/visual-fixes/32-mobile-toolbar.png) |
| 手机端画板模拟首屏 | ![手机端画板模拟](screenshots/visual-fixes/33-mobile-eda.png) |
| 1024 宽开发板尺寸 | ![开发板 1024](screenshots/visual-fixes/34-board-1024.png) |

复查方式：浅色 + 深色主题；1440×900、1024×768（主应用）与 1392×742、1024×700（硬件嵌入）、390×844（手机）；覆盖空白工程、编译失败/成功、STM32 工程、讲义运行判定、开发板、时序图单通道、电路实验台、面包板、引脚板、画板模拟、参数计算器。回归：`node tools/check-wording.js` 通过，`node test.js` 142 通过 / 0 失败，`node test-lessons.js` 193 项通过，`node test-ui.js` 通过，其余 11 个回归脚本全部通过；各页冒烟无脚本报错。

---

## 十、这次没有改的部分

这些属于设计取舍或改动面较大，先留着，需要的话再单独做：

1. **移动端顶部仍是四行**：触控尺寸已抬到 34×38 / 32px，但单步按钮仍低于 44px 建议；要减少行数需要重排顶栏结构。
2. **开发板丝印在窄屏仍偏小**：1024 宽已把舞台从 58vh 加到 70vh（板宽约 478px、最小丝印约 4px），更小屏仍靠「全屏看板」放大。
3. **电路实验台的画布在浅色主题下仍是深色底板**（面板已跟随浅色），属于“仪器画布保持深色”的取舍，没有动。
4. **STM32 在网页里仍不参与编译**：按设计走「导出工程」+「载入固件」，右栏现在是隐藏 8051 面板而不是补一套 PA / PB / PC 监视。
5. **工程树的数据与导出仍用 Keil 命名**：界面显示已中文化，导出 `.uvproj` / `Source Group 1` 保持原样以便与 Keil 互导。
6. **移动端自由放置基础元件 / 实物元件不自动滚回画布**（连续放多个时避免来回跳动）；示例电路、面包板、画板模拟的模板与元件库会滚回画布。

## 十一、回滚

第一至第六节已随 2.3.26 推送到远程（最新提交 `8ed9210`）；本地 `ea9ed1a`、`fe0bb70` 保存了画板模拟专项与第二轮全站复查，第三轮深入复查仍在工作区未提交，三轮都没有推送。

只撤销第三轮未提交改动时执行：

```bash
git checkout -- src/hardware.html src/app.js src/style.css src/index.template.html test-ui.js index.html hardware.html
python3 build.py
```

把三轮本地改动全部退回到 `8ed9210` 时执行：

```bash
git reset --hard 8ed9210
python3 build.py
```
