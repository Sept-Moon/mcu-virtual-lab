# 更新记录

## 2.3.49 — 2027-01-02（A+C 丝滑落位启动转场 · 网页与桌面同步）

本版本把网页与桌面共用的启动界面切换为用户选定的 **A+C 落位融合转场**：保留 C 方案徽章飞向主页落点的路径与终点归位，叠加 A 方案的起手托弧蓄力与底板柔和淡出，消除旧版两段停车与落点重影带来的卡顿感。

### 启动转场（A+C）

- 飞行轨迹改为单三次贝塞尔托弧曲线 + 单一 ease-in-out 速度曲线（`cubic-bezier(.42,0,.18,1)`，采样 57 个等时间关键帧逐段线性插值）：起点与终点速度趋近 0，全程不倒车、不中途停顿，缩放先微膨胀蓄力（约 2%）再单调缩到主页图标尺寸。
- 新增终点外观画布层（`mcu-splash-morph-end`）精确复刻主页落点图标的真实外观（网页深底圆角方块 + 青色线标；桌面透明底线标），与飞行徽章共享同一组变换关键帧，仅做材质叠化，不再出现灰块交叉重影。
- 交接采用 `step-end` 同步切换（终点画布 `1→0`、真实主页图标 `0→1`，写到 `offset:1`），任意时刻二者透明度乘积为 0；主页图标与内容区不做位移动画，避免毛玻璃面板重光栅化产生长帧，由底光柔和揭开。
- 修复预热飞行画布在展示期未设 `opacity:0` 而盖住线稿描边与扫入流光的问题；无 Canvas / `prefers-reduced-motion` / 自动化环境回退与跳过逻辑保持不变。
- 网页与桌面共用同一套 `index.html` 与 `src/splash-control.js`；桌面 `hardware.html` 不含启动画面，无需改动。

### 文档、构建与版本

- `package.json` / `package-lock.json` 升 `2.3.49`，`sw.js` 缓存升 `c51lab-v99`；重新构建 `index.html`。
- README 双语发布表更新为 `2.3.49` 三个产物与 `SHA256SUMS.txt`；`test-splash.js` 补充 A+C 叠化互补、落点不重叠与预热层初始透明断言。

## 2.3.48 — 2026-12-23（绿色 ZIP 发布形态 · STM32 双沿/TIM5/ITR3 · STC8H USB 帧调度与示例 7 · IDE 撤销栈持久化与搜索增强）

本版本把 `dist:dir` / `dist:zip` 绿色包接入发布流程，并把上一批并行成果（STM32 TIM 边界、STC8H USB 帧调度、IDE 快照/问题搜索、冷启动实测）随版本发布。

### 桌面发布与绿色 ZIP

- 新增 `dist:release`（`electron-builder --win portable nsis zip`）并把 `dist:dir` / `dist:zip` 绿色包方案接入 `.github/workflows/release.yml`：保留 `lint` + `npm test` 门禁，一次打包产出单文件便携 exe、安装版 exe 与 `McuLab-<version>-win-x64.zip`，上传三个包与 `SHA256SUMS.txt`，并在 Release 说明注明绿色 zip 用法。
- 打包门禁：校验三个产物存在且 >50 MB，绿色 zip 内必须包含 `MCU实验台.exe`、`resources/app.asar` 与随包 ARM 工具链且不含卸载器；SHA-256 覆盖三个产物。
- 冷启动实测（2.3.47 基线，见 `docs/desktop-portable-startup.md`）：绿色目录包中位 222 ms 就绪 / 657 ms 首帧（页面段 436 ms），绿色 zip 一次性解压后 355 ms / 533 ms（页面段 185 ms）；对比旧单文件便携 exe 25280 ms / 25742 ms 与安装版 211 ms / 599 ms，消除了每次启动自解压等待。

### STM32F103 TIM 细化

- SMS 位域按 RM0008 重构（复位 100、门控 101、触发 110、外部时钟 1 为 111；外部时钟 2 改由 ECE bit14 使能），新增编码器 3 双沿（TI1/TI2 双沿计数、另一路电平判向），编码器 1/2 语义迁移后保持正确。
- TIM5 时基（CR1/CNT/PSC/ARR/EGR/SR/DIER，更新事件与中断）接入 TIM2～4 的 ITR3 触发源，复位/门控/触发从模式均有用例；ICxF/ETF 滤波按采样数逐次判定毛刺（fDTS 分频仅记录口径）。
- `test-stm32.js` 884→893；`tools/check-armboard-ui.js` 85 项同步新位域；重拍 `docs/screenshots/stm32-tim-modes.png`；`docs/stm32-integration-design.md` 同步边界。
- 边界：TIM5 通道/输出比较/输入捕获/编码器未建模；fDTS 未按 fCK_INT 周期换算；批次节拍按定时器分组推进；DMA/SPI2/I2C2 未建模（访问抛 `ArmError`）。

### STC8H8K64U USB 细化

- 1 ms 帧节拍下的帧调度/带宽预算：同步端点按每帧包数、批量端点共享每帧窗口（默认 4）、中断端点按 bInterval 轮询；超预算同步包丢弃并记 DROP、窗口外 OUT 返回 NAK；`usbInfo().bandwidth` 暴露计数，API `usbHostSetBandwidth` 可调。
- 枚举自动读取字符串增加兼容开关（默认关闭，保持 2.3.47 五步枚举事务数；面板复选框或 `usbHostSetEnumAutoRead` 打开后在 step5 后串联读取 4 条字符串并如实记日志）。
- 演示固件支持 GET_STATUS（设备/接口/端点 HALT）、SET_FEATURE/CLEAR_FEATURE（端点停止）、SET_ADDRESS、SET_CONFIGURATION、GET_DESCRIPTOR、类接口 IN（0xA1/0x01）；新增第七套「复合端点 + 类请求 + 端点停止」示例（EP1 批量 64 B、EP2 中断 8 B/1、EP3 同步 16 B/1）与 C51/SDCC 导出宏。
- `test-chip8h.js` 252→277；`tools/check-chip8h-ui.js` 96→106；新增截图 `docs/screenshots/stc8h-usb-class.png`，同步 `docs/chips/stc8h8k64u.md`。
- 边界：IN 侧保持即时策略未按帧调度；帧调度为教学模型，未建模真实总线带宽/FIFO 水位线/非 EP0 握手；演示固件未实现的类请求仍 STALL。

### IDE 快照与问题搜索

- 快照恢复撤销栈持久化到 `localStorage`（`c51.restore-undo`，v1 schema，最多 1 条/1 MB 上限，坏 JSON/坏格式/旧裸条目/裸数组兜底）；刷新或重启后仍可「撤销上次恢复」，删除快照、换工程、切槽位、清空工程等路径自动清理失效退路；写盘失败退化为内存态。
- 问题搜索支持多关键词 AND（说明文本/文件名）、纯数字匹配行号、命中高亮、`当前 x / 过滤后 y · 共 z` 计数与空状态，Escape/清空恢复完整列表，筛选后上/下一个错误导航继续在过滤集内循环。
- `test-snapshot-nav.js` 68→89；`tools/check-snapshot-diff-ui.js` 17→28 项断言（含刷新后撤销、搜索增强）；重拍 `docs/screenshots/problems-{dark,filtered,light}.png`。

### 文档、截图与回归

- README / README.en 更新 2.3.48 发布表（单文件便携 exe、安装版 exe、绿色 zip、SHA256SUMS）、构建/发布说明、绿色 zip 冷启动报告链接、STM32/STC8H/IDE 能力与计数（STM32 893、STC8H 277、UI 106、快照 89、check 28）。
- 集成验证：`python build.py`、`npm run lint`、`npm run test:wording`、`npm run check:docs-images` 通过；`npm test` 17 套全绿；`npm run test:desktop` 24 项；`check-armboard-ui` 85、`check-armboard-adv-ui` 24、`check-chip8h-ui` 106、`check-snapshot-diff-ui` 28 项断言、`check-i18n-ui`、`check-a11y.js --strict` 全过。

### 构建与版本

- `package.json` / `package-lock.json` 升 `2.3.48`，`sw.js` 缓存升 `c51lab-v98`；新增 `dist:release`；重新构建 `index.html` / `hardware.html`。

## 2.3.47 — 2026-12-23（STM32 TIM 边界补齐 · STC8H USB 流传输与字符串 · IDE 快照差异/回滚 · 文档门禁与冷启动实测）

并行四项合入并统一集成：补齐 STM32F103 TIM2~4 的 TRC 捕获、ITR 门控电平与滤波编码记录；STC8H8K64U USB 增加同步端点流传输语义、UTF-16LE 多语言字符串描述符、主机自动读取字符串与更多标准请求缓存；IDE 增加快照差异对比/恢复撤销与问题面板筛选后错误跳转；README 双语截图与 CI/浏览器门禁补强，并实测 2.3.46 发布包冷启动。

### STM32F103 TIM2~4 边界补齐

- `src/stm32f103.js`：新增 TRC 捕获（CCxS=3，触发事件将 CNT 锁入 CCRx，置 CCxIF/CCxOF 并按 CCxIE 触发中断）、ITR 门控电平（SMS=4，计数使能跟随主定时器运行电平）、ETF[11:8]/ETPS[13:12] 与各通道 ICxF 滤波编码记录；修正 ETR 预分频误读 ETF 位的问题。
- `test-stm32.js` 新增 TRC/门控/滤波记录与总线边界用例（884 通过 / 0 失败，基线 878）；`docs/stm32-integration-design.md` 同步边界；`tools/check-armboard-ui.js` 增加 TIM 编码器 1、外部时钟 2（ETR）、ITR1 复位模式断言（85 项通过）。
- 边界：双沿编码器（真实 SMS=011 与模型既有复位位域冲突）、ITR3（TIM5）触发源、滤波采样时序未建模；DMA1/2、SPI2、I2C2 评估后未建模（引脚冲突或请求源未接线），访问对应地址抛 `ArmError`。

### STC8H USB 流传输、字符串与标准请求

- `src/vm.js`：端点负载按 `wMaxPacketSize` 分帧入待发队列，忙时 NAK、停止端点 STALL、同步端点不翻转数据位、固件取走首包后续投、FIFO 排空清 OPRDY；字符串描述符改为 UTF-16LE 解码（含代理对）并支持索引 0 多语言 ID 列表与合法性校验；主机新增自动读取字符串 API；控制传输完成时缓存 GET_STATUS / GET_INTERFACE / GET_CONFIGURATION / SET_INTERFACE / SET_FEATURE / CLEAR_FEATURE（端点停止）。
- `src/app.js` / `src/i18n.js` / `src/index.template.html`：端点卡片显示待发/停止状态、字符串行列出多语言 ID，「字符串 自动读取」按钮轮询读取 4 条字符串并展示结果，中英文同步。
- `src/toolchain-export.js`：C51 / SDCC 头补充标准请求码与端点停止特性选择宏。
- `test-chip8h.js` 252 通过 / 0 失败（基线 230）；`tools/check-chip8h-ui.js` 96 通过 / 0 失败（原 91）；集成后重拍 `docs/screenshots/stc8h-usb*.png`。
- 边界：同步端点按分包队列建模，未做帧速率/带宽调度；自动读取为独立主机 API，未并入固定 5 步枚举计数；演示固件对 SET_FEATURE/CLEAR_FEATURE 仍 STALL，内核已按端点停止建模。

### IDE 快照差异/回滚与问题面板筛选跳转

- `src/snapshots.js`：新增文件级增/删/改/未变与 LCS 行级差异纯逻辑 `diffProjects` / `lineDiff`。
- `src/app.js` / `src/index.template.html` / `src/style.css` / `src/i18n.js`：快照差异弹窗（对比当前工程或另一快照，展示增删行与计数）；恢复快照二次确认并留存恢复前工程，支持「撤销上次恢复」一步回滚（内存态，刷新清空）；问题面板新增关键词搜索（说明文本/文件名）并与级别筛选叠加，上一个/下一个严格按筛选后顺序循环，显示 `x / y` 与 aria-live 播报。
- `test-snapshot-nav.js` 68 通过 / 0 失败（基线 53）；新增 `tools/check-snapshot-diff-ui.js`（17 项，已接入 `test:ui`）；截图 `docs/screenshots/snap-diff-dark.png`、`snap-restore-confirm.png`、`problems-filtered.png` 等。
- 桌面冷启动：新增 `docs/desktop-cold-start-2.3.46.md`（便携版首帧中位 25742 ms、安装版 599 ms；页面段 467 ms / 394 ms）；便携版耗时主要来自 electron-builder 自解压，本轮未改启动代码。

### 展示文档、截图与门禁

- README / README.en 补入 STM32 TIM 编码器/外部时钟 2/ITR 与 STC8H USB 字符串描述符/多类型端点截图区与说明，补齐英文缺的 4 组截图；新增 `tools/shots-tim-modes.js`；`tools/check-docs-images.js` 增加图片非空与中英文 README 截图集合一致性校验。
- `tools/check-chip8h-ui.js` 补强端点类型/包长/间隔与逐条读取制造商/产品名/序列号断言；`tools/check-armboard-ui.js` 补 TIM 模式断言；CI 注释同步。

### 集成修复与全量回归

- 四分支合并冲突处理：生成文件 `index.html`/`hardware.html` 由 `python build.py` 重建；`tools/check-chip8h-ui.js` 保留双方断言（96 项）；`docs/screenshots/stc8h-usb-str.png` 用集成后界面重拍。
- 集成后验证：`python build.py`、`npm run lint` 零告警、`npm run test:wording`、`npm run check:docs-images` 通过；`npm test` 17 套全绿（编码 30、导出 15 组、讲义 222、test.js 159、STC15 199、STC12 129、STC8A 254、STC8H 252、ARM 38、STM32 884、时序 13、界面 36、诊断 22、持久化 15、快照导航 68、C51 7、ARM 工具链 38）；`npm run test:desktop` 24 项通过（首轮偶发壳回归超时，重跑通过）；浏览器验收 `check-armboard-ui.js` 85、`check-armboard-adv-ui.js` 24、`check-chip8h-ui.js` 96、`check-snapshot-diff-ui.js` 17、`check-i18n-ui.js`、`check-a11y.js --strict` 全过。

### 构建与版本

- `package.json` / `package-lock.json` 升 `2.3.47`，`sw.js` 缓存升 `c51lab-v97`；重新构建 `index.html` / `hardware.html`，同步 README / README.en / 芯片文档版本与计数。

## 2.3.46 — 2026-12-23（STM32 TIM 编码器/外部时钟 2/ITR · STC8H USB 字符串描述符与多类型端点 · IDE 快照管理与错误跳转）

并行四项合入并统一集成：补齐 STM32F103 TIM2~4 未建模的编码器模式、外部时钟模式 2 与 ITR 触发/复位；STC8H8K64U 增加 USB 字符串描述符与批量/中断/同步端点类型；IDE 增加快照重命名/导入导出与问题面板上/下一个错误跳转；对外文档、截图/GIF 与 CI 门禁同步维护，并完成 2.3.45 合并后的全量回归与集成修复。

### STM32 TIM2~4 补齐

- `src/stm32f103.js`：TIM2/TIM3/TIM4 支持编码器模式 1/2（TI1FP1/TI2FP2 计数边沿、TI2/TI1 电平决定方向、CC1P/CC2P 极性、DIR 与 UIF 状态）、外部时钟模式 2（SMS=111，ETR 引脚、ETP 极性、ETPS 预分频）与 ITR 复位/触发从模式（TIM2 更新事件复位 TIM3、触发 TIM4）；ITR3（TIM5）与 ITR 门控电平停表并写 faults，TRC、双沿编码器、DMA 保持未建模。
- `src/arm-board.js` / `src/index.template.html` / `src/style.css` / `src/i18n.js`：定时器面板显示模式、计数方向与触发源，中英文同步。
- `test-stm32.js` 新增 14 条断言（878 通过 / 0 失败，基线 867），`tools/check-armboard-ui.js` 82 项通过；`docs/stm32-integration-design.md` 同步边界说明；新增截图 `docs/screenshots/stm32-tim-modes.png`。

### STC8H USB 字符串描述符与多类型端点

- `src/vm.js`：主机支持 `GET_DESCRIPTOR(String)` 索引 0（语言 ID 0x0409）与 1~3 制造商/产品名/序列号（UTF-16LE 解码），未知索引 STALL；端点类型解析（批量/中断/同步/控制、方向、wMaxPacketSize、bInterval），访问未声明端点、IN-only 发 OUT、同步端点批量/中断收发均 STALL 并记入协议分析仪；`usbInfo()` 透出 `strings` 与端点类型。
- `src/demo-firmware.js`：新增第六套示例 `STC8H_USB_STR_DEMO_CODE`（53 B 配置描述符：EP1 批量 64 B、EP2 中断 8 B 周期 10、EP3 同步 16 B；字符串表 0~3）。
- `src/toolchain-export.js`：C51 / SDCC 头补充 `USB_DT_*`、`USB_EP_TYPE_CTRL/ISO/BULK/INT`、`USB_EP_DIR_IN/OUT`、`USB_FIFO5` 等宏与配置参考注释。
- `src/app.js` / `src/index.template.html` / `src/i18n.js`：端点类型/周期渲染、字符串信息行与独立「字符串描述符」预设分组、示例菜单入口；`test-chip8h.js` 230 通过 / 0 失败（基线 206），`tools/check-chip8h-ui.js` 91 通过 / 0 失败，新增截图 `docs/screenshots/stc8h-usb-str.png`。同步端点仅声明描述符不参与流传输，非 ASCII 字符以 `·` 占位。

### IDE 快照管理与问题面板错误跳转

- 新增纯逻辑模块 `src/snapshots.js`（名称校验、导入解析、合并去重、导出包装）与 `src/prob-nav.js`（上/下一个错误的循环与边界规则），并接入 `build.py`。
- 快照管理：重命名（空名/重名/超长校验）、导出单个/全部 JSON、导入校验 schema/版本/条目、内容去重、同名自动改名、8 条上限、兼容旧 localStorage；工程菜单补「工程快照…」入口。
- 问题面板：上一个/下一个错误按钮与 F8 / Shift+F8，跳转后自动打开文件、定位到行并高亮，无诊断时禁用；中英文 i18n 与深浅色样式同步。
- 新增 `test-snapshot-nav.js`（53 项断言）并纳入 `npm test`（现 17 套）；截图 `docs/screenshots/snapshots-dark.png`、`problems-dark.png`、`problems-light.png`。

### 展示文档、截图与 CI

- README / README.en 订正测试计数（test.js 159、ARM 工具链 38、17 套件等）、补全源码结构清单、更新桌面发布表与 `c51lab-v96`；新增 `tools/check-docs-images.js` 并接入 CI。
- 重拍网页/桌面/STC8H 展示截图与 `demo.gif`；`ci.yml` 补充 `check-armboard-adv-ui.js`、`check-lesson-nav-ui.js`、`check-lesson-run-ui.js` 与图片引用检查；`release.yml` 打包前新增 `npm run lint` + `npm test` 门禁。
- 桌面冷启动基线（Electron 45.5.0 开发模式，5 轮，空 userData）：进程就绪中位 413 ms（219~515 ms），首帧可见中位 788 ms（687~819 ms），报告见 `docs/desktop-cold-start-2.3.45.md`。

### 集成修复与全量回归

- 修复英文界面 USB 端点串残留中文：`src/i18n.js` 补「字符串描述符 / 字符串」词典，端点串内「周期」译为 Interval 并去掉前缀。
- 集成后全量验证：`python build.py` 重建；`npm run lint` 零告警；`npm run test:wording`、`npm run check:docs-images` 通过；`npm test` 17 套全绿（编码 30、导出 15 组、讲义 222、test.js 159、STC15 199、STC12 129、STC8A 254、STC8H 230、ARM 38、STM32 878、时序 13、界面 36、诊断 22、持久化 15、快照导航 53、C51 7、ARM 工具链 38）；`npm run test:desktop` 24 项通过；浏览器验收 `check-chip8h-ui.js` 91、`check-armboard-ui.js` 82、`check-armboard-adv-ui.js` 24、`check-lesson-nav-ui.js` 33、`check-lesson-run-ui.js` 205、`check-a11y.js --strict` 与 `check-i18n-ui.js` 全过。

### 构建与版本

- `package.json` / `package-lock.json` 升 `2.3.46`，`sw.js` 缓存升 `c51lab-v96`；重新构建 `index.html` / `hardware.html`，同步 README / README.en / 芯片文档版本与计数。

## 2.3.45 — 2026-12-22（STC8H 四讲讲义 · USB 协议分析仪 · USB 主机协议补齐）

五项按顺序落地：把 STC8H8K64U 的四套示例做成第 34～37 讲讲义；给 USB 从机卡片加入协议分析仪；补齐 USB 主机协议缺口（配置描述符两阶段读取与 >64 B 多包、通用控制传输 OUT 数据阶段、更多标准请求解码、STALL 与超时重试、EP5 FIFO）。随后继续把新主机能力接到界面上：新增「主机控制请求」快捷面板和第五套 88 B 长配置描述符 + 控制传输示例，并修正一条过期的 STC8 比较器界面断言；最后给协议分析仪补上「最新」「复制详情」「导出当前筛选 CSV」以及自动跟底/手动选行保留滚动位置。

### 讲义第 34～37 讲（STC8H8K64U）

- `src/lessons.js` 追加四讲：第 34 讲 `stc8h-pwm-mdu`（PWMA 1 kHz 四路与 PWMB 500 Hz 三路、MDU16 100000÷333=300 余 100、UART3 输出 `STC8H OK`）；第 35 讲 `stc8h-cmp-clock-usb`（比较器 B P3.7 对 1.19 V 输出 P3.4、T3 62.5 kHz 到 P0.5、USB 接入并设地址 0x15）；第 36 讲 `stc8h-usb-enum-echo`（EP0 两阶段枚举、EP1 回显）；第 37 讲 `stc8h-usb-multi`（配置描述符 60 B、EP1~EP3 各自回显）。
- `src/app.js` 新增对应判定函数并接入 `waitLessonCheck`：USB 讲义的判定改为轮询枚举完成和回显日志，不再依赖固定 280 ms 等待。
- `test-lessons.js`（222 条）、`tools/check-lesson-nav-ui.js`（五组 16/7/7/3/4 讲，33 条）、`tools/check-lesson-run-ui.js`（37 讲载入并运行，205 条）同步扩展。
- 第 36/37 讲说明文字与示例注释同步为「先读 9 B 配置头拿 wTotalLength，再读全长」的两阶段流程。

### USB 协议分析仪

- `src/vm.js` 新增 `usbTraceAdd`，记录 `BUS / SETUP / IN / OUT / STATUS` 事务，字段含 `seq/t/kind/ep/dir/pid/len/status/name/note/setup/data`；枚举、EP 收发、NAK、STALL 均入迹，环形保留最近 40 条；`usbInfo()` 暴露 `trace/traceSeq/traceSession`，新增 `usbClearTrace()`。
- `src/index.template.html` 的 USB 卡片新增时间线、计数、暂停/继续、清空、详情区；`src/app.js` 新增 `renderUsbTrace` 与交互（暂停冻结快照、继续补齐、点击历史行固定查看详情）；`src/style.css` 与 `src/i18n.js` 同步样式与英文标签。
- 详情区解码 `bmRequestType/bRequest/wValue/wIndex/wLength`、SETUP 原始 8 字节与 IN/OUT 数据十六进制 + ASCII。
- `tools/check-chip8h-ui.js` 扩充到 72 条，覆盖 5 步枚举事务数（单端点 16 条、多端点 18 条）、两阶段配置头/全长行、暂停冻结（18 条）与继续补齐（20 条）、清空归零、主机控制请求面板、第五套长描述符示例、自定义 SETUP 与筛选器；重拍 `docs/screenshots/stc8h-*.png`。

### USB 主机协议补齐

- 枚举改为 5 步：`GET_DESCRIPTOR(Device)` → `SET_ADDRESS(0x15)` → `GET_DESCRIPTOR(Config · 头 9 B)` → `GET_DESCRIPTOR(Config · 全长)` → `SET_CONFIGURATION(1)`；校验配置头与完整长度，EP0 多包读取支持配置描述符 >64 B（已用 88 B / 10 端点固件验证 9 + 64 + 24 三笔事务，并正确解析 EP5）。
- 新增 `VM.prototype.usbHostControl(setup, opts)` 及 `usbControlName`：支持任意标准/类/厂商控制请求；IN 数据阶段多包（每包 64 B、最多 16 包）；OUT 数据阶段按 64 B 分包并等待固件 SOPRDY；无数据请求走状态阶段；`timeoutMs`（默认 40 ms）与 `retries` 超时重试；STALL 直接失败不重试；结果写入 `lastCtrl` 并累计 `ctrlCount/ctrlRetries/ctrlSeq/ctrlBusy`。
- 标准请求名补全：`GET_STATUS`（设备/接口/端点）、`GET_CONFIGURATION`、`SET_CONFIGURATION`、`SET_ADDRESS`、`SET_INTERFACE`、`GET_INTERFACE`、`SET_FEATURE`、`CLEAR_FEATURE`。
- EP5 FIFO 修正并验证 `FIFO5=0x25` 可读写回显；`test-chip8h.js` 扩到 195 条，新增长描述符多包拼接、EP5 收发、`GET_CONFIGURATION`、`GET_STATUS`、厂商 OUT 数据阶段、STALL、屏蔽 USB 中断后的超时重试 2 次、示例 5 固件端到端控制传输等断言。

### 继续优化：主机控制请求面板 + 第五套长描述符示例

- `src/demo-firmware.js` 新增 `STC8H_USB_CTRL_DEMO_CODE`（示例 5）：设备 VID 0x1209 / PID 0x0005，配置描述符 88 B 声明 EP1~EP5 五对 IN/OUT 8 B 端点；EP0 分 64+24 两包发送配置描述符，支持 `GET_STATUS`、`GET_CONFIGURATION`、`GET_INTERFACE`、`SET_INTERFACE`，厂商 `0x40/0x10` OUT 数据阶段写入 `WrBuf/P1/P2`、`0xC0/0x11` IN 读回；`interrupt 24` 处理 EP1~EP5 回显。
- `src/index.template.html` / `src/style.css` / `src/app.js` / `src/i18n.js` 在 USB 卡片新增「主机控制请求」面板：`GET_STATUS`、`GET_CONFIG`、`GET_IFACE`、`厂商 OUT→IN` 四个快捷按钮，枚举完成后启用，显示 ACK/STALL 结果与返回数据，并实时写入协议分析仪；无未实现请求时返回 `STALL`，厂商按钮按 `OUT 写 AB CD → IN 读回 AB CD` 顺序执行。
- 工程菜单新增「打开 USB 控制传输示例工程（STC8H）」；第二轮优化在面板内加入可展开的「自定义 SETUP」编辑器（`bmReq`、`bReq`、`wValue`、`wIndex`、`wLen` 与 OUT 数据十六进制输入，含字段校验、方向判定、wLength 上限 1024 和错误提示）；协议分析仪加入筛选下拉（全部 / 仅错误 NAK/STALL/超时 / EP0 控制 / EP1~EP5），筛选后自动选中最新可见事务并显示 `显示 n / total`，无匹配时给出空状态。
- `tools/check-chip8h-ui.js` 覆盖 88 B 配置描述符 15 条枚举事务、四次控制请求后共 30 条事务、EP5 回显与面板状态、自定义 SETUP 校验/收发与筛选器（72 条全通过）；`test-chip8h.js` 覆盖示例 5 固件的五步枚举、标准/厂商控制请求、STALL 与 EP5 收发（195 条全通过）。
- 协议分析仪操作优化：筛选栏新增「最新」按钮（取消手动固定、滚回底部并选中最后一条）；手动选行后列表刷新会保留当前滚动位置，未手动选行且未暂停时自动跟随底部；新增「复制详情」（优先异步剪贴板，失败回退 `execCommand`）与「导出 CSV」（导出当前筛选结果，UTF-8 BOM，文件名 `usb-trace-<筛选>.csv`）；无可选/可导出事务时按钮置灰，并在操作行显示短暂提示。`tools/check-chip8h-ui.js` 扩到 76 条并新增截图 `docs/screenshots/stc8h-usb-trace-actions.png`。
- `tools/check-lesson-stc8-wdt-cmp-ui.js` 第 187 行文案断言同步为「CMP+ ADC 5.00V > CMP- REF 1.34V · 出 P4.1」，该脚本 36 项通过。
- README / README.en / `docs/chips/stc8h8k64u.md` 同步为五套 STC8H 示例、主机控制请求面板、自定义 SETUP 与筛选器；新增截图 `docs/screenshots/stc8h-usb-ctrl.png`、`docs/screenshots/stc8h-usb-trace-filter.png`。

### 2.3.45 体验与内核边界收口（发布冻结，仅本地验证）

- **USB / STC8H 体验**：USB 协议分析仪两个 `<details>` 分区修复折叠（补 `.usb-fold:not([open]) > .usb-fold-body { display:none }`），390px 窄屏设备卡片网格改为 `minmax(0,1fr)` 且控制状态/事务计数省略溢出；新增自定义 SETUP 预设（status/config/vendor-in/vendor-out）、最近 5 条历史（本地持久化、非法请求不记录）与「复制结果」（按当前语言提示）；补齐英文 STC8H 专项验收与动态文案。新增截图 `docs/screenshots/stc8h-usb-fold-390.png`。
- **跨芯片仿真内核**：STC8A / STC8H T2 统一支持 `T2_CT` 外部计数（P3.1/T2 下降沿、溢出中断 12、非影子芯片卡片直接显示 `T2H/T2L` 重装值）；STC8H 新增 USB 占用 P3.0/P3.1 与串口1/T2 的引脚冲突检测、EAXFR 严格/宽松双路径回归、`IAP_TPS=0` 时 IAP 拦截置 `CMD_FAIL`；STC15 UART2 接收溢出统计与日志接入开发板串口卡片（收/丢帧显示与标红）。STC8H 开发板补「定时器 T2 · 外部计数」浏览器验收与截图 `docs/screenshots/stc8h-t2.png`。
- **STM32**：USART1–3 RX 从整字节注入升级为按波特率线路逐位采样（起始位中点有效性检查、8/9 位、可选校验、1/2 停止位、FE/PE/ORE 标志、EIE/PEIE 错误中断、64 字节队列、假起始位丢弃）；TIM2–4 支持向下计数、中央对齐（周期 2×ARR 与方向翻转）、输入捕获（ICxPSC 1/2/4/8、CCxP 极性、CCxIF/CCxOF、CCxIE）、从模式复位/门控/触发/外部时钟模式 1（ETR/ITR 触发源），编码器模式 SMS=1/2 与外部时钟模式 2 仍停表并写 faults；开发板定时器卡片对捕获通道显示捕获次数。
- **回归与全量验证**：`test-chip.js` 199、`test-chip8.js` 254、`test-chip8h.js` 206、`test-stm32.js` 867（新增 TIM2~4 向下/中央/捕获/从模式与 USART 逐位采样共 42 条）；`tools/check-chip8h-ui.js` 87、`tools/check-uart2-spi-ui.js` 31、`tools/check-chip8-ui.js` 99、`tools/check-i18n-ui.js` 全过；`npm run lint`、`npm run test:wording`、`npm test` 全绿（导出/工具链/固件 HEX 装载闭环测试保持通过）。`ci.yml` 的 Windows 浏览器任务新增 `check-chip8h-ui.js`。桌面壳回归（`test-desktop.js`）同步通过；本轮按用户要求不执行 git push、tag、Release、Pages 与桌面打包安装。
- **文档同步**：README / README.en / `docs/chips/stc15f2k60s2.md` / `stc8a8k64s4a12.md` / `stc8h8k64u.md` 更新测试条数、T2 外部计数跨芯片说明、STM32 USART/TIM 边界与截图区；CHANGELOG 增补本节。

### 构建与版本

- `package.json` / `package-lock.json` 升 `2.3.45`，`sw.js` 缓存升 `c51lab-v95`；重新构建网页产物，更新 README / README.en / `docs/chips/stc8h8k64u.md`。

## 2.3.44 — 2026-12-22（讲义载入后直达 IDE · 修复首次切换引脚板闪现电路实验台）

讲义里的配套例程点「载入并运行」后直接切到 IDE 页查看代码与运行状态；同时修复第一次切换「开发板 → 引脚板」时 iframe 先闪出约 0.1～0.3 秒电路实验台的问题。

### 讲义例程体验

- `src/app.js`：`runLessonNow` 载入代码并保存工程后调用 `setPage('code')`，自动切到 IDE 页并提示「例程已载入 IDE，正在编译运行…」；编译失败也跳到 IDE，并提示查看下方「编译输出」。
- 详细判定仍写入讲义里的判定条；当用户已经离开讲义页时，IDE 底部用 toast 显示短结果（通过 / 未通过 / 编译失败），不打断在 IDE 里看代码和开发板。
- 学生自己写过代码时仍然先在讲义里提示确认并保存快照，点「确认载入」后才载入并跳转 IDE；390 宽移动端同样生效。
- `tools/check-lesson-run-ui.js` 扩展为 173 项：每条例程载入前先回到讲义页，新增「载入后自动跳到 IDE 页」「IDE 编辑器拿到例程代码」「确认载入后也跳 IDE」「390 宽也自动跳 IDE」断言。

### 引脚板首帧修复

- 原因：引脚板 iframe 与电路实验台共用 `hardware.html`，源码初始把 `#page-lab` 写为默认 `.page.on`，底部桥接脚本最后才按 `#pindemo` 切页；首次加载在桥接脚本执行前会把默认的电路实验台画出来。
- `src/hardware.html` 在嵌入模式启动脚本里提前按 URL hash 给 `<html>` 加 `boot-pindemo` / `boot-eda` / `boot-calc`，并新增对应 CSS 在首帧隐藏 `#page-lab`、直接显示目标页；桥接脚本 `applyView` 接管后移除 boot 类。
- 无头浏览器探测：修复前 iframe `loading` 阶段显示 `page-lab`（电路实验台），完成后才切 `page-pindemo`；修复后 `loading` 阶段即为 `html=ios.embed.boot-pindemo`，计算样式 `lab=none / pin=flex`，完成后 `pin-bridged` 正常保持引脚板。

### 构建与版本

- `package.json` / `package-lock.json` 升 `2.3.44`，`sw.js` 缓存升 `c51lab-v94`；重新构建并打包桌面版免安装包与安装版。

## 2.3.43 — 2026-12-22（桌面版统一皮肤 · 启动与首屏体验优化 · 安装包瘦身 · 代码拆分）

修复桌面版打开后样式与网页版不一致的问题：Electron 外壳不再移除 `ios` 皮肤类，桌面窗口保留自定义标题栏与窗口按钮，其余界面（配色、圆角卡片、编辑器、按钮、菜单）全部沿用网页版同一套皮肤；同时完成一轮桌面版启动、首屏、体积与代码结构优化，重打桌面版安装包与便携包，同步 2.3.42 的所有新功能。

### 桌面外壳与样式

- `src/index.template.html`：桌面初始化只加 `desktop` 类，不再 `classList.remove('ios')`；桌面版与网页版共用同一套深色/浅色变量与组件样式，`desktop-chrome` 标题栏、菜单、主题开关继续由 `html.desktop` 规则控制。
- 桌面版此前因为去掉 `ios` 会退回旧的非 iOS 样式（旧配色、粗边框按钮、旧卡片排版），2.3.29 安装包尤其明显；现在改为统一皮肤，浅色/深色都与线上「深夜仪表台」一致。
- `test-desktop.js`：新增桌面版皮肤回归断言（`html` 同时包含 `ios` 与 `desktop`，`--accent` 为 `#4da3ff`，网页页头隐藏），桌面壳回归增至 24 项。

### 启动与首屏体验

- 新增 `tools/minify-built.js`，`build.py` 生成页面后调用 esbuild 压缩内联 CSS/JS：`index.html` 由约 2309 KB 降到 1729 KB（省 25%），`hardware.html` 由约 892 KB 降到 550 KB（省 38%）；未安装 `node_modules` 时自动跳过，仍输出可用单文件，调试可用 `MCU_BUILD_NO_MINIFY=1` 跳过压缩。
- `desktop/main.js` 改为立即显示窗口（`show: true`），先出现深色窗口骨架再由内联样式/脚本完成首帧绘制，不再等待 `ready-to-show` 才显示窗口，减少“点了没反应”的等待感。
- 空白工程编辑器新增空状态引导层：`main.c` 为空时在编辑区中央显示「main.c 还是空的 / 写代码按「运行」，或打开示例工程」，不拦截鼠标，输入第一个字符即自动隐藏；英文界面同步翻译。

### 代码结构与文档

- 7 段 STC8 / STC8H 示例固件源码从 `src/app.js` 拆到独立模块 `src/demo-firmware.js`，构建时内联在 `app.js` 之前；`test-chip8.js` 同步读取两份源码继续抽取示例真跑回归，`eslint src` 通过。
- README / README.en 更新桌面回归为 24 项、补充 `demo-firmware.js` 与 `minify-built.js` 结构说明，并重拍 `docs/screenshots/desktop-*.png`（统一皮肤 + 空状态引导）。

### 打包与版本

- `package.json` 新增 `electronLanguages: ["zh-CN", "en-US"]` 与 `compression: "maximum"`：安装包只保留中英文语言包（55 个 `.pak` 约 48.8 MB 缩到 2 个），同时使用最大压缩；ARM 工具链保持已验证的 60 文件精简集，不再裁掉必需组件。
- `package.json` / `package-lock.json` 升 `2.3.43`，`sw.js` 缓存升 `c51lab-v93`；重新运行桌面双包打包，本机覆盖安装到 2.3.43。
- 桌面版包含 2.3.39~2.3.42 的 STC8H8K64U 六号芯片、USB 从机协议层、多端点主机调度与第四套示例，以及本轮统一皮肤、启动/首屏/体积/结构优化。

## 2.3.42 — 2026-12-22（STC8H8K64U USB 主机多端点：EP1~EP5 调度 · 端点选择 · 第四套示例）

把 2.3.41 只支持 EP1 的简化主机扩成多端点调度：解析配置描述符里的全部端点，枚举后按端点校验 MAXP，主机可向任意已配置的 OUT 端点发包并自动接收各 IN 端点回显；板级 USB 卡片新增端点列表、EP1~EP5 选择与带端点号的日志，并新增第四套示例工程。

### 内核与外设（`src/vm.js`）

- 配置描述符解析改为收集 EP1~EP5 所有端点描述符的 `inMaxp/outMaxp`、传输类型与 interval，保存到 `host.descEps`；`SET_CONFIGURATION` 时逐个核对固件 `INMAXP/OUTMAXP` 与描述符一致，写入 `host.configured` 与 `configuredCount`，全部一致才标记 `epConfigured`；缺端点或 MAXP 不一致时保持已枚举但标记端点未就绪。
- 主机发送 `usbHostSend(bytes, epNum)`：`epNum` 默认 1（兼容 2.3.41 调用）；校验端点号 1~5、必须在配置描述符中声明且 OUT 已配置；按所选端点 MAXP 截断/补 0，置 `OUTCSR1` 与 `INTROUT1` 对应位（`1 << epNum`），日志记录 `ep`，按端点累计 `outByEp`。
- 主机接收 `usbHostAdvance`：遍历 EP1~EP5 中已配置的 IN 端点，发现 `INIPRDY` 即取包、清 CSR、记日志、置 `INTRIN1` 对应位（`1 << epNum`）并按端点累计 `inByEp`；日志上限 12 条。
- `usbInfo()` 新增 `endpoints`（每个端点的 IN/OUT CSR、MAXP、FIFO 长度、描述符声明与配置状态、描述符 MAXP）、`configuredCount`、`hostOutByEp/inByEp`，`hostLog` 条目带 `ep` 字段；保留原有 `ep1` 摘要字段兼容旧 UI/测试。

### 板级 UI 与示例

- USB 卡片新增「端点」摘要行（列出已配置的 `EPn IN/OUT 8 B`）与发送端点下拉（EP1~EP5）；发送输入框改为固定提示「文字发 OUT（≤8B）」；未声明或未配置的端点发送时在控制台给出明确原因且不清空输入。
- EP1 日志区改称「EP 日志」，每行显示端点号与前缀：`> EP2 OUT ...` / `< EP2 IN  ...`；枚举状态显示「已枚举 · N 个端点就绪」；既有 EP1 摘要、主机 OUT/IN 总计数保留。
- 工程菜单新增「打开多端点 USB 回显示例工程（STC8H）」：设备描述符 PID 0x0003，配置描述符 60 B 声明 EP1~EP3 共 3 对 IN/OUT 8 字节端点；`SET_CONFIGURATION` 循环配置 EP1~EP3，`interrupt 24` 按 `INTROUT1` 位逐个读 FIFO1~3 并回写到对应 IN FIFO，打开全部 IN/OUT 中断使能。

### 测试、文档与版本

- `test-chip8h.js` 扩至 157 条：新增 EP1/EP2 多端点固件回归——描述符解析 2 个端点、EP2 发送/补零/上一包未取走拒绝、EP2 OUT→IN 回显与按端点计数、同固件 EP1 再回显、未声明 EP3 与非法端点号拒绝、EP2 CSR/FIFO 清空。
- `tools/check-chip8h-ui.js` 扩至 43 条：更新既有示例 3 的端点文案/日志前缀断言，新增第四套示例打开、3 个端点就绪与列表、下拉选项、EP2/EP3 切换发送回显、EP4 拒绝保留输入、截图 `docs/screenshots/stc8h-usb-multi.png`。
- `docs/chips/stc8h8k64u.md`、README / README.en、`docs/chip-architecture.md` 同步 2.3.42 口径；`package.json` / `package-lock.json` 升 `2.3.42`，`sw.js` 缓存升 `c51lab-v92`。

### 已知边界

- 主机仍为教学简化模型：仍只发 4 个标准请求、每端点单包 8 字节、IN 包在固件置 `INIPRDY` 后由主机自动取走；未模拟批量/同步端点的分包与传输类型节拍、控制传输 OUT 数据阶段、配置描述符超过 64 B 的示例固件分包（主机本身支持多包读取，示例 4 用 60 B 单包）。

## 2.3.41 — 2026-12-21（STC8H8K64U USB 从机协议层：EP0 枚举 · EP1 收发回显 · 中断向量 24 · 简化主机）

把 2.3.40 的 USB 基础寄存器模型扩成可用的从机协议层：SIE 间址端点寄存器与 FIFO、EP0 控制传输、简化主机自动枚举、EP1 IN/OUT 数据包收发与中断向量 24 派发；板级 USB 卡片升级为「USB 从机 · 枚举与端点」，并新增第三套示例工程与主机发送交互。

### 内核与外设（`src/vm.js`）

- SIE 间址寄存器补全：`INDEX`、`INMAXP`、`CSR0/INCSR1`、`INCSR2`、`OUTMAXP`、`OUTCSR1`、`OUTCSR2`、`COUNT0/OUTCOUNT`、`OUTCOUNT2`、`FIFO0~4`；`INTRIN1/INTROUT1/INTRUSB` 支持读后自动清标志，并兼容写 1 清。
- 端点与 FIFO：新增 `ep0`（maxp 默认 64、CSR0、COUNT、OUT/IN FIFO、DATEND、IPRDY）与 `ep1~ep5`（IN/OUT 各自 CSR、MAXP、FIFO）；`USBCON.ENUSB+PUEN` 接入或断开、`USBRST` 时重置端点与主机状态并置 `RSTIF`。
- EP0 控制传输：处理 `SOPRDY/SSUEND/IPRDY/DATEND/STSTL` 等状态位；支持多包 IN 数据（最多 8 包）与无数据状态响应；EP0 STALL 可被主机识别并结束枚举。
- 简化主机：接入 1 ms 后自动按序发 `GET_DESCRIPTOR(Device)` → `SET_ADDRESS(0x15)` → `GET_DESCRIPTOR(Config)` → `SET_CONFIGURATION(1)`；校验设备/配置描述符、检查 `FADDR=0x15`、解析并核对 EP1 IN/OUT 的 MAXP；成功后进入已枚举状态。
- EP1 收发：主机 `usbHostSend` 向 EP1 OUT 写最多 8 字节包（不足补 0x00），固件读 FIFO 后写回 FIFO1 + `INIPRDY`，主机在 IN 事务取走并记录日志、收发计数与 `EP1OUTIF/EP1INIF`；未接入、未枚举、EP1 未配置或上一包未取走时返回失败原因。
- 中断与帧号：`IE2.EUSB`（bit7 位别名）与 EA、`INTRIN1E/INTROUT1E/INTRUSBE` 一起参与 USB 中断判定，`serviceUsb` 在 `tick` 中派发向量 24 的 ISR，返回后继续推进主机；修正 2.3.40 `FRAME` 把毫秒当微秒的计时错误，改为每 1 ms 递增 1 帧。
- `usbInfo()` 新增枚举状态/步骤/请求名/失败原因、VID/PID、主机日志与 OUT/IN 计数、EP0/EP1 摘要等字段，供板级 UI 使用。

### 导出（`src/toolchain-export.js`）

- 新增 `STC8H_USB_MACROS`：`EUSB`、`USB_*` SIE 偏移（`USB_CSR0=0x11`、`USB_FIFO0=0x20` 等）与 CSR0/INCSR1/OUTCSR1/中断标志位宏；C51 与 SDCC 的 STC8H 头文件同步导出，注释改写为 USB 协议层 SIE 与位宏。

### 板级 UI 与示例

- USB 卡片改为「USB 从机 · 枚举与端点」：保留寄存器摘要，新增枚举进度/请求/结果与 VID·PID·地址提示、EP0 与 EP1 IN/OUT 摘要、主机 OUT/IN 计数、EP1 日志（十六进制 + ASCII）；枚举失败时显示原因并提示检查描述符与状态位。
- 新增主机发送区：输入最多 8 字节文字（UTF-8 截断）点「发送」或按回车写入 EP1 OUT，控制台输出发送提示；发送成功后清空输入框。
- 工程菜单新增「打开 USB 枚举 + EP1 回显示例工程（STC8H）」：设备描述符 VID 0x1209 / PID 0x0001，配置描述符含 EP1 IN(0x81)/OUT(0x01) 各 8 字节中断端点；固件用 `interrupt 24` 响应 SETUP、读 FIFO1 回写到 IN FIFO1，并打开 `IE2 |= 0x80; EA = 1;`。枚举完成后可直接在卡片里发文字看回显。
- 既有示例 2 仍只做 USB 接入、不打开 USB 中断，因此卡片停在枚举中 `GET_DESCRIPTOR(Device) 等待 EP0`，用于演示未响应主机时的提示。

### 测试、文档与版本

- `test-chip8h.js` 扩至 151 条：更新 INTRUSB 读清断言，新增 EUSB 位别名、USB 协议层枚举/描述符/帧号、HELLO 经 EP1 OUT→IN 回显、连续第二包、未枚举发送拒绝、EP0 STALL 失败、INTRIN1 读清与 USB 导出宏断言。
- `tools/check-chip8h-ui.js` 扩至 36 条：新增第三套示例菜单与运行、自动枚举卡片状态、发送 HELLO 后 OUT/IN 日志与计数、清空输入/FIFO 恢复断言，并新增截图 `docs/screenshots/stc8h-usb.png`，重拍其余 STC8H 截图。
- `docs/chips/stc8h8k64u.md`、README / README.en、`docs/chip-architecture.md` 同步 2.3.41 口径；`package.json` / `package-lock.json` 升 `2.3.41`，`sw.js` 缓存升 `c51lab-v91`。

### 已知边界

- 主机是面向教学的简化模型：只发 4 个标准请求、只配置并收发 EP1 的 8 字节包，不模拟真实总线时序、重试/超时、热插拔多设备、控制传输 OUT 数据阶段、其他端点/接口类协议与中断间隔节拍。

## 2.3.40 — 2026-12-21（STC8H8K64U 补齐：比较器 B 版 · T3/T4 时钟输出 · USB 基础寄存器 · 引脚冲突检查）

把第六颗芯片从预览继续补齐：B 版 4P2N 比较器、T0～T4 可编程时钟输出（接入外部引脚波形与板级卡片）、USB 从机基础寄存器/连接状态面板与第二套示例工程；`pinConflicts` 同步覆盖高级 PWM、UART3/4、硬件 I2C、时钟输出与比较器 B 的物理脚。

### 内核与外设（`src/vm.js`）

- 时钟输出：STC8H 核表 `clockOut` 扩为 T0～T4 五项（T0 `INTCLKO.0`→P3.5、T1 `.1`→P3.4、T2 `.2`→P3.0、T3 `T4T3M.0`→P0.5、T4 `T4T3M.4`→P0.7）；T3/T4 受 `T3T4PIN` 控制切到 P0.1/P0.3，写该寄存器后立即改道；新增 `clockOutPin()/clockOutOn()` 统一解析脚位与使能，`serviceTimers` 按溢出率 ÷ 2 逐拍翻转引脚，`clockOutSnapshot` 按 `core.timerOrder` 输出五行。
- 比较器 B 版 4P2N：新增 XFR 别名 `CMPEXCFG`（0xFEAE）与复位值；`CMPPS[1:0]` 选 CMP+（P3.7 / P5.0 / P5.1 / ADC）、`CMPNS` 选 CMP-（P3.6 / 内部 1.190 V REF）、`CHYS[7:6]` 选 0/10/20/30 mV 迟滞；`cmpInputs()` 解析输入源，`cmpMillovolt` 与 `cmpInfo()` 改用新模型并返回输入源、迟滞与摘要；STC8H 不再按 `CMPCR1.PIS/NIS` 选输入。
- USB 从机基础模型：`USBCON`(0xF4)、`USBADR`(0xFC)、`USBDAT`(0xEC)、`USBCLK`(0xDC，复位 0x20) 入 SFR 表；`USBCON.ENUSB+PUEN` 接入置 `INTRUSB.RSTIF`、撤下断开并清 FADDR；`USBRST` 复位 SIE；`USBADR.7=1` 读 SIE 并自清 BUSY，AUTORD 自动递增；`USBDAT` 写入 `FADDR`（bit7 自清）、写 1 清 `INTRIN1/INTROUT1/INTRUSB` 标志、其余入寄存器；11 位 `FRAME` 随虚拟毫秒推进；`usbInfo()` 向界面输出完整摘要。
- 引脚冲突：`pwmAdvGroupInfo` 每通道补 `oeP/oeN`，按 PWMA/PWMB 三组引脚报 `PWMn 输出`/`PWMnN 互补输出`；UART3/4 报 `串口3/4 接收/发送`；硬件 I2C 报 `I2C SCL/SDA`；时钟输出统一报 `Tn 时钟输出`；B 版比较器启用时占用 `CMP+`/`CMP-` 物理脚。

### 导出（`src/toolchain-export.js`）

- 修正 2.3.39 遗留错误：C51 头 `T3CLKO/T4CLKO` 掩码改为 `0x01/0x10`（原误写成与 T3R/T4R 重复的 `0x08/0x80`），补 `T3T4SEL`、`ENUSB`、`USBRST`、`PUEN`。
- C51 / SDCC 头补 `USBCON/USBADR/USBDAT/USBCLK` 与 XFR `CMPEXCFG 0xFEAE`；导出头注释同步写明 USB 基础 SFR 与比较器扩展配置。

### 板级 UI 与示例

- 「可编程时钟输出」卡片新增 T3/T4 两行（仅 STC8H 显示）与说明行（INTCLKO / T4T3M / T3T4PIN），STC8H 下与既有 T0～T2 一起显示；切回 STC8A 时 T3/T4 行收起但卡片保留。
- 比较器卡片新增「正端 / 负端 / 迟滞」一行（仅 B 版芯片显示），摘要行写明 `CMP+ P3.7 5.00V > CMP- REF 1.19V · 出 P3.4`。
- 新增「USB 从机 · 基础寄存器」卡片（仅 STC8H 显示）：接入状态、USBCON、上拉、地址、USBADR/USBDAT、POWER、INTRUSB、FRAME、INMAXP、INDEX、挂起中断与读写/复位计数。
- 工程菜单新增「打开比较器 + T3 时钟输出 + USB 示例工程（STC8H）」：P3.7 对内部 1.19 V、CMPO 出 P3.4、T3 输出 62.5 kHz 到 P0.5、USBCON=0x90 接入主机并设地址 0x15。

### 测试、文档与版本

- `test-chip8h.js` 扩至 135 条：比较器段改写为 B 版，新增时钟输出、USB 基础寄存器、引脚冲突与导出头断言。
- `tools/check-chip8h-ui.js` 扩至 30 条：新增 T3/T4 与 USB 卡片显隐、比较器 B 字段、第二套示例运行结果与切回 STC8A 的回归断言；重新生成 3 张旧截图并新增 `stc8h-cmp-usb.png`、`stc8h-clock.png`。
- `docs/chips/stc8h8k64u.md`、README / README.en、`docs/chip-architecture.md` 同步 2.3.40 口径与剩余边界；`package.json` / `package-lock.json` 升 `2.3.40`，`sw.js` 缓存升 `c51lab-v90`。

### 已知边界

- USB 只做基础寄存器与连接/复位/帧号状态，不做枚举、端点 CSR0/COUNT0/OUTMAXP 与数据收发，USB 中断只进入挂起摘要，不派发到 ISR；`IAP_TPS` 不影响模拟耗时；EAXFR 对按名访问的 XFR 别名仍保持宽松。

## 2.3.39 — 2026-12-21（第六颗芯片 STC8H8K64U：T3/T4 · UART3/4 · 高级 PWM PWMA/PWMB · MDU16 · 15+1 路 ADC）

这一版新增第六颗可切换预览芯片 **STC8H8K64U**（24 MHz、纯 1T、64 KB Flash / 256 B IRAM / 8 KB XRAM、LQFP64）：内核接入 P0～P7、T0～T4、UART1～4、SPI 与硬件 I2C 四组引脚、15+1 路 12 位 ADC（通道 15 内部 1.190 V 基准）、高级 PWM PWMA/PWMB 各 4 通道（互补 N、死区 DTR、MOE、引脚组切换、中断 26/27）、MDU16 硬件乘除法器、看门狗、IAP/EEPROM 与模拟比较器；C51 / SDCC 头文件、板级卡片、示例工程与浏览器验收一并补齐。

### 内核与外设（`src/vm.js`）

- 注册 `STC8H8K64U_CORE`：`stc8h8k64u`，24 MHz，`usPerCycle=1/24`，64 KB Flash、256 B IRAM、8 KB XRAM、LQFP64；芯片表顺序为 STC89C52RC → STC15F2K60S2 → STC12C5A60S2 → STC8A8K64S4A12 → STC8H8K64U → STM32F103C8T6。
- GPIO：P0～P7 字节/位读写，P4～P7 同步右侧扩展口排针；`P0M0/P0M1`～`P7M0/P7M1` 模式寄存器；`P_SW2.EAXFR` 门控 0xFCxx / 0xFExx 扩展区 xdata 访问，教学别名保留直接按名访问（宽松差异已在芯片说明中注明）。
- 定时器 T3/T4：`T4T3M` 启停与 12T/1T 选择、`T3H/T3L`、`T4H/T4L`、`TM3PS/TM4PS` 预分频、`AUXINTIF.T3IF/T4IF`、`IE2.ET3/ET4`（向量 19/20）、`T3T4PIN` 切到 P0.0~P0.3；`writeBitAlias` 补 `T3R`/`T4R` 启停分支。
- UART3 / UART4：`S3CON/S3BUF`、`S4CON/S4BUF`，向量 17/18，默认 P0.0/P0.1 与 P0.2/P0.3，可切 P5.0/P5.1 与 P5.2/P5.3；波特率源可选 T2/T3/T4，收发帧独立计时；UART2 备用引脚改为 P4.6/P4.7（与 STC8A 不同）。
- SPI：主机/从机四组引脚（默认 SS=P5.4、MOSI=P1.3、MISO=P1.4、SCLK=P1.5，第四组 SCLK=P3.2）；硬件 I2C 四组引脚由 `P_SW2` bit5:4 选择（00 P1.5/P1.4、01 P2.5/P2.4、10 P7.7/P7.6、11 P3.2/P3.3）。
- ADC：15 路外部 + 1 路内部 1.190 V 基准（共 16 通道），12 位左对齐默认换算，`ADCCFG.SPEED` 分档，`ADCTIM/ADCEXCFG` 收录。
- 高级 PWM：PWMA（基址 0xFEC0）与 PWMB（0xFEE0）各 4 通道，`CR1/CCMR1~4/CCER1~2/PSCRH·L/ARRH·L/CCRxH·L/DTR/OEN`；PWMA 默认 PWM1=P1.0/P1.1（P/N 互补）、PWM2=P5.4/P1.3、PWM3=P1.4/P1.5、PWM4=P1.6/P1.7，PWMB PWM5~8=P2.0~P2.3；`PWMA_PS/PWMB_PS` 切引脚组；输出受通道使能、PWM 模式 1/2、`ENO`、`OEN.MOE` 与 `CEN` 控制，逐拍更新占空比与引脚。
- MDU16：0xFCF0~0xFCF7（MD3~MD0 32 位 A、MD5/MD4 16 位 B、ARCON 模式、OPCON ENOP 启动/MDOV 完成与除零错误），支持 16×16、16÷16、32÷16、左右移与规格化；`mdu16Info()` 提供 UI 快照。
- 看门狗、EEPROM/IAP（`IAP_TPS`）、比较器（1.190 V 基准，P3.4/P4.1）接入既有第三批外设模型；`pwmAdvInfo()` / `uart34Info(n)` / `serial34Baud(n)` / `uart34Pins(n)` / `mdu16Info()` / `cmpInfo()` 供界面调用。

### C51 / SDCC 导出（`src/toolchain-export.js`）

- 新增 `CHIP_PROFILES.stc8h8k64u`：器件 STC8H8K64U、64 KB Flash、8 KB XRAM、256 B IRAM、24 MHz，附带 `STC8H8K64U.H` 与 `REGX52.H` 兼容垫片。
- `STC8H_C51_SFRS/BITS/MACROS/XSFRS` 与 `stc8hC51Header()`：P4~P7、PxM、T0~T4、S2~S4、SPI、ADC、IAP_TPS、CMPCR1/2、T4T3M 等 SFR；`IE2/AUXINTIF/T4T3M` 位名用 `#define` 宏；XFR / MDU / PWMA / PWMB 用 `XBYTE[addr]` 宏（0xFE00、0xFE10、0xFE80、0xFEA2、0xFEA8、0xFEAC、0xFEAD、0xFCF0~FCF7、0xFEC0/FEE0 等）。
- SDCC 侧同步生成 `stc8h8k64u.h`：扩展 SFR、位名、绝对地址 xdata 宏与 PWM/MDU 地址宏；`SDCC_SFR_ADDR` 补 `IAP_TPS:0xF5`、`ADCCFG:0xDE`；Keil/SDCC README 增加 STC8H 说明。

### 板级 UI、示例与文档

- 芯片菜单自动列出六颗芯片（STC8H8K64U 位于 STC8A 与 STM32 之间，标明「24MHz · 1T · 8051 · 预览」）；板面主控丝印自动变为 `STC 8H8K64U`，晶振丝印随主频变为「晶振 24 兆」，主控悬停说明写明 LQFP64 与 24 MHz 1T。
- 侧栏「片内」分组标题随芯片切换为「STC8H 片内」/「STC8 片内」/「STC15 / STC12 片内」；STC8H 下自动收起不存在的 PCA/CCP/软件 PWM/时钟输出卡片，避免空壳。
- 新增三张卡片：**高级 PWM · PWMA / PWMB**（两组对齐方式/频率/占空比计数、MOE、死区、PWM1~8 引脚与占空比条，P/N 引脚悬停提示）、**MDU16 乘除法器**（A/B、模式、结果 Q/R、运算次数与 OPCON 状态）、**串口 3 / 4 · 扩展 UART**（UART3/UART4 引脚、波特率源、收发状态与输出记录）；ADC 说明改为按当前芯片引脚表动态生成（STC8H 通道 2=P5.4、通道 15=1.190 V 内部基准）。
- 工程菜单新增「打开高级 PWM + MDU 示例工程（STC8H）」：PWMA 1 kHz（PWM1/2 互补，25/50%，PWM3/4 75%/12.5%）、PWMB 500 Hz（PWM5~7 25/50/75%）、MDU16 计算 100000÷333 = 300 余 100、UART3 9600 bps 打印 `STC8H OK`。
- 文档：新增 `docs/chips/stc8h8k64u.md`，README / README.en 芯片总览与能力矩阵、`docs/chip-architecture.md` 同步收录 STC8H；meta description 更新为六颗芯片；i18n 补充新增界面文案英文对照。
- 回归：新增 `test-chip8h.js`（107 项）与 `tools/check-chip8h-ui.js`（22 项，真实浏览器）；`package.json` 的 `test` 加入 `test-chip8h.js`；`test-chip8.js`、`test-chip12.js`、`test-ui.js`、`tools/check-chip-ui.js`、`tools/check-armboard-ui.js` 的芯片数量断言 5→6 并更新菜单顺序；删除临时调试脚本 `debug8h.js`。
- 版本：`package.json` / `package-lock.json` 升至 `2.3.39`，`sw.js` 缓存名升至 `c51lab-v89`；改动仅在本地提交，等用户确认后再推送 GitHub。
- 截图留档（`docs/screenshots/`）：`stc8h-board.png`（开发板总览）、`stc8h-pwm-mdu.png`（MDU16 与高级 PWM 卡片）、`stc8h-uart34.png`（串口 3/4 卡片与 `STC8H OK`）。

### 已知边界

- USB 只保留寄存器/引脚占位，不实现 USB 协议；比较器 B 版 4P2N 未建模。
- 新串口/PWM/I2C 的备用引脚组暂未纳入 `pinConflicts` 自动冲突检查；T3/T4 时钟输出未接到外部引脚波形；`IAP_TPS` 只保存寄存器值，不影响模拟耗时。

## 2.3.38 — 2026-12-21（STM32 高级外设：TIM1 互补 PWM/死区/刹车 · IWDG · 内部 RTC · 内部 Flash 掉电保存页）

这一版把 STM32F103 的工业控制外设补齐：TIM1 高级定时器支持 4 路主输出 + 3 路互补输出、硬件死区、MOE/AOE/BKE 刹车与 BKIN 输入、重复计数与三路独立中断；新增 IWDG 独立看门狗、内部 RTC（秒/闹钟/溢出中断与备份域保持）以及内部 Flash 控制器（页擦/整片擦/半字编程，末页 1 KB 作为掉电保存数据页）；配 4 套示例固件、导出工程、板级卡片与浏览器验收。

### TIM1 高级定时器（`src/stm32f103.js`）

- 新增 `TIM1_BASE=0x40012C00` 与 APB2 时钟门控 `APB2ENR.TIM1EN(bit11)`；`readTim/writeTim` 支持 `RCR(0x30)`、`BDTR(0x44)` 与 `CCER` 全 16 位（CCxNE/CCxNP）。
- 4 路主输出（默认 PA8~PA11）+ 3 路互补输出（默认 PB13~PB15，CH4 无互补脚）；互补极性 `CCxNP=0` 反相、`1` 同相，输出总开关受 `BDTR.MOE` 与刹车输入共同控制；`board.pwm` 扩到 20 槽（0~11 仍为 TIM2~4，12~15 主输出，16~19 互补输出）。
- 死区发生器按 `DTG[7:0]` 四段编码换算节拍，并乘以 `CR1.CKD` 分频：`0xx` 段 0~127 拍、`10x` 段 `(64+DTG[5:0])×2`、`110` 段 `×8`、`111` 段 `×16`；切换时一侧立即关断、另一侧延迟死区后导通，主/互补边沿都带死区。
- 刹车：`BKE/BKP` 选 BKIN 有效电平（PA6 或默认 PB12），刹车有效沿清 `MOE`、置 `SR.BIF`、`DIER.BIE` 挂起 IRQ 24（异常 40）；`AOE` 在下一个更新事件且刹车释放后自动恢复 `MOE`。`RCR` 重复计数器每 `RCR+1` 次溢出才产生更新；更新中断走 IRQ 25（异常 41），比较中断走 IRQ 27（异常 43）。
- `AFIO_MAPR` 保留 bits15:14：TIM1 部分重映射把 CH1N~3N 换到 PA7/PB0/PB1、BKIN 换到 PA6；完全重映射需 PE 口（48 脚封装不引出），记告警并退回默认映射。`tim1Info()` 返回频率、更新次数、死区拍数/微秒、MOE/AOE/BKE/BKP、刹车状态、重映射引脚与每通道主/互补快照。

### IWDG 独立看门狗

- 新增 `0x40003000` 寄存器组（KR/PR/RLR/SR）：`0x5555` 解锁、`0xAAAA` 重装并累计喂狗次数、`0xCCCC` 启动；PR 七档分频（4~256），RLR 12 位重装值，按 LSI 40 kHz 把 HCLK 周期换算成看门狗计数。
- 计数器减到 0 触发复位：`reset()`、复位原因记为 `iwdg`，`iwdgPersist` 跨后续复位保留复位次数与最近原因；`iwdgInfo()` 提供超时/剩余毫秒、预分频、重装值、喂狗/复位次数与最近复位原因。

### 内部 RTC（0x40002800）

- `RCC_BDCR` 的 `RTCEN` 与 `RTCSEL` 选择 LSE 32768 Hz / LSI 40000 Hz / HSE÷128 62500 Hz；`PRL` 20 位预分频，`CNT` 32 位秒计数，`ALR` 闹钟比较；`CRL.CNF=1` 才可写 PRL/CNT/ALR，`CRL` 的 `SECF/ALRF/OWF` 写 0 清除、写 1 保持。
- 每满一个预分频周期秒计数 +1、置 `SECF`，等于 `ALR` 时置 `ALRF` 并累计命中次数，0xFFFFFFFF 回绕置 `OWF`；`CRH` 的 `OWIE/ALRIE/SECIE` 共用 RTC 中断 IRQ 3（异常 19）。RTC 寄存器与 BDCR 属备份域，MCU 复位保留；`rtcPeriphInfo()` 给卡片与测试提供快照。

### 内部 Flash 控制器与掉电保存页

- `FLASH` 接口实现 KEYR 解锁序列（`0x45670123`→`0xCDEF89AB`，第三个数打断则重新开始）、`CR.PG/PER/MER/STRT/LOCK`、`AR` 页地址、`SR` 的 EOP/PGERR/WRPRTERR 写 1 清除；页擦/整片擦把对应 Flash 填回 0xFF，编程半字前要求目标为 0xFFFF，否则置 PGERR。
- `arm.js` 新增 `write16` 到 Flash 区域时转交外设 `writeFlashHalfword(addr, value)` 的钩子（未建模外设仍抛只读）；字写入仍按只读处理。
- 末页 `0x0800FC00~0x0800FFFF`（1 KB）保留为 EEPROM 数据页：构造时填 0xFF，`STM32F103.load()` 与 `stm32-firmware.loadInto()` 在装载新固件后恢复该页，实现复位/重载后的掉电保存；`flashInfo()` 给首字、已写字节数、编程/擦除统计与最近操作，`flashClearDataPage()` 供面板一键清空。

### 示例固件与工程导出

- `stm32-demo.js` 新增 `buildTim1`（部分重映射三相互补 PWM，1 kHz，60%/40%/20%，死区 0x64，MOE|AOE|BKE）、`buildIwdg`（约 150 ms 超时，主循环每约 10 ms 喂狗，按住 PA0 停止喂狗触发复位）、`buildRtcAlarm`（LSE 1 Hz，ALR=1，秒/闹钟中断异常 19）、`buildFlashEeprom`（末页首字擦除检测/页擦/半字编程，上电计数 + 魔数 0xA55A）；`Prog` 新增 `strh` 编码。
- `stm32-export.js` 寄存器头新增 `IWDG_TypeDef/RTC_TypeDef`、`TIM_TypeDef` 的 `RCR/BDTR`、TIM1/IWDG/RTC 基址、BDTR/CCER/SR/CR 位宏、AFIO 部分重映射宏与 IWDG/RTC/FLASH 键值宏；`DEMOS` 扩到 20 个（`tim1`、`iwdg`、`rtcalarm`、`flasheeprom`），每套生成完整 `main.c` 与工程包，导出源码标识符全部能在头文件找到定义。

### 开发板 UI

- 新增「TIM1 · 互补 PWM / 死区 / 刹车」宽卡片：运行状态、频率、更新次数、死区拍数与微秒、MOE 状态、重映射方式、BKIN 状态，三路主/互补引脚与占空比；「刹车」按钮按 `setTim1Break()` 切换并随 AOE 自动恢复；`BKE=0` 时按钮禁用并提示原因。
- 新增「系统外设 · IWDG / 内部 RTC / 内部 Flash」宽卡片：IWDG 超时/剩余毫秒、剩余时间进度条、喂狗/复位次数、最近复位原因与「喂狗」按钮；内部 RTC 时钟源、秒计数/闹钟值、已走秒数/命中次数、SECF/ALRF/OWF 标志；Flash 数据页首字、上电计数/魔数、编程/擦除次数、锁定状态、已写字节数与「清空」按钮。
- 示例区扩展到 20 个按钮；新卡片适配 720 px 以下单列堆叠；`i18n.js` 同步中英文文案，`style.css` 新增卡片、进度条、标志胶囊与响应式规则。

### 验收

- `python build.py`：`index.html` 2177.3 KB、`hardware.html` 831.1 KB；`npm run lint` 通过。
- `node test-stm32.js`：**806 通过 / 0 失败**（新增 TIM1 死区四段编码/CKD、主互补边沿 43100/28900 与 28700/43300 HCLK、RCR、刹车 BIF/MOE/AOE、异常 40/41/43、重映射告警与示例；IWDG 解锁/分频/喂狗/超时复位/统计保留与示例 PA0 停喂；内部 RTC 时钟选择/CNF 写保护/标志与闹钟/溢出/异常 19/备份域保持与示例；Flash 解锁/页擦/整片擦/半字编程/PGERR/WRPRTERR/数据页跨 load 与 loadInto 保留/清空与示例计数 1→2→3；新增 4 套导出的关键断言）。
- 新增 `tools/check-armboard-adv-ui.js`（`npm run test:stm32-adv-ui`，已接入 `npm run test:ui`）：**24 项全过**，覆盖 TIM1 卡片与刹车恢复、IWDG 喂狗进度条、内部 RTC 命中闹钟并清标志、Flash #1→#2→清空→#1、390 宽不溢出与无脚本报错。
- 既有 `npm test` 全绿：编码 30、导出 15、讲义 201、VM 159、STC15 195、STC12 129、STC8 250、ARM 38、STM32 806、时序 13、UI 冒烟 36、诊断 22、持久化 15、工具链 7、ARM 工具链 38；`node tools/check-armboard-ui.js` 82 项、`node tools/check-i18n-ui.js` 全过。
- 新增截图 `docs/screenshots/stm32-tim1-pwm.png`、`stm32-tim1-board.png`、`stm32-iwdg-card.png`、`stm32-internal-rtc.png`、`stm32-flash-eeprom.png`、`stm32-sys-periph.png`。
- `sw.js` 缓存版本 `c51lab-v88`；版本号升至 `2.3.38`，改动仅在本地提交，按用户要求暂不推送 GitHub。

## 2.3.37 — 2026-12-21（STC 定时器边界补齐：T2 独立重装 / 外部计数 · 12T↔1T 重基准 · UART1 接收溢出统计）

这一版把 STC 定时器与串口剩下几条边界补齐：STC15 T2 建模隐藏重装寄存器与 P3.1/T2 外部计数，并在开发板加「定时器 T2 · 外部计数」卡片；STC12/STC15/STC8 运行中切换 12T/1T 时先按旧分频结算再重基准；UART1 的 `RI` 未清丢帧纳入统计并在串口卡显示 `收 N · 丢帧 M`，STC8 的 FE 注入也统一到同一套串口卡。

### 定时器 T2 重装寄存器与外部计数（STC15）

- `src/vm.js` STC15 核表 `T2` 增加 `reloadShadow: true`、`ctBit: 0x08`、`ctPin: 'P3.1'`，并新增位别名 `T2_CT`（`AUXR.3`）。T2 运行时改 `T2H/T2L` 只更新隐藏重装值 `tm.reload`，不再重置当前计数；停止时写入同时更新当前初值与重装值，溢出时从 `tm.reload` 装载。
- `AUXR.3=T2_CT=1` 且 `T2R=1` 时，T2 对 P3.1/T2 的下降沿计数：程序写 P3.1、板级按钮、脉冲源都经 `noteT2CounterEdge()` 累加；`T2_CT=0` 或 `T2R=0` 不计数。T2 溢出按重装值装载并进入向量 12，计数不受 `T2x12` 分频影响。
- 新增 `injectT2Pulse(n)`、`setT2PulseSource({ on, hz })`、`t2Info()`（`pin/countMode/running/count/reload/overflow/edges/sourceOn/sourceHz`）；单步脉冲会恢复 P3.1 原电平。
- `serviceTimers` 支持外部计数模式：按边沿数扣减溢出窗口并把 `tm.overflows` 计入统计，不再用时间推进外部计数；T2 定时/计数模式切换时也先结算当前计数。

### 运行中切 12T/1T 重基准化（STC12 / STC15 / STC8）

- 新增 `timerCountsPerUs(nm, auxr)` 旧分频重载与 `rebaseTimersForAuxr(prevAuxr, newAuxr)`：`writeSfr('AUXR')` 与 `T0x12/T1x12/T2x12/T2_CT/T2R` 位别名写入时，先用旧分频（或旧计数模式）把当前计数值结算出来，再以当前时刻为新起点按新分频继续，切换瞬间计数不跳变。
- 例如 STC15 T0 12T 跑 500µs 后切 1T：计数保持 `0xFDF4`，20µs 后只增加 240，约 543.7µs 才第一次溢出；STC8 T2 100µs@12T 切 1T 保持 `0xFF64`，约 256µs 首次溢出。

### UART1 接收溢出与 FE 统一

- `receive()` 仍把字节放进 `rxQueue`，`serviceSerial()` 改为按当前波特率逐帧排到达：一帧收完的时刻若 `RI` 已置位，本帧直接丢弃（不覆盖 `SBUF`、不动 `RI`），累计 `serial1RxDropped` 与 `serial1LastDrop`，首次溢出写一条 `串口1 接收溢出` 日志；`RI=0` 时正常进 `SBUF` 并置 `RI`/触发中断 4。
- 新增 `serial1Stats()` 返回 `accepted/dropped/lastDrop/fe/pending/busy`；`serial1FeCount` 统计成功投递的错误帧。STC12/STC15/STC8 共用该路径，STC8 UART1 FE 注入（`SMOD0=1` 置 `SCON.7`，ISR 清 FE 不破坏方式 1）补回归。
- 串口页工具条新增 `#serial-rx-stat`，实时显示 `收 N · 丢帧 M`（有丢帧时红色警告），悬停给出统计口径；`tick()` 在队列、收帧中或待交付时都调用 `serviceSerial()`。

### 开发板 UI

- 侧栏新增 `#dev-t2-card`「定时器 T2 · 外部计数」（仅 STC15 显示）：显示 `P3.1/T2`、当前计数、隐藏重装值、溢出次数、有效边沿数、运行/计数状态与动态说明；提供「单步脉冲」按钮与 100 Hz / 1 kHz / 10 kHz 脉冲源开关。
- 串口卡新增接收/丢帧统计胶囊与悬停说明；中英文文案、样式（`.serial-fe-state.is-warn`、`.dev-pill.is-warn`）同步补齐。

### 验收

- `python build.py`：`index.html` 2106.6 KB、`hardware.html` 828.6 KB；`npm run lint` 通过。
- `node test-chip.js`：**195 通过 / 0 失败**（新增 T2 运行中写 T2L 只改重装值；16 个下降沿溢出进 interrupt 12；T2_CT=0/T2R=0 不计数；T0 切 1T 重基准；UART1 收 3 帧丢 2 帧统计与日志、ISR 清 RI 3 帧全收）。
- `node test-chip12.js`：**129 通过 / 0 失败**（新增 T1 运行中 12T→1T 重基准）。
- `node test-chip8.js`：**250 通过 / 0 失败**（新增 T2 运行中 12T→1T 重基准；UART1 错误帧 FE 注入与 `serial1Stats().fe`）。
- 新增 `tools/check-t2-serial-ui.js`（`npm run test:t2-serial-ui`，已接入 `npm run test:ui`）：**14 项全过**，覆盖 T2 卡片仅 STC15 显示、P3.1/T2 与 0xFFF0 初值/重装、单步 3 次 `0xFFF3`、累计 16 沿溢出 1 次重装、1 kHz 脉冲源持续增长、串口卡 `收 1 · 丢帧 2` 标红、错误帧控件与 FE 状态、悬停说明、390 宽不溢出。
- 既有 `npm test` 全绿：编码 30、导出 15、讲义 201、VM 159、STC15 195、STC12 129、STC8 250、ARM 38、STM32 682、时序 13、UI 冒烟、诊断 22、持久化 15、工具链 7、ARM 工具链 38；`node tools/check-i18n-ui.js` 全过。
- `sw.js` 缓存版本 `c51lab-v87`；桌面版安装包待用户确认推送 tag 后由 Release 工作流生成。

## 2.3.36 — 2026-12-21（STC8 扩展口 P4～P7 上板与存储容量 / XRAM 边界检查）

这一版把 STC8 的 P4～P7 从「只在 SFR 层读写」接到开发板：板面右侧新增 4×8 扩展排针，可悬停/点击看实时电平；同时给四颗 8051 核表补上容量元数据，新增「存储器与容量」卡片与 XRAM 越界拦截。

### STC8 扩展口上板

- `src/app.js` 的 `buildBoard()` 在 8051 开发板右侧绘制「扩展口」排针模块（仅含 P4/P5/P6/P7 的 STC8 工程显示，切到 STC15/STC12/89C52 自动隐藏）：4 列 × 8 行共 32 个引脚，P4.0～P7.7 与 `vm.sfr.P4～P7` 实时同步，`写 1` 亮青色、`写 0` 变暗。
- 每个引脚带透明命中区，悬停或点击在底部提示条显示「P4.0：高电平 1 · 准双向口（复位为 1；写 0 拉低，写 1 释放）」；切到引脚板再切回后状态仍同步。
- 侧栏「扩展口 P4～P7」卡片按当前芯片实际拥有的端口显示行：STC8 四行；STC15 只显示 P4/P5；STC12 只显示 P4；说明文字改为与板面扩展排针联动。

### 存储器容量与边界检查

- `src/vm.js` 四颗 8051 核表新增容量字段：STC89C52RC `flashBytes=8192, sramBytes=512`；STC15F2K60S2 `flashBytes=61440, iramBytes=256, xramBytes=1792`；STC12C5A60S2 `flashBytes=61440, iramBytes=256, xramBytes=1024`；STC8A8K64S4A12 `flashBytes=65536, iramBytes=256, xramBytes=8192`。
- 新增 `memoryInfo()`：返回容量、静态变量估算、栈峰值估算、XRAM 已用字节数/最高地址/越界次数/最后越界地址。静态变量（全局 + static）与栈峰值按声明类型估算（char 1、int 2、long/float 4、指针 2、数组按长度），仅用于容量面板、不参与真实寻址。
- `xdataRead()` / `xdataWrite()` 在扩展 SFR（XSFR）判断之后增加 XRAM 范围检查：超出 `xramBytes` 的读写被忽略，读返回 0，不写入 `xdata` Map；越界次数累计并在首次遇到某地址时写一条 `XRAM 越界：地址 0x2000 超出 STC8A8K64S4A12 的 XRAM 范围 0x0000~0x1FFF（8192 B），访问被忽略` 日志。
- 侧栏新增「存储器与容量」卡片：显示 Flash / IRAM（STC89 为 SRAM）/ XRAM 标称容量、静态变量、栈峰值、XRAM 已用与最高地址；越界时右上角胶囊显示「越界 N 次」并在说明行给出最后越界地址与有效范围（STC89 不做 XRAM 绝对地址边界检查，只显示标称容量）。

### 验收

- `python build.py`：`index.html` 2090.1 KB、`hardware.html` 819.2 KB；`npm run lint` 通过。
- `node test-chip.js`：**176 通过 / 0 失败**（新增随 STC15 容量、0x06FF 有效/0x0700 越界拦截、越界日志、全局/栈估算断言）。
- `node test-chip12.js`：**126 通过 / 0 失败**（新增 STC12 容量、0x03FF 有效/0x0400 越界、1024 B 日志断言）。
- `node test-chip8.js`：**245 通过 / 0 失败**（新增 STC8 容量、0x1FFF 有效/0x2000 越界写读、静态 22 B 与栈 ≥10 B 估算、越界日志与 `xramOverflow` 断言）。
- 新增 `tools/check-ext-memory-ui.js`（`npm run test:ext-memory-ui`，已接入 `npm run test:ui`）：**14 项全过**，覆盖 STC8 32 个扩展口引脚、P4=0x55/P5=0x0F/P6=0xF0/P7=0x00 的 12 高/20 低着色、卡片同步、悬停 P4.0 提示、64 KB/256 B/8 KB 容量、18 B/2 B 估算、0x2000 越界提示、STC15 隐藏排针与 P4/P5 两行、390 宽不溢出。
- 既有浏览器验收：`check-chip8-ui.js` 99 项、`check-chip-ui.js`、`check-lesson-stc8-wdt-cmp-ui.js` 36 项、`check-i18n-ui.js` 全过。
- `sw.js` 缓存版本 `c51lab-v86`。

## 2.3.35 — 2026-12-21（STC 三颗芯片 ADC 转换时序与虚拟 SPI Flash 协议补齐）

这一版把三颗 STC 芯片之前只做“下一拍完成”的 ADC 转换时间按手册分档：STC12/STC15 按 `SPEED1:0` 等 540/360/180/90 个系统时钟，STC8 按 `ADCCFG.SPEED[3:0]` 等 32～512 个系统时钟；同时把虚拟 GD25Q80 Flash 的写使能、状态位、页回绕、芯片擦除、SR2 与唯一 ID 补齐。

### ADC 转换时序

- `src/vm.js` 三颗 STC 芯片的 `adc` 配置新增 `speedClocks`：STC15/STC12 为 `[540, 360, 180, 90]`（`ADC_CONTR` 的 SPEED1:0 = 00/01/10/11）；STC8 为 `ADCCFG.SPEED[3:0]` 对应的 `(SPEED+1)×32` 个系统时钟（32、64、…、512）。
- `serviceAdc()` 改为记录 `START` 置位时刻，按 `转换时钟 / SYSclk` 等待到点后再写 `ADC_RES/ADC_RESL`、置 `ADC_FLAG`、清 `ADC_START` 并触发中断 5；语句节拍为 5 µs 粒度（例如 12 MHz 下 540 时钟档 45 µs、90 时钟档 7.5 µs）。
- 新增 `adcSpeedInfo()` 与 `adcInfo()`：返回当前档位 `speed`、`clocks`、`us`，以及 `pending`、`started`、`done`、`lastUs`；复位清空统计。
- 板级「片内 ADC」卡片底部说明追加当前档位的转换耗时，例如 `10 位 · 与矩阵键盘共用 P1 · 45.0 µs/540 时钟`、STC8 的 `… · 42.7 µs/512 时钟`；同时修复 `.dev-range` 的 `display:grid` 覆盖 `hidden` 属性导致 STC15/STC12 8 路芯片多显示 8 行空滑杆的问题（`.dev-range[hidden]{display:none}`）。

### 虚拟 SPI Flash（GD25Q80 风格，64 KB 模型）

- 修正状态寄存器语义：`SR1.bit0` 为 BUSY（瞬时模型恒 0）、`SR1.bit1` 为 WEL；`WREN` 置 WEL、`WRDI` 清 WEL。
- 页编程（`0x02`）、扇区擦除（`0x20/0xD8`）和新增的芯片擦除（`0xC7/0x60`）都要求先 `WREN`；没有 WEL 时命令被忽略。操作结束后在 CS 上升沿（`spiCsHigh`）自动清 WEL，只发 `WREN` 就拉高 CS 时 WEL 保留。
- 页编程地址在所属 256 字节页内回绕（写满页尾回到页首覆盖，不再线性跨页）；扇区擦除仍为 4 KB，新增整片擦除把 64 KB 全部填回 `0xFF` 并记录 `chipErases`。
- 新增命令：`0x35` RDSR2、`0x31` WRSR2（保存 SR2 字节）、`0x4B` 读 8 字节唯一 ID（4 个哑字节后返回 `5A A5 12 34 56 78 9A BC`）；`0x01` WRSR 保留 WEL、保存 BP/TB/SEC/SRP 保护位（仅保存，不阻断写入）。
- 新增 `hw.spiFlashInfo()` 返回 `status/status2/wel/uid/chipErases`；板级 SPI Flash 卡片新增 `SR1 xx · SR2 xx · WEL x` 与 `UID 5A A5 12 34 56 78 9A BC` 状态行，备注追加 `WEL` 与整片擦除次数。
- 仍未建模：写保护位对实际写入/擦除的阻断、真实页编程/擦除时间、掉电释放、四线 QSPI 与 Flash 内容的 `localStorage` 持久化。

### 验收

- `python build.py`：`index.html` 2077.4 KB、`hardware.html` 813.9 KB；`npm run lint` 通过。
- `node test-chip.js`：**171 通过 / 0 失败**（新增 SPEED1:0 四档映射、540/90 时钟实测耗时、SPI Flash WEL/SR1/页回绕/UID/SR2/整片擦除断言）。
- `node test-chip12.js`：**122 通过 / 0 失败**（新增 STC12 ADC 四档与转换耗时断言）。
- `node test-chip8.js`：**239 通过 / 0 失败**（新增 ADCCFG.SPEED 32～512 时钟映射与最慢/最快档实测差值断言）。
- 浏览器验收：`check-adc-pwm-ui.js` 12 项、`check-uart2-spi-ui.js` 29 项、`check-stc15-batch3-ui.js` 19 项、`check-chip8-ui.js` 99 项、`check-i18n-ui.js` 全过。
- `sw.js` 缓存版本 `c51lab-v85`。

## 2.3.34 — 2026-12-21（STM32 板载 DS18B20 单总线温度、DHT11 温湿度与位测试修正）

这一版把板上最后两类常用器件接进仿真：PC14 的 DS18B20（1-Wire 复位/存在脉冲、0xCC/0x44/0xBE 指令、9 字节暂存器与 CRC8）和 PC15 的 DHT11（20 ms 起始、40 位响应时序、校验字节），环境温湿度由面板滑杆控制；内置示例从 14 个增至 16 个。

### STM32 芯片模型

- `src/stm32f103.js` 新增 `DS18B20_PIN = PC14`、`DHT11_PIN = PC15`，两路都按「外部上拉 + MCU 输出低拉低 / 输出高或输入释放」计算总线电平；`pinLevel()` 读回引脚时叠加传感器拉低，`readGpio` 的 IDR 能直接看到传感器波形。
- DS18B20：复位脉冲 ≥200us（标准 480us）→ 30~150us 存在低脉冲 → ROM 指令 0xCC（Skip ROM）→ 功能指令 0x44（Convert T，记录转换次数）或 0xBE（Read Scratchpad）；写时隙按低电平宽度判定（<30us=1、≥30us=0），读时隙在下降沿按位输出（0 拉低 30us），LSB 先发；暂存器 9 字节含 12 位温度（0.0625 °C/LSB）、TH/TL、配置 0x7F、固定字节与 CRC8（多项式 0x8C）。
- DHT11：主机拉低 ≥15ms（示例 20ms）后释放，30us 后响应 80us 低 + 80us 高，再发 40 位（每字节高位先发，每位 50us 低 + 26/70us 高）；数据为 `[湿度整数, 0, 温度整数, 0, 校验和]`，校验和为前 4 字节之和低 8 位；读取时按滑杆环境温湿度实时生成响应。
- 新增环境接口 `setSensorTemp(0..50°C)`、`setSensorHumidity(20..90%)` 与 `sensorInfo()`；环境与累计读取统计（读取/复位/转换次数与最近字节）由板级分析器保留，MCU 复位保留这些统计并清空正在进行的协议状态。
- 修正传感器示例暴露的位测试写法：STM32 示例里用 `LSLS` 把目标位移到 bit31 后必须再 `LSRS #31` 清掉其它引脚位，否则低位引脚（如 PC14 上拉）会让 `CMP/BEQ` 误判；写入示例的等待循环现统一按「左移定位→右移取位」隔离单个引脚。

### 示例固件与工程导出

- 新增 `buildDht()`：PC15 配置推挽输出，按 20ms 起始 + 轮询读 40 位，5 字节存 `0x20000000` 起，再求和比较校验和，结果写入 `0x20000014`（1=通过）。
- 新增 `buildDs18b20()`：PC14 两次复位（480us + 存在窗口 70us + 补齐 410us），写 0xCC/0x44 启动转换，再复位写 0xCC/0xBE，读 9 字节并按位反转还原后存 `0x20000000` 起 9 个字；`Prog` 新增 `BEQ` 与 3 寄存器 `ADD` 辅助。
- `src/stm32-export.js` 寄存器头补 `GPIOC_CRH_DHT11`（0x34444444）与 `GPIOC_CRH_DS18B20`（0x43444444），新增 `dht11`、`ds18b20` 两个 C 示例，导出示例总数 16。

### 板级界面

- 新增「板载传感器 · 温湿度」卡片：左侧 DS18B20 环境温度读数 + 环境温度滑杆 + 复位/转换/读取计数，右侧 DHT11 温湿度读数 + 环境湿度滑杆 + 读取次数与最近 5 字节；两传感器共用环境温度。
- 新增 `DHT11 温湿度`、`DS18B20 温度` 示例按钮；板载状态条增加 DS18B20 / DHT11 环境读数；引脚详情补 `C14 → DS18B20_DQ`、`C15 → DHT11_DATA`；`i18n` 补英文词条与计数动态规则。

### 验收

- `python build.py`：`index.html` 2071.5 KB、`hardware.html` 812.0 KB；`npm run lint` 通过。
- `node test-stm32.js`：**682 通过 / 0 失败**（新增环境钳位/复位保持、DS18B20 暂存器 33°C 编码与 CRC、DHT11 65%/26°C 校验通过、DS18B20 31°C 9 字节与 2 复位/1 转换/1 读取、示例与导出断言）。
- `node tools/check-armboard-ui.js`：**82 项全部通过**（新增滑杆联动、DHT11 读 68%/26°C 校验 5E、DS18B20 复位 2/转换 1/读取 1、PC14/PC15 引脚角色）。
- 完整 `npm test` 套件全过；`npm run test:wording`、`node tools/check-i18n-ui.js` 通过；`npm run test:desktop` 23 项通过。
- `sw.js` 缓存版本 `c51lab-v84`。

## 2.3.33 — 2026-12-21（STM32 板载 8×8 点阵、I2C RTC 实时时钟与 Thumb 移位译码修正）

这一版继续接通板载器件：74HC595 + 74HC138 显示总线分出 8×8 点阵模式（与 8 位数码管共用显存，面板页签切换目标），I2C1 总线新增地址 0x68 的 RTC（纽扣电池供电、BCD 寄存器、MCU 复位保持走时）；内置示例从 12 个增至 14 个。

### STM32 芯片模型

- `src/stm32f103.js` 的 I2C1 主机从单从机（AT24C02 0x50）扩为多从机：地址阶段识别 0x50 与 0x68，记录当前 `slave`，读写都按从机分发；EEPROM 的 1 ms 写周期只作用于 0x50，未知地址仍 NACK。
- 新增板载 RTC（0x68，DS1307 兼容寄存器布局）：0x00 秒（bit7 CH 停振）、0x01 分、0x02 时（24 小时制）、0x03 星期、0x04 日、0x05 月、0x06 年（20xx）、0x07 控制；BCD 编解码、跨年/闰年进位、日期写值按当月天数收口。
- RTC 由纽扣电池供电：`reset()` 不清时间，只把走时基准对齐到 `cycles=0`；`rtcSetTime()`、`rtcReadReg/rtcWriteReg()`、`rtcInfo()` 供示例、测试与板级卡片使用；`i2cInfo()` 增加 `rtcAddress/slave`。
- 新增 `matrixInfo()`：把 74HC595 锁存缓冲按 8 行解析为 8×8 点阵（行字节 bit7→bit0 对应左→右列），返回行数组、点亮像素数与锁存次数。
- 修正 `src/arm.js` Thumb 移位立即数指令 Rd/Rm 位域译码写反的问题（此前只有源/目的寄存器相同时结果才碰巧正确）——新 RTC 示例的 BCD 拆位首次用到不同寄存器，现按手册改正。

### 示例固件与工程导出

- 新增 `buildMatrix()`：复用 PA8/PA11/PA12 位选与 PB12/PB13/PB14 串行/移位/锁存，逐行输出 8 字节爱心图案（40 个像素点亮）。
- 新增 `buildRtc()`：配置 I2C1 100 kHz + USART1 115200，通过重复 START 从 0x68 连续读秒/分/时 3 个 BCD 字节（存 0x20000000 起），拆位转 ASCII 输出 `RTC HH:MM:SS\r\n`。
- `src/stm32-export.js` 寄存器头补 `I2C_RTC_ADDR 0x68` 与 RTC 寄存器宏；新增 `matrix`、`rtc` 两个 C 示例（行图案表/逐行锁存、I2C RTC 读寄存器和 BCD 输出），导出示例总数 14。

### 板级界面

- 8×8 点阵 64 个圆点改为可点亮（`gen_arm_board.py` 输出 `class="ba-mdot" data-row/data-col`）；显示卡片新增「数码管 / 8×8 点阵」页签，两种视图共用同一显示缓冲，切页签只切换板面点亮的器件；点阵示例点亮 40 格爱心，读数卡显示 `8×8 点阵屏 · 40 / 64`。
- 新增「板载 RTC · 0x68」卡片：大号时钟 + 日期、走时中/已停振状态、总线、读/写计数、BCD 寄存器快照（秒/分/时 · 日/月/年），并提供「同步本机时间」校时按钮；板载状态条补 RTC 走时。
- 新增 `8×8 点阵`、`RTC 时钟` 示例按钮；PB6/PB7 引脚详情标 `I2C1_SCL/SDA → AT24C02 / RTC`；`i18n` 补点阵、RTC 卡片与英文词条。

### 验收

- `python build.py`：`index.html` 2045.5 KB、`hardware.html` 811.1 KB；`npm run lint` 通过。
- `node test-stm32.js`：**647 通过 / 0 失败**（新增 RTC 默认时间/跨年/闰年/复位保持/停振、I2C 写 RTC、点阵 40 点与示例、导出断言）。
- `node tools/check-armboard-ui.js`：**74 项全部通过**（新增点阵 40 格点亮、两页签切换、RTC 卡片/日志/3 字节读、校时按钮与引脚角色）。
- 完整 `npm test` 套件全过；`npm run test:wording`、`node tools/check-i18n-ui.js` 通过；`npm run test:desktop` 23 项通过。
- `sw.js` 缓存版本 `c51lab-v83`。

## 2.3.32 — 2026-12-21（STM32 板载 8 位数码管、无源蜂鸣器与 Thumb 移位进位修正）

这一版把 STM32F103C8T6 板面上的 8 位七段数码管与无源蜂鸣器接进仿真：74HC595 + 74HC138 走真实 GPIO 时序点亮 8 位段码，PB15 翻转驱动蜂鸣器并按边沿估算频率；内置示例从 11 个增至 12 个。

### STM32 芯片模型

- `src/stm32f103.js` 新增板载显示模型：`SEG595_PINS`（SER=PB12、SRCLK=PB13、RCLK=PB14；位选 A/B/C=PA8/PA11/PA12）与 `BUZZER_PIN`（PB15）；`SRCLK` 上升沿移入一位、`RCLK` 上升沿锁进 74HC595 输出并写入 8 位显示缓冲，兼容先选位/先锁存两种扫描顺序；`displayInfo()` 返回 8 位段码字节、字符文本与锁存/移位计数。
- 蜂鸣器模型记录 PB15 边沿时刻，`buzzerInfo()` 按最近 12 个边沿估算方波频率，超过 50 ms 无新边沿判为停止；GPIO 写入与 `advance()` 都会采样，仅状态变化时推进。
- 修正 `src/arm.js` Thumb 移位立即数指令（LSLS/LSRS/ASRS）未更新进位标志 C 的问题——此前 `LSLS` 移出的位无法被 `BCC/BHS` 等条件分支使用。

### 示例固件与工程导出

- `src/stm32-demo.js` 新增 `buildDisplay()`：配置 PA8/PA11/PA12 与 PB12~PB15 推挽输出，用 74HC138 位选 + 74HC595 串行移入/锁存显示 `12345678`，随后主循环翻转 PB15 输出约 1 kHz 方波；`Prog` 增加 `BCC` 条件分支支持。
- `src/stm32-export.js` 寄存器头补 `GPIOA_CRH_DIGIT_SEL`（0x44433443）与 `GPIOB_CRH_DISPLAY_BUZZ`（0x33334444），新增 `display` C 示例（共阴段码表、595 串行/锁存时序与 0.5 ms 延时），导出示例总数 12。

### 板级界面

- 板面 8 位数码管 56 段与 8 个小数点改为可点亮（`gen_arm_board.py` 输出 `class="ba-seg" data-digit/data-seg`），示例运行时逐段点亮显示 `12345678`；蜂鸣器旁新增 SVG 声波脉冲，鸣响时脉冲循环（`prefers-reduced-motion` 下静止显示）。
- 新增「板载数码管 · 蜂鸣器」卡片：左侧大号等宽读数显示数码管字符，右侧显示蜂鸣器状态与估算频率；板载状态条同步增加「数码管 / 蜂鸣器」读数；引脚详情补 `74HC595_SER/SRCLK/RCLK`、`74HC138_A/B/C` 与 `BUZZER` 接线角色。
- 新增 `数码管 + 蜂鸣` 示例按钮；`i18n` 补英文词条与「鸣响 / 鸣响 1 kHz」动态规则。

### 验收

- `python build.py`：`index.html` 2017.8 KB、`hardware.html` 810.4 KB；`npm run lint` 通过。
- `node test-stm32.js`：**608 通过 / 0 失败**（新增显示缓冲/锁存顺序、蜂鸣器边沿与频率、示例与导出断言）。
- `node tools/check-armboard-ui.js`：**64 项全部通过**（新增 37 段点亮、数码管/蜂鸣器卡片、声波脉冲与引脚角色）。
- 完整 `npm test` 15 套 Node 回归全过；`npm run test:wording`、`node tools/check-i18n-ui.js` 通过。
- `sw.js` 缓存版本 `c51lab-v82`。

## 2.3.31 — 2026-12-21（STM32 TIM3/TIM4 四路 PWM、USART1–3 接收与 RX 回显）

这一版继续扩 STM32F103C8T6 的外设：把通用定时器从 TIM2 扩到 TIM3/TIM4（IRQ 29/30），给 USART1/2/3 补上接收队列与 RXNE 中断（IRQ 37/38/39），内置示例从 9 个增至 11 个。

### STM32 芯片模型

- 定时器逻辑重构为 TIM2/TIM3/TIM4 共用的通用实现，保留原有 `tim2*` 接口与行为；新增 `TIM3_BASE 0x40000400`、`TIM4_BASE 0x40000800`、`TIM3_IRQN 29 / 异常 45`、`TIM4_IRQN 30 / 异常 46`。
- TIM3 支持 4 通道 PWM、更新/比较中断与 `AFIO_MAPR` bit11:10 重映射（00 PA6/PA7/PB0/PB1、10 PB4/PB5/PB0/PB1、11 PC6–PC9）；TIM4 固定 PB6–PB9。未建模的输入捕获/向下计数/中央对齐/从模式仍停表并写 `board.faults`。
- USART1/2/3 新增 64 字节接收队列：`injectUsartRx(n, data)` 注入字符串/字节，置 SR.RXNE；读 DR 弹出字节并清 RXNE，读 DR 清 ORE；CR1.RXNEIE 使能后按 IRQ 37/38/39 进入异常 53/54/55；`usartInfo` 增加 `txEnabled/rxEnabled/rxCount/rxPending/overrun`，并新增 `usartIrqPending(n)` 与 `usartRxCount(n)`。
- 中断优先级按异常号排序：TIM2 → TIM3 → TIM4 → SPI1 → USART1 → USART2 → USART3 → EXTI15_10。

### 示例固件与工程导出

- 新增 `buildTim34()`：TIM3（PA6/PA7）1 kHz、20%/60%，TIM4（PB8/PB9）500 Hz、50%/75%，两路更新中断分别累计到 `0x20000000` / `0x20000004`。
- 新增 `buildUartRx()`：USART1 115200 8N1，UE|TE|RE|RXNEIE，上电输出 `RX echo ready`，进入异常 53 读 DR 后原样写回 DR。
- `src/stm32-export.js` 寄存器头补 TIM3/TIM4 基址与时钟使能位、PA6/PA7 与 PB8/PB9 复用宏、TIM 通道宏、USART RE/RXNEIE 与 TIM3/TIM4/USART1–3 IRQn；新增 `tim34`、`uartrx` 两个 C 示例，导出示例总数为 11。

### 板级界面

- 新增「定时器 TIM2 / 3 / 4」卡片：三颗定时器并排显示状态（未使能 / 运行中 / 已暂停 / 不支持）、频率、更新次数与四路通道引脚/占空比，通道使能并运行时高亮；引脚详情可读出 `TIM3_CH1 占空比 20.0%`、`TIM4_CH3 占空比 50.0%` 等角色。
- 串口卡片升级为收发视图：每行追加接收计数 `收 N B`；新增「RX 注入」输入框与「注入」按钮（向 USART1 RX 注入文本，回车也可发送），RX 引脚焊盘用绿色描边区分，引脚详情补 `USARTn_RX`。
- 新增 `TIM3/4 PWM` 与 `USART1 RX 回显` 示例按钮；`i18n` 补英文词条与「N 路运行 / N 路使能 / 收 N B」动态规则。

### 验收

- `python build.py`：`index.html` 1998.6 KB、`hardware.html` 809.8 KB；`npm run lint` 通过。
- `node test-stm32.js`：**583 通过 / 0 失败**（新增 TIM3/4 时钟门控、PWM、重映射、异常 45/46；USART 接收队列、ORE、异常 53/54/55；示例与导出断言）。
- `node tools/check-armboard-ui.js`：**57 项全部通过**（新增 TIM3/4 卡片与引脚详情、USART1 RX 回显与注入）。
- 完整 `npm test` 15 套 Node 回归全过；`npm run test:wording`、`node tools/check-i18n-ui.js` 通过。
- `sw.js` 缓存版本 `c51lab-v81`。

## 2.3.30 — 2026-12-21（STM32 USART2/3 发送、I2C1 主机 + 板载 AT24C02）

这一版扩 STM32F103C8T6 的外设广度：补上 USART2/USART3 发送与 I2C1 主机，板载 AT24C02 变成可看、可写、可清空的 256 字节网格；内置示例从 7 个增至 9 个，寄存器头与导出工程同步更新。

### STM32 芯片模型

- `src/stm32f103.js` 新增 `USART2_BASE 0x40004400`、`USART3_BASE 0x40004800`、`I2C1_BASE 0x40005400`、`I2C1_EV_IRQN 31`、`I2C1_ER_IRQN 32`、`I2C_EEPROM_ADDR 0x50`；`USART_INFO` 记录 USART1（PA9/PA10，APB2）、USART2（PA2/PA3，APB1）、USART3（PB10/PB11，APB1）三路引脚与门控位。
- 三路串口共用读写路径、各自独立队列：USART2/3 按 `PCLK1` 算波特率，写 DR 进对应 `board.usartTx[n]`，同时写入带 `{port,byte,cycles}` 的 `board.txAll`；USART1 兼容字段 `board.tx` 保持不变，复位清空三路队列。
- I2C1 主机状态机按寄存器语义实现：CR1（PE/START/STOP/ACK/SWRST，START/STOP 自清）、SR1（SB/ADDR/BTF/RxNE/TxE/AF）、SR2（MSL/BUSY/TRA）、CCR/TRISE；地址 `0x50`，默认 PB6/PB7 复用开漏，`AFIO_MAPR` bit1 重映射到 PB8/PB9；支持标准/快速速率换算、重复 START 读回、读 DR 自动预取下一字节、错误地址/1 ms 写周期忙等回 NACK 并置 AF；写 CR2 的 DMA/中断位或 CR1 的 POS 位在 `board.faults` 记告警。
- 板载 AT24C02 为 256 字节 EEPROM（初始全 `0xFF`，复位保持）；新增 `i2cEepromRead/i2cEepromWrite/i2cEepromClear`、`i2cInfo/usartInfo` 供板级面板与测试使用。

### 示例固件与工程导出

- `src/stm32-demo.js` 新增 `buildI2c()`（PB6/PB7 复用开漏，100 kHz，写 `0x10←0x5A` → 重复 START 读回 → 一致点亮 PC13）与 `buildUart2()`（PA2/PB10 复用推挽，USART2/3 均 115200 8N1，各发一行）。
- `src/stm32-export.js` 寄存器头补 USART2/3、I2C1 基址、时钟使能位、GPIO 复用宏与 I2C 位宏；新增 `i2c`、`uart2` 两个 C 示例，示例总数 9 个（`blink, uart, systick, pwm, exti, adc, spi, i2c, uart2`）。

### 板级界面

- STM32 开发板新增两张外设卡片：**I2C1 · AT24C02** 显示状态灯/状态胶囊、引脚（含重映射标注）、速率、上次模式、写/读/NACK 计数，并给出 16×16 EEPROM 网格（非 `FF` 高亮、最近访问与选中描边），底部可输入十六进制地址/值手动写入或一键清空；**串口 USART1 / 2 / 3** 按端口显示引脚、时钟域、波特率、8N1 与发送字节数，使能行高亮，头部按路数显示「1 路使能 / 2 路使能」。
- 引脚焊盘补 I2C（蓝）与 UART（琥珀）角色高亮，点开详情分别显示 `I2C1_SCL/SDA → AT24C02` 与 `USARTn_TX`；日志在多端口输出时按 `[USART2]` / `[USART3]` 前缀分端口显示；`i18n` 同步新增英文词条。
- 新增 `I2C 读写 24C02` 与 `USART2/3 双串口` 示例按钮。

### 验收

- `python build.py`：`index.html` 1969.6 KB、`hardware.html` 809.1 KB；`npm run lint` 通过。
- `node test-stm32.js`：**491 通过 / 0 失败**（新增 I2C1/AT24C02、USART2/3、导出示例与 C 源码断言）。
- `node tools/check-armboard-ui.js`：**46 项全部通过**（新增 I2C 示例、EEPROM 手动写/清空、PB6 引脚详情、USART2/3 示例、PA2 引脚详情）。
- 完整 `npm test` 15 套 Node 回归全过（含 `test-arm-toolchain.js` 38 项）；`npm run test:wording`、`node tools/check-i18n-ui.js` 通过。
- `sw.js` 缓存版本 `c51lab-v80`。

## 2.3.29 — 2026-12-20（LCD12864 图形模式、C51 语义补齐、英文界面）

这一版补三块能力：一块能画图的 12864 屏、一组更完整的 C51 语义，以及一套中英文界面切换；原有「报告」按钮保持直接导出 Markdown 的旧流程。

### LCD12864 图形模式（ST7920 GDRAM）

- `src/hw.js` 的 `lcd64` 增加 1024 个 16 位字的 GDRAM（64 行 × 16 字列），支持 `0x34` / `0x36` 开关图形、`0x80|addr` 连写两次设置垂直 / 水平地址、RS=1 时按高字节 D15~D8 + 低字节 D7~D0 写入 16 位字；`0x01` 不清 GDRAM。
- 主界面功能板新增 120×60 可见图形窗（`lcd64GfxPath` + `lcd64GfxFrame`），引脚板新增 `#pin-lcd64-canvas`，两边都按点亮像素渲染。
- 新增第 33 讲《LCD12864 图形模式：画边框和心形》：GDRAM 地址写入、`Heart[128]` 字模、`checkLessonLcd64Gfx` 自动判定；讲义导航按芯片分组后为 16 / 7 / 7 / 3 讲，原讲次编号保留。

### C51 语义补齐

- 词法 / 语法支持 `->`，`evalExpr` / `evalRef` 支持结构体与 union 指针成员访问。
- `union` 改为共享原始字节的视图模型：支持嵌套 union、union 内嵌 struct / union、数组、位域、struct 整体赋值、union 整体赋值和 `->` 访问；`makeView` / `readFieldAt` / `writeFieldAt` / `writeAggregateInto` 统一读写路径。
- 支持 `typedef` 函数指针、返回函数指针的函数（`int (*choose(int k))(int)`，可写 `choose(1)(9)` 或赋值调用）、结构体函数指针成员与箭头调用；`test.js` 新增 37b2、37b3、37b4 三组断言。

### 中英文界面

- 新增 `src/i18n.js`（`window.I18N`）：中文→英文精确词典 + 正则规则 + DOM 翻译引擎，翻译文本节点与 `title` / `aria-label` / `placeholder`，并用 `Map` 记录原文以便无损切回中文。
- 顶部栏新增 `EN / 中文` 切换按钮与 `aria-label`（语言按钮的无障碍名称包含可见文本），选择写入 `localStorage`（`c51.lang`），支持 URL `?lang=en`；`MutationObserver` 持续翻译动态内容。
- IDE 外壳、快捷键弹窗、报告按钮提示与确认弹窗、功能板 SVG 丝印、引脚板与电路实验台 iframe 全部支持英文；讲义正文与代码区按设计保持中文。
- 新增永久浏览器回归 `tools/check-i18n-ui.js`（18 项）并接入 `npm run test:ui`；`tools/check-lesson-nav-ui.js`、`tools/check-lesson-run-ui.js` 适配第 33 讲与按 `data-i` 选择讲义。

### 文档

- `README.md` / `README.en.md` 更新为 33 讲、LCD12864 图形模式、中英文界面、C51 语义边界与测试脚本说明；`docs/launch-kit.md` 同步为 2.3.29 与外宣口径。

### 验收

- `python build.py`：`index.html` 1926.1 KB、`hardware.html` 808.5 KB；`npm run lint` 通过。
- `npm test` 15 套 Node 测试全过（含 `test.js` 159 通过 / 0 失败、STM32 424 项、STC15 156 项、STC12 119 项、ARM 38 项）。
- `npm run test:wording`、`npm run test:desktop`（23 项）、`node tools/check-a11y.js --strict`、`node tools/check-c51-board.js`、`node tools/check-armboard-ui.js`（35 项）通过。
- `npm run test:ui` 全链通过：`test:lesson-ui` 十套（`check-lesson-run-ui.js` 169 项、`check-lesson-nav-ui.js` 32 项）、各芯片 / 外设 UI 套件、`check-i18n-ui.js` 18 项全部通过。
- `sw.js` 缓存版本 `c51lab-v79`。
## 2.3.28 — 2026-12-20（界面细节、触控与后台标签页性能）

这一版只动前端样式与渲染循环，不改仿真内核、芯片模型和讲义内容。

### 界面与无障碍

- 根元素声明 `color-scheme`（深色 `dark` / 浅色 `light`），原生滚动条与表单控件跟随主题配色。
- 新增「跳到主工作区」skip-link：键盘 Tab 聚焦时滑入，回车跳到 `<main id="main">`。
- 面板背景叠加极淡的斜向渐变，提升层次感。

### 触控与性能

- 按钮/输入控件加 `touch-action: manipulation`，触屏上不再等待双击缩放。
- 触屏（粗指针）设备下，导航项、主题开关、运行按钮等触控目标最小高度/宽度 44px。
- 渲染循环在 `document.hidden` 时直接跳过：后台标签页不再推进虚拟机或重写 DOM。

### 验收

- `python build.py` 重建页面（index.html 1867.2 KB）；`npm run lint`、`npm test` 全量 Node 测试、`npm run test:wording`、`test-desktop`（23）、`check-a11y --strict`、`check-c51-board`、`check-armboard-ui` 通过。
- `sw.js` 缓存版本 `c51lab-v78`。

## 2.3.27 — 2026-12-19（编辑器内核升级与前端七方向优化）

这一版只动前端与编辑器，不改 8051 / STM32 仿真内核、芯片模型和讲义内容。

### 编辑器

- 编辑器内核换成 CodeMirror 6：C/C++ 语法树高亮（沿用原 `.hl-*` 配色）、自绘选区、tab 宽 4。`value / selectionStart / selectionEnd / scrollTop / readOnly` 等接口与原 textarea 保持一致，自动补全、查找替换、撤销栈、行号栏、断点、错误行/当前行标记、回车缩进与括号配对按键全部沿用；未引入 CM 自带 keymap 与历史栈。
- 内联 `src/vendor/codemirror.bundle.js`（375.7 KB，`npm run build:cm` 可重打包）。

### 时序图

- 新增「总览」弹窗：uPlot 1.6.32 内联（51 KB），把整次运行的 P1.x 阶梯波形画成一张可缩放的总览图。
- 时序图支持 Ctrl/⌘ + 滚轮以指针为锚点缩放（0.8× / 1.25×，缩到「适应」自动复位）。

### 细节与质量

- 内联 open-props 的 easings 与 shadows 子集，`--ease` 改为 `--ease-3`；toast 入场改用 anime.js 3.2.2（translateY + opacity，减少动态效果时跳过）。
- 新增 `tools/check-a11y.js`（`npm run test:a11y`，axe-core 4.14.1，默认报告、`--strict` 失败），并清掉首轮 6 条 serious/critical：tab 按钮补 `role="tab"` / `aria-selected`、芯片按钮 aria-label 含可见名、开发板 svg 补 `aria-label`、`.nav-caret` 触控目标 ≥24px、两处对比度提亮。
- 参考笔记 `docs/references-avr8js.md`；方案与工作量 `docs/7-directions-integration.md`。

### 验收

- `python build.py` 重建页面（index.html 1864.7 KB）；`npm run lint`、`npm test`、`npm run test:desktop`（23）、`check-c51-board`（23）、`check-armboard-ui`（35）、`check-a11y --strict`、`check-softkeys-ui`（12）、`check-slots-ui`（28）、`check-lvd-ui`（12）全绿。
- `sw.js` 缓存版本 `c51lab-v77`。

## 2.3.26 — 2026-12-18（全站文案与元件参数栏复查）

这一版不动仿真内核、芯片模型和讲义例程，只收 UI 文案与右侧编辑栏。

### 元件参数

- 原理图、面包板、实物元件的右侧编辑栏统一成属性检查器：标签只留字段名（输入示例进 hover），滑杆紧跟输入框，操作收成「旋转 / 复制 / 删除」。
- 二值状态换成开关控件：原理图开关、实物滑动开关、四脚按键、干簧管、数码管公共极。
- 说明文字统一用 `.param-note`，修掉 `.formula` 在参数栏里继承不到样式的问题；导线只留「删除导线」。
- 实时计算 RC 的「点我模拟充电」改成按钮「模拟充电」。

### 全站文案

- 参数计算器：去掉「章节 · 描述」前缀和三处括号标签，结果改规格行，分压反推跟随当前 Vin。
- 画板模拟：检查表统一全角括号与单位空格；生产文件去掉逐行「检查：」；DRC「点我补线」改「自动补线」。
- 引脚级仿真板：LCD 标题不再重复型号，串口与 NRF 空态去掉外层括号。
- IDE、时序图、面包板：状态栏去括号，`引脚线 N 条` 改 `通道 N`，面包板尺寸统一为「孔」。
- 开发板：右上开关统一冒号写法，STM32 说明压短，删除悬停说明里的祈使句。

### 验收

- `python build.py` 重建页面；`node test.js` 142 项、`node test-lessons.js` 193 项通过；浅色主题逐页截图，控制台无报错。
- `sw.js` 缓存版本 `c51lab-v76`。

## 2.3.25 — 2026-12-11（桌面包名切换 McuLab，内核与讲义沿用 2.3.24）

这一版只换对外品牌与打包命名，仿真内核、芯片模型、讲义内容与 2.3.24 完全一致，不新增实验功能。

### 品牌与打包

- **桌面包名切换 `McuLab-`**：免安装版 `McuLab-2.3.25-win-x64.exe`，安装版 `McuLab-Setup-2.3.25-x64.exe`；产品名与快捷方式为 `MCU实验台`，包内更新清单指向新 slug `Sept-Moon/mcu-virtual-lab`。
- **内部标识保留不动**：appId `com.syh.c51lab`、本地存储与 IndexedDB 前缀 `c51lab.*`、工程格式 id、工具链缓存目录 `%LOCALAPPDATA%\51Lab\toolchains\arm-gcc` 继续沿用；旧版本机工程缓存按原前缀延续，不做迁移。
- **仓库地址随改名同步**：检查更新主源 `api.github.com/repos/Sept-Moon/mcu-virtual-lab`，兜底 jsDelivr 路径同样指向新 slug，不再依赖旧地址 301 跳转。

### 验收

- `python build.py` 重建页面；`eslint src` 干净；`npm test` 全量 Node 测试通过；`npm run test:desktop` 23 项桌面壳回归通过。
- `sw.js` 缓存仍为 `c51lab-v75`；随包精简 ARM 工具链 162 个文件、60.4 MB，清空 PATH 后真编 blink 通过。

## 2.3.24 — 2026-12-08（板色对齐 8051、悬停取景框两块板共用、20 个按键都能按）

2.3.23 的完整板资源是齐了，但三处一直不对味：板面比 8051 板闷一档、悬停没有取景框（切到 STM32 就被整块藏掉）、矩阵键盘与独立键只是画出来的图形——只有 K1 上面叠了一个按钮绑到 PA0，其余 19 个键点不动。这一版一次补齐。

### 板色与元件

- **板色对齐 8051 板**：板面 `#1a4788` → `#1f5398`（8051 板实测的亮蓝档，不是从它那条三段渐变反推的中点），板边 `#0b2c55`、顶边 `#2c64ad`、板厚 `#0e3059 / #071d38`、走线 `#a8cbee`（透明度 .17）、`.ba-pcb` 底色同步。仍是纯色平涂，`grads === 0` 的断言照旧。
- **排针回归 8051 板的金条**：`#e2c235` 底 + `#a98d19` 边，替掉原先两条 446px 黑塑壳——那两块黑条把整板压得比 8051 沉一半。
- **BOOT0 / BOOT1 与 DS18B20 座**：由纯黄方块改成黑排针座 + 金针 + 黄色跳线帽（帽子偏上只露最后一针，不然像三只眼睛）。
- **8 MHz 晶振**：70px 白色胶囊（像电解电容）改成 HC-49 金属壳 + 两条引脚 + 焊盘。
- **补走线与过孔**：主控左侧细脚 → PA0–PA7 八条 45° 折角线、主控下沿 → LED 排四条、显示模块 → 驱动芯片四条、PC 排针两条短接，折点补过孔。

### 悬停取景框（两块板共用同一套）

- `showReticle(rg, hostEl)` 收宿主参数，改读 `svg.viewBox.baseVal` 动态取画布尺寸，不再写死 `656×722`；`resize` 时按当前板重算。
- 切芯时不再把 `#reticle` 与 `#board-tip` 设 `hidden`——原来 `switchChip` 里那两行就是「STM32 没有取景框」的根因。
- 新增 22 条 STM32 热区：数码管、74HC138/595、SWD、点阵、主控、8 MHz、32.768、BOOT 跳线、复位键、LED 排、ADC 电位器、24C02、WiFi 座、矩阵键盘、独立键、蜂鸣器、钮扣电池、DS18B20、红外、USB/CH340、电源开关、5V·GND 端子。
- `.ba-pins` 那层铺满全板的透明层改 `pointer-events: none`，只让焊盘自己 `auto`；否则悬停事件全被它截胡，SVG 收不到 `mouseenter`。

### 20 个按键都能按

- **内核加按键模型**（`src/stm32f103.js`）：`pinLevel()` 拆出 `driveLevel()` 算引脚本来的电平，再叠矩阵短接——按下的键把行脚与列脚连通，任一侧被拉低另一侧就读 0，与真板行列扫描同口径；独立键按下即接地。`setMatrix / setPadKey` 都走 `extiSample()`，所以按 K1（PA0）能真进 EXTI0，不是假动画。
- **接线**：矩阵行 `PB0~PB3`、列 `PB4~PB7`，键码 = 行 × 4 + 列 + 1（与 8051 板一致）；独立键 `K1=PA0`、`K2/K3/K4=PB8/PB9/PB10`。悬停提示里逐键标出。
- **20 个透明点击区**：白帽红点仍由 SVG 画，按下时键面改 `#b7c4d2`（与 8051 板同一色）、松手回 `#e9edf0`；支持多指与按住连发（`pointerdown` 按下、`pointerup/leave/cancel` 松开）。
- **说明条**：「按键」一行实时显示按着哪些，如 `K2 / 键码 12`。
- **单键取景**：悬停只框住这一只键（框宽一格），和 8051 板逐键取景一致；右键面的标签自动翻到框左侧、小目标标签垫一层暗底，不再跑出板外被裁掉。

### 验收

- `tools/check-armboard-ui.js` 27 → 34 项（新增：20 个点击区、键面标键码、按住键 12 变灰蓝、松手复位、K1 标 PA0、K1 触发 EXTI0、悬停单键只框一格）。
- `npm test` 全过：STM32F103 模型 424 项、ARM 最小核 38 项、ARM 工具链 38 项、本机编译器 7 项、导出构建 15 组。
- `npm run test:ui` 十条链全过（26 / 20 / 22 / 24 / 23 / 25 / 34 / 169 / 32 / 12）。
- `eslint src` 干净；`python build.py` 重建：`index.html` 1394.0 KB、`hardware.html` 754.8 KB。

## 2.3.23 — 2026-12-07（STM32 换上一块完整开发板：28 项板载资源，纯色平涂，同类元件与 8051 板同一套画法）

2.3.20 把 STM32 摆进主界面时，板卡还是一块 Blue Pill 式的「最小系统板」：35 格排针加 PC13 LED、一个 PA0 按键、一个电位器，跟市面上的完整开发板差得远。这一版按真实完整开发板重画：

- **28 项板载资源**：8 位数码管（两块四位）、74HC138 译码器、74HC595 锁存器、8×8 点阵屏、4×4 矩阵键盘（16 键带键码）、4 个独立按键、无源蜂鸣器、RTC 钮扣电池、24C02 EEPROM 座、CH340 USB 转串口、AMS1117-3.3、电源开关、Micro-USB、8 个 LED、ADC 电位器、BOOT0/BOOT1 跳线、复位键、SWD 排针、DS18B20 / DHT11 传感器口、红外接收、WiFi 接口、PA / PB / PC 三组 IO 排针、5V·GND 输出端子。元件位号（U1–U6、Y1、Y2、BT1、J1、J2）与走线、过孔、板厚断面一起画出来。
- **不照搬实物板**：位置按「显示件在上、操作件在下、排针贴边」重排；板上只出现型号与信号名（`STM32F103C8T6`、`LQFP48`、`CH340`、`AMS1117`、`24C02`、`74HC138`、`74HC595`、`DS18B20`、`DHT11`、`SWD`、`BOOT0/1`、`3V3`、`5V`、`GND`、`PC13`），没有任何厂家或品牌字样。
- **纯色平涂**：去掉原先三段渐变阻焊，改成单色 `#1a4788`（对齐 8051 板实测的 `#194483`），板边 `#0a2445`、走线 `#9fc4ea`、焊盘孔 `#171b20`；`check-armboard-ui` 里加断言，板卡渐变数量必须为 0。
- **同类元件沿用 8051 板画法**：矩阵键与独立键统一成灰塑壳 30×30 + 白键帽 24×24 + 中心红点 + 键码；数码管用 8051 板同一条七段 polygon（8 位 × 7 段 = 56 个多边形）+ 橄榄黑壳；点阵黑底暗点；LED 环 + 芯 + D1–D8 编号；蜂鸣器四层同心圆；钮扣电池双色盘。
- **右上角排版**：SWD 从可点焊盘改成固定排针（黑塑壳 + 4 个统一金盘 + `3V3 / DIO / CLK / GND` 同号标签），删掉与左下电源区重复的 PWR 灯，点阵屏顶边与数码管对齐、不再压右上安装孔，SWD 一列摆在数码管与点阵正中。
- **焊盘口径**：45 个 = 33 个可点 GPIO（PA0–PA12、PA15、PB0–PB15、PC13–PC15）+ 12 个电源/复位/BOOT 固定盘；PA13 / PA14 改由 SWD 排针体现，不再单独占焊盘。
- **验收**：`tools/check-armboard-ui.js` 26 项全过（新增键帽 20、红点 20、七段 56、渐变 0、焊盘 45/33/12 的断言），`check-chip-ui` 与 `check-chip8-ui`（99 项）未受影响。

## 2.3.22 — 2026-12-07（拆掉「试玩 / M3 预览」老面板：换芯片就只换板子和 IDE）

2.3.19 给 STM32 做过一块独立试玩面板；2.3.20 把 STM32 扶正成普通芯片后，这块面板和它的两个入口就成了纯遗留。切芯菜单底部还挂着一条「试玩 STM32 板」，切芯对话框里还挂着一条「先只读试用这颗芯片，不改工程」——点下去整屏盖住主界面，看上去就像「切换完芯片又弹了个东西」。这一版把这条老路拆干净：

- 切芯菜单只剩 5 个正式芯片项，删掉底部「试玩 STM32 板」；
- 切芯对话框删掉「先只读试用这颗芯片，不改工程」，只留「复制源码并新建 / 新建空白工程」两条正式动作；
- 删掉 `.arm-*` 试玩面板（DOM / JS / CSS）与 `#chip-preview` 只读试用盒（iframe 版），共约 1.2k 行；
- 切芯后的行为不变：开发板整块换成 STM32 最小系统板，IDE 分栏、说明条、引脚板置灰、讲义提示照旧；
- 验收：新增 `tools/check-armboard-ui.js`（23 项，含「切芯后不残留任何弹层」），替代旧的 `check-stm32-ui.js` 面板验收；`test-ui.js` 与 `check-chip-ui.js` 的菜单项数改为 5；删除 `check-chip-preview-ui.js`。

## 2.3.21 — 2026-12-07（桌面版接上本机 ARM 编译器：写代码 → 点编译 → 板子上直接跑）

2.3.20 把 STM32 摆进主界面，但点「编译」只会弹一句「浏览器里没有 ARM 编译器」。这一版把这条路接上：桌面版启动时自己找本机的 `arm-none-eabi-gcc`，找到就把工程真编成 hex，编完直接写进虚拟 Flash 开跑——不用再导出、再手工载入。

### 工具链探测（`desktop/arm-toolchain.js`）

按顺序找，第一个找到的用起来：

1. 环境变量 `ARM_GCC_DIR` / `ARM_TOOLCHAIN_DIR`（指根目录或 bin 都行）
2. 随安装包分发的精简工具链：装好的程序在 `resources/vendor/arm-gcc-slim`，从源码跑时在 `desktop/vendor/arm-gcc-slim`
3. `%LOCALAPPDATA%\51Lab\toolchains\arm-gcc`（本程序自己的安装位置）
4. `~/.xpack`（用 xpm 装过的）
5. `Program Files` 下所有 `Arm GNU Toolchain *` 目录（官方安装包的命名）
6. `PATH` 里任何一个带 `arm-none-eabi-gcc` 的目录

找到后 `arm-none-eabi-gcc --version` 的第一行会显示在设置里，便于确认版本。编译子进程的 `PATH` 会把这套工具链自己的 `bin` 与 `arm-none-eabi/bin` 顶到最前，不会被机器上别的 `as` / `ld` 截胡。

### 精简工具链随安装包分发（`tools/make-arm-slim.js`）

完整工具链 1.42 GB，但 IDE 这条编译路径只用得到其中 60 个文件。脚本把它们挑出来，连同许可证原文一起放进 `desktop/vendor/arm-gcc-slim/`（约 60 MB，压缩后约 29 MB），electron-builder 再整体拷到安装目录的 `resources/vendor/` 下——**别的机器装完就能编 STM32，不用联网、不用手动装工具链**。

- 砍掉的：调试器、C++/Fortran 前端、newlib 全套库、libgcc 与 23 个 multilib 变体。保留的刚好覆盖 `-mcpu=cortex-m3 -mthumb -O0 -nostdlib` 纯 C 编译。
- 许可证：`distro-info/licenses/` 整份带上（GPL 分发要求），并在 `SOURCE.txt` 里写明来源、版本、文件数。
- 自检：抽完把 `PATH` 清到只剩系统目录，用精简集真编一套示例并校验 hex，确认它不依赖本机另外装的工具链；不过就报错退出。
- 仓库不带这 60 MB 二进制（`desktop/vendor/` 在 `.gitignore` 里）。本地 `npm run arm:slim` 从已装工具链抽；CI 出包时 `node tools/make-arm-slim.js --download` 自己下官方包再抽。
- 想扩到 C++ 或标准库，得往 `tools/make-arm-slim.js` 的清单里补文件——这是精简集的边界，不是 bug。

### 编译与装载

- 参数固定 `-mcpu=cortex-m3 -mthumb -O0 -ffreestanding -nostdlib -Wall`，启动文件和链接脚本用仓库自带的 GNU 版本（`desktop/arm/startup_gnu.s`、`link.ld`，64 KB Flash / 20 KB SRAM）。导出包里那份 `.s` 是 ARM 汇编器语法，gcc 编不了，编译时自动换掉。
- 源码直接取编辑器里的内容（改过也用最新的），头文件按目录加 `-I`，临时目录编完即删。
- 成功后用 `objcopy -O ihex` 出 hex，主进程读成文本回传；渲染进程解析、校验向量表、写进虚拟 Flash，然后按入口地址开始跑，固件状态条显示产物名与字节数。
- 失败时 gcc 的每一行原始报错写进「编译输出」（带 `main.c:行号`），构建结论 `1 Error(s)`，不会拿旧镜像糊弄过去。
- 编译产物也是「外部固件」：复位是把同一份 hex 重新写一遍再按向量表起跑；清除回点灯示例。此时「导出工程」仍可用，用编辑器里的当前代码出包。
- 网页版没有本地进程，探测不到就照旧提示走「导出工程」+「载入固件」，行为不变。

### 回归

- 新增 `test-arm-toolchain.js`：7 套导出工程逐个真编译 → hex 校验（0x0800 段、SP 0x20005000）→ 装载 → 跑满 2 万步零错；机器上没有 gcc 时整体跳过，不算失败。仓库里有精简集时再加两条：优先用随包那份、清空 `PATH` 也能真编（共 38 条断言）。
- 新增桌面端 11 项验收：能识别工具链、切芯后点编译成功并自动装载、固件条出现产物名、板子进入运行态、周期数真的在涨、改坏代码后 gcc 报错带文件名行号、结论 1 Error、控制台无异常。
- 网页版 18 项验收照旧全过。

## 2.3.20 — 2026-12-07（STM32F103C8T6 变成正式芯片：切芯后主界面开发板整块跟着换）

2.3.19 的 STM32 只活在切芯菜单末尾那块试玩面板里——它能跑、能导出、能装固件，但不进工程列表：选了它不会新建工程，代码页还是 8051 的，主界面「开发板」永远是 STC 那块 40 脚板。这一版把它扶正：在型号下拉里选中 STM32F103C8T6，就是一个普通的芯片选项，新建、保存、导出都和另外四颗一样；主界面的开发板随芯片整块替换。

### 主界面开发板（新模块 `src/arm-board.js`）

- 新增 `#board-arm`：一整块 STM32 最小系统板摆在原来的舞台位置——四角螺孔、USB 口、3V3/5V 跳线、丝印 `STM32F103C8T6 / LQFP48 / Cortex-M3`，下面是 35 格排针（PA0–PA15、PB0–PB15、PC13–PC15）按端口分组，不按物理脚序。
- 每格排针给三种状态：灰（未配置）、亮（推挽输出高）、选中（蓝框）；TIM2 的四个通道、SPI1 的三根信号脚、ADC 的采样脚各自有额外标记——通道按占空比拉一根 2 px 竖条，SPI 在焊盘上描一圈亮边，模拟脚换成电压条。
- 点任一格引脚，下方详情给出「模式 · 速度 · 电平」；复用成外设的脚补 `TIM2_CH2 占空比 25.0%` 或 `SPI1_SCK` 这类角色说明。
- 板载器件三行：PC13 LED（亮/灭）、PA0 按键（按下/未按，可直接按）、PA9/PA10 串口（当前波特率或 `—`）。
- 右侧六格读数（系统时钟 / 内核周期 / 虚拟时间 / 中断次数 / USART1 发送 / 运行状态）、七个示例按钮、固件状态条、运行日志，和试玩面板同一套口径，每帧推进 2 ms 虚拟时间。
- 布局：宽屏左右两栏（板卡 + 读数），900 px 以下变单列；整组在舞台里居中，不随窗口宽度摊成一片。

### 切芯流程（`src/app.js`）

- `STM32F103_CORE` 进 `CORE_LIST`，芯核描述带 `isa:'thumb'`、72 MHz、64 KB Flash、20 KB RAM、`GPIOA/B/C`；`isArmChip()` 按 `isa` 判断，`isArmProject()` 按工程 `chipId` 判断。
- 新建空白工程：STM32 给一份寄存器写法的点灯骨架（`RCC_APB2ENR` 开时钟、`GPIOC_CRH` 配推挽、`GPIOC_ODR` 翻转 PC13），注释写明浏览器不编译、要编译就点导出。构建日志同步改成「STM32 工程：浏览器里没有 ARM 编译器」。
- 切芯：8051 走原来的流程；切到 STM32 时不再向引脚板发 `hw:chip`，改为整块换板（`syncBoardChipView`）；切回去整块还原，引脚板、器件面板一起回来。
- 编译：STM32 工程直接短路——三行提示（不编译 / 点导出 / 点载入固件）、状态条写「STM32 · 待导出」，不走 8051 解析器，也不弹错误。
- 导出：「导出 C51 / 导出 SDCC」两个入口在 STM32 工程下都改成导出 MDK-ARM 包；编辑器里的代码如果改过，会把包里的 `main.c` 换成当前内容。
- 载入固件：和试玩面板同一套解析与校验（`window.STM32Firmware`），坏镜像转红、旧镜像继续跑；复位是重写镜像再按向量表起跑。
- 主循环：`render()`、串口、示波器、器件面板在 STM32 工程下全部跳过（此时 `vm` / `hw` 为 null），不会空指针。

### 按芯片降级

- **引脚板**：STM32 工程下 tab 置灰并写明「引脚在开发板的 35 格排针上」；如果当时正停在这个 tab，会自动切回开发板。
- **硬件工具**：电路实验台 / 面包板 / 画板 / 器件库在 STM32 下只显示一条说明「只支持 8051 系列」，器件分组整体收起。
- **讲义**：列表保留但压暗，顶部一条「讲义只覆盖 8051 系列」；仍然可以点开看，只是不对应当前芯片。
- 切芯菜单底部暂时保留「试玩 STM32 板」入口（不新建工程，用于快速看板）——2.3.22 已把它连同整块面板一起删掉。

### 回归

- `test-chip8.js` / `test-chip12.js` 的芯片数断言改为 5（四颗 8051 + STM32）；`test-ui.js` 下拉项 5、自绘菜单 6，并新增「第 5 项是 STM32」「最后一项仍是试玩入口」两条（2.3.22 改为菜单 5 项、并断言没有试玩入口）。
- 新增浏览器验收脚本 18 项：初始 8051 板、切芯后整块换板、35 格排针、标题栏四个动作、侧栏说明、芯片按钮与卡片标题、新建工程骨架、点灯亮 PC13、六格读数在走、PA1 详情、引脚板置灰且点击不切走、编译给 ARM 提示、讲义提示、切回 STC15 整块还原、控制台无报错——全部通过。
- `npm test` 全绿。

## 2.3.19 — 2026-12-07（STM32F103C8T6 第三个芯片：能装载真实固件跑，写代码→编译→运行的闭环合上）

2.3.18 的「导出工程」只把代码送出去，回来的路是断的：面板里跑的一直是内置示例，导出包编出来的 `.hex` 无处可去。这一版把回来的路接上——面板底部多一个「载入固件」，选 `.hex` 或 `.bin` 就写进虚拟 Flash 按向量表开跑；同时把 Thumb-2 的覆盖扩到能跑真实编译器产物，让「导出 → 编译 → 装回来」在同一个页面里闭环。

### 指令集（`src/arm.js`）

真实产物和手写示例的差别不在算法，在编码：示例是照着文档挑好用的指令写的，编译器会用上整张表。7 套导出工程编出来的固件最初在 20～29 步就停机，逐个把根因修掉：

- **`0xAF00` 被当成 `ADR`**：`0xA000` 分支只看了高 5 位，把 `add r7, sp, #0` 算成了「相对 PC 的地址」。函数序言里 `push {r7, lr}` 之后紧跟这条，栈帧指针于是被写成 Flash 地址（`r7=0xf04f4b03`、`r13=0x80001e8`）——第一次调用函数就崩。改后 `0xA800..0xAFFF` 明确走 `ADD Rd, SP, #imm8`。
- **32 位数据处理漏了 `i` 位**：判据原来用 `(hw & 0xFC00) === 0xF000`，后又改成 `0xFB00`，两次都把 bit10 为 1 的编码漏在外面——`f443 3380 orr.w r3, r3, #0x10000`、`f5b3 6f00 cmp.w r3, #0x800` 这类全落进「未实现」。最终判据 `(hw & 0xFA00) === 0xF000`：bits15:11 固定 `11110`、bit9 固定 0，bit10 交给立即数解码。
- **`thumbExpandImm` 展开规则整个错了**：原来按 `top=(i<<3)|imm3`、只在 `top==0` 时走复制、旋转量算 `top*2`。用 `objdump` 逐条对着实测校准：`imm12 = i:imm3:imm8`；`i=0 && imm3<4` 时按 `imm3` 把 `imm8` 铺 1/2/3/4 字节；否则 `unrotated = 0x80 | (imm8 & 0x7F)`，旋转量取 `imm12<11:7>`。四个锚点全中：`f04f 6200`→`0x08000000`、`f04f 5200`→`0x20000000`、`f043 7300`→`0x02000000`、`f043 7380`→`0x01000000`。
- **`MOVW/MOVT` 判据与 `i` 位**：判据改 `(hw & 0xFB00) === 0xF200`，按 `hw` bit7 区分 MOVW（`0x0080`）/ MOVT；`imm16` 拼接补上 `((hw & 0x0400) << 1)`。`f646 0268` 现在解出 `0x6868`。
- **`UBFX/SBFX` 补齐**：`lsb = imm3:imm2`、`width = widthm1 + 1`，带符号扩展；起点或宽度越过 32 位直接抛错，不静默截断。
- **IT 块条件执行**：`step` 里按 `itAdvance` 取当前 IT 状态，条件不成立就只消耗 1 个周期不执行；`B<c>` 的 32 位形式同样先判条件。

### 芯片模型（`src/stm32f103.js`）

- **`FLASH` 接口（`0x40022000`）建模**：真实启动代码在开 72 MHz 之前会读 `ACR` 的 `LATENCY`、等 `SR` 的 `BSY` 清零、给 `KEYR` 写两个 key 解锁。新增 `FLASH_R_BASE` 与 `readFlashIf/writeFlashIf`：`ACR` 可写可读、`SR` 恒 0（不忙）、`KEYR/CR/AR` 只存、`OBR` 返回 `0x03FF03FF`。
- **RCC 就绪位与命令位分开**：原实现把 `PLLRDY` 用 `cr & 0x01000000`（其实是 `PLLON`）去取，还把这个合成值写回 `cr`。真实固件卡在 `while (!(RCC->CR & RCC_CR_PLLRDY))` 里二十万步空转、一点效果看不到——因为 `PLLRDY` 永远读不出来。改为 `cr` 只存命令位 `(value & 0x01010000) | 0x83`，读时合成 `(cr & 0x0101FFFF) | (pllReady ? 0x02000000 : 0) | (hseReady ? 0x00020000 : 0) | 0x83`。
- 总线错误文案补上「FLASH 接口」，未建模区域点名到具体外设。

### 固件装载（新模块 `src/stm32-firmware.js`）

- `parseHex`：逐行校验长度与校验和，支持记录类型 `00/01/02/03/04/05`，缺结束记录报错；`parseBin`：裸二进制按 `0x08000000` 起铺。
- `inspect`：向量表完整性（`0x08000000` 起 8 字节）、SP 落在 `0x20000000..0x20005000` 且 4 字节对齐、Reset 的 bit0 = 1（Thumb 态）、镜像不越出 64 KB。
- `loadInto`：整片 64 KB Flash 先清零再写段，然后 `cpu.reset()` 按新向量表起跑——不会残留上一份镜像的尾巴。
- `toHex` / `mapToSegments` 供导出与调试复用。

### 界面

- 面板底部新增「载入固件」按钮与隐藏文件框（接受 `.hex` / `.bin`），紧跟一条外部固件状态条：`文件名 · 字节数 · SP · 入口`，右侧「清除」。
- 载入成功后示例按钮取消高亮、状态条写明外部固件；载入期间「导出工程」被明确拒绝（外部固件没有对应源码），提示走日志。
- 校验不过时状态条转红并写出第一条原因（如「Flash 起始处没有完整的向量表」），上一份镜像继续跑，不拿半截镜像顶上去。
- 外部固件下「复位」不是重置寄存器，而是把同一份镜像重写一遍再按向量表重来，停在暂停态；「清除」收起状态条并回到点灯示例。
- 底部说明压缩为一句，1280 / 900 两档视口都保持单行（实测 noteW 518、noteSW 518）。

### 样本与回归

- `docs/firmware/` 放 7 份真实编译产物（`blink/uart/systick/pwm/exti/adc/spi.hex`，572–752 B），既是面板里可直接试的样本，也是回归夹具；`README.md` 说明来源与「自己编一份」的约束（镜像必须落 `0x08000000`、栈顶落在 SRAM）。
- `test-arm.js` 26 → **38 项**：`0xDE00`（UDF）与 `0xBF00`（NOP）分开、`ADD Rd,SP` 与 `ADR` 区分、32 位立即数展开四锚点、`MOVW` 的 `i` 位、`cmp.w` 立即数、`UBFX/SBFX`。
- `test-stm32.js` 408 → **424 项**：RCC 就绪位 5 项、FLASH 接口 4 项、真实产物 7 项（含「样本目录里的每一份都能装载并跑 2 万步」，加样本自动纳入）。
- `tools/check-stm32-ui.js` 130 → **146 项**：按钮与 aria、状态条四段信息、示例焦点转移、PC13 亮、72 MHz、换 `uart.hex` 后串口真的打出 `Hello STM32`、外部固件导出被拒、坏固件转红且上一份镜像继续跑、清除后回点灯。
- `npm test` 全链 exit 0；`eslint src` 零告警。

### 未做

- Thumb-2 仍有未实现编码：`REV.W`、`SXTB/SXTH` 的 32 位形式、`TBB/TBH`、`BFI/BFC`、`LDRD/STRD`、`ADR.W`、以及 `hw2` bit11=0 的负偏移单寄存器形式，遇到会抛「未实现的 Thumb-2 指令」。当前 7 套产物不触发，换更大或 `-O2` 的产物可能触发。
- 只验了裸机、无库的最小工程；带 `printf`、浮点、RTOS 的产物没试。

## 2.3.18 — 2026-12-07（STM32F103C8T6 第二个芯片：M2 五步做完，面板能导出 MDK-ARM 工程）

2.3.17 的 STM32 只有一个最小内核和一块会亮的 PC13。这一版把 M2 的五步全做完：TIM2 的 PWM、开发板视图、EXTI 外部中断、ADC1 规则通道、SPI1 主机，最后补上工程导出——面板底部一个按钮，按当前示例打一套能在 MDK 里打开的工程包。

### 内核（`src/stm32f103.js`）

- **TIM2**：预装载与影子寄存器、输出比较 8 种模式、PWM1/PWM2、`CCxP` 极性、更新中断（异常 44）、`TIM2_REMAP` 与引脚复用、每通道边沿记录。
- **EXTI**：16 条线、`AFIO_EXTICR` 选端口、双沿采样、`PR` 写 1 清且与 `IMR` 解耦、`SWIER` 软件触发；线 0–4 / 5–9 / 10–15 分别走 IRQ 6–10 / 23 / 40，NVIC 扩到 `ISER1/ISPR1` 以覆盖异常 56。
- **ADC1**：规则通道序列 `SQR1–SQR3`、逐通道采样时间 `SMPR1/SMPR2`、`ADON/CAL/RSTCAL` 时序、`EXTSEL=111` 时 `SWSTART` 软件触发、`ALIGN` 左对齐、`EOC/AWD` 与 IRQ 18（异常 34）、ADCCLK 由 PCLK2 二分频到八分频、通道 0–9 落在 PA0–PA7/PB0/PB1。
- **SPI1 主机**：`CR1/CR2/SR/DR` 与八档 `BR`、模式 0～3、8/16 位帧、`SSM/SSOE`、`TXE/RXNE/BSY/OVR/MODF`、`AFIO_MAPR` bit0 两组引脚、IRQ 35（异常 51）；一帧 = 位宽 × 1 个 SCK，虚拟从机把 MOSI 回环到 MISO。
- 从机模式、半双工、只收、硬件 CRC、I2S、逐位引脚电平一律记 `board.faults`，不静默。

### 界面

- 左栏升级为开发板视图：板卡外框 + 芯片块（LQFP48、pin-1 圆点）+ PA0–PA15 / PB0–PB15 / PC13–PC15 共 35 格排针 + 板载器件行 + 时钟树。点引脚读「模式 · 速度 · 电平」；TIM2 通道多读占空比并画 2 px 色条；被采样的模拟引脚换蓝色电压条并在焊盘描模拟口标记；SPI1 使能后三根信号脚在焊盘描亮边。
- 新增 TIM2 PWM 卡片（频率、更新次数、三路波形、PA1 占空比滑杆）、EXTI 卡片（使能线列表、上/下沿计数、软件触发）、ADC1 卡片（通道、12 位码值、引脚电压、电压条、PA4 电压滑杆）、SPI1 卡片（帧数、SCK 频率、最近一帧位流条、收发字节、OVR/MODF）。
- 示例固件从 3 个扩到 7 个：点灯、串口 `Hello STM32`、SysTick 1 ms、TIM2 PWM、EXTI 按键、ADC 采样、SPI1 主机。
- 底部新增「导出工程」：按当前示例打 zip 下载，按钮当场换成「已导出」，文件数与文件名放进 title 与日志。

### 工程导出（`src/stm32-export.js`）

- 每个示例出一套：`stm32f103c8-<示例>.uvprojx`、`main.c`、`system_stm32f103.c`、手写寄存器头、59 项向量的启动文件、`readme.md`，外加 `Objects/`、`Listings/` 两个空目录占位。
- 工程按 uVision5 工程格式写：器件 `STM32F103C8`、IRAM `0x20000000/20 KB`、IROM `0x08000000/64 KB`、Cortex-M3；启动文件按汇编类型入组，头文件搜索路径指向工程根目录。
- 寄存器头手写、不引厂商库，只覆盖已建模外设（RCC / FLASH / GPIO / AFIO / EXTI / TIM2 / ADC1 / USART1 / SPI1 / SysTick / SCB），基址与内核常量逐项核对。
- 启动文件 59 项向量 = 16 系统（含 11～15 位保留）+ 43 外设，默认中断是死循环，复位走 `SystemInit` → `__main`。
- 各示例参数与面板逐项一致：PWM 是 PSC 71 / ARR 999 / CCR 250·500·750，ADC 是 ADCPRE /6 + 通道 4 + 55.5 周期 + 连续转换，SPI 是 /128 + `SSM/SSI` + `TXE→RXNE` 轮询 + 交替 `0xA5/0x5A`。
- **未做真编译**：开发机没有 ARM 工具链，导出包能否在 MDK 里编过要在装了编译器的环境复核；离线只做到 zip CRC 校验与 14 个 C 文件的预处理 + 语法解析。

### 回归

- `test-stm32.js` 48 → **388 项**（TIM2 102 / EXTI 159 / ADC 228 / SPI 285 / 导出 388 逐段累加）。
- `tools/check-stm32-ui.js` 21 → **130 项**：开发板 35 格与引脚读数、四张卡片、七个示例切换与灰化、暂停/复位/关闭、底部按钮真下载 zip 并解查内容、导出反馈不挤行。
- `npm test` 全链、`test:chip-preview` 27 项、`test:desktop` 23 项全过；`eslint src` 零告警。

### 构建

- `python build.py` 重建 `index.html` 1309.2 KB、`hardware.html` 753.7 KB；`sw.js` 缓存升到 `c51lab-v69`。

## 2.3.17 — 2026-12-06（PWM 触发 ADC、故障注入、中断统计、波形参考线）

2.3.16 把互补、四组与三相互补做成了预设，但第 19 章的 ETADC 触发链一直是空壳：`TADCPH/L` 能写能读，却不会真的启动转换。这一版把它接上，同时补齐三件「看得见」的事：板级故障注入、按通道统计中断 22 的触发次数、以及一串能直接跑的 ETADC 示例工程。

### 内核

- `pwmAdvance` 每步记下跨越前后的计数，新增 `pwmAdcTrigger(prev, cur)`：`PWMCFG.ETADC=1` 且 ADC 已上电（`ADC_CONTR` 的 POWER 位为 1）时，计数跨过 `{TADCPH,TADCPL}` 由硬件置 START，下一个语句节拍完成转换。
- 软件全程不需要写 START，转换结果照旧进 `ADC_RES/ADC_RESL` 并置 FLAG；触发点大于周期时不比较。
- `pwm.adcTrig` 累计触发次数，`pwmInfo()` 多返回 `etadc`、`tadc`、`adcTrig`，板级卡片在时钟说明后追加 `TADC n`。
- 中断 22 的来源分开计数：`pwmFlip` 在 ECnI 命中时累加 `irqCh[n]`，`pwmWrap` 在 ECBI=1 时累加 `irqWrap`；`servicePwmFault` 每次真正进故障高阻累加 `faults`。
- 新增 `pwmFaultInject(on)`：模拟外部把 P3.5 这路故障源拉到有效电平，只改注入标志再跑一次 `servicePwmFault`；`ENFD=1`、`FDIO=1` 才生效，松开即恢复驱动。`PWMFDCR.INVIO=1` 时注入仍按「有效电平」处理，不跟着反相。
- `pwmInfo()` 追加 `irqCh/irqWrap/faults/inject/fdcr/ecbi`，界面和回归都从这里读。
- 修计数时间基准：`servicePwm` 原来把 `vtime` 的毫秒当成微秒（`* hz / 1e6`），PWM 计数和中断只有真实速率的 1/1000，卡片写着 11.7 kHz 而计数每秒才走一万。改为 `/1e3` 后，12 MHz、SYSclk/1 下每毫秒走 12000 个计数，频率、周期与中断节奏对得上。

### 界面

- 三相波形带加两条淡虚线，落在周期 1/3、2/3 处；一条白色游标跟着当前计数走，每次刷新只改 `x`，不重画整张 SVG。
- 修一处死区位置错误：后两相的换向沿落在周期之后时，原来三段红带会被一起夹到最右端，左半区缺标；改为按 N 取模再定位，六段死区各归各位。
- 波形带的悬停提示写明虚线是相位分界、白线是当前计数。
- 「增强型 PWM · 8 通道」每行末尾加一列中断计数，按 `PWM0…PWM7` 分别显示中断 22 里该通道的触发次数，非零时点亮；悬停给出完整句。
- 卡片新增「按住注入故障」按钮：按住即注入、松开恢复，`aria-pressed` 同步；旁边状态行显示「正常 / 故障高阻 · FDIF n」，`ENFD=0` 或 `FDIO=0` 时直接说明注入为什么无效。故障期间波形带整体压灰，八路占空比收起为「—」。
- 工程菜单新增「打开 PWM 触发 ADC 示例工程（STC8）」：周期 0x03FF、`TADC=0x0200`，PWM0 以 50% 运行并开 EC0I+EC0T1SI，主循环等 ADC_FLAG 后从串口打 `ADC:xxxx IRQ:xxxx`。
- 增强型 PWM 示例末尾预置 `PWMFDCR=0x72`（ENFD、FLTFLIO、INVIO、FDIO），载入后直接可按故障按钮验证八路高阻。

### 回归

- `test-chip8.js` 221 → **234 项**：中断 22 归零与通道翻转分开计数、没开的通道不计数；故障注入按下进高阻、故障计数 1 次、松开恢复、`ENFD=0` 时忽略；ETADC 示例真跑一遍，检查 ETADC/TADC、触发次数与串口输出的 12 位采样值；另加一条计数速率断言，12 MHz、SYSclk/1 下 1 ms 走 11700 个计数（旧实现只有 12 个）。
- `tools/check-chip8-ui.js` 88 → **99 项**：按住按钮卡片进「故障高阻」、波形压灰、松开恢复 49.9%；ADC 示例的周期/占空比、时钟行 `TADC 512`、中断计数累加、`ENFD=0` 提示与串口 `ADC:xxxx IRQ:xxxx`。

## 2.3.16 — 2026-12-06（增强型 PWM 补「互补 + 死区」一键预设）

2.3.15 只把 8 路 PWM 的寄存器行为做对了，互补输出还得自己算两路翻转点，稍不留神就会让上下管直通。这一版把最常见的用法做成板级控件：选一组通道、填死区微秒数，寄存器自动算好。

### 内核

- 新增 `pwmApplyComplementary(base, deadUs)`：只接受 PWM0/2/4/6 作主通道，成对写 `base` 与 `base+1`。
- 死区按当前 PWM 时钟换算成计数（12 MHz、SYSclk/1 时 1 µs = 12 个计数），主从两路各留同样长的一段死区。
- 波形安排：主通道 `CnINI=1`、`T2=0`、`T1=高电平宽度`；从通道 `CnINI=0`、`T2=主下降+死区`、`T1=周期末-死区`。这样两个换向沿都不重叠，主从高电平等宽。
- 参数不合法时明确拒绝并给出原因：奇数通道、周期小于 3、PWM 时钟为 0、死区占满一个周期。`pwmComplementaryPlan` 把这些检查收成一次前置换算，单组与整批共用。
- 新增 `pwmApplyComplementaryAll(deadUs)`：先算计划，不过就整批不动；过了再一次写四组（PWM0～PWM7），三相六路常用 PWM0～PWM5 直接可用。
- 新增 `pwmApplyThreePhase(deadUs)`：PWM0/1、2/3、4/5 三组互补，三组高边相位差 120°（4096 周期下为 0/1365/2731）；跨零的高电平窗口改用「低窗口」写法（CnINI=1、T1 落、T2 抬），写完按当前计数摆正引脚电平。
- 应用时若 PWM 已经在跑，立刻把两路输出电平改成「主高从低」，不用停机重启。

### 界面

- 「增强型 PWM · 8 通道」卡片新增一组控件：通道组下拉（PWM0/1、2/3、4/5、6/7，另有「全部四组」与「三相」）、死区微秒输入（0～20，步进 0.5）、「应用互补」按钮。
- 应用后卡片显示实际结果，例如「PWM2/3 · 死区 6 计数 · 高 2042/4096」，两路占空比条同步更新。
- 控制台打一行明细：主通道 T1、从通道 T2/T1、周期与实际时钟，方便对着寄存器核。
- 卡片加一条互补波形带：一个周期两条泳道，低电平铺 1px 基线、高电平按计数实宽画；两个换向沿用红色窄带标死区（不足 1px 时按 2px 兜底，位置仍居中在真实换向点），宽度变化才重画。选「三相」时改成 PWM0/2/4 三条高边、六段死区，高度随泳道数增加。

### 回归

- `test-chip8.js` 204 → **217 项**：死区换算、两路翻转点、两个换向沿各 12 计数、两路占空比相等、奇数通道与超长死区被拒、四组一键后八路占空比一致、三相互补相位差 1/3 周期且跨零组用低窗口写法。
- `tools/check-chip8-ui.js` 74 → **85 项**：选 PWM2/3、填 0.5 µs 后卡片显示 6 计数 / 2042 / 49.9%，波形画出两路矩形与两段死区；选「全部四组」后八路都是 49.9%、波形固定看 PWM0/1；选「三相」后相位 0/1365/2731、六路 49.9%、波形三条高边与六段死区；390 宽不溢出。

## 2.3.15 — 2026-12-06（STC8 增强型 PWM：8 通道、双翻转点、引脚切换与故障检测）

手册第 19 章的 Enhanced PWM 从「只有位寻址地基」补成可运行的外设：8 个通道各自两个翻转点，周期、预分频、T2 时钟源、中断 22/23 与故障检测都按芯片资料建模，并进了 C51 / SDCC 导出头。

### 内核

- 顶层四个普通 SFR：`PWMCFG=0xF1`（CBIF/ETADC）、`PWMIF=0xF6`（C0IF～C7IF）、`PWMFDCR=0xF7`（故障检测）、`PWMCR=0xFE`（ENPWM/ECBI）。标志位写 1 清零。
- 扩展区 `0xFF00～0xFF75` 为 8 个通道（`PWMnT1H/L`、`PWMnT2H/L`、`PWMnCR`、`PWMnHLD`），`0xFFF0～0xFFF4` 为 `PWMCH/PWMCL`、`PWMCKS`、`TADCPH/L`；绝对 xdata 指针直接落到寄存器语义。
- 波形：15 位计数器从 0 计到 `{PWMCH,PWMCL}` 归零；等于 T1 翻低、等于 T2 翻高；`T1==T2` 时第二个点被忽略，只翻低；每周期归零回到 `CnINI`。`PWMnHLD` 的 HCnH/HCnL 可强制高/低。
- `Cn_S[1:0]` 引脚切换：00→`P2.n`、01→`P1.n`、10→`P6.n`；切换后板级卡片同步改引脚名。
- 时钟：`PWMCKS.SELT2=0` 走 SYSclk/(PS+1)，按虚拟微秒累计小数；`=1` 时每个 T2 溢出算一个 PWM 计数。
- 中断：归零与通道翻转共用向量 22（`00B3H`），条件分别是 `ECBI` 和 `ECnI + ECnT1SI/ECnT2SI`；故障检测向量 23（`00BBH`），`EFDI=1` 才进。
- 故障检测：`ENFD` 打开后比较器（`FDCMP`/`INVCMP`）或 P3.5（`FDIO`/`INVIO`）命中置 `FDIF`；`FLTFLIO=1` 时 8 路停止驱动，卡片标「故障高阻」。真实高阻输入只做到「停止驱动」这一层。
- 引脚冲突检测把已使能的 PWM 通道算进去。

### 界面与示例

- 新增「增强型 PWM · 8 通道」卡片：周期、频率、当前计数、时钟源，每路引脚/占空比条/百分比。
- 工程菜单新增「打开增强型 PWM 示例工程（STC8）」：周期 0x0FFF、SYSclk/1，PWM0=62.5%、PWM1=75%，PWM4/PWM5 分别切到 P1.4/P6.5，点开即运行。

### 导出

- C51 头：`sfr PWMCFG/PWMIF/PWMFDCR/PWMCR`，扩展区用 `XBYTE[0xFF04]` 等字节宏，另给 `PWMnT1/PWMnT2/PWMC/TADCP` 的 16 位 xdata 指针宏（写法同芯片资料例程）。
- SDCC 头：只导出 H/L 字节宏——SDCC 的 `unsigned int` 是小端，和硬件 `{H,L}` 顺序相反，给 16 位宏会写反。
- PWM 示例与头宏都用 Keil C51 V9.54 真编译通过（0 错误 0 警告）。

### 回归

- `test-chip8.js` 176 → **204 项**；`tools/check-chip8-ui.js` 67 → **74 项**。

## 2.3.14 — 2026-12-06（STC8 第三批：看门狗、片内 EEPROM、比较器；板级补 P4～P7 展示）

STC8A8K64S4A12 补齐最后三块常被忽略的片内外设，并把只存在于 SFR 层的 P4～P7 摊到板级面板上。三块外设都按芯片资料的位定义与时间公式建模，能演示「忘了喂狗就复位」「掉电不丢的计数」「模拟量越限」这三类真实故障。

### 看门狗 WDT（`WDT_CONTR=0xC1`）

- bit5 EN_WDT 使能、bit4 CLR_WDT 写 1 喂狗并由硬件自动清 0、bit3 IDL_WDT 管空闲模式、bit2:0 选分频；bit7 是只读的 WDT_FLAG，溢出后置 1，用来区分「谁把我复位的」。
- 溢出时间按 `12 × 32768 × 2^(PS+1) / SYSclk` 计算，12 MHz、PS=001 时是 131072 µs。计数在中断里照走，和真芯片一致。
- 溢出后 VM 置 `resetBy='watchdog'`；主界面据此自动从 main 重跑，连续 5 次后停住并提示检查喂狗位置，避免刷屏。手动点「运行」或「复位」会把计数清零。

### 片内 EEPROM / IAP（`IAP_CONTR=0xC7` 等六个 SFR）

- 按 1 KB 容量、512 字节页建模，支持读（CMD=1）、写（CMD=2）、页擦（CMD=3），命令执行后 IAP_CMD 自动清 0。
- 触发必须严格 `5A → A5`：顺序反了、或中间插了别的写，都会丢弃操作并置 `IAP_CONTR.CMD_FAIL`；`IAPEN=0` 时同样丢弃并置 CMD_FAIL，控制台给出具体原因。
- `IAP_CONTR.SWRST` 写 1 触发软件复位：SFR 复位、EEPROM 与 RAM 保留，`resetBy='software'`，可与看门狗复位区分。
- 界面在「片内」分组新增卡片，显示看门狗窗口/溢出次数、最近一次 IAP 操作的地址与数据、比较器两侧电压与出口引脚。
- EEPROM 内容在「复位 / 重新编译」之间保留（和真芯片一致），刷新页面才回到全 0xFF。

### 片内比较器（`CMPCR1=0xE6` / `CMPCR2=0xE7`）

- CMP+ 可选 P3.7（PIS=0）或 ADC 模拟通道（PIS=1，通道号取 `ADC_CONTR` 低 4 位）；CMP- 可选片内 1.344 V（NIS=0）或 P3.6（NIS=1）。
- CMPRES 每拍跟随结果刷新；CMPIF 按 PIE/NIE 在上升沿/下降沿置位，向量 **21**，`EA=1` 才进中断。
- CMPOE=1 时结果持续驱动引脚（不是只在边沿驱动）：`P_SW2.B2=0` 走 P3.4、`=1` 走 P4.1；`CMPCR2.INVCMPO` 只反相引脚电平，不改 CMPRES。
- 修正了一处真实缺陷：CMPOE 打开但结果不变时，输出引脚原先不会被驱动，读到的是旧电平。

### 板级呈现

- 新增「扩展口 P4～P7」卡片：按字节显示 `0xNN` 与 8 位位图。这四组口在 40 脚封装上没引排针，值变了不会点亮板上器件，卡片里写清楚了这一点，避免误以为接错脚。
- 新增「看门狗 · EEPROM · 比较器」卡片，三行实时读数，只在 STC8 下出现。

### 同一版本追加（本体增强，不含新讲义）

- **非法访问诊断**：字符串常量落在只读区，`p[0]='x'` 现在直接报「这是字符串常量，改不了」并提示用 `char buf[]` 拷贝；`char buf[] = "abc"` 仍是可写副本。空指针 `*p`（p 还没指向任何东西）报「空指针」而不是含糊的「不是指针」。指针读写元素统一补边界检查，越界报出数组长度与实际下标。
- **引脚冲突检测**：串口、SPI、PCA/PWM、时钟输出、比较器输出同时占用同一根引脚时，运行 400 ms 内往控制台写一条「引脚冲突：P1.5 同时被 SPI 时钟、PCA CCP2 PWM 占用」，同一组只提示一次。真芯片上后使能的外设会吃掉引脚，仿真里两边都能写，不说清楚会误判程序正确。
- **本机编译器校验**：桌面版「工程」菜单新增一项，把当前工程源码写进临时目录，调用本机安装的 C51 编译器真编译一遍，原始日志按错误/警告/普通分级打到控制台；找不到编译器时给出设置 `C51_DIR` 的说明。只编译不链接，用来抓类型不匹配、未定义标识符这类「仿真能跑、真烧录会炸」的错。网页版明确提示不可用。
- **硬件 I2C 主机（STC8）**：`I2CCFG/I2CMSCR/I2CMSST/I2CTXD/I2CRXD` 按芯片资料建模，写 MSCMD 的 001～110 及组合命令 1001～1100 都会执行；虚拟板固定挂一颗 AT24C02（地址 0xA0），复用片内 EEPROM 前 256 字节，支持字地址写入、顺序读出、地址不匹配时 MSACKI=1。寄存器位于扩展区（FE80H 起），2.3.14 起已进导出头（见下节）。

### 讲义（第 31、32 讲）

- 第 31 讲《看门狗喂狗 + 片内 EEPROM 记住上电次数》：0x21 开狗、131 ms 窗口、50 ms 喂狗，先擦页再写回计数；把 `Delay(50)` 改成 `Delay(200)` 就能亲眼看到狗咬人。判定先确认 50 ms 喂狗不溢出，再把计数器推到窗口边界模拟主循环卡死，验一次真复位，并核对 WDT_FLAG 与 EEPROM 保留。
- 第 32 讲《片内比较器：ADC 通道对 1.344 V 做越限判断》：CMP+ 取 ADC 通道 0、CMP- 用内部基准、双边沿中断 + CMPO 从 P4.1 输出；判定会把通道 0 拖到 5.00 V 再拖回 0 V，核对 HI/LO 打印与 P4.1 电平同步。
- 讲义总数 30 → **32 讲**，测试项 176 → 178。

### 绝对 xdata 寻址与 I2C 进导出头

- 解释器补了绝对地址指针：`(unsigned char xdata *)0xFE80` 这类写法现在能解析、能解引用、能加减和取下标，读写按 0x0000～0xFFFF 走；没写过的地址读出来是 0，越过 0xFFFF 直接报错。`p = 0` 仍按空指针处理，不会被当成“地址 0”。
- 0xFE80～0xFE87 命中 I2C 的五个扩展 SFR 时，读写直接落到寄存器语义上：写 `I2CMSCR` 会真的发命令，读 `I2CRXD` 拿到接收字节，不会把扩展 SFR 当普通 XRAM 存起来。
- 导出头补上这五个寄存器：C51 用 `XBYTE[0xFE80]` 绝对地址宏（头里加了 `#include <absacc.h>`），SDCC 用 `(*(volatile unsigned char __xdata *)0xFE80)`；两边都不再尝试 `sfr` 16 位地址，导出工程可以直接真编译。
- 修掉一个导出头的真实缺陷：`sbit SMOD = PCON^7;` / `sbit SMOD0 = PCON^6;` 在 PCON=0x87 上无法位寻址，Keil 会报 `ERROR C146`；这两个位已从头里删掉，代码里请用 `PCON |= 0x40` 这类整字节写法。
- 本机编译器通道的 Include Paths 补了 `include`：导出的头放在 `include/` 下，之前从桌面版校验时 `#include <STC8A8K64S4A12.H>` 会找不到。

### I2C 板级卡片与示例工程

- 板级新增「硬件 I2C · AT24C02」卡片（只在 STC8 下出现）：显示总线开关（`ENI2C`+`MSSL`）、忙闲、最近一条命令、行地址与该单元当前字节。行地址取刚操作过的那一格，不显示自动加 1 之后的下一格；`STOP` 这类不带应答的命令应答列显示 `—`，避免把「收完字节回 NAK」误读成从机没应答。
- 工程菜单新增「打开 I2C 示例工程（STC8）」：一键新建 STC8 工程，写入完整读写例程（写 0x10=0x5A → 读回 → 串口打印 `I2C:5A` → 取反送 P2），载入即编译运行，板上卡片与串口同时有结果。示例不用讲义承载，也不改讲义。

### 回归与构建

- `test-chip8.js` 125 → **176 项**（看门狗窗口/溢出/喂狗、IAP 读写擦与两种失败、比较器结果/换脚/反相/中断 21、P4～P7 写入、C51 与 SDCC 导出头、绝对 xdata 与扩展 SFR 寻址、I2C 板级读数 `i2cInfo`、示例例程整条跑通）。
- `tools/check-chip8-ui.js` 59 → **67 项**：从工程菜单真实点进 I2C 示例，核对卡片显隐、总线状态、STOP/应答列、0x10 单元为 0x5A、串口 `I2C:5A`。
- 导出头补 `WDT_CONTR`、`IAP_DATA/ADDRH/ADDRL/CMD/TRIG/CONTR`、`CMPCR1/CMPCR2`；这些寄存器地址不是 8 的整数倍，不是位寻址区，所以没有加 `sbit`，避免 Keil 报错。

## 2.3.13 — 2026-12-06（账号改名：链接、元数据与更新检查迁到 Sept-Moon）

GitHub 账号从 `syh-student` 改为 `Sept-Moon`。仓库页会 301 跳转，但 **GitHub Pages 的 `*.github.io` 域名不跟随改名**，旧在线地址直接 404；写死在页面元数据、更新检查和 README 里的旧地址也必须跟着换，否则分享卡片、在线入口和「检查更新」都会指向死链。这一版只做地址迁移，内核、讲义和桌面壳的行为与 2.3.12 完全一致。

### 在线地址与元数据

- 在线地址改为 **https://sept-moon.github.io/51-mcu-virtual-lab/**；旧地址 `syh-student.github.io/51-mcu-virtual-lab/` 已失效。
- 页面 `<meta name="author">`、`<link rel="canonical">`、`og:url`、`og:image` 全部换成新域名（`hardware.html` 的 `og:image` 同步），分享出去的卡片图不再指向已 404 的旧路径。
- README 的 CI 徽章、两枚在线入口徽章、「在线」快速开始、Issues 与 Releases 链接一并替换，并在首屏加一段迁移说明：旧域名下存在浏览器里的工程不会自动带过来（`localStorage` 按域名隔离），请在新地址重新保存。

### 更新检查

- `desktop/main.js` 的 `UPDATE_REPO` 改为 `Sept-Moon/51-mcu-virtual-lab`：主源 `api.github.com` 原本能跟随 301，但改名后的兜底路径（jsDelivr 上的 `package.json`）不会跟随跳转，干脆两处都用新 owner。
- `src/app.js` 更新弹窗里「打开 Release 页」的两处兜底地址换成新链接。

### 其他

- `LICENSE` 署名改为 `Sept-Moon`。
- `sw.js` 缓存版本 `c51lab-v59` → **`c51lab-v60`**，已装 PWA 的用户点「新版已准备好」刷新后换到新缓存。

## 2.3.12 — 2026-12-06（STC8A8K64S4A12 第二批 L4：硬件 SPI + 串口2、UART1 引脚组、ADC 基准通道与 PWM 逐拍翻转）

这一版在 2.3.11 的 STC8 ADC/PCA 上补第二批外设：`SPCTL/SPSTAT/SPDAT` 接进既有 SPI 引擎，`S2CON/S2BUF` 接进串口2；两者都按 STC8 手册的寄存器位和引脚组重新核对，STC15 / STC12 的既有行为不变。另外补上 UART1 的 `P_SW1.B7:B6` 四组引脚（此前只记在文档的“还没有做什么”里），并把 2.3.11 留的两条尾巴收掉：ADC 通道 15 按片内 1.344 V 基准换算、PCA PWM（含 10 位）按计数逐拍翻转 `CCPn` 引脚。讲义同步加第 30 讲「SPI 读 Flash ID，用串口2 报出来」，讲义目录从三组变四组。

### SPI 内核

- STC8 核表补 `spi` 描述：中断向量 9，`SPR` 分频 `[4,8,16,32]`，`P_SW1.B3:B2` 选引脚组；SFR 表补 `SPCTL=0xCE`、`SPSTAT=0xCD`、`SPDAT=0xCF`，位别名补 `SPIF/WCOL`、`SSIG/SPEN/DORD/MSTR/CPOL/CPHA/SPR1/SPR0`。
- **四组引脚在 STC8 上都有效**（STC15 的 `11` 组合无效）：`00` P1.2/P1.3/P1.4/P1.5、`01` P2.2/P2.3/P2.4/P2.5、`10` P7.4/P7.5/P7.6/P7.7、`11` P3.5/P3.4/P3.3/P3.2（SS/MOSI/MISO/SCLK）。
- `SPCTL` 复位值 `0x04`（`CPHA=1`、`SPEN=0`）沿用通用初始化；12 MHz 下 `SPR=00` 为 3 MHz。主机/从机、单缓冲 `WCOL`、2 级接收缓冲、虚拟 Flash（JEDEC `EF 40 18`）全部复用现有实现。
- 引脚组落到非法编号时的提示改为按核表组数分支：三组芯片仍提示「`11` 组合无效」，四组芯片提示「超出有效组数」，避免在 STC8 上给出错误结论。

### 串口2 内核

- STC8 核表补 `uart2`：中断向量 8，默认 RXD2=P1.0 / TXD2=P1.1，`P_SW2.0=1` 切到 RXD2_2=**P4.0** / TXD2_2=**P4.2**；SFR 表补 `S2CON=0x9A`、`S2BUF=0x9B`、`P_SW2=0xBA`，位别名补 `S2RI/S2TI/S2RB8/S2TB8/S2REN/S2SM2/S2SM0` 与 `ES2/ESPI`。
- 新增 `sfrReset` 机制：STC8 的 `S2CON` 复位为 **0x40**（B6 保留位读 1），其余芯片不带这张表，行为不变。
- **方式位只有 `S2SM0` 一位**：`uart2BitMode()` / `uart2FrameBits()` 增加 `sm0Only` 分支，`0` 为 8 位方式但仍是 10 位 UART 帧（1 起始 + 8 数据 + 1 停止），`1` 为 9 位方式共 11 位；`transmit2` 不再把 STC8 的 8 位方式当成移位寄存器帧。这是本版修掉的语义错误：按 `(S2CON>>6)&3` 判方式时，STC8 的 `S2CON=0x10` 会被误算成「方式 0、8 位帧」。
- 波特率固定来自 T2，公式与 STC15 一致 `SYSclk/(T2x12?1:12)/(65536-reload)/4`；12 MHz、1T、重装 `0xFFE8` 为 125 kbps（手册的 115200 对应 11.0592 MHz）。

### UART1 引脚组

- STC8 核表补 `uart1` 描述：`P_SW1.B7:B6` 选四组，`00` P3.0/P3.1（复位默认）、`01` P3.6/P3.7、`10` P1.6/P1.7（与 XTALO/XTALI 复用）、`11` P4.3/P4.4；四组在这颗芯片上都有效。
- 新增 `vm.uart1Pins()`：按 `P_SW1` 高两位返回当前 `{rxd, txd}`；其它三颗芯片 UART1 固定 P3.0/P3.1，返回 `null` 表示没有可选引脚组。`P_SW1` 的低半字节还管 SPI（B3:B2）和 PCA（B5:B4），所以示例代码都读-改-写，不整字节覆盖。
- 串口页底部串口条新增引脚读数：STC8 上显示 `RxD P3.6 · TxD P3.7` 这样的当前组，切到其它芯片自动隐藏。
- `U1` 时序泳道仍是虚拟泳道（只记帧内每一位的电平和时刻，不往真实引脚打电平），文档里写明这一边界。

### ADC 通道 15：片内 1.344 V 基准

- STC8 核表的 `adc` 补 `internalRefCh: 15`、`internalRefMillivolt: 1344`、`vrefMillivolt: 5000`：通道 15 不是引脚，是片内 REFV（手册标称 1.344 V，实测 1.34～1.35 V）。
- 新增 `vm.adcRawOf(ch)`：普通通道取滑杆电压，通道 15 按 `round(1344 × 4095 / 5000) = 1101` 折算，滑杆对它无效；左对齐得 `RES=0x44 / RESL=0xD0`，右对齐得 `RES=0x04 / RESL=0x4D`。其它三颗芯片没有这张表，10 位 ADC 路径不动。
- 首次读通道 15 时控制台提示「ADC 通道 15 是片内 1.344 V 基准，按 Vcc 5.00 V 换算成 1101，滑杆对它无效」，避免把它当电位器找读数。
- 板级 ADC 面板第 16 行改成固定行：标签写「内部 1.344V」，滑杆 `disabled` 并跨两列占满整行，右侧直接显示 1101；面板说明补「（Vcc 5.00V 折算 1101）」。

### PCA PWM 逐拍驱动引脚

- 新增 `vm.pcaPwmLevel(i)` / `vm.drivePcaPwmPin(i)`：`CL` 的低 bits 位小于比较值输出低、否则输出高，比较值等于周期恒低、清 0 恒高；`servicePca` 推进计数后在 PWM 重装循环里逐模块刷一次引脚，只在电平变化时动端口并触发板级回调。
- 覆盖 8/7/6 位（STC15）、9 位（STC12）和 10 位（STC8 `EBS=11`）分支——此前 10 位 PWM 只算周期/占空比/重装，`CCPn` 引脚不动。
- 分辨率是语句节拍 1 µs，不是逐个 PCA 时钟；`CR=0` 后引脚保持最后电平（与真芯片一致）。这一条写进芯片文档的「还没有做什么」，不冒充逐时钟精度。

### 板级界面

- STC8 切芯后「片内」分组自动出现 SPI 卡与串口2 卡：SPI 卡显示当前四组引脚、`主机/从机`、`CPOL/CPHA`、采样边沿与一字节耗时（3 MHz 下 2.7 µs），串口2 卡显示来源 `T2`、`8 位帧 · RB8=`、收发缓冲与引脚切换。
- 未改 `src/app.js` 的渲染逻辑：卡片本来就按 `chipExt.spi` / `chipExt.uart2` 显隐，本版只是把核表补齐。

### 导出头

- STC8 的 C51 头补 `sfr S2CON/S2BUF/SPSTAT/SPCTL/SPDAT` 与 `#define ESPI 0x02`；SDCC 头补同名 `__sfr __at (...)` 与 `ET2/ESPI/ES2` 位宏；C51/SDCC 的提示文案同步补 UART2 与 SPI。
- 用 SPI + 串口2 样例在 SDCC 4.4.0 上对实际导出包重跑 `sdcc -c` → 链接 → `packihx`：编译无告警，产出 500 B `firmware.hex`，新增 SFR 可直接访问。

### 讲义第 30 讲：STC8 硬件 SPI + 串口2

- 新增讲义 `stc8-spi-uart2`：「SPI 读 Flash ID，用串口2 报出来」，章节「STC8 硬件 SPI 与串口2」，9 条要点，代码块标注 `main.c · STC8A8K64S4A12`。
- 例程要点：`P_SW1 = (P_SW1 & 0xF3) | 0x0C` 读-改-写切到第 4 组 SPI 引脚（SS P3.5 / MOSI P3.4 / MISO P3.3 / SCLK P3.2，因为 `P_SW1` 同时管 UART1 引脚，不能整字节覆盖）；`SPCTL = 0xD0` 主机、SYSclk/4 即 3 MHz；T2 走 1T 自动重装、重装值 `0xFFE6`，12 MHz 下 115385 bps（相对 115200 差 0.16%，讲述里对比 `0xFFE8` 得 125000 非标准波特率）；串口2 留在 P1.0/P1.1 以便与 P3 组 SPI 共存；读回 JEDEC `EF 40 18` 后打印，并把收到的字节回显成 `[x]`。
- `src/app.js` 加 `checkStc8SpiUart2()` 与 dispatch 分支：等 `serial2` 出现 `ID ` 前缀，再用 `lessonSteps` 注入 `0x41` 验 `[A]` 回显。
- 讲义侧栏按 `chipId` 自动分组，STC8 组自动出现，编号 30。

### 回归与构建

- `test-chip8.js` 从 72 项扩到 **125 项**：新增 `S2CON` 复位值、`S2SM0` 单选 8/9 位与帧长、T2 波特率、`P_SW2.0` 引脚切换、轮询接收、SPI 四组引脚（含 `11`）、3 MHz 分频、JEDEC 读回 `EF`、`SPCTL` 复位值与导出头 SFR 断言；本轮再加通道 15 基准换算（1101 与左右对齐拆分、非基准通道不受影响）和 PWM 逐拍翻转（8 位 235 次边沿/50.0%、10 位约 19 个周期/48.7%、恒低与恒高两个边界、非 PWM 模式 0 次边沿）。
- `test-chip12.js` 从 117 项扩到 **119 项**：STC12 9 位 PWM 在 `P1.3` 上逐拍翻转，12ms 内 94 次边沿、`EPC0L=0` + `CCAP0L=0x40` 实测高电平 74.7%（理论 75%）。
- `tools/check-chip8-ui.js` 从 43 项扩到 **59 项**：新增 STC8 板级 SPI 第 4 组引脚、`CPHA=0` 与 2.7 µs 时序、`Flash · 2 B`、串口2 的 `T2 · 125000 bps`、`8 位帧` 与卡片收到 `K`；本轮再加通道 15 固定行（标签「内部 1.344V」、滑杆锁死、读数 1101、面板说明）。
- `npm test` 全绿：编码 30、导出 15 组、讲义 176、主内核 135、STC15 156、STC12 119、STC8 125、时序 13、编辑器 36、诊断 22、持久化 15；`eslint src` 与 `check-wording` 无问题。
- 浏览器侧：`check-lesson-nav-ui` 32、`check-lesson-run-ui` 169、`check-lesson-stc8-spi-u2-ui` 31 全部通过；`npm run test:desktop` 22 项通过。
- `python build.py` 重建 `index.html` 1015.3 KB（1039632 B）、`hardware.html` 714.0 KB（731106 B），构建戳 `12-06 13:38`；`sw.js` 缓存升到 `c51lab-v59`，版本号 2.3.12。
- 本地生成 Windows 双包：免安装版 `51Lab-2.3.12-win-x64.exe` 105.78 MB（SHA-256 `5a13039305d91ee0b8e311418977f812c8f3def7fbea810bbfc5d4ea1f1a1928`），安装版 `51Lab-Setup-2.3.12-x64.exe` 116.23 MB（SHA-256 `05d91c2ad2f9fd38d9362f46a091020afdc1e9e199846ebc20f4b91bd563d494`）；`dist/` 仍不提交。asar 内 `index.html` / `hardware.html` / `sw.js` 与仓库同名文件逐字节一致。
- 本版只在本地完成，**尚未提交、推送、打标签或发布**，等确认后再走 2.3.11 那条上线链路。

## 2.3.11 — 2026-12-06（STC8A8K64S4A12 第一批 L4：16 路 12 位 ADC + 4 路 PCA/CCP/PWM）

这一版在 2.3.10 的 STC8 导出闭环上补第一批外设：ADC 按 16 路 12 位建模，PCA 扩到 4 个模块并接入板级 PWM/CCP 卡片。SPI、UART2、比较器、EEPROM、看门狗仍留到后续版本；本版不新增讲义。

### ADC 内核

- `src/vm.js` 的 STC8 核表补 ADC 描述：通道 0～7 为 P1.0～P1.7，通道 8～14 为 P0.0～P0.6，通道 15 对应内部 1.344 V 测试电压；位宽 12 位，中断向量 5。
- `ADC_CONTR=0xBC`：`ADC_POWER=0x80`、`ADC_START=0x40`、`ADC_FLAG=0x20`，低 4 位为通道号；`ADC_RES=0xBD`、`ADC_RESL=0xBE`、`ADCCFG=0xDE`，`RESFMT=0x20`。
- `serviceAdc` 改为按核表的位掩码、通道宽度、位宽和对齐寄存器配置；左对齐时 `RES=(raw>>4)&0xFF`、`RESL=(raw&0x0F)<<4`，右对齐时 `RES=(raw>>8)&0x0F`、`RESL=raw&0xFF`。旧 STC15 / STC12 的 10 位 ADC 打包路径保持不变。

### PCA / CCP / PWM

- STC8 PCA 建模为 4 个模块 CCP0～CCP3，中断向量 7；复用现有捕获、比较、软件翻转和 PWM 框架。
- 寄存器覆盖 `CCON=0xD8`、`CMOD=0xD9`、`CCAPM0~3=0xDA~0xDD`、`CL=0xE9`、`CH=0xF9`、`CCAP0L/H~CCAP3L/H`、`PCA_PWM0~3=0xF2~0xF5`。
- 默认引脚组：ECI=P1.2，CCP0=P1.7，CCP1=P1.6，CCP2=P1.5，CCP3=P1.4；`P_SW1.B5:B4` 在 P1 / P2 / P7 / P3 四组复用引脚间切换。
- CPS[2:0] 分频表按手册映射：`/12`、`/2`、T0 溢出、ECI 外部时钟、`/1`、`/4`、`/6`、`/8`。
- EBS=11 的 10 位 PWM 按 1024 计数回绕；比较值打包 `{EPCnL, XCCAPnL[1:0], CCAPnL[7:0]}`，重装时同步复制 `EPCnH`、`XCCAPnH[1:0]` 与 `CCAPnH[7:0]`。

### UART1 引脚组

- STC8 核表补 `uart1` 描述：`P_SW1.B7:B6` 选四组，`00` P3.0/P3.1（复位默认）、`01` P3.6/P3.7、`10` P1.6/P1.7（与 XTALO/XTALI 复用）、`11` P4.3/P4.4；四组在这颗芯片上都有效。
- 新增 `vm.uart1Pins()`：按 `P_SW1` 高两位返回当前 `{rxd, txd}`；其它三颗芯片 UART1 固定 P3.0/P3.1，返回 `null` 表示没有可选引脚组。`P_SW1` 的低半字节还管 SPI（B3:B2）和 PCA（B5:B4），所以示例代码都读-改-写，不整字节覆盖。
- 串口页底部串口条新增引脚读数：STC8 上显示 `RxD P3.6 · TxD P3.7` 这样的当前组，切到其它芯片自动隐藏。
- `U1` 时序泳道仍是虚拟泳道（只记帧内每一位的电平和时刻，不往真实引脚打电平），文档里写明这一边界。

### 板级界面

- `src/hw.js` 的 ADC 通道状态数组扩到 16 路，PWM 状态数组扩到 4 路；ADC 结果不再旧地夹紧到 1023，量程由 VM 按核表位宽夹紧。
- `src/app.js` 按 `chipExt.pca.modules.length` 动态显隐 PWM/CCP 行；STC8 显示 4 路 PWM 与 4 路 CCP，ADC 滑杆按核表通道数显示到 16 路、量程 4095，ADC 输出引脚名从核表读取。
- `src/index.template.html` 补 CCP3 的 PWM 行、CCP3 捕获行和波形源 CCP3 选项。
- 切芯新建工程后立即刷新板级卡片；非 SPI 芯片上不再读取空 SPI 时序对象，避免板级渲染空指针。

### 导出头

- `src/toolchain-export.js` 的 STC8 C51 / SDCC 头补 ADC 与 4 路 PCA SFR；`CCON` 是位寻址 SFR，`CF/CR/CCF0~3` 保留为位别名。
- `ADC_CONTR` 不可位寻址，因此 `ADC_POWER/ADC_START/ADC_FLAG` 在 C51 / SDCC 头中作为掩码宏导出，没有误写成 `sbit`。
- SDCC 头支持普通 macros 数组；STC12 / STC15 既有导出断言不受影响。

### 回归与边界

- `test-chip8.js` 从 50 项增到 72 项：覆盖 16 路 12 位 ADC、左/右对齐打包、通道 5、8 位 PWM 50% 占空比与约 3906 Hz、10 位 PWM 50% 占空比/约 976.6 Hz/重装高位复制、4 模块快照、`P_SW1` 经编译器写入 SFR 并切换第二/第三组引脚，以及 C51 / SDCC 头中的 ADC/PCA SFR、PCA 位名和 ADC 控制宏。
- `test-export.js` 仍为 15 组；`npm run lint`、`npm test`、`npm run verify`、`npm run test:wording`、全量 `npm run test:ui` 与 `npm run test:desktop` 通过；桌面壳回归 22 项。
- `python build.py` 重建 `index.html` 999.2 KB、`hardware.html` 707.6 KB，构建戳 `12-06 11:14`；`sw.js` 缓存升到 `c51lab-v55`，版本号 2.3.11。
- 本地生成 Windows 双包：免安装版 `51Lab-2.3.11-win-x64.exe` 105.77 MB，安装版 `51Lab-Setup-2.3.11-x64.exe` 116.23 MB；SHA-256 写入本地 `dist/SHA256SUMS.txt`，`dist/` 仍不提交。
- 板级面板按核表显示 ADC 滑杆：STC15/12 仍为前 8 路，STC8 显示 16 路；通道 15 为内部 1.344 V 测试通道，当前沿用滑杆值做简化模型。
- 10 位 PWM 已建模周期、比较值、占空比、频率和重装快照；尚未按 PCA 计数器逐拍翻转引脚电平，板级读数沿用现有 PWM 状态同步框架。
- 新增 ADC/PCA 导出头已用 SDCC 4.4.0 复验：导出样例 `sdcc -c`、链接和 `packihx` 通过，生成 414 B 的 `firmware.hex`；本机没有 C51 编译器，C51 包仍只做结构和内容回归。

## 2.3.10 — 2026-12-05（STC8A8K64S4A12 工程导出闭环：C51 / SDCC）

这一版把 2.3.9 的 STC8 导出拦截打开：C51 与 SDCC 工程都能正常确认、下载。C51 包自带 `STC8A8K64S4A12.H` 和 `REGX52.H` 垫片，不再依赖目标 IDE 的器件包头；SDCC 包按地址表生成 P4～P7、端口模式、`AUXR`/`AUXR2`/`IE2`/`AUXINTIF` 等扩展 SFR。讲义不新增，L4 外设留到后续版本。

### 导出器

- `src/toolchain-export.js` 的 STC8 profile 移除 `exportable:false`，改为 `compatHeader:true`、`c51Header:true`、`compatInclude:'STC8A8K64S4A12.H'`；`keilHint` / `sdccHint` 改成正式导出说明。
- `build()` 删除“预览芯片”硬拦截；C51 分支在 STC8 时额外生成 `include/STC8A8K64S4A12.H`，再生成转向它的 `include/REGX52.H`。头文件覆盖 P0～P7、P0M0/P0M1～P7M0/P7M1、`AUXR`、`AUXR2`、`INTCLKO`、`IE2`、`IP2`、`IP2H`、`AUXINTIF`、`T2H/T2L`、`P_SW1`、`P_SW2` 等 SFR，以及 P00～P77、`EA`/`ET0`/`TR0`/`RI`/`TI` 等位名。
- `keilReadme()` 的兼容垫片文案改为按芯片取 `compatInclude`，不再硬编码 STC15；STC8 说明包内已附带芯片头、Include Paths 已指向 `.\include`。
- `SDCC_SFR_ADDR` 补 P0M0/P0M1～P7M0/P7M1、`AUXR2`、`INTCLKO`、`IP2`、`AUXINTIF`；`SDCC_CHIP_HEADERS` 新增 `stc8a8k64s4a12`，生成 35 个扩展 SFR、69 个位（含 P00～P77），标准 8051 SFR 仍由 `<8051.h>` 提供。
- `sdccReadme()` 新增 STC8 芯片头段落；验证范围更新为 SDCC 4.4.0 上 STC12 / STC15 / STC8 三套实际导出包，`firmware.hex` 分别为 440 B / 448 B / 494 B。

### 界面

- `src/app.js` 的 `confirmExportToolchain()` 删除 `chip.exportable === false` 早退；确认框按导出 profile 识别 `c51Header` / `compatHeader`，STC8 显示“包内自带 STC8A8K64S4A12.H 与 REGX52.H 垫片，Include Paths 已指向 include”。
- C51 成功日志对 STC8 显示目标器件、注册文件、包内芯片头与 Include Paths；SDCC 成功日志只对 STC15 追加“含 sfr16 与扩展 RAM 宏”，STC8 不再误报。
- `src/vm.js` 的 STC8 核表 `exportable` 改为 `true`，`preview` 仍为 `true`：外设范围仍是预览，导出先闭环。

### 回归与构建

- `test-export.js` 从 13 组增到 15 组：新增 STC8 C51 包（器件、Cpu、RegisterFile、IncludePath、芯片头、垫片）与 STC8 SDCC 头（P4/P7、AUXR2、AUXINTIF、P77、T0L 别名）契约。
- `test-chip8.js` 从 48 项增到 50 项：反转 `exportable` 断言，导出边界改为 C51 / SDCC 实际构建，检查芯片头与 P4/P77。
- `tools/check-chip8-ui.js` 从 22 项增到 32 项：C51 / SDCC 都拦截 `build` 记录快照、阻止真实下载，断言确认框、快照 chipId/kind、成功日志与“不再提示预览版”。
- `python build.py` 重建 `index.html` 991.2 KB、`hardware.html` 704.2 KB，构建戳 `12-05 23:11`；`sw.js` 缓存升到 `c51lab-v54`，版本号 2.3.10。
- `tools/check-ccp-ui.js` 的波形源用例改成 `Delay(1)` 循环并轮询 `CCF`：空死循环不推进虚拟时间，原写法会让板级方波没有机会调度。

### 还没做

- STC8 的 ADC、PCA/PWM、SPI、UART2、比较器、EEPROM、看门狗未接入。
- P4～P7 只在 SFR 层，不能在 40 脚预览板上接线观察。
- 当前环境没有 C51 编译器，C51 包只做结构和内容回归；SDCC 包已做真实编译。

## 2.3.9 — 2026-12-05（STC8A8K64S4A12 可切换预览：核表 + P0～P7 + T0/T1/T2 + UART1）

这一版把 STC8A8K64S4A12 接成第四颗可选芯片，但只开「可切换预览」：能新建 STC8 工程、跑 P0～P7、T0/T1/T2 和 UART1，能在 40 脚预览板上看 LQFP64 丝印与串口；工程导出暂不开放。讲义不新增。

### 芯片核表

- `src/vm.js` 新增 `STC8A8K64S4A12_CORE`，注册为 `stc8a8k64s4a12`：12 MHz、`usPerCycle=1/12`、`package='LQFP64'`、`preview=true`、`exportable=false`、`auxrReset=0x01`。
- 资源口径：64 KB Flash、8 KB XRAM、256 B IRAM；SFR 表补 P4～P7、`AUXR`、`IE2`、`IP2`、`AUXINTIF`、`INTCLKO`、`T2H/T2L` 与 P0M0/P0M1～P7M0/P7M1。
- `AUXR` 复位 `0x01`，即 `S1ST2=1`，UART1 默认选 T2；`T0x12`、`T1x12`、`UART_M0x6`、`S1ST2`、`T2R`、`T2x12`、`ET2`、`T2IF` 等是教学位别名，真芯片的 AUXR/IE2/AUXINTIF 不可位寻址，注释已写明。

### GPIO 与定时器

- 端口读写从 P0～P3 扩到 P0～P7：`P4_0`、`P7_7`、`sbit LED = P4^0;` 都能用；P4～P7 复位为 `0xFF`，只在 SFR 层存在，40 脚预览板不画。
- T0/T1 模式 0 改为 **16 位自动重装**，新增 `timerAuto16()` 只对 STC8 生效；经典 89C52 仍是 13 位，`test.js` 的 13 位溢出断言不变。
- T2 为 16 位自动重装：运行位 `AUXR.T2R`、计数/定时 `AUXR.3`、速度 `AUXR.T2x12`；溢出置 `AUXINTIF.T2IF`，使能 `IE2.ET2`，向量 **12**；时钟输出 `T2CLKO` 在 P1.3。
- T0CLKO 在 P3.5，T1CLKO 在 P3.4；`toggleOutputPin` 的端口正则从 P0～P5 扩到 P0～P7。

### UART1

- 方式 0：`UART_M0x6=0` 为 `SYSclk/12`，`=1` 为 **`SYSclk/2`**（不是 STC12 的 `/6`）；方式 2 为 `SYSclk/64`，`SMOD=1` 时 `/32`。
- 方式 1/3：`AUXR.S1ST2=1` 走 T2，要求 `T2R=1`，公式 `SYSclk / (T2x12 ? 1 : 12) / (65536 - reload) / 4`；`S1ST2=0` 走 T1。
- 12 MHz 下 T1 方式 2、`TH1=0xFD` 实际 10416.67 bps；T2 12T、重装 `0xFFE6` 约 9615.38 bps。`test-chip8.js` 按真实公式断言 10417 / 9615。
- `S1ST2=1` 但 T2 停止时 `serialBaud()` 返回 0，最终回退 9600 发帧；这是预览版教学兜底，与真芯片「T2 停则无波特率」不同，已写进芯片文档。

### 切芯与导出边界

- `src/app.js` 的 `chipSubtitle()` 给预览芯片追加「· 预览」；`coreNameSet()` 扩到 P0～P7。
- `confirmExportToolchain()` 在 `chip.exportable === false` 时直接记录错误并返回，不弹确认框；提示「2.3.9 预览版，内置运行和引脚预览可用，工程导出将在后续版本提供」。
- `src/toolchain-export.js` 补 STC8 profile（`rom 0xFFFF`、`xram 0x1FFF`、`flash 64 KB`、`sram 8 KB XRAM + 256 B IRAM`、`exportable:false`）；`build()` 在预览芯片上抛错，避免未知 `chipId` 静默回退 89C52。
- `src/hardware.html` 的芯片丝印按 `core.package` 显示 `STC8A8K64S4A12 · LQFP64 预览`，引脚板副标题追加 `· LQFP64`；引脚板仍只渲染 40 脚 P0～P3。

### 回归与构建

- 新增 `test-chip8.js` 48 项：核表、复位、P0～P7/位寻址、T0/T1 模式 0 自动重装、T0 模式 3 自动重装与 NMI 锁存、T1 模式 3 停止、T2 自动重装/T2IF/中断 12/时钟输出、UART1 方式 0/2 与 T1/T2 两种波特率源、导出边界；已接入 `npm test`。
- 新增 `tools/check-chip8-ui.js` 22 项真实浏览器验收：菜单预览标记、新建 STC8 空白工程、LQFP64 预览丝印、导出拦截、P4 写入与 UART1 发 `S`、Build target 显示 STC8；已接入 `npm run test:ui`。
- 既有 `test.js` 135、`test-chip.js` 156、`test-chip12.js` 117、`test-timing.js` 13、`test-lessons.js` 164 保持通过；`test-ui.js` 的芯片下拉断言从 3 项改为 4 项。
- `python build.py` 重建 `index.html` 982.8 KB、`hardware.html` 704.1 KB，构建戳 `12-05 20:41`；页面 meta 描述同步为四颗芯片。
- `sw.js` 缓存升到 `c51lab-v53`，版本号 2.3.9。
- 本地已生成 Windows 双包（未推送）：`51Lab-2.3.9-win-x64.exe` 110,899,703 B，SHA-256 `956bc662…`；`51Lab-Setup-2.3.9-x64.exe` 121,874,957 B，SHA-256 `b623f66e…`。

### 还没做

- STC8 的 ADC、PCA/PWM、SPI、UART2、比较器、EEPROM、看门狗未接入；C51 / SDCC 导出暂不开放。
- P4～P7 只在 SFR 层，不能在 40 脚预览板上接线观察。
- UART1 的接收溢出、帧错误 FE、逐位发送时间沿用通用串口模型；T2 停止时的 9600 兜底是预览版简化。

## 2.3.8 — 2026-12-05（时序内核校准：1 µs 语句耗时 + UART 逐位帧 + 串口波形泳道）

这一版不再让程序时间以 50 µs 为网格跳动：每条语句按类型记一笔微秒级耗时，串口 1/2 也改成按波特率逐位排帧，`TI` / `S2TI` 到停止位结束才置位。示波器新增 `U1 TX` / `U2 TX` 两条发送泳道。讲义、芯片种类和既有 29 讲内容不变。

### 语句耗时表

- `src/vm.js` 新增 `stmtCost(s)` 与 `exprExtraCost(n)`：空语句 2 µs，声明、`if/while/do/for`、`return` 5 µs，`switch` 6 µs，`break/continue` 2 µs，`goto` 4 µs，表达式 4 µs 起；函数调用 +2 µs、赋值 +1 µs、`*` +1 µs、`/` 和 `%` +2 µs。
- `tick(line, costUs)` 每条语句只让出 `costUs/1000` 毫秒，`execStmt` 改为 `yield* this.tick(s.line, this.stmtCost(s))`；语句时间不再出现固定的 50 µs 台阶。
- `block` 也记 5 µs，保证 `while (1) { }` 不会退化成零耗时死循环；实测平均约 4.97 µs/条，整体速度与旧版接近。
- 旧断言按新基准校准：`test-chip.js` 的 SPI 边沿窗口从 30 µs 放宽到 60 µs；`test-lessons.js` 的 PCA 捕获改为 12 MHz 理论值 256/512，容差 250～270 / 500～530。

### UART1 / UART2 逐位帧

- UART1 新增 `uart1ModeNow()`、`uartBitMs()`、`traceUartLevel()`、`scheduleUartLevel()`、`scheduleUartFrame()`；方式 0 排 8 个数据位，方式 1 排起始位 + 8 数据位 + 停止位，方式 2/3 再加第 9 位。
- `transmit()` 写 `SBUF`、清 `TI` 后按 `serialBaud()` 逐位排事件，整帧结束才把字节追加到 `serial` 并置 `TI`；没有有效波特率时保持立即完成。
- UART1 接收改为先排一帧到达事件，到点置 `serial1RxReady`；`serviceSerial()` 等程序清 `RI` 后再投递，0.4 ms 时 `RI` 仍为 0，1.3 ms 后才置位。
- UART2 新增 `uart2FrameBits()`，`transmit2()` 写 `S2BUF` 后按 `serial2Baud()` 逐位排帧，停止位结束才置 `S2TI`；方式 0 为 8 位，其余为 10/11 位。
- 未配置 `TH1` 且 T1 未启动时，UART1 波特率按 9600 兜底，避免只写 `SCON` 的教学代码卡在 122 bps 的 82 ms 一帧上；显式设置的 `TH1`（含 0）和 `TR1=1` 仍按真实公式计算。

### 示波器

- `src/hw.js` 的 `compactTrace` 端口表加入 `U1`、`U2`，新增 `hw.uartTrace(unit, level, t)`；只有电平真的变化才记一条。
- `src/app.js` 的 `PORT_ORDER` 加入 `U1`、`U2`，新增 `scopePortBits()` 与 `portLabel()`：P 口 8 位、U 口 1 位，标签显示 `U1 TX` / `U2 TX`；扫描、泳道池、光标吸附、CSV 都按动态位宽处理。
- 浏览器实测：UART1 一次发送在 `U1 TX` 画出起始位、数据位、停止位共 6 条边沿；STC12 UART2 发送在 `U2 TX` 同样成帧，页面无报错。

### 回归

- 新增 `test-timing.js` 13 项：语句时间出现非 50 µs 倍数、UART1 0.3/1.2 ms 的 `TI` 与输出时刻、UART1 发送/接收逐位边沿、UART2 发送逐位边沿；已接入 `npm test`。
- `node test.js` 135 通过 / 0 失败；`node test-chip.js` 156 通过 / 0 失败；`node test-chip12.js` 117 通过 / 0 失败；`node test-lessons.js` 164 通过 / 0 失败。
- `npm test` 十套全绿；`npm run test:ui` 全部浏览器套件通过，390 宽无横向溢出；`npm run lint` 零告警。
- 跑 `npm run test:ui` 会重写旧截图，已用 `git checkout -- docs/screenshots` 还原，只保留 2.3.7 的既有截图。
- `npm run test:desktop` 22 项通过，桌面「检查更新」显示当前版本 v2.3.8；`npm run test:wording` 通过。

### 构建与打包

- `python build.py` 重建：`index.html` 975.3 KB、构建戳 `12-05 19:36`；`hardware.html` 697.8 KB。
- `npm run dist:win` 生成 Windows 双包：`51Lab-2.3.8-win-x64.exe` 110,899,626 B（约 105.8 MB，SHA-256 `1309b15b7b8d2c4e5f12d0225356ea591bd81b64ced52ee90c5aba6c21d7549f`）、`51Lab-Setup-2.3.8-x64.exe` 121,873,354 B（约 116.2 MB，SHA-256 `c374a963a2e92e4e2066d8f090b81314720c3db4ff73404e79371e4f796bd708`）；可执行文件版本资源 2.3.8，`dist/latest.yml` 指向安装版 2.3.8，`dist/SHA256SUMS.txt` 已同步。
- 免安装目录启动冒烟：窗口标题「未命名工程 · 51 实验台」，版本 2.3.8.0。

## 2.3.7 — 2026-12-05（STC12 第 28 讲真实 PCA 捕获 + 板级波形源）

这一版把第 28 讲从「PCA 16 位比较做 10 ms 节拍」改成真正的边沿捕获：实验台新增一路可接到 CCP0/CCP1/CCP2 的方波源，例程在上升沿/下降沿分别锁存 `CH:CL`，直接算出高电平宽度和周期。讲义总数仍为 29 讲，芯片内核与其余 28 讲不改。

### 板级波形源

- `src/index.template.html` 的 CCP 卡顶部新增「波形源」一行：通道 `CCP0/CCP1/CCP2`、频率 `100 Hz / 1 kHz`、开关；下面一行实时显示实际引脚、频率和已注入边沿数。
- `src/vm.js` 新增 `setPcaSignal()` / `pcaSignalEdge()` / `pcaSignalInfo()`：方波按虚拟时间用 `scheduleEvent()` 翻转，不跟随浏览器帧率；边沿时刻用 `pcaCountAt()` 估算 `CH:CL`，在 `notePcaEdge()` 里直接锁存，避免「等下一次 servicePca 才读」带来的滞后。
- 波形源只驱动选中的 CCP 引脚，不碰其它端口；关掉开关立即恢复程序驱动。`CCAPMn` 未开 `CAPP/CAPN` 时只翻转引脚、不置 `CCFn`；`CR=0` 时也不锁存，符合捕获只在 PCA 运行时生效的行为。
- `setPcaSignal()` 重复写入同一组通道/频率不会重建事件，避免界面刷新把方波停掉；切通道、切频率、关开都会让旧事件失效并按新参数重新排程。

### 第 28 讲与判定

- 第 28 讲改名为「PCA 16 位捕获：实测高电平与周期」，例程 `CCAPM0=0x31`（CAPP0+CAPN0+ECCF0）、`CMOD=0x00`、`CR=1`；ISR 读 `P1.3` 当前电平区分上升/下降沿，上升沿记起点，下降沿算 `highCnt` 与相邻下降沿的 `periodCnt`。
- 例程在捕获 20 个边沿后打印一次 `H 05000 P 10000`，串口输出可直接对照 1 MHz 计数：100 Hz 方波高电平 5 ms=5000，周期 10 ms=10000。
- `checkStc12PcaCompare` 改为检查 `CCAPM0=0x31`、`CR=1`、1 MHz、P1.3 捕获模式，并自动接上 CCP0/100 Hz 波形源；700 ms 内要求至少 30 个边沿、高电平 4500～5500、周期 9500～10500，判定文案给出实测边沿数、高电平和周期。
- 讲义要点保留比较模式 `CCAPM0=0x49` 的说明，明确「捕获/比较共用 CCAPMn，但本讲用捕获」，并补 16 位捕获 65.535 ms 上限与更慢信号的溢出处理。

### 回归与文档

- `test-lessons.js` 净增 4 项（替换原比较例程断言）：捕获模式配置、串口 `H 05000 P 10000`、P1.3 捕获快照、关掉波形源不产生边沿、重复写设置不丢事件；总数 160→164。
- `tools/check-lesson-run-ui.js` 第 28 讲断言改为「捕获模式 + 5000 + 10000」，29 讲浏览器闭环 161→162 项通过。
- `tools/check-ccp-ui.js` 新增 7 项波形源验收：默认关闭、打开后只靠外部方波也能捕获、通道/频率提示同步、关掉恢复未接状态；该套 16→23 项通过，390 宽不溢出。
- 新增截图 `docs/screenshots/stc12-28-pca-signal.png`（板级波形源 + CCP 捕获读数），并把 `stc12-28-pca-compare.png` 换成真实捕获判定；均为 1440×900 真实浏览器实拍。
- README 同步第 28 讲名称、波形源说明、测试计数 164/162、桌面包名 2.3.7 与缓存 `c51lab-v51`。

### 构建与打包

- `python build.py` 重建：`index.html` 969.7 KB、构建戳 `12-05 19:05`；`hardware.html` 692.7 KB。
- `npm run dist:win` 生成 Windows 双包：`51Lab-2.3.7-win-x64.exe` 110,896,397 B（约 105.8 MB，SHA-256 `4d5d6fa0081be05c95659a9c2d4aea605aae37925e8b9f63c04768fd9596c86c`）、`51Lab-Setup-2.3.7-x64.exe` 121,872,188 B（约 116.2 MB，SHA-256 `853130d33054e08ed8f6f4db87a46bb972bfcaf0e6798791dfded3de587b2f5b`）；可执行文件版本资源 2.3.7，`dist/latest.yml` 指向安装版 2.3.7，`dist/SHA256SUMS.txt` 已同步。
- 免安装目录启动冒烟：窗口标题「未命名工程 · 51 实验台」，版本 2.3.7.0。

## 2.3.6 — 2026-12-05（STC12 补齐四讲：SPI 主机 / LVD 中断 / PCA 比较 / 时钟输出 + FE）

这一版把 STC12C5A60S2 的讲义从 3 讲补到 7 讲，与 STC15 的 7 讲对齐：新增第 26～29 讲，讲义总数 25→29。四讲都带配套例程、一键载入、真实判定和截图；芯片内核、既有 25 讲内容与硬件篇均不改，仍不包含自测题。

### 新增四讲

- 第 26 讲「硬件 SPI 主机：读 Flash 的 JEDEC ID」：`SPCTL=0xD0`（SSIG=1、SPEN=1、MSTR=1、模式 0、fosc/4=3 MHz），`SPSTAT=0xC0` 写 1 清 SPIF/WCOL；先发 `0x9F` 再连发 3 个空字节，从虚拟 Flash 读回 `EF 40 18`（2 MB）。讲义讲清 P1.4～P1.7 默认引脚、`AUXR1.SPI_P4` 切脚、SPDAT 单缓冲与接收暂存、多从机必须自己控制 SS，以及「回环模式会把 0x9F 原样送回」这个常见误判。
- 第 27 讲「LVD 低压检测：中断 6 与 LVDF」：先 `PCON &= ~0x20` 清掉 STC12 上电默认的 LVDF，再开 `ELVD` 与 `EA`；ISR 里写 `LVDF=0`、累计 `lvdCnt` 并打印 `LVD 1`。讲义重点说明 PCON 复位值 0x30、LVDF 是锁存标志、电压恢复不会自动清、ISR 必须短，以及 `PCON.6=SMOD0`、`PCON.4=POF` 与 LVDF 共用一个字节。
- 第 28 讲「PCA 16 位比较：10 ms 节拍与中断 7」：`CMOD=0x00`（STC12 的 CPS=000 是 SYSclk/12，12 MHz 下 1 MHz），`CCAPM0=0x49`（ECOM0+MAT0+ECCF0），比较值 10000，ISR 里清 CCF0 并把 16 位比较值再加 10000，得到约 10 ms 节拍。讲义给出 STC12 与 STC15 不同的 CPS 映射表、CCF0/CF 的区别、16 位比较值的高低字节写法，并说明捕获模式的 `CAPP0/CAPN0` 配置与「本实验台没有把外部信号接到 CCP0/CCP1，所以用比较模式做可复现演示」的边界。
- 第 29 讲「T0 时钟输出 + UART1 帧错误 FE」：T0 方式 2、`TH0=TL0=0x38`，每 200 µs 溢出，`WAKE_CLKO |= 0x01` 让 P3.4 输出 2500 Hz 方波；UART1 置 `SMOD0=1` 后把 SCON.7 当 FE，轮询到错误帧就打印 `FE` 并清 FE/RI。讲义讲清「输出频率是溢出率的一半」、时钟输出不需要 ET0/EA、SMOD0 与 SMOD 同在 PCON、SMOD0=1 会让波特率翻倍，以及板级串口卡的「帧错误」勾选框。

### 讲义判定

- 第 26 讲：先查 SPEN/MSTR，再等启动行与 `EF 40 18`；如果读到 `9F 00 00` 且板级 SPI 卡在回环模式，直接提示切回 Flash 模式；最后核对交换次数 ≥4。
- 第 27 讲：先查 LVDF 已清、ELVD/EA 已开，再用 `lessonProbe()` 连续注入两次低电压，要求依次出现 `LVD 1`、`LVD 2`，且每次返回后 LVDF 都是 0。
- 第 28 讲：先查 CR、CCAPM0=0x49、PCA 时钟 1 MHz 和 P1.3 比较模式，再测 320 ms 内的命中次数，要求平均 10 ms±2.5 ms；不重装比较值会掉到约 65.5 ms 一次并给出提示。
- 第 29 讲：先查 T0 时钟输出在 P3.4、2500 Hz±1%、SMOD0=1，再注入一帧错误，要求打印 `FE` 且 SCON.7/FE 与 RI 都已清 0。

### 回归与文档

- `test-lessons.js` 新增 34 项（四讲结构 + VM 实测值：SPI ID、LVD 两次中断、PCA 120 ms 命中 12 次、T0 2500 Hz 与 FE 清除），总数 126→160。
- `tools/check-lesson-run-ui.js` 扩到 29 讲，新增四讲的载入、自动切芯、判定文案断言，总数 137→161；`tools/check-lesson-nav-ui.js` 同步到 29 讲、15/7/7 分组与 `n / 29 讲` 计数，31 项通过。
- 新增截图：`docs/screenshots/stc12-lessons-29.png`（STC12 七讲目录）、`stc12-26-spi.png`、`stc12-27-lvd.png`、`stc12-28-pca-compare.png`、`stc12-29-clkout-fe.png`，均为 1440×900 真实浏览器实拍。
- README 的讲数、讲义清单、测试清单、桌面包名同步到 2.3.6 / 29 讲；`sw.js` 缓存升 `c51lab-v50`。

### 打包

- `python build.py` 重建：`index.html` 960.4 KB、构建戳 `12-05 17:49`；`hardware.html` 689.6 KB。
- `npm run dist:win` 生成 Windows 双包：`51Lab-2.3.6-win-x64.exe` 110,896,650 B（约 105.7 MB，SHA-256 `063c025c7889d9780c350c2adde8a64ed62138b40f0205afb7c00353f68a20f5`）、`51Lab-Setup-2.3.6-x64.exe` 121,870,193 B（约 116.2 MB，SHA-256 `0ff593d5899f0a0ea2453c65dae9fbf883b66af89064a6d711cd189a88b05eef`）；两个可执行文件的版本资源均为 2.3.6，`dist/latest.yml` 指向安装版 2.3.6，`dist/SHA256SUMS.txt` 已同步。
- 免安装版启动冒烟：内置 29 讲目录、包内 `app.asar` 为 2.3.6，窗口标题「未命名工程 · 51 实验台」。

## 2.3.5 — 2026-12-05（讲义导航：按芯片分组 + 搜索；移除讲义与硬件篇自测题）

这一版解决“25 讲平铺一列、STC12 三讲被压在末尾找不到”的问题：目录按芯片分组、组头可折叠、顶部常驻搜索。同时按需求把讲义和硬件篇的自测题整块删掉，讲义回到“知识点 + 配套例程 + 载入判定”，硬件篇回到“实验台 / 面包板 / 引脚板 / 画板模拟 / 参数计算器”。芯片内核、25 讲内容和例程判定均不改。

### 讲义导航

- 目录按 `chipId` 分成 STC89C52RC 15 讲 / STC15F2K60S2 7 讲 / STC12C5A60S2 3 讲三组，组头显示芯片名与讲数，点组头折叠或展开；全局序号 01～25 不变。
- 顶部加搜索框，匹配标题、章节和芯片名；有搜索词时跨组过滤并自动展开，标题右侧显示「4 / 25 讲」这类计数；无匹配显示空状态；清除按钮和 `Esc` 恢复全量。
- 搜索结果可以直接点选，右侧章节、要点和例程同步切换；折叠状态只在本次会话内有效，刷新回到全展开。
- 窄屏（≤760px）保留原来的横向胶囊目录：组头收起，搜索框常驻在胶囊排上方，胶囊排独立横向滚动，避免 25 讲把首屏顶下去。

### 移除自测题（讲义 + 硬件篇）

- 删除 `src/lessons.js` 中 25 讲的 `quiz` 数组（63 道题、约 453 行），每讲只保留目标、要点、配套代码和判定标识。
- 删除讲义页自测 DOM（“动手试一试”整块）、`renderLessonQuiz()` 判分逻辑、`mcu51.quiz.v1` 最好成绩存储和对应样式；旧版本留下的 `localStorage` 记录不再读取。
- 硬件篇 `src/hardware.html` 删除“自测练习”整个页面：11 道题的 `QUIZ` 题库、判分与得分条、重做按钮、`#page-quiz` 区块、导航入口、对应 CSS（含 iOS 字号覆盖）和 `VIEWS` 白名单里的 `quiz`；导航从六个入口收回五个。
- IDE 电路实验台页签去掉“自测练习”，`TOOL_LABELS` 不再识别 `quiz`；旧缓存里存的 `quiz` 工具会自动回落到“电路实验台”。
- 删除 `tools/check-quiz-ui.js`、`npm run test:quiz-ui` 和截图 `docs/screenshots/lesson-quiz.png`。
- `test-lessons.js` 的自测题断言改为数据完整性断言：每讲字段齐全、要点不少于 3 条、有配套代码、数据中不再有 `quiz`、三颗芯片都有课、标题不重复，共 126 项。

### 回归与文档

- 新增 `tools/check-lesson-nav-ui.js`（31 项）：分组与计数、折叠、跨组搜索、搜索后自动切到命中讲、空状态、清除与 `Esc`、搜索结果选中第 25 讲、题目板块不存在、390 宽胶囊排可横滑且页面不溢出；已串进 `npm run test:lesson-ui`。
- `test-desktop.js` 新增硬件篇导航断言：五个入口、无“自测练习”入口与题目 DOM，共 22 项。
- `test-lessons.js` 126 项、`check-lesson-run-ui.js` 137 项、`npm run test:ui` 全部界面套件、`npm run test:desktop` 22 项均通过。
- README 的界面图、讲义说明、测试清单同步；`sw.js` 缓存升 `c51lab-v49`，版本号 2.3.5。

## 2.3.4 — 2026-12-05（STC12 三讲：ADC / PCA 9 位 PWM / UART2 + BRT）

这一版补齐“型号下拉能选 STC12C5A60S2，讲义里却一讲都没有”的缺口：新增第 23～25 讲，讲义从 22 讲扩到 25 讲、自测题从 54 道扩到 63 道；芯片内核与既有 22 讲不改。

### 新增三讲

- 第 23 讲「10 位 ADC：电位器做成 8 档灯柱」：`P1ASF=0x01` 把 P1.0 切成模拟输入，`ADC_CONTR` 依次写 `0x80|CHS` 与 `START`，轮询 `FLAG(0x10)` 后写 0 清除，按 `ADRJ=0` 读 `ADC_RES` 的高 8 位；`v>>5` 分 0～7 档，`P2=~(0xFF>>(8-n))` 驱动 8 颗灯。讲义同时说明 ADRJ 在 STC12 是 `AUXR1.2`，要 10 位结果需置 1 后读 `ADC_RES`+`ADC_RESL`。
- 第 24 讲「PCA 9 位 PWM：P1.3 呼吸灯」：`CMOD=0x08`（SYSclk/1）、`CCAPM0=0x42`、`PCA_PWM0=0x00`、`CR=1`，比较值从 0 加到 250 再减回 0，占空比 100%～2% 往复；讲清 STC12 的 9 位比较值是 `{EPC0L, CCAP0L}`、周期仍 256、频率 46875 Hz，且没有 STC15 的 EBS 位宽选择。
- 第 25 讲「UART2 + BRT：不占定时器的串口」：`S2CON=0x50`、`BRT=0xD9`、`AUXR=0x14`（BRTR=1 + BRTx12=1），12 MHz 下 9615 bps（与 9600 差 +0.16%）；启动行打印 `UART2 BRT 9615`，中断 8 收字节后回显 `[A]`。讲义标注 IE2 不可位寻址、默认 RxD2/TxD2=P1.2/P1.3，以及和 CCP0 抢 P1.3 的冲突。

### 讲义判定

- 新增 `lessonProbe()`（连续注入多组激励再逐步断言）与 `lessonSamplePwm()`（隔时采样 CCP0 占空比）。
- 第 23 讲判定：用板级 ADC 卡注入 0 / 640 / 1023，断言 `ADC_RES` 为 0 / 160 / 255、`P2` 为 `0xFF / 0xE0 / 0x80`，并先检查 `P1ASF` 与 `POWER` 位。
- 第 24 讲判定：读 `hw.pwm[0]` 断言 `on`、`pin=P1.3`、`bits=9`、`46875 Hz`，再采 6 次占空比要求极差 >8%，静态占空比会被判失败。
- 第 25 讲判定：等启动行后核对波特率在 9000～10200 bps，再注入 `0x41`/`0x5A` 要求回显 `[A]`/`[Z]`；少清 `S2RI` 会在第二帧失败。

### 回归与文档

- `test-lessons.js` 新增 25 项 STC12 断言（讲义结构 + 三讲在 VM 里的实测值），总数 128 项；自测题标签改为按实际讲数输出。
- `tools/check-lesson-run-ui.js` 扩到 25 讲，新增 STC12 三讲的载入、切芯、判定文案断言，并补 390 宽下第 25 讲不溢出检查，总数 137 项；全部在真实浏览器里点过。
- README 的讲数、讲义清单、测试说明同步到 25 讲；`sw.js` 缓存升 `c51lab-v48`。

## 2.3.3 — 2026-12-05（讲义自测：可判分题目 + 得分记录）

这一版把 22 讲的自测从「一串问题」改成能点、能判、能记成绩的练习；22 讲结构、芯片能力与例程能力不变。

### 讲义自测

- `src/lessons.js` 里的 54 道自测题全部由字符串升级为 `{ q, opts, ans, why }`：每题 4 个选项、1 个正确答案、1 段解析；答案位置按讲次打散，不会总是第一个。
- 讲义页自测区改为可点选项：点一下立即判对错，正确项标绿、选错项标红，同时展开解析说明为什么。
- 顶部得分条显示「答对 / 总题数」，进度条按比例填充；每题只判一次，答完锁住，避免反复试点猜答案。
- 每讲最好成绩写入本地存储，重进讲义仍显示「最好 x / y」；「重做」清空本次作答，最好成绩保留。
- 题干、选项和解析全部按 8051 / STC15 事实撰写（限流电阻、共阴段码、LCD 地址、波特率计数、偶校验位、PCA 计数等关键数值逐条核算）。

### 硬件篇

- 自测面板标题由旧章节范围改为「硬件基础自测」，题头改显示功能标签（限流电阻、去耦电容、Buck 电感、二极管、三极管驱动、MOSFET、LDO 选型、极限参数、原理图、KCL、分压），不再出现「第 22—25 章」这类旧目录编号。

### 回归与工具

- `test-lessons.js` 新增自测题结构断言：每讲至少 2 题、54 题选项唯一、答案下标合法、解析非空、题干不重复、答案位置分布不超过 45%、无「以上都对」这类选项。
- 新增 `node tools/check-quiz-ui.js`（46 项）：覆盖渲染结构、答对/答错判分、解析文案、得分条、满分落盘、重进页面最好成绩、重做清空、390 宽不溢出，以及硬件篇标题与题头不再带章节号；已串进 `npm run test:ui`。
- 构建戳更新，截图随界面重拍；新增 `docs/screenshots/lesson-quiz.png`（一题答对、一题答错的实时状态），README 界面区已引用。

## 2.3.2 — 2026-12-05（SDCC sfr16 / 讲义与硬件篇去第三方化）

这一版把 SDCC `sfr16` 与扩展 RAM 宏兼容、第 1～15 讲和硬件篇的去第三方化改写、竞品文档截图清理一起收进 2.3.2；22 讲结构与芯片能力边界不变。

### SDCC 导出

- `sfr16 T2 = 0xCC;` 现在会转成 `__sfr16 __at (0xCDCC) T2;`：低字节地址放低位，高字节地址放高位，和 SDCC 4.0 的 `__sfr16` 写法一致。
- STC15 生成头补入芯片资料里的扩展 RAM PWM 宏：`PWMC`、`PWMCH`、`PWMCL`、`PWMCKS`，以及 `PWM2T1`～`PWM7CR`；宏体里的 `xdata` 统一改成 `__xdata`，源码不用再手写这些宏。
- 扩展 RAM 宏位于 xdata，读写前仍需置 `P_SW2 |= 0x80`；16 位宏沿用芯片资料的 `unsigned int` 写法，SDCC 为小端，需要固定字节顺序时请改用对应的 H/L 宏。
- 项目头文件里的 `#define` 宏体继续走同一套关键字转换；注释、字符串和汇编文件保持原样。
- `test-export.js` 从 12 组扩到 13 组，新增 `sfr16`、宏体 `xdata` 和 STC15 扩展 RAM 宏断言；导出确认框与成功日志同步说明 `sfr16` 和扩展 RAM 宏。
- 边界不变：芯片头由地址表生成，不是原厂头逐字复制；厂商头文件里的其它自定义宏不会逐条搬运。

### 讲义与硬件篇去第三方化重写

- 第 1～15 讲全部换成独立实现：流水灯与组合按键改用图案表，数码管/秒表改用通用选位函数，矩阵键盘改用行列掩码循环扫描，蜂鸣器改用定时器中断发声；讲稿要点和自测题同步重写，不再复用旧版函数拆分、变量名和整句文案。
- 矩阵键盘讲义与硬件篇示例统一改用 `ScanKeypad()` 双重循环逐行拉低、逐列读取，旧版逐键分支写法已移除。
- 硬件篇移除按章节编号的标签（如“第 X 章”“22.1”），改成“主控与最小系统”“矩阵键盘”“电源与复位”等功能标签；DRC、公式、自测题只保留电子学事实，不再按旧目录组织。
- 当前树中的旧称统一改为“配套例程”；界面示例路径从旧工程名改为 `D:\51Lab`；源码与文档中不再出现旧教程/旧品牌名称。
- `docs/competitor-comparison.md` 删除 Wokwi、Tinkercad、ViDBo 三张第三方界面截图，只保留文字对比和来源链接；README 的来源与版权段改为原创实现声明；旧 Release 与旧 tag 已清理，远端历史压缩为单一提交。
- `docs/screenshots` 下截图按当前界面整体重拍，只剩 40 张有引用的图，界面示例统一为「预置电路（示例）」与「配套例程」；旧条目引用的截图也一并更新为当前界面，图和当时的版本细节可能略有差异。
- 新增 `THIRD_PARTY_NOTICES.md`，说明网页运行时零第三方库、桌面端 Electron/Chromium 许可、生成芯片头的功能性事实边界和历史版本处理方式。
- 回归：`node tools/check-lesson-run-ui.js` 116 项全过，覆盖 22 讲载入运行、芯片切换、390 宽布局和 JS 异常检查。
- 工具链：新增 `npm run test:ui` 一次跑完全部界面检查、`npm run test:wording` 文案断言（CI 每次提交都跑，旧教程/旧课程字样会直接判失败）、`npm run shots:hash` 打印截图指纹，用来核对改完代码后截图有没有真的重拍。

## 2.3.1 — 2026-12-04（SDCC 芯片头 / LVD / 串口 FE / 文案清理）

### STC12C5A60S2 LVD 中断 6

- `PCON.5 = LVDF`、`IE.6 = ELVD`、`IP.6 = PLVD`，中断向量 **6**；复位 `PCON = 0x30`，对应真芯片 `LVDF=1`、`POF=1`。
- 新增 `vm.setLvd(true)` 低电压事件入口；`EA + ELVD` 打开且 `LVDF=1` 时进中断 6，`ELVD=0` 时只保留标志。`LVDF` 不自动清零，ISR 必须自己写 0。
- 开发板 LVD 卡新增「注入低电压」「清 LVDF」按钮和 `LVDF/ELVD/EA` 状态：注入后同步显示 `LVDF 1`，中断 6 的 ISR 清标志后回到 `LVDF 0`；390 宽下卡片与按钮都在视口内。
- 中断向量范围扩到 0～9，`interrupt 6` 程序可以正常编译运行。

### STC15 / STC12 UART1 帧错误 FE

- `PCON.6 = SMOD0`，置 1 后 `SCON.7` 为 FE；`vm.receive(byte, { fe: true })` 注入错误帧，数据仍进 `SBUF` 并置 `RI`，同时置 FE；`SMOD0=0` 时 FE 先挂起。
- 新增 `uart1Mode` 方式锁存：整字节写 `SCON` 才更新方式，硬件只置/清 FE 不会把方式 1 的 10417 bps 误算成方式 3。
- 板级串口卡新增「错误帧」勾选框：发送时把整段字节按 `{fe:true}` 投递；右侧状态显示 `FE 0/1`，`SMOD0=0` 时显示「FE 隐藏」和「待显示」。89C52 等没有 FE 的芯片自动隐藏该控件。

### STC12 串口波特率与 P4 切脚

- UART2 按 `S2SM1:S2SM0` 区分方式 0/1/2/3：方式 0 固定 `Fosc/12`，方式 2 固定 `Fosc/64`（`AUXR.S2SMOD=1` 时 `/32`），方式 1/3 继续走 BRT；`uart2BitMode()` 只在方式 2/3 返回 9 位，帧时间按方式区分。
- UART1 新增 `AUXR.S1BRS=1` 时改用 `BRT` 的波特率源，和 `BRTx12` / `BRTR` 一起计算；`AUXR.UART_M0x6=1` 时方式 0 从 `Fosc/12` 提速到 `Fosc/6`。`S1BRS=0` 仍按原 `TH1` 路径。
- STC12 核表加入 `P4` SFR（复位 `0xFF`）；`AUXR1` 的 `S2_P4` / `SPI_P4` / `PCA_P4` 分别把 UART2、SPI、PCA 切到 P4.2/P4.3、P4.0～P4.3、P4.2/P4.3。40 脚封装只引出 P4.4～P4.7，P4.0～P4.3 只在 SFR 与引脚标签层生效，不新增排针。
- 修正 STC12 `ADRJ` 位号：数据手册为 `AUXR1.2`（`0x04`），原实现写成 `AUXR1.3`（`0x08`）；`bitAlias.ADRJ`、ADC 对齐判断、测试和文档已同步。
- PCA PWM 从 8 位补到 **9 位**：比较值为 `{EPCnL, CCAPnL[7:0]}`，`CL` 回绕时把 `{EPCnH, CCAPnH}` 重装进来；`EPCnL=1、CCAPnL=0` 输出常低，`EPCnH/EPCnL=0` 输出常高，占空比按 `(256 - min(cmp, 256)) / 256` 计算。
- PCA 时钟源补齐：`CPS=010` 按 T0 当前方式（13/16/8 位、方式 3 的 TL0）和初值算溢出率，`T0x12` 同步生效；`TR0=0` 或 `C/T0=1` 时 PCA 暂停并提示。`CPS=011` 由 ECI 引脚（默认 P1.2，`PCA_P4=1` 时 P4.1）的上升沿计数，频率按边沿间隔估算。
- 新增 `portValue()` / `setPortValue()`，P4 的字节/位读写、`P4_0`、SPI 片选和 PCA 捕获边沿都走同一套端口访问；`writeSfr('AUXR1')` 在 `PCA_P4/SPI_P4/S2_P4` 变化时重置 SPI 待发字节与片选状态。
- 开发板 UART2 卡的波特率来源按工作方式显示 `Fosc/12`、`Fosc/64`、`Fosc/32` 或 `BRT`，不再一律标 `BRT`。

### SDCC 导出源码关键字转换

- `src/toolchain-export.js` 的 SDCC 分支不再原样复制 C51 源码：`.c` / `.h` / `.inc` 会生成一份改写副本，`.s` / `.asm` / `.a51` 保持原样；C51（`.uvproj`）包继续导出原源码。
- `sfr X = 0x80;` 转成 `__sfr __at (0x80) X;`；`sbit Y = P1^0;` 按 SFR 地址 + 位号转成 `__sbit __at (0x90) Y;`；`interrupt 1` / `using 2` 转成 `__interrupt (1)` / `__using (2)`。
- `code` / `data` / `xdata` / `idata` / `pdata` / `bdata` / `bit` / `reentrant` 转成对应的 `__code` / `__data` / `__xdata` / `__idata` / `__pdata` / `__bdata` / `__bit` / `__reentrant`；`_at_ 0x20` 转成 `__at (0x20)`。
- 转换器只改正常代码片段，`//`、`/* */` 注释和字符串里的同名文字保持原样；`sfr16` 和厂商头文件里的复杂宏不自动展开，README 明确保留这条边界。
- `test-export.js` 从 9 组扩到 11 组：新增关键字转换、C51 原源码保留、注释/字符串不改写、汇编文件不转换；SDCC README 同步说明自动转换规则。
- 在云主机用 SDCC 4.0.0 编译实际导出器输出：`__sfr`、`__sbit`、`__interrupt (1) __using (2)`、`__code` / `__data` / `__xdata` / `__bit` 均通过，退出码 0；再按导出 `Makefile` 链接并 `packihx`，生成 502 B `firmware.hex`。

### SDCC 按芯片附带 STC12 / STC15 SFR 头

- `src/toolchain-export.js` 新增 `SDCC_CHIP_HEADERS` 与 `sdccChipHeader()`：STC12 包生成 `include/STC12C5A60S2.H` 和转发用的 `include/STC12.H`，STC15 包生成 `include/STC15F2K60S2.H` 和 `include/STC15.H`；标准 8051 SFR 仍由 `<8051.h>` 提供，扩展 SFR 才写成 `__sfr __at (...)`，位写成 `__sbit __at (...)`。
- 地址表用本机 STC-ISP 6.86 的真实头文件 `STC12C5A60S2.H` / `STC15F2K60S2.H` 核对，补入 `P4`～`P7`、端口模式、UART2/3/4、T2/T3/T4、 PCA、ADC、SPI、IAP、比较器、PWM、看门狗、`P_SW1` / `P_SW2`、`T3T4M` 等扩展寄存器；`P_SW1` 与 `AUXR1`、`T3T4M` 与 `T4T3M` 用 `#define` 做同地址别名，不重复声明。
- 逐项比对结果：STC12 生成 55 个 SFR / 21 个位，STC15 生成 81 个 SFR / 42 个位，与原厂头重叠项地址全部一致；未写进芯片头的只有 `<8051.h>` 已经提供的标准 8051 SFR。
- `README-SDCC.md` 和两颗芯片的 `sdccHint` 改为“已附带芯片头，可直接 `#include`，不要重复声明同名 `sfr` / `sbit`”；`REGX52.H` 仍只提供标准 8051 SFR。
- 用导出器实际生成 STC12 / STC15 两套 ZIP，在云主机 SDCC 4.0.0 上分别执行 `make`：编译、链接、`packihx` 全部退出码 0，生成 440 B / 448 B 的 `firmware.hex`；样例直接使用 `P4`、`P40`、`ELVD`、`BRT`、`P5`、`P54`、`T2H`、`P_SW1` 和 `interrupt 1`，验证芯片头与关键字转换能一起工作。
- 边界：芯片头由地址表生成，不是原厂头文件逐字复制；`sfr16`、厂商头文件里的复杂宏仍不自动展开；STC12 的 P4.0～P4.3 只在 SFR / 引脚标签层存在，40 脚封装不新增排针。

### 界面文案清理

- 网页、开发板、元件库、讲义和导出说明里不再出现具体厂家、品牌、工具商、下载器或编译器名称；统一改成“芯片资料”“目标 IDE”“配套工具”“USB 转串口”等中性说法。
- 导出确认框、成功日志、C51 / SDCC 导出 README 和芯片头注释同步清理；生成包扫描不含已知厂家/工具名，芯片型号与工程格式必填字段保留。
- 390 宽导出确认框复验：页面无横向溢出，确认文案和确定按钮都在视口内。

### 回归

- `node test-chip12.js`：117 项通过，新增 UART2 方式 0/2、UART1 BRT/`UART_M0x6`、P4 切脚与 P4 捕获、9 位 PWM/EPCnH 重装、PCA 的 T0 溢出/ECI 上升沿、源码级 `P4`/`P4_0` 与 `ADRJ=AUXR1.2` 断言。
- `node test-chip.js`：156 项通过，新增 7 项 UART1 FE 断言。
- `node test-export.js`：12 组通过，新增 STC12 / STC15 SDCC 芯片头生成断言、`P5` 位地址转换断言。
- 版本号升到 `2.3.1`，Service Worker 缓存升到 `c51lab-v45`。

## 2.3.0 — 2026-12-04（STC12C5A60S2 / 22 讲载入运行 / 手机软键）

这版把网页端的三块能力一起带进 Windows 桌面版：第三颗芯片 STC12C5A60S2、22 讲讲义“载入并运行 → 判定”、手机代码软键盘；同时统一页面文案、字号与板级读数细节。

### 第三颗芯片

- `src/vm.js` 新增 `STC12_CORE`：12 MHz、P0～P3、`AUXR` 的 `T0x12` / `T1x12`、T0/T1 方式 0/1/2、INT0/INT1、UART1、UART2（BRT 独立波特率）、硬件 SPI（默认 P1.4～P1.7）、8 路 10 位 ADC（ADRJ 在 AUXR1.2；2.3.0 曾误写为 AUXR1.3，未发布段已修正）、2 路 PCA（8 位 PWM、捕获、比较、软件 PWM）和 `WAKE_CLKO` T0/T1 时钟输出，中断向量 0～5、7～9。
- `src/app.js` 的「STC15 / STC12 片内」分组按芯片能力展开：STC12 只显示 2 路 PCA，隐藏 T2/Sys 时钟行，UART2 波特率标 `BRT`；SPI 默认引脚按当前芯片描述表显示。
- IDE 型号下拉、切芯弹窗、只读试用、Build target、中断向量提示与功能板/引脚板丝印按第三颗芯片走。
- `src/toolchain-export.js` 新增 STC12 导出：`STC12C5A60S2` 器件、60 KB Flash、1280 B SRAM（XRAM 0-0x3FF）、`STC12C5A60S2.H`，并提示安装 STC 器件包与 C318 include path。
- 2.3.0 发布时 STC12 为 L4：P4/P5 切脚、PCA 9 位 PWM、UART2 固定波特率、UART1 的 BRT 源、LVD 中断 6 尚未建模；这些边界已在未发布段补齐，见上方「STC12 串口波特率与 P4 切脚」。

### 讲义闭环

- 22 条既有讲义全部补 `fileName`、`chipId`、`check`、`code`；不是新增第 23 讲，讲义总数仍是 22 讲。
- 新增「载入并运行」：先给当前工程存快照，再新建同芯片工程、写入 `main.c`、编译运行，按端口/LED/数码管/LCD/蜂鸣器/矩阵键盘/串口/中断/PCA/SPI 的实测值自动判定，并给「去开发板看运行结果」入口。
- 当前工程连着磁盘文件夹时拒绝载入；学生自己写过代码时先提示「确认载入」；例程原文互切不弹确认。
- 浏览器验收覆盖第 1～15 讲入门例程 + 第 16～22 讲 STC15 例程，含 390 宽不溢出。

### 手机编辑

- 新增手机代码软键盘：`Tab`、`{}`、`()`、`""`、`;`、`//`、`/* */`、方向键、撤销/重做、收起。
- `pointerdown` 记住光标和选区，点软键不抢编辑器焦点；失焦后仍按上次光标插入；插入统一走 `applyEdit()`，撤销栈、行号、着色同步。
- 软键 36px 高，390 宽不横向溢出；键盘弹出/收起时光标行自动滚回视野。

### 界面与诊断

- 页面文案统一：「存工程/开工程」改为「保存工程/打开工程」；`200 ms / 1 s / 5 s`、`500 lx`、`5~20 ms` 等单位统一。
- 板载器件面板删除多条解释性小字，开发板悬停提示缩短为「悬停元件看引脚说明」，端口图例改为 `● 1　○ 0`。
- 讲义正文改用宋体 13.5px，工具界面小字统一 11px，端口/寄存器数字使用等宽或 tabular 数字。
- SPI 卡新增 `RX n/2` 与 8 位传输微秒数；UART2 波特率来源支持 `BRT` / `T2` 标签；诊断提示补指针越界说明。

### 测试与文档

- 新增 `test-chip12.js` 81 项断言并接入 `npm test`；`npm test` 现为九套 Node 回归。
- 新增 `tools/check-lesson-run-ui.js`（22 讲闭环）与 `tools/check-softkeys-ui.js`（390 宽软键）；`test:lesson-ui` 扩展为八套浏览器验收。
- `test:ccp-ui` 的卡片断言跟随文案精简改为检查标题与三路模式列，不再依赖已删除的说明小字。
- 新增 `docs/chips/stc12c5a60s2.md`，README 支持矩阵把 STC12 标为 L4，`docs/screenshots/` 下 25 张界面截图同步替换。

### 发布

- 版本号升到 `2.3.0`，`sw.js` 缓存升到 `c51lab-v44`。
- Windows 免安装版与安装版由 Desktop Release 工作流在 `v2.3.0` tag 上重打包，资产为 `51Lab-2.3.0-win-x64.exe`、`51Lab-Setup-2.3.0-x64.exe` 和 `SHA256SUMS.txt`。

## 2.2.0 — 2026-12-03（STC15 导出器与讲义例程）

本版先把“第三批能力能带走”补上：C51 导出不再无条件套 AT89C52，而是按当前工程 `chipId` 生成器件、存储器、寄存器文件和导入说明；SDCC 包继续标注实验性边界。同时补七条配套例程：UART2 + SPI Flash 参数保存、16 位软件 PWM 中断改写比较值、PCA 16 位捕获测脉宽、UART2 9 位帧地址过滤、PCA 16 位比较软件定时器、SPI 主机 WCOL 单缓冲写冲突、UART2 第 9 位奇偶校验；讲义页只读展示、可复制，不覆盖当前工程。

### 导出

- `src/toolchain-export.js` 新增芯片导出表：`stc89c52rc` 保持 `AT89C52` / `REG52.H` / 8 KB Flash；`stc15f2k60s2` 生成 `STC15F2K60S2` / `STC15F2K60S2.H` / 60 KB Flash / 2 KB SRAM / `.\include` 头文件路径。
- STC15 C51 包新增 `include/REGX52.H` 兼容垫片，把常见的 `REGX52.H` 转到器件包提供的 `STC15.H`；README 说明需要安装 STC 的 Keil 器件包，以及垫片不包含完整 SFR 定义。STC-ISP 6.86 默认把头文件装在 `C51\INC\STC`，Keil 默认只查 `C51\INC`，编译报 C318 时需把该子目录加入 Include Paths，或把 `STC15.H` / `STC15F2K60S2.H` 复制到 `C51\INC`。
- `src/app.js` 导出快照携带 `chipId`；导出确认框、成功日志按当前芯片显示 STC89/STC15 不同提示，不再统一写“默认器件 AT89C52”。
- SDCC README 按目标芯片生成，明确 STC15 的 SFR 头文件不随 SDCC 包提供，完整工程建议走 C51 导出。
- 未知或缺失 `chipId` 回退到 STC89C52RC 的旧导出路径，旧工程仍可导出。

### 讲义与例程

- 讲义新增第 16 讲「UART2 + SPI Flash：串口回显与参数保存」，`src/lessons.js` 里带完整 C51 代码；讲义页新增只读代码块、文件名标签和「复制代码」按钮，不自动覆盖当前工程。
- 例程用 UART2 轮询回显：上电从 SPI Flash 地址 `0x0000` 读参数，擦除态 `0xFF` 写默认 0 并打印 `R=0`；`?` 回 `P=参数`，`W` 让参数加一并写回，其他字节原样回显。
- 25Q80 按 24 位地址发 3 个地址字节（高字节固定 0），写前 `WREN`、写后轮询 `RDSR` 的 WIP；`S2CON` 在真芯片不可位寻址，示例用 `S2CON & 0x02` / `S2CON & 0x01` 访问收发标志，避免真实 Keil 的 `C202`。
- 代码块在 1440 / 390 宽下都可读；390 宽页面不横向溢出，复制按钮可点击。

#### 第 17 讲：16 位软件 PWM

- `src/lessons.js` 新增第 17 讲「16 位软件 PWM：中断改写比较值」`softpwm16-irq`，带完整 C51 代码块、`main.c · STC15F2K60S2` 文件名标签和 3 道自测题。
- 示例配置 `PWM_PERIOD=0x4000`、`PWM_HIGH=0x1000`、`CCAPM0=0x4D`、`CMOD=0x02`；12 MHz 下 PCA 计数 6 MHz，预期完整 PWM 频率 `6 MHz / 2 / 0x4000 ≈ 183.1 Hz`、占空比 25.0%。中断里按 `lowNext` 交替写入低电平长度 `0x3000` 或高电平长度 `0x1000`，比较值依次经过 `0x1000、0x4000、0x5000、0x8000…`。
- `src/vm.js` 新增 PCA 边沿记录：`togglePcaPin(i, cmp)` 把触发比较值和翻转后电平存入 `this.pca.edges[i]`（最多 64 条）；`softwarePwmSnapshot()` 从同电平两次边沿反推实测周期，再找中间高电平持续时间得到占空比，新增 `duty`、`measured`、`edgeCount` 字段。固定比较值测不出周期时仍回退寄存器比较值，原有 16 位软件 PWM 测试不受影响。
- `src/index.template.html` / `src/app.js` 的软件 PWM 卡新增「占空 25.0%」显示；没有可测占空比时显示「占空 —」。
- 修正 `servicePca` 比较模式判断：仍按 `(mode & 0x48) === 0x48` 处理 `ECOM+MAT`，只在非软件 PWM 时清空边沿记录，避免把仅 `ECOM+MAT` 的比较模式排除掉。

#### 第 18 讲：PCA 16 位捕获

- `src/lessons.js` 新增第 18 讲「PCA 16 位捕获：用 T0CLKO 测脉宽」`pca-capture-width`，带完整 C51 代码块、`main.c · STC15F2K60S2` 文件名标签和 3 道自测题。
- 例程把 CCP0 从 P1.1 切到 P3.5（`P_SW1` 的 `CCP_S1:S0=01`），用 `INT_CLKO.T0CLKO=1` 在同一引脚输出约 1.953 kHz 方波；`CMOD=0x00` 让 PCA 以 1 MHz 计数，`CCAPM0=0x31` 打开 `CAPP+CAPN+ECCF`。
- 中断 7 里先清 `CCF0`，再读 `CCAP0H:CCAP0L`；`P3 & 0x20` 为高时记上升沿和 `lastCap`，为低时算 `now-lastCap` 得到高电平宽度，相邻上升沿差值得到完整周期。理论高电平 `0x0100`、周期 `0x0200`；VM 按 5 µs 步进实测约 `0x00FA` / `0x01F4`，浏览器调度抖动时高电平可能到 `0x012C`。
- 代码用 `P3 & 0x20` 而不是 `P3_5`：STC15 头文件把该引脚命名为 `P35`，直接写 `P3_5` 会在真实 Keil 报 `C202`；掩码写法同时兼容 VM 的端口模型。

#### 第 19 讲：UART2 9 位帧地址过滤

- `src/lessons.js` 新增第 19 讲「UART2 9 位帧：地址过滤与数据接收」`uart2-9bit-address`，带完整 C51 代码块、`main.c · STC15F2K60S2` 文件名标签和 3 道自测题。
- 例程用 `MY_ADDR=0x32`、`S2CON=0xB0`（9 位 + REN + SM2），T2 重装 `0xFF00`、`AUXR |= 0x14` 让 T2 按 1T 跑，约 11719 bps；地址帧第 9 位为 1，匹配本机后清 SM2 收数据并回 `OK`，其他地址重新置 SM2 回 `NO`，后续数据帧由硬件丢弃；数据帧回 `D` + 字节 + CRLF。
- 代码用 `S2CON & 0x04` 读 RB8、`S2CON & 0x20` 改 SM2、`S2CON & 0x02/0x01` 访问收发标志，避免真实 Keil 对不可位寻址 SFR 的 `C202`；发送前清 `S2TB8`，保证回显是数据帧。
- VM 实测日志 `R → OK → DA → NO →（丢弃 B）→ OK → DC`，SM2 随地址命中/不命中切换；`bit selected` 只控制软件回显，不能代替 SM2 的硬件过滤。

#### 第 20 讲：PCA 16 位比较软件定时器

- `src/lessons.js` 新增第 20 讲「PCA 16 位比较：10 ms 软件定时器」`pca-compare-timer`，带完整 C51 代码块、文件名标签和 3 道自测题。
- 例程用 `CCAPM0=0x49`（ECOM+MAT+ECCF）、`CMOD=0x02`（SYSclk/2，12 MHz 下 6 MHz 计数）、`PERIOD=0xEA60`（60000 计数 = 10 ms）；首个比较值直接写 `0xEA60`，不是定时器溢出的 `65536-60000`。
- ISR 先清 `CCF0`，读回 `CCAP0H:CCAP0L` 后加 60000，先写 `CCAP0L` 再写 `CCAP0H`；`total` 累计 10 ms 中断，`ticks` 每 50 次翻转 `P2.0`，形成 500 ms 心跳。主循环保持空转。
- VM 实测上电 5 ms 内 `total=0`、首个比较值 `0xEA60`；约 500 ms 时 `total=50`、`ticks=0`、`P2.0=0`；约 1.1 s 时 `total=110`、`P2.0=1`，`CCF0` 每次都被清掉。

#### 第 21 讲：SPI 主机 WCOL 单缓冲写冲突

- `src/lessons.js` 新增第 21 讲「SPI 主机 WCOL：单字节缓冲写冲突」`spi-master-wcol`，章节「STC15 SPI 单缓冲边界」，带完整 C51 代码块、`main.c · STC15F2K60S2` 文件名标签和 3 道自测题。
- STC15 的 SPI 发送是单缓冲、接收是双缓冲，没有 FIFO；本讲按真实语义演示：传输过程中再写 `SPDAT` 时 `SPSTAT.WCOL` 置 1，新字节被丢弃，当前字节继续发送，等 `SPIF` 后读回的是当前传输结果。
- 例程配置 `SPCTL=0xD3`（SSIG+SPEN+MSTR+SPR1+SPR0，SPI/32、375 kHz）、`SPSTAT=SPIF|WCOL`、`SS=P1^2`；先写 `SPDAT=0x9F` 启动 JEDEC ID，紧接着写 `SPDAT=0x00` 制造碰撞；`wcol=(SPSTAT&WCOL)?1:0`，等 `SPIF` 后 `first=SPDAT` 得到 `0xFF`；写 `SPSTAT=SPIF|WCOL` 清标志后 `cleared=0`，再正常写 `SPDAT=0x00`，`second=SPDAT` 得到 `0xEF`。
- `src/vm.js` 新增 `spi.pending` 单缓冲、`spiByteTicks()` 传输节拍和 `finishSpiTransfer()`：SPI/4 在 12 MHz 下 3 MHz、约 1 拍完成；SPI/32 为 375 kHz、约 5 拍，形成可观察的写冲突窗口。主机传输中再写 `SPDAT` 置 `WCOL`、丢弃新字节、保留当前传输；从机 `SS` 有效时写 `SPDAT` 也置 `WCOL`，并保留预装 `slaveTx`，不覆盖要移出的字节。改写 `SPCTL` 或 `P_SW1` 会清掉挂起传输。
- `src/index.template.html` / `src/app.js` 的 SPI 卡新增 `#spi-wcol`，从 `vm.sfr.SPSTAT & 0x40` 实时显示 `WCOL=0/1`。
- VM 实测 `wcol=1`、`cleared=0`、`first=0xFF`、`second=0xEF`，`hw.spi.transfers=2`、`vm.spi.transfers=2`、最终 `SPSTAT=0x80`；碰撞字节没有产生第三次交换，当前 `0x9F` 正常完成。

#### 第 22 讲：UART2 9 位帧奇偶校验

- `src/lessons.js` 新增第 22 讲「UART2 9 位帧：第 9 位做奇偶校验」`uart2-parity`，章节「STC15 串口2 校验边界」，带完整 C51 代码块、`main.c · STC15F2K60S2` 文件名标签和 3 道自测题。
- UART2 的 9 位帧除了做地址帧，也能把第 9 位当校验位：本讲用偶校验，`Parity()` 逐位异或 8 位数据，数据里 1 的个数为奇数时校验位写 1、偶数时写 0，保证数据位加校验位一共是偶数个 1。`0x55` 有 4 个 1，校验位 0；`0x01` 只有 1 个 1，校验位 1。
- 例程配置 `S2CON=0x90`（9 位 + REN、SM2=0，所有 9 位帧都进 `S2BUF`）；发送前用 `S2CON |= 0x08` / `S2CON &= ~0x08` 写 `S2TB8`，发送后等 `S2CON & 0x02` 再清 `S2TI`；接收后先读 `S2BUF`，再用 `S2CON & 0x04` 取 `S2RB8`，与 `Parity(S2BUF)` 比较，合法帧回 `D` + 数据 + CRLF，错误帧回 `E` + 数据 + CRLF，并累计 `okCount`/`errCount`。不管对错都先读走 `S2BUF`、清 `S2RI`，错误帧只丢弃这一帧，不关闭接收。
- `S2CON` 在真芯片不可位寻址，代码全用掩码读写 `S2TB8/S2RB8/TI/RI`，避免真实 Keil 的 `C202`；本讲复用现有 UART2 9 位模型，没有新增 VM 硬件状态。
- VM 实测：上电输出 `R\r\n`；`receive2(0x55,0)` 后回 `DU`、`okCount=1`；同一字节第 9 位翻成 1 后回 `EU`、`errCount=1`，`S2CON & 0x04` 非 0；`receive2(0x01,1)` 后回 `D\x01`、`okCount=2`；每次清 `S2RI`，接收未被锁死；最后一帧记录为 `{byte:1, bit8:1, mode:9}`。

### 验证

- `test-export.js` 从 6 组扩到 9 组：STC15 器件/CPU/内存/寄存器文件、`REGX52.H` 垫片、SDCC 目标芯片说明、未知 chipId 回退。
- 新增 `tools/check-export-ui.js`（`npm run test:export-ui`，13 项，真实浏览器）：STC89 仍提示默认 `AT89C52`；STC15 提示器件包与兼容垫片；导出快照携带 `chipId=stc15f2k60s2`；成功日志显示 `STC15F2K60S2`、`STC15F2K60S2.H` 和 `C51\INC\STC`。
- `npm test` 全绿：VM 135、STC15 138、编码 30、导出 9、讲义 97、UI 冒烟、诊断 21、持久化 15；`npm run test:desktop` 21 项全过。
- 新增 `tools/check-lesson-uart2-spi-ui.js`（第 16 讲 26 项，真实浏览器）：讲义计数、按标题定位第 16 讲、代码块/文件名/复制按钮、STC15 运行后 `R=0`、`?` / `W` 与 Flash 首字节、重新运行 `R=1`、390 宽不横向溢出。
- 新增 `tools/check-lesson-softpwm-ui.js`（`npm run test:softpwm-lesson-ui`，第 17 讲 20 项，真实浏览器）：代码块/文件名/复制按钮、STC15 运行后软件 PWM 卡显示 `CCP0/P1.1`、周期 `0x4000`、占空 `25.0%`、`183.1 Hz`、390 宽复制按钮 62×24 且不横向溢出。第 17 讲验收已改为按标题定位，不再假设它是最后一讲。
- 新增 `tools/check-lesson-pca-capture-ui.js`（`npm run test:pca-capture-ui`，第 18 讲 22 项，真实浏览器）：代码块/文件名/复制按钮、`CCAPM0=0x31`、`INT_CLKO`、`P3 & 0x20`、STC15 运行后 CCP 卡显示 `CCP0/P3.5` 捕获、CCP0 读到非零 `0x????`、时钟卡显示 T0/P3.5 `1.953 kHz`、变量监视 `highCnt/periodCnt` 约 `250/500`、390 宽不横向溢出。`npm run test:lesson-ui` 串联第 16/17/18/19/20/21/22 讲七套，共 167 项。
- 新增 `tools/check-lesson-uart9-ui.js`（`npm run test:uart9-lesson-ui`，第 19 讲 24 项，真实浏览器）：代码块/文件名/复制按钮、`S2CON=0xB0`、`S2CON & 0x04`、`MY_ADDR=0x32`、STC15 运行后 UART2 卡显示 `9 位帧 · RB8=0` 与 `T2 · 11719 bps`、发地址 `2` 回 `OK`、数据 `A` 回 `DA`、其他地址 `3` 回 `NO` 并丢弃后续数据、重新命中后 `C` 回 `DC`、390 宽复制按钮 62×24 且不横向溢出。
- 新增 `tools/check-lesson-pca-compare-ui.js`（`npm run test:pca-compare-ui`，第 20 讲 23 项，真实浏览器）：代码块/文件名/复制按钮、`CCAPM0=0x49`、`CMOD=0x02`、`PERIOD=0xEA60`、STC15 运行后 CCP 卡显示 `CCP0/P1.1` 比较模式、比较值 4 位十六进制、变量监视 `total` 约 200 次/2 s、`ticks` 0～49、390 宽不横向溢出。
- 新增 `tools/check-lesson-spi-wcol-ui.js`（`npm run test:spi-wcol-ui`，第 21 讲 25 项，真实浏览器）：代码块/文件名/复制按钮、`SPCTL=0xD3`、`SPDAT=0x9F`、第二次 `SPDAT=0x00`、`WCOL` 判断与写 1 清零、SPI 卡 `WCOL=0`/`Flash · 2 B`/主机模式 0/默认引脚、变量监视 `wcol=1`/`cleared=0`/`first=255`/`second=239`、390 宽不横向溢出。
- 新增 `tools/check-lesson-uart2-parity-ui.js`（`npm run test:uart2-parity-ui`，第 22 讲 27 项，真实浏览器）：代码块/文件名/复制按钮、`S2CON=0x90`、`Parity`、`p ^= (b & 0x01)`、`S2CON |= 0x08`、`S2CON & 0x04`、`S2CON &= ~0x01`、UART2 卡 `9 位帧 · RB8=0`/`T2 · 11719 bps`、`0x55` 第 9 位 0 回 `DU`、翻成 1 回 `EU`、变量监视 `okCount=1`/`errCount=1`、390 宽不横向溢出。
- 第 18 讲变量监视的周期上限从 520 放宽到 560，并保留「周期至少比高电平大 200 计数」的关系断言；原因是浏览器调度抖动时实测到 550，旧上限会偶发失败，放宽后仍能区分真实周期与停振。
- 真实 Keil C51 V9.54 编译第 16 讲讲义 `main.c`：0 Error(s) / 0 Warning(s)，`data=9.0 xdata=1 code=338`；第一次用 `S2TI` / `S2RI` 位名时报 4 个 `C202`，改成 `S2CON` 掩码后通过。
- 真实 Keil C51 V9.54 编译第 17 讲讲义 `main.c`：0 Error(s) / 0 Warning(s)，`data=9.1 xdata=0 code=110`；`interrupt 7`、`unsigned int` 读写 `CCAP0H:CCAP0L`、`bit lowNext` 均通过。
- 真实 Keil C51 V9.54 编译第 18 讲讲义 `main.c`：0 Error(s) / 0 Warning(s)，`data=9.1 xdata=7 code=181`；`interrupt 7`、`P3 & 0x20`、`unsigned int` 读写 `CCAP0H:CCAP0L` 均通过。第一次写 `P3_5` 时报 `C202`，改成 `P3 & 0x20` 后通过；讲义代码与 Keil 编译源码 SHA-256 前 16 位均为 `1f7c752ae34832c6`。
- 真实 Keil C51 V9.54 编译第 19 讲讲义 `main.c`：0 Error(s) / 0 Warning(s)，`data=9.1 xdata=0 code=134`；`S2CON` 掩码读写、`bit selected`、`S2CON=0xB0` 均通过；讲义源码与 Keil 编译源码 SHA-256 前 16 位均为 `39ccf4ce15187b59`。
- 真实 Keil C51 V9.54 编译第 20 讲讲义 `main.c`：0 Error(s) / 0 Warning(s)，`data=9.0 xdata=3 code=126`；`CCAPM0=0x49`、`interrupt 7`、读取并重装 `CCAP0H:CCAP0L` 均通过；讲义源码与 Keil 编译源码 SHA-256 前 16 位均为 `f53d2b0f9a9f593d`。
- 真实 Keil C51 V9.54 编译第 21 讲讲义 `main.c`：0 Error(s) / 0 Warning(s)，`data=9.0 xdata=4 code=96`；`SPCTL=0xD3`、连续两次 `SPDAT`、`WCOL` 读取与写 1 清零均通过；讲义源码 SHA-256 为 `5adf9b95b3a5b1a73745ca31f6747235a623602e8b7bfd59db0d7865de7ec7b5`。
- 真实 Keil C51 V9.54 编译第 22 讲讲义 `main.c`：0 Error(s) / 0 Warning(s)，`data=9.0 xdata=2 code=171`；`S2CON=0x90`、`S2TB8/S2RB8` 掩码、逐位异或 `Parity()`、`S2BUF/S2TI/S2RI` 访问均通过；讲义源码 SHA-256 为 `7772c14302529e60a9fa39eff8535891535e5b072bcfb81554ec6712458c2666`。
- 两份 `.uvproj` 经 XML 解析：STC89 得到 `AT89C52` / `REG52.H`，STC15 得到 `STC15F2K60S2` / `STC15F2K60S2.H`。
- 本机真实 Keil 对照（2026-12-03，Keil μVision5 / C51 V9.54，STC-ISP 6.86 已安装器件包）：STC89 工程 0 error；STC15 空工程与 512 B `xdata` 工程均 0 error；STC15 源码包含 `REGX52.H` 时，最初因 `STC15.H` 只位于 `C51\INC\STC` 报 `C318`，把 `STC15.H` / `STC15F2K60S2.H` 复制到 `C51\INC` 后 0 error / 0 warning，`data=9.0 xdata=0 code=20`；只把 `C51\INC\STC` 加入 Include Paths 也能通过。
- `npm run lint` 零告警；`npm run build` 成功，`index.html` 833.2 KB、`hardware.html` 678.1 KB（构建戳 12-03 21:25）。
- `npm run dist:win` 生成 2.2.0 双包：`51Lab-2.2.0-win-x64.exe` 110,874,728 B（约 105.7 MB，SHA-256 `4ffd4363a5d0a1b05b00121b962e9d657701046d7ee6a9efa642427d4fd03a37`）、`51Lab-Setup-2.2.0-x64.exe` 121,846,630 B（约 116.2 MB，SHA-256 `aadc048716c079565a75165c7420ac7c0b944e4123d7ce7a90e08e3798d86564`）；`dist/latest.yml` 的 `version` 为 2.2.0，包内 `app.asar` 版本为 2.2.0、`sw.js` 缓存为 `c51lab-v42`、包含第 22 讲，`win-unpacked` 启动冒烟标题为「旧工程 · 51 实验台」。

## 2.1.0 — 2026-12-03（STC15 第三批：PWM 位宽 / 9 位帧 / SPI 从机 / 时钟输出）

第三批补 STC15 剩余外设：PCA 6/7 位 PWM、PCA 高速输出实现的 16 位软件 PWM、UART2 9 位帧、SPI 从机与 `CPOL/CPHA`、`INT_CLKO` 可编程时钟输出。默认 STC89C52RC 仍走原核；本批与 2.2.0 导出器、讲义例程一起随 2.2.0 Release 发布。

### 内核

- PCA PWM 从 8 位扩到 8/7/6 位：`PCA_PWMn.EBS1:EBS0` 为 `00`/`11` 时 8 位、`01` 时 7 位、`10` 时 6 位；`EPCnH/EPCnL` 与 `CCAPnH/CCAPnL` 拼成 9 位比较值，对应位宽回绕时重装 `CCAPnL` 与 `EPCnL`。
- 新增 `pcaPwmInfo()` / `pcaPwmReload()`：返回位数、周期、比较值、占空比和频率；6/7 位边界（比较值大于等于周期时固定低/高）按真芯片处理。
- 新增 `softwarePwmSnapshot()`：PCA 高速输出 `ECOM+MAT+TOG` 每命中一次翻转 CCPn，供程序在中断里改写 `CCAPnH:CCAPnL` 实现 9～16 位 PWM；快照给出通道、引脚、16 位周期和翻转频率 `PCA 时钟 / 2 / 周期`。
- UART2 支持 9 位帧：`S2SM0=1` 时 `S2TB8/S2RB8` 参与收发，接收队列从纯字节改为 `{byte, bit8}`，`receive2(byte, bit8)` 可指定第 9 位；`S2SM2=1` 时只投递第 9 位为 1 的地址帧，数据帧丢弃且不置 `S2RI`。
- SPI 支持从机与 `CPOL/CPHA`：新增 `spiTiming()` 返回 `master/enabled/dord/cpol/cpha/idle/sampleEdge/shiftEdge`；从机写 `SPDAT` 只装载移位寄存器，`spiSlaveExchange(masterByte)` 模拟外部主机拉低 SS、打 8 个 SCLK，返回 MISO 字节并把收到的字节写回 `SPDAT`、置 `SPIF`。
- 新增 `INT_CLKO`（0x8F）与 `T0CLKO/T1CLKO/T2CLKO` 位别名：T0/T1/T2 每次溢出翻转 P3.5/P3.4/P3.0，输出频率 = 溢出率 / 2；`CLK_DIV.SysCKO_S1:S0` 控制 `P5.4`（或 `P1.6`）的 `SysClk/1`、`/2`、`/4` 输出。
- 新增 `clockOutInfo()` / `clockOutSnapshot()`，板级卡可读四路时钟的引脚、开关和频率。
- `hw.setPwm(i, on, duty, hz, pin, bits)` 保存 PWM 位宽，供界面显示 7 位/6 位。

### 界面

- PWM 卡在非 8 位时显示「7位 / 6位」前缀，8 位文案保持原样。
- UART2 卡新增 8/9 位模式、`RB8` 状态和第 9 位选择；发送时把第 9 位带进接收队列，程序回显仍按原日志显示。
- SPI 卡新增主机/从机、`CPOL/CPHA`、采样边沿、最近一次从机收到的字节；从机模式可按「主机发一字节」触发一次交换。
- 新增「16 位软件 PWM」卡：显示通道、引脚、16 位周期和翻转频率。
- 新增「可编程时钟输出」卡：显示 T0/T1/T2/SysClkO 的引脚、开关和频率。
- 第三批新卡只在 STC15 工程显示，390 宽不横向溢出。

### 验证

- `test-chip.js` 从 104 项扩到 131 项并全过：7 位 75%/93750 Hz、6 位 50%/187500 Hz、7 位回绕重装、8 位固定低边界、16 位软件 PWM 约 643.8 Hz、T0CLKO 约 1953.125 Hz、T2CLKO 约 23437.5 Hz、SysClkO 12 MHz、UART2 9 位收发与地址帧过滤、SPI 从机交换与 CPOL/CPHA 次边沿采样。
- 新增 `tools/check-stc15-batch3-ui.js`（`npm run test:batch3`，19 项，真实浏览器）：两张新卡、UART2 9 位帧回显、SPI 从机/时序、7 位 PWM、16 位软件 PWM、T0CLKO/SysClkO、390 宽不溢出；截图 `docs/screenshots/stc15-batch3-uart9.png`（9 位帧）、`docs/screenshots/stc15-batch3.png`（SPI 从机）与 `docs/screenshots/stc15-batch3-clock.png`（软件 PWM + 时钟同框）。
- `npm run test:uart2-spi` 29 项、`npm run test:ccp-ui` 18 项继续通过；`npm test` 中 STC15 段为 131 项。
- `package.json` / `package-lock.json` 升到 2.1.0；`sw.js` 缓存升到 `c51lab-v41`，已装过 2.0.0 的浏览器刷新后会取到新页面。

### 边界

- UART2 仍是语句边界整帧投递，不按波特率逐位采样；没有校验位错误标志、接收溢出和发送移位寄存器。
- SPI 从机交换是同步 8 位调用，不按 `SPR` 分频推进 SCLK；`CPOL/CPHA` 只决定采样边沿元数据，主机侧虚拟 Flash 仍是字节级命令模型；WCOL/FIFO/DMA 未做。
- 16 位软件 PWM 是软件技法，不是独立硬件寄存器；板级卡只显示比较值和频率，不计算占空比（2.2.0 起补 PCA 边沿实测周期/占空比）。
- 可编程时钟按定时器溢出翻转建模，不限制 I/O 最高翻转频率。

## 2.0.0 — 2026-12-03（STC15 UART2 / SPI / CCP 捕获）

2.0.0 分两批把 STC15 的外设补齐：第一批是第二串口和硬件 SPI，第二批是 PCA 的 16 位捕获、`ECOM+MAT` 比较/软件定时器和 PCA 中断 7。默认 STC89C52RC 仍走原核，新增 SFR 只在 STC15 核里；已通过本地全量回归。

### 内核

- UART2：新增 `S2CON`、`S2BUF`、`S2RI/S2TI/S2RB8/S2TB8/S2REN/S2SM2/S2SM0` 位别名，`ES2=IE2.0`，中断向量 8；`S2RI` / `S2TI` 都按真芯片软件写 0 清。
- UART2 波特率按 T2 溢出率 / 4 计算：`SYSclk / (T2x12 ? 1 : 12) / (65536 - [T2H:T2L]) / 4`，T2 初值没装或 `S2CON=0` 时板级读数显示「—」。
- UART2 引脚：默认 `P1.0/RxD2`、`P1.1/TxD2`；`P_SW2.0=1` 切到 `P4.6/P4.7`。
- `S2BUF` 按真芯片拆成发送、接收两个物理缓冲：写只进发送缓冲，读拿接收缓冲，连续回显不会把下一字节覆盖掉。
- 硬件 SPI：新增 `SPCTL`、`SPSTAT`、`SPDAT`；`SPEN+MSTR` 主机模式下写 `SPDAT` 完成 8 位交换，`SPR1:SPR0` 选 `/4`、`/8`、`/16`、`/32`，`DORD` 支持低位先行，`SPSTAT` 的 `SPIF/WCOL` 写 1 清零。
- SPI 中断：`ESPI=IE2.1`，向量 9；`SPIF` 置位后按 `EA+ESPI` 进 ISR，ISR 写 `SPSTAT=0x80` 清标志。
- SPI 引脚：`P_SW1` 的 `SPI_S1:S0` 选三组 `P1.2~P1.5` / `P2.4~P2.1` / `P5.4/P4.0/P4.1/P4.3`；`11` 组合在 VM 里返回无效并提示。
- 板级虚拟从机新增 GD25Q80（64 KB，JEDEC `EF 40 18`）：JEDEC ID、RDSR、WREN、WRDI、READ、FAST READ、PAGE PROGRAM、4 KB 扇区擦除、WRSR；SS 上升沿结束事务；数据在当前页面会话内跨运行保留。
- 回环从机：`hw.setSpiMode('loop')` 后 `MISO = MOSI`，用于验证主机收发与中断，不经过 Flash 命令状态机。
- PCA / CCP（第二批）：`CCAPMn` 的 `CAPP/CAPN` 选上升/下降沿，边沿到来把 `CH:CL` 锁存到 `CCAPnH:CCAPnL` 并置 `CCF0~2`；写端口、位写和输入置位三条路径都做边沿检测。
- `ECOM+MAT` 16 位比较/软件定时器：计数值命中 `CCAPnH:CCAPnL` 时置 `CCFn`，`TOG=1` 时翻转 CCP 引脚；16 位比较值不再被 256 计数重装破坏，只有 8 位 PWM 保留 `CCAPnL ← CCAPnH`。
- PCA 中断：`CCF0~2` 由 `CCAPMn.ECCF` 允许，`CF` 由 `CMOD.ECF` 允许，共用中断向量 7；`CCF` 仍由 ISR 软件写 0 清除。
- `P_SW1.CCP_S1:CCP_S0` 三组 CCP 引脚：`00` → `P1.1/P1.0/P3.7`，`01` → `P3.5/P3.6/P3.7`，`10` → `P2.5/P2.6/P2.7`，`11` 无效；PWM 与捕获/比较卡同步切换。
- STC15 端口模式寄存器补进内置 SFR 表：`P0M0/P0M1` 到 `P5M0/P5M1` 可直接读写，标准 `P1M0/P1M1` 写法不再报“变量没有定义”；方向值只保存，引脚输入/输出仍沿用现有端口模型。

### 界面

- 板载器件「STC15 片内」分组新增 UART2 卡：输入框往 RxD2 发字节，程序轮询或中断都能收；卡片显示程序发出的文本、已发字节数、`RxD2/TxD2` 当前引脚、T2 波特率，可清空日志。
- 新增 SPI Flash 卡：可切「Flash / 回环」，显示 JEDEC ID、`SS/MOSI/MISO/SCLK` 当前引脚、Flash 前 16 字节、累计写次数，可一键擦除；`P_SW1=11` 时四个引脚都显示「无效」。
- 两张卡只在 STC15 工程显示，切回 89C52 自动收起；SPI 模式选择写入 `localStorage`，刷新后保留。
- 新增「CCP 捕获 / 定时器」卡：三行显示 `CCP0~2` 当前引脚、捕获/比较/PWM 模式、16 位十六进制读数与 `CCF` 状态；`P_SW1` 切组时与 PWM 卡同步，`11` 组合显示「无效」。
- 切芯后选择「新建空白工程」只装一块空板，不再自动跑编译器；顶栏保持「空白工程」，不会因为空 `main.c` 没有 `main()` 误标「编译失败」。

### 验证

- `test-chip.js` 从 33 项扩到 104 项：UART2 发送/中断接收/轮询接收/波特率/引脚切换，SPI JEDEC ID、页编程读写、SS 结束事务、三组引脚、无效组合、SPR 分频、中断 9、回环、WCOL 写 1 清零，以及 89C52 上误用 `S2CON` 的明确报错；第二批补 CCP 捕获、16 位比较、`TOG` 翻转、中断 7（CCF/CF）、三组 CCP 引脚、PWM 引脚切换和 `P1M0/P1M1` 等端口模式寄存器。
- 新增浏览器验收 `tools/check-ccp-ui.js`（`npm run test:ccp-ui`，18 项）：CCP 卡三行、默认引脚、捕获模式与十六进制读数、`CCF` 状态、`ECOM+MAT` 比较、`P_SW1=01` 两卡同步到 `P3.5`、`11` 无效、390 窄屏不横向溢出；截图 `docs/screenshots/stc15-ccp-capture.png`。
- 原有 `tools/check-uart2-spi-ui.js`（`npm run test:uart2-spi`，29 项）继续通过：卡片展开、UART2 发 `Hi`/回显 `OK`/引脚/波特率、SPI Flash 写 `5A`/回环/擦除、三组引脚与无效组合、切回 89C52 收起、390 窄屏不横向溢出；截图 `docs/screenshots/stc15-uart2-spi.png`。
- `npm test` 全绿：VM 135、STC15 104、编码 30、导出 6、UI 冒烟、诊断 21、持久化 15；`npm run test:adc-pwm` 12 项，`test:chip-ui`、`test:chip-preview`、`test:chip-diff`、`test:slots` 全绿；`npm run lint` 零告警；`npm run build` 重新生成两页。
- `test:chip-ui` 新增空白工程断言：新建后状态是「空白工程」，构建日志不出现「编译失败」；切回 89C52 时下拉、按钮、主控丝印和引脚板同步。
- Service Worker 缓存从 `c51lab-v37` 升到 `c51lab-v40`（第一批 `v38`，第二批 `v39`，收口修复 `v40`），已装过 1.9.0 的浏览器刷新后会取到 2.0.0 页面，不会继续读旧缓存。

### 边界

- UART2 只做 8 位数据；9 位帧、`S2TB8/S2RB8` 多机通信、校验位、真实帧时序、接收溢出标志和发送移位寄存器都没有建模，写 `S2BUF` 立即完成。
- SPI 只做主机模式；从模式、`CPOL/CPHA` 采样边沿、SCLK 实际周期、WCOL 写冲突检测、FIFO/DMA 未建模。
- 虚拟 Flash 只实现 GD25Q80 常用命令子集；唯一 ID、掉电释放、写保护细节、跨页连续写和真实页编程时间未做；Flash 数据不写 `localStorage`，刷新后回到全 `FF`。
- `P4` / `P5` 仍只作为 SFR 和 UART2/SPI 引脚标签存在，不表示 40 脚板已经引出排针。
- CCP 捕获在语句边界检查引脚电平，不做逐机器周期采样；比较命中按 `(上一计数, 新计数]` 区间判断，跨 16 位回绕已处理；`CCAPnH` 仍是写后立即生效，没有模拟比较/捕获的双缓冲。
- PCA 只做 8 位 PWM；6/7 位 PWM（`PCA_PWMn.EBS/EPC`）和软件模拟的 16 位 PWM 没有实现，本批按用户确认的范围只做 16 位捕获 + 软件定时器。

## 1.9.0 — 2026-12-03（STC15 片内 ADC/PWM + 切芯体验）

STC15 从「能跑定时器和串口」补到「能读模拟量、能出 PWM」。默认芯片 STC89C52RC 完全不受影响，新增 SFR 只在 STC15 核里。

### 内核

- STC15 SFR 表新增 `P1ASF`、`ADC_CONTR`、`ADC_RES`、`ADC_RESL`、`CLK_DIV`：8 通道 10 位 ADC，`ADC_CONTR` 按 POWER / SPEED / FLAG / START / CHS 解析。
- 写 `ADC_START=1` 后下一拍完成转换：`ADRJ=0` 时 `ADC_RES` 存高 8 位、`ADC_RESL` 存低 2 位；`ADRJ=1` 时反过来。结束置 `ADC_FLAG`、自动清 `ADC_START`。
- `IE.EADC` + `EA` 打开后走中断 5；`P1ASF` 没开对应通道时给一次日志提示，但仍按引脚电压转换，不假装读到 0。
- 新增 PCA/PWM：`CCON`、`CMOD`、`CCAPM0~2`、`CL` / `CH`、`CCAPnL` / `CCAPnH`、`PCA_PWM0~2`。8 位 PWM 占空比按 `(256 − CCAPnH) / 256`，频率 = PCA 时钟 / 256；`CMOD.CPS` 支持 /12、/2、SYSclk、/4、/6、/8。
- 默认引脚按 STC15F2K60S2 的 CCP 组：`CCP0=P1.1`、`CCP1=P1.0`、`CCP2=P3.7`（注意 P1.0/P1.1 同时也是 ADC0/ADC1）。
- 位别名补 `CR` / `CF` / `CCF0~2` / `ADC_POWER` / `ADC_FLAG` / `ADC_START`。

### 界面

- 板载器件面板新增「STC15 片内」分组，只在当前芯片是 STC15F2K60S2 时展开；切回 89C52 自动收起。
- 片内 ADC 卡：P1.0～P1.7 八路 0～1023 滑杆，相当于板上的八只电位器；重编译、复位不清零。
- PCA/PWM 卡：CCP0/CCP1/CCP2 三行，显示引脚、占空比条和百分比；未输出时显示「—」。
- 切芯弹窗底部新增「先只读试用这颗芯片，不改工程」：用目标芯片全屏打开引脚板，载入当前源码，可直接运行/停止；工程、快照、localStorage 都不写，Esc 或「退出试用」原样回到原工程。
- 「复制源码并新建」前先弹迁移预检：说明源码逐字复制、只换 target；按 `文件:行` 列出目标芯片不支持的寄存器、位名和中断号，可取消或仍然复制；没有冲突时显示「预检通过」。
- 工程菜单新增「工程槽位…」：当前工作区仍是 `free`，槽位是并存的书架副本；可把当前工程命名后存入槽位（最多 8 个）、切换、删除。切换先保存当前工程再载入目标；删除当前槽位只解除归属，工作区不丢；刷新后恢复活动槽位。快照、导入、分享恢复出的工程不带槽位归属，不会误覆盖；磁盘文件夹工程不显示该入口。

### 验证

- `test-chip.js` 从 15 项扩到 33 项：ADRJ 两种分装、POWER 关闭时不转换、ADC 中断 5 连续触发、8 位 PWM 占空比/频率/引脚、CR 停止、89C52 上误用 ADC_CONTR 明确报错。
- `npm test` 全绿：VM 135、STC15 33、编码 30、导出 6、UI 冒烟、诊断 21、持久化 15。
- 新增浏览器验收 `tools/check-adc-pwm-ui.js`（`npm run test:adc-pwm`，12 项）：89C52 下分组收起、切 STC15 后展开、8 路滑杆、P1.2=683 经 ADC 采样后把占空比算成 66.8%，切回 89C52 再收起；截图 `docs/screenshots/stc15-adc-pwm.png`。
- 新增浏览器验收 `tools/check-chip-preview-ui.js`（`npm run test:chip-preview`，27 项）：弹窗入口、试用层芯片名、iframe 指向 STC15、引脚板丝印、运行/停止、Esc 退出、390 窄屏不溢出，以及全程工程 chipId 与快照不变；截图 `docs/screenshots/chip-preview.png`。
- 新增浏览器验收 `tools/check-chip-diff-ui.js`（`npm run test:chip-diff`，24 项）：STC15 工程用 `P1ASF`/`ADC_CONTR` 后复制到 89C52，预检列出两处冲突并定位到 `main.c:3/4`；取消不改工程，确认后新工程是 89C52 且源码保留；反向迁移显示预检通过；截图 `docs/screenshots/chip-diff.png`。
- 新增浏览器验收 `tools/check-slots-ui.js`（`npm run test:slots`，25 项）：89C52 流水灯存槽 A、STC15 ADC 工程存槽 B，来回切换芯片与源码不串；刷新后活动槽恢复；删除非当前槽位不影响工作区；截图 `docs/screenshots/project-slots.png`。
- `npm run lint` 零告警；`python build.py` 重新生成两页。
- 桌面免安装版与安装版已按 1.9.0 打包：`51Lab-1.9.0-win-x64.exe` / `51Lab-Setup-1.9.0-x64.exe`；`app.asar` 内 `index.html` 含槽位与只读试用文案，`sw.js` 为 `c51lab-v37`，`SHA256SUMS.txt` 与 `latest.yml` 已同步。

### 边界

- ADC 转换时间没有按 SPEED1/SPEED0 精确建模，只保证「启动后下一拍完成」，轮询和中断两种写法都能跑。
- PWM 只做 8 位模式；6/7 位模式、捕获、16 位软件定时器、PCA 中断尚未建模。
- 改 `CCAPnH` 立即生效，没有模拟「等本周期溢出再重装」的双缓冲延迟。
- PWM 不驱动 P1 端口电平：程序读 `P1` 不会看到 PWM 波形，占空比只在板载器件卡上显示。
- `CMOD.CPS` 选 T0 溢出或 ECI 外部时钟时，暂按 SYSclk/12 计算并给一次日志提示。

## 1.8.0 — 2026-12-02（第二颗芯片：STC15F2K60S2）

在 1.7.0 的一套 8051 引擎上加入芯片描述表，不做 `stc15.html` 或第二套解释器。默认 STC89C52RC 的行为不变；STC15 只替换核数据。

### 内核与工程

- 新增 `C51.cores`、`C51.coreList`、`C51.defaultChipId`、`C51.resolveCore`；`VM` 第四参数支持 `{ chipId }` 或字符串，旧三参数调用不受影响。
- STC15 内核：`AUXR` / `IE2` / `IP2` / `P4` / `P5` / `T2H` / `T2L`；T0/T1 复位 12T、可用 `AUXR` 切 1T；T2 16 位自动重装，`ET2` 映射 `IE2.2`，中断向量 12。
- 工程保存 `chipId`，旧工程没有时补 `stc89c52rc`；Build target、VM 构造、自动补全、中断向量提示都按当前芯片走。
- `test-chip.js` 覆盖 15 项 STC15 差异，并验证在 89C52 上误用 `IE2` / T2 会明确报错；`test-persistence.js` 覆盖 15 项工程芯片持久化。

### IDE 与板级

- IDE 顶部新增型号下拉：STC89C52RC / STC15F2K60S2；下拉切换先弹确认，不原地改 `project.chipId`。下拉改为自绘深色菜单，不再触发 Windows / WebView 的原生白底 `select` 弹层；隐藏的原生 `select` 只承担状态与测试入口。
- 自绘菜单支持鼠标、方向键、Enter / Space、Esc 与点击外部收起；390px 窄屏下菜单限制在视口内，不被工具栏裁切。
- 切芯流程：先保存当前工程并写入「快照」，再选择“新建空白工程”或“复制源码并新建”；取消不改变任何数据。新建后立即写盘，刷新不会丢。
- 切芯弹窗只保留芯片名、正常字号说明和三个动作；当前/目标各自成一个等宽方框，中间用箭头连接，去掉规格微标注与底部脚注。
- 功能板主控丝印、悬停说明；引脚板详情、芯片丝印、解释器核都跟随型号。引脚板通过 `hw:code` 接收 `chipId`，切芯后 `hw:reset` 作废旧 VM。
- 引脚板 STC15 实测可运行 `IE2` + `interrupt 12` + T2 程序；89C52 工程仍走原核。

### 验证

- `npm test` 全绿：VM 135、STC15 15、编码 30、导出 6、UI 冒烟、诊断 21、持久化 15。
- `npm run test:desktop` 21 项全绿，含引脚板 STC15 IE2/T2 实际运行与丝印同步。
- 浏览器验收：型号下拉两项、自绘菜单深色底与 Esc 收起、切芯弹窗 470px 宽度与取消回退、复制源码保留 `main.c`、快照保留原 89C52、刷新后仍 STC15、引脚板 iframe 同步、切回 89C52 后引脚板跟随、390px 宽下菜单完整落在视口内。
- 新增 `npm run test:chip-ui`（`tools/check-chip-ui.js`），把上述浏览器验收固化成 45 条断言；截图在 `docs/screenshots/chip-ui/`。
- 桌面免安装版和安装版已按 1.8.0 重新打包；检查 `app.asar` 内 `index.html` 已包含新弹窗文案，`SHA256SUMS.txt` 与 `latest.yml` 同步。
- `build.py` 显式按 LF 写出 HTML，修掉 Windows 下构建产物整文件 CRLF 的问题。
- `npm run lint` 零告警；`npm run build` 重新生成 `index.html` / `hardware.html`。

### 边界

- STC15 目前是 L2：ADC、PWM、SPI、UART2、CCP、可编程时钟输出未建模；P4/P5 只做 SFR，不假装 40 脚板引出了排针。
- 切芯弹窗暂未提供“仅查看”只读模式和复制迁移 diff 预览；工程存储仍是单槽 `free`，原工程靠快照保留。
- 导出 C51/SDCC 仍默认按 AT89C52 / STC89C52 路径；STC15 的器件与头文件说明未接。

## 1.7.0 — 2026-12-02（51 完备版：语言、屏幕与无线）

> 版本号说明：1.4.0～1.6.0 曾用于已回退的芯片实验；本版为 51 完备版单独使用 1.7.0，避免覆盖旧标签。

在 `v1.3.13` 的单一 `MCS51_CORE` 上补齐教学里最常缺的三类能力，不引入第二颗芯片。

### C51 语言

- `union`：支持 `union U { ... };`、`union U u;`、`typedef union { ... } U;`。运行时用一段共享字节区，写 `u.i` 后读 `u.c[0]` 能看到同一块内存；支持一维数组成员下标读写。
- 位域：`struct` / `union` 字段可写 `unsigned char flag:1;`，按位宽掩码读写；`int` 位域做符号扩展。
- 函数指针：支持全局 / 局部声明、赋值、`fp()` 间接调用、作为函数参数传递；`compileProject` 的未定义函数检查会跳过局部函数指针名。

### 硬件模型

- **LCD12864（ST7920）**：与 1602 共用 P0 + P2.5～P2.7，`hw.setLcdKind('12864')` 切屏；支持 `0x30/0x38` 基础模式、`0x01` 清屏、`0x02` 回 home、`0x80/0x90/0x88/0x98` 四行地址和 RS=1 字符写入；`hw.lcd64Text()` 返回四行文本。
- **NRF24L01**：按引脚板 P1.0 CE / P1.1 CSN / P1.2 SCK / P1.3 MOSI / P1.4 MISO 做 SPI 从机；支持寄存器读写、TX/RX FIFO、STATUS、FLUSH、R_RX_PAYLOAD，以及同信道虚拟对端回环。默认不插，避免占用矩阵键盘引脚。

### 界面

- IDE 开发板：新增「屏 1602 / 屏 12864」切换，12864 在原生 SVG 板上画四行 16 列字符；新增「无线 开关」，状态存 `c51lab.nrf`。
- 引脚板：LCD 卡片增加 1602/12864 型号下拉与四行字符显示；新增 NRF24L01 卡片，可勾选「装上」并查看 TX/RX 计数和最近收发日志。
- 两处型号/无线开关共用 `c51lab.lcd`、`c51lab.nrf`，刷新后保持。

### 验证

- `test.js` 从 119 条增加到 135 条：union 共享存储、位域截断、函数指针全局/局部/参数、LCD12864 四行、NRF24L01 回环与 STATUS。
- `npm test` 全绿：编码 30 / 导出 6 / VM 135 / UI 36 / 诊断 21 / 持久化 11。
- `npm run lint` 零告警；`npm run build` 生成 `index.html`（709.5 KB）与 `hardware.html`（648.9 KB）。
- 真实浏览器验收：引脚板切 12864 后程序写出 `HI / OK / 12 / 34`；NRF 程序触发 TX 1、RX 1、日志“发 4B → 对端已回环”；IDE 的屏/无线按钮与持久化正常。

### 仍不追求“指令级完美”

- union 暂不做嵌套结构体/联合体字段、复杂初始化和 `sizeof(union)`。
- 位域按字段独立掩码，不模拟编译器真正的内存打包顺序。
- 函数指针暂不支持 `typedef` 函数指针、返回函数指针、成员函数指针。
- LCD12864 只做基础字符模式，不做 GDRAM 图形；NRF 不模拟真实信道、地址匹配、ACK 时序与丢包。

## 1.3.13 — 2026-12-01（两套 51 解释器合并成一套）

改的不是功能，是「以后每加一个器件要不要写两遍」这笔债。到这个版本为止，工程里其实跑着两套互不相干的 51 解释器：IDE 用的 `src/vm.js`（109 个函数），引脚页 `src/hardware.html` 里内嵌的旧分支（465 个函数，同名 63 个）。新特性只落在 `vm.js`，引脚页永远落后一截——`#define`、`struct`、浮点、指针、多文件合并这些它全都没有。

### 合并方式

- `src/vm.js` 成为唯一引擎，仍是 UMD，`window.C51` 的接口一个字没改，所以 IDE 和引脚页都不用改调用方式。
- `src/hardware.html` 第 1766～2988 行那块 `<script>`（整套 UMD 引擎）整块删掉，换成 `<script>/*__VM__*/</script>` 占位；页面从 584.6 KB 降到 536.1 KB。
- `build.py` 构建 hardware.html 时把占位换成 `src/vm.js` 全文，产物 627.0 KB（原来 596.7 KB——多出来的 30 KB 就是引脚页白得的那套完整语法）。
- 引脚页原来就写着 `if (!window.C51) 报「C51 引擎未加载」`，一直是按「引擎从外面来」设计的，所以替换的接缝是现成的，不用改页面逻辑。

### 合并时补的四处断点

- **`hw.service(vm)`**：旧页面引擎在每次 tick 里直接调 `ds18Tick` / `irTick`，`vm.js` 调的是 `hw.service(this)`。给引脚页的 `makeHw()` 补上这个入口，DS18B20（9/9）和红外（12/12）立刻恢复。
- **`serialBaud()`**：串口卡要按 SCON 工作方式、PCON.SMOD、TH1 重装值算波特率，`vm.js` 没有这个方法。把旧引擎那份移植过来（算不出时给 9600 兜底），UART 11/11。
- **`<<=` / `>>=`**：`vm.js` 的分词器也犯着同一个老毛病——只比前两个字符，三字符运算符永远匹配不上。补进 `OPS2` 并按候选串自身长度比较，`ASSIGN_OPS` 同步两项。
- **定时器起点**：`writeTimerByte` 写 TL0 时要带上刚写进 TH0 的高字节，不能拿「当前实时计数」的高位去凑，否则 100 µs 定时器会 65 ms 才中断一次。

### 顺带修掉的两个时序缺陷（桌面壳回归暴露）

- **模式 2 自动重装的余数越滚越大**：溢出后把 `t0` 贴到「当前时刻减去多出来的计数」，模式 2 的初值又是重装值，两者叠在一起余数越积越多，100 µs 定时器一路退化到 1 ms 才进一次中断（实测 45 ms 只翻转 44 次）。改成一次只消化一个周期：`t0 += (计满值 - 初值) / 1000`。
- **一次服务只补一次中断**：`Delay()` 按 1 ms 切片，100 µs 的定时器在该毫秒里欠了 10 次中断，原来只补一次，波形变成 1 kHz。`serviceTimers` 改成循环补跑（上限 64 次，避免长时间不跑后一次补几千次卡住页面），补跑时同样按周期推进起点。
- 修完实测：45 ms 内 442 次翻转（5 kHz 方波），周期 200 µs，占空比 50%。

### 验证

- 九组外设用例全绿：定时器 11、DS18B20 9、红外+点阵 12、串口 11、DS1302+XPT 13、瞬态 21、瞬态 UI 14、HEX 全通过、MNA 24。
- `npm test`：编码 30、导出 6、解释器 119、编辑器 36、诊断 21、持久化 11，零失败。
- `npm run test:desktop`：20 项全过（含 50 Hz 方波、5 kHz 定时器、MNA 节点电压、HEX 单步）。
- eslint 0，引脚页截图复核：DS1302 09:00:01、DS18B20 25.0 ℃、XPT 读数 2539/1392，外设卡换行正常。

### 遗留

- `src/hw.js`（IDE 侧栏的电位器／热敏／光敏／DS1302 走时）与引脚页的 `makeHw()` 仍是两套器件模型。这次合并的是**引擎**，器件层没动——两者角色不同（一个是被动读 ADC，一个是引脚级时序），强行合并反而会串味。

## 1.3.12 — 2026-12-01（红外、DS1302 时钟、XPT2046 触摸、点阵自动识别）

补的是「外设画在板上、程序却驱动不了」这条线里最后两块空白：先是红外，然后是 DS1302 与 XPT2046。顺带把点阵的入口从一个只能认例程变量名的正则，换成运行时自己判断。

### 红外接收头 NEC 模型

- 引脚页第四张外设卡「红外接收」：下拉选六个键（电源 / 音量+ / 音量- / 静音 / 上一曲 / 下一曲），点「发送」就在 P3.2 上出一帧真实 NEC 时序，卡片同时显示最近一帧的 32 位码。
- 时序按标准 NEC：9 ms 低引导 + 4.5 ms 高间隔 + 32 位（地址 8、地址反 8、命令 8、命令反 8，均低位先发），每位 0.56 ms 低 + 0.56/1.69 ms 高，收尾 0.56 ms 低 + 0.3 ms 高，整帧约 67.5 ms。
- 电平用「线与」的方式叠加在 `readPort` 上，不写 SFR —— 程序写 `P3 = 0xFF` 之后照样读得到红外拉低。空闲时输出高，K3（同脚 P3.2）照常能用，不需要额外的开关。
- 红外发码期间把 VM 的让步粒度从「每 200 条 1 ms」切到「每 20 条 0.1 ms」。这是必须的：NEC 一位只有 0.56 ms，按 1 ms 让步会把整个低电平整段跳过。实测程序用 `while (IR); n++; while (!IR);` 数下降沿，一帧正好数到 34 个（引导 1 + 32 位 + 收尾 1）。
- 逻辑分析仪补喂红外跳变（红外不走 SFR，原来分析仪上是空的），并在发帧后把窗口对准这一帧，否则程序空转一秒就把 68 ms 的波形甩出 200 ms 窗口。分析仪窗口新增 100 ms 档，正好装下一整帧。

### 点阵改为运行时识别

- 原来靠 `/Pic\s*\[/` 猜代码里有没有点阵数组，变量名不叫 `Pic` 就不亮。改成运行时探测：先写过 P0、再动过 P3 高三位，就自动进点阵解释，P3.5～P3.7 当行选、P0 当列数据。
- 数码管程序只写 P0 + P2 位选、串口程序只碰 P3.0/P3.1，都不会误触发。装载新代码时清掉标志重新判断。

### 芯片内核描述（为多芯片铺路）

这一步不是加功能，是把「STM32 要来了，从哪改」这件事提前想清楚：

- 新增 `MCS51_CORE` 描述对象，集中回答「这台机器是什么」：芯片名、主频、机器周期、端口列表、14 个 SFR 名、位别名表、两个定时器的段位／高低字节名／溢出标志／使能位／中断向量、两个外部中断的引脚与标志位、串口向量号。挂在 `window.MCS51_CORE` 上。
- `SFR_NAMES`、`BIT_ALIAS` 两张表从 CORE 派生，`TIMER_BYTE` 也由定时器定义生成，不再手写。
- `VM` 构造函数改为按 CORE 初始化：端口表、定时器状态、外部中断的电平记忆。
- 散落的 6 处 `nm === 'T0' ? 'TH0' : 'TH1'` 全部改成查表；`serviceTimers` 的定时器清单、`serviceExternals` 的中断定义、串口向量号也都从 CORE 读。
- 结果：换芯片时只需要改这一块 + 重写 `serviceTimers` / `serviceExternals` / `serviceSerial` 三个函数体，IDE、画布、时序图、逻辑分析仪、面包板都不用动。**没有引入多态，没有基类**——只有一种实现时抽抽象必抽错，先把数据收拢。

顺手修了逻辑分析仪的频率读数：原来只看窗口内最后两个上升沿，忙等让步偶尔多插的零点几毫秒会原样算进周期，50 Hz 方波读成 47.62 Hz。改成扫全部事件取最近 24 个上升沿求平均，并且几十赫兹这一档显示整数。

### DS1302 实时时钟

- 引脚 P3.4 = CE、P3.5 = SCLK、P3.6 = I/O，三线同步串行，和真芯片一样：CE 拉高开始一次传输，SCLK 上升沿主机写一位、下降沿芯片吐一位，字节内低位先发。
- 寄存器 0～6 是秒 / 分 / 时 / 日 / 月 / 星期 / 年，全是 BCD；`0x81` 这样读秒、`0x8D` 读年，突发模式（`0xBE`/`0xBF`）一次读完 7 个寄存器。
- 走时按虚拟时间算：从基准时刻起，`vtime` 每走 1000 ms 就是一秒，程序暂停时钟也跟着停。写寄存器是以当前时刻为基准改字段，再把基准钉回现在。
- 引脚页第五张卡「DS1302 时钟」显示实时读数和一个「对时」按钮，一键把芯片时间对齐本机时钟。
- 注意一个真芯片也有的坑：第一位是在命令字节最后一个下降沿就出来的，所以读数必须先采样再打时钟（`v >>= 1; if (IO) v |= 0x80; SCLK = 1; SCLK = 0;`）。先打时钟再采样会整体丢一位，读出来是 `0x01 → 0x80`。

### XPT2046 触摸屏

- 引脚 P1.4 = CS、P1.5 = DCLK、P1.6 = DIN、P1.7 = DOUT，标准 SPI 时序：CS 低有效，命令高位先发，通道 12 位结果高位先出。
- 通道按真芯片编码解析：`0xD0` 读 X、`0x90` 读 Y、`0xB0` 读 Z1（压力），通道日志记最近几条命令和结果。
- 默认**不装**：P1.4～P1.7 同时是矩阵键盘的行线，键盘扫描的电平会被当成 SPI 命令，真板子上这两个模块也不会同时插。要用就在卡片里勾「接入」，勾上时提示矩阵键盘暂时不可用。
- 两个滑块调触点坐标，卡片实时显示 X / Y 的原始值（0～4095）。

### 解释器补齐复合赋值

`>>=` 和 `<<=` 原来编译不过。根因不在运算符表——表里加了也没用，而是分词器只比较前 2 个字符（`src.substr(i, 2) === OPS2[k]`），三字符运算符永远匹配不上，`v >>= 1` 被拆成 `>>` 和 `=` 两个 token，然后在语法分析阶段报「读到了不该出现在这里的 =」。改成按候选运算符自身长度比较，并且让三字符的排在表头。这是 51 程序里最常见的写法之一，之前一直没有覆盖。

### 顺手修的

- 风扇悬停提示原来写死「IN1 接 P3.4、IN2 接 P3.5、ENA 接 P3.6」，这组脚现在归 DS1302 了。改成读实际默认值（P3.0、P3.1），并提醒别和串口、DS1302 抢脚。

### 验收

- 新增 12 项红外与点阵断言：接收头就绪、发帧进入发送态、引导码起点为低、事件表 68 条、发完回高、32 位码 `0x00FF18E7`、程序数到 34 个下降沿、点阵自动进入解释模式、8 行数据完整。
- 新增 13 项 DS1302 与 XPT2046 断言：默认时间 09:00 且年 / 月为 BCD、走时秒在变、真程序三线读回的秒与年同芯片一致、触摸默认未装、装上后 X 读到 1024、Y 读到 3071、通道日志记到两条命令。另外用十段最小程序核了 `sbit`、形参函数、`>>=`、`<<=`、`|=`、局部初始化、多声明这些语法都能编译。
- 原有 346 项全部通过（编码 30 / 导出 6 / 解释器 119 / 编辑器 36 / 诊断 21 / 持久化 11 / 桌面壳 20 / 定时器 11 / DS18B20 9 / UART 11 / 瞬态 21 / 瞬态 UI 14 / HEX 13 / MNA 24）。

## 1.3.11 — 2026-12-01（瞬态仿真、仪器增强、指令与外设覆盖）

这一版补的是上次说"再往上就得换量级"里的前三项，SPICE/PCB 那四块仍然没动。

### 瞬态仿真（面包板）

- `Circuit.solveCircuit` 新增 `isource` 类型，电流源可以和电阻、电池混在同一个网表里解。
- `banMna(opts)` 接受 `opts.tran = { dt, vC, iL }`：电容换成后向欧拉伴随模型（并联 `C/dt` 电导 + 历史电流源），电感换成 DCR 串理想电感的伴随模型，解完把各元件电压电流回写 `jieguo.tran`。
- 面包板页新增「瞬态仿真」抽屉：开始 / 暂停 / 单步 / 复位 / 导出 CSV，横轴按秒级自适应刻度。
- 实测 RC 充电 9 V + 220 Ω + 47 µF：τ = 10.340 ms，v_C(τ) = 5.681 V，i(0) = 40.30 mA；RL 9 V + 220 Ω + 10 mH：τ = 45.45 µs，i_L(6τ) = 40.77 mA。

### 示波器与逻辑分析仪增强

- 瞬态示波器加 A / B 双游标：A 绿、B 粉，左下角直接读 `Δt`（同时给 τ 的倍数）和各通道的 `ΔU`。
- 图例可点：点一下隐藏该通道（曲线转虚线 + 降透明度），再点恢复。
- 点波形在 A → B → 清 之间循环，`tranReset` 一并清空游标与隐藏状态。
- 逻辑分析仪补 `__laRise(port, bit)`：全量扫描事件表返回所有上升沿时刻，不受 200 ms 窗口限制，用来做周期误差表。

### 指令与外设覆盖

- 反汇编补 `disasmBu`：覆盖 Rn 组（0x08–0xF8 高位掩码）、@Ri 组（0x06/0x16/…/0xF6 偶位掩码）、AJMP/ACALL、双 direct、位操作、0x44/0x54/0x64/0x94。扫完 256 个 opcode，只剩 `0xA5`（官方保留位）显示 `DB`，其余 255 条全有助记符。
- 执行层同样只剩 `0xA5` 走 default，即 8051 全部 255 条有效指令都已实现；真遇到保留位会在反汇编列表上方提示「未实现的指令 0xXX，已按 NOP 跳过」，不再静默。
- UART 补波特率时序：`serialBaud()` 按 SM0/SM1 + TH1 + SMOD 算（模式 0 = f/12，模式 2 = (f/64)×SMOD，模式 1/3 = f/(12×(256−TH1))×(SMOD/32)），发送时记住 `txEnd`，`serviceUart()` 到点才置 TI，忙等 `while(!TI)` 才有真实的时间感。
- 新增 DS18B20 单总线从机模型：64 位 ROM 码、9 字节暂存器、CRC8（多项式 0x8C）、复位/写位/读位时序。引脚页第三张外设卡可以直接调温度。VM 的 `Delay` 只有毫秒精度，所以脉宽判定按 `vtime` 毫秒增量加状态位区分「复位」与「写 0」，程序真实读回 0x90/0x01 = 25.0 ℃。

### 定时器重装的真 bug

做时间基准正式误差表时，100 µs 组实测周期 2000 µs。查下去不是逻辑分析仪的问题：

`TH0`、`TL0` 在 C 里是两条语句分写的。原来写 `TL0` 时，高字节取的是「实时计数值的高位」而不是刚写进 `TH0` 的那个字节，于是中断里 `TH0=0xFF; TL0=0x9C` 实际装成了 `0x019C`，距满量程 65124 µs —— 100 µs 定时器 65 ms 才中断一次。1 ms / 10 ms 组因为重装值的高字节和实时计数高位恰好同段，没有暴露。

修法：中断里重装时改为把 SFR 两字节拼起来算初值，起点落在「本次中断真正该发生的时刻」；溢出时刻再吸附到整微秒，消掉浮点累加漂移。

误差表三组全零：

| 半周期 | 中断次数 | 上升沿 | 理论周期 | 实测 | 误差 |
| --- | --- | --- | --- | --- | --- |
| 100 µs | 50 | 25 | 200 µs | 200 µs | 0 |
| 1 ms | 50 | 25 | 2000 µs | 2000 µs | 0 |
| 10 ms | 50 | 25 | 20000 µs | 20000 µs | 0 |

### 元件库与移动端（同批）

- 面包板实物元件 10 → 20 类：稳压管、光敏电阻、热敏电阻（NTC）、5 号电池、电位器、蜂鸣器、电机、NPN/PNP 三极管、电容等，右栏补十类参数控件。
- `banMna` 补稳压管反向钳位 −Vz、电容直流开路、NTC 随温度改阻值、5 号电池 1.5 V。
- 修 NPN 三脚被列距吸附成同孔短路的 bug（三脚间距改为 ±40）。
- 390 / 360 宽移动端六个页签均无横向溢出。

### 验证

- `npm run lint`：0 报错。
- `npm test`：编码 30 + 导出 6 + 核心 119 + 界面 36 + 诊断 21 + 持久化 11 = 223 全过。
- `npm run test:desktop`：桌面壳 20 项全过（含 100 µs → 5 kHz、HEX 指令级单步、MNA、词库）。
- 浏览器验收：瞬态 21 + 双游标 14 + 串口 11 + DS18B20 9 + HEX 13 + MNA 24 + 时间基准 11 = 103 项全过。

## 1.3.10 — 2026-11-30（面包板实物元件可删除）

有人在面包板页放了好几个元件，却发现删不掉。查下来是两个问题叠在一起：右栏「实物元件参数」面板当初漏做了删除按钮（原理图元件、面包板、杜邦线的详情页都有），界面上等于没有入口；而 Delete 快捷键只在焦点完全不在输入控件时才生效，滑杆拿到焦点、或中文输入法把按键报成 `Process`，都会让按键被吞掉。

### 面包板

- 「实物元件参数」面板底部新增「删除这个元件」按钮，与原理图元件面板同一套危险样式，并在下方注明「也可以按 Delete / Backspace 删除，R 旋转 90°」。
- 左栏「实物元件」分组补一行操作提示：点一下放到画布、选中后怎么删、R 旋转。
- `isTypingTarget` 收窄为只认真正能打字的控件（文本框类、`textarea`、`select`、`contenteditable`）——滑杆、按钮、复选框获得焦点时 Delete / R 照常生效。
- Delete / Backspace 与 R 增加 `e.code` 兜底（`Delete`、`Backspace`、`KeyR`），输入法把按键报成 `Process` 时也能删；R 加了修饰键判断，Ctrl+R 不会误触发。

### 验证

- `npm run lint`：0 报错；`npm test`：编码 30 + 导出 6 + 核心 119 + 界面 36 + 诊断 21 + 持久化 11 = 223 全过。
- `npm run test:desktop`：新增「面包板实物元件可用面板按钮删除」「滑杆获得焦点时 Delete 仍能删除实物元件」两项，共 16 项全过。
- 网页版与桌面版共用同一份 `hardware.html`，两端同步生效。

## 1.3.9 — 2026-11-30（亮暗开关重做 + 文案中性化）

这一版把「亮暗调节」重新做了一遍：桌面版找回了入口、换成了太阳/月亮分段开关，并把它的底色和描边收进统一的设计变量里；顺带清掉了浅色主题残留的一条黑色大投影，也把界面文案里的厂商名换成了中性说法。

### 亮暗开关

- 桌面版原来把整块页头 `display:none`，主题按钮跟着被隐藏，也没有菜单入口——现在同一个按钮搬到标题栏右侧、状态胶囊左边，网页版位置不变。
- 控件重做为 46×24（桌面 44×23）的胶囊滑轨：奶白/淡灰轨道、1px 发丝描边、白色圆滑块，滑块内是圆太阳与实心月牙，切换时滑块左右移动、`aria-pressed` 与悬停文案同步。
- 底色改用 `rgba(var(--fg-rgb), .045)`、描边改用 `var(--line)`，与「空白工程」状态胶囊同源，深色浅色都不再各调一套颜色。
- 桌面启动不再强制深色：去掉 `ios` 类但保留用户上次保存的亮暗，并补齐桌面浅色皮肤（标题栏、菜单、状态胶囊、窗口按钮）。
- `test-ui.js` 的 DOM mock 没有 `documentElement`，主题同步函数加了判空，避免启动即崩。

### 浅色主题

- 导航胶囊的 `0 20px 50px rgba(0,0,0,.3)` 是给深色底用的，浅色下会在白色编辑器卡片顶上渗出一条灰带——浅色改为 `0 6px 16px rgba(16,24,40,.07)` + `0 1px 2px`。
- 网页版 `html.ios` 对悬停取景框的覆盖（纯白 2px + 双层黑投影）删除，网页与桌面统一为暖白 2px + 5px 圆角、无阴影。

### 文案中性化

- 界面与导出说明里的「Keil / uVision」改为「C51 工程（.uvproj）」「兼容该格式的 51 集成开发环境」，日志、对话框、按钮悬停说明同步。
- 导出 ZIP 名称 `<工程名>-C51.zip`，包内说明改为 `README-导入C51工程.md`；`.uvproj` 扩展名与默认器件 `AT89C52` 保留（否则对方软件无法打开）。
- 页面描述、README 同步调整，并在 README 增加商标与关联说明：与 Arm、Keil、STC、Microchip、沁恒等无隶属或合作关系，型号与格式名称仅用于说明兼容性。

### 验证

- `npm run lint`：0 报错；`npm test`：编码 30 + 导出 6 + 核心 119 + 界面 36 + 诊断 21 + 持久化 11 = 223 全过。
- `npm run test:desktop`：14 项全过（含 960 宽无横向溢出、版本号一致）。

## 1.3.8 — 2026-11-30（运行控制按钮：图标 + 名称）

工具栏那 5 个调试按钮一直不好认：一圈细箭头挤在 31px 的方块里，进入和越过几乎分不出来。这一版把它们改成「图标在上、两字名称在下」的分段按钮，作用直接写在按钮上。

### 运行控制

- 5 个按钮统一为深色半透明分组胶囊（与「更新代码」同一层级），图标 15px + 名称 11px，按钮 33×32。
- 图标换成调试器通用的「箭头 + 代码行」语法：进入是向下落到代码行、越过是拐个弯跨过去再落到代码行、跳出是从代码行向上退出；暂停和复位保持双竖线、环形箭头。
- 去掉此前被判定有歧义的符号：回车 ↵、双箭头竖线 ⏭、弹出三角 ⏏。
- 悬停提亮当前段、文字同步变亮；按下用主色软底；未运行时「暂停」自动变暗。浅色主题沿用同一套规则。
- 名称用 `aria-hidden` 包住，读屏仍读按钮自身的 `aria-label`；按钮 id 与 F10 / F11 快捷键映射未变。

### 验证

- `npm run lint`：0 报错；`npm test`：编码 30 + 导出 6 + 核心 119 + 界面 36 + 诊断 21 + 持久化 11 = 223 全过。
- `npm run test:desktop`：14 项全过，含 960 宽标题栏与页面无横向溢出。
- 真实窗口实拍三态（运行中 / 悬停「越过」/ 浅色主题），并放大 4× 核对线宽与对齐。
- 版本号 1.3.7 → 1.3.8；Service Worker 缓存 `c51lab-v28` → `c51lab-v29`。

## 1.3.7 — 2026-11-30（桌面版「帮助 → 检查更新」）

桌面版一直没有更新通道：装的是旧包，新版本的修复就到不了用户手上。这一版补一个能自己查版本的入口——只查、只跳转，不下载也不自动安装。

### 检查更新

- 标题栏「菜单 → 帮助」新增「检查更新…」；点开就自动检查一次，弹窗里并排显示**当前版本**和**最新版本**。
- 主进程新增 `c51-check-update`：先读 GitHub `releases/latest`（tag、页面地址、首行更新说明），9 秒超时；失败自动退到 jsDelivr 上 `package.json` 的版本号；两条都失败就返回明确错误，不编造版本号。
- 版本比较按数字段逐位比，`1.3.10 > 1.3.9` 不会被当成字符串比较。
- 弹窗 `#dlg-upd`：有新版时「最新版本」标蓝、按钮变「去下载新版本」并打开 Release 页（走 `shell.openExternal`，不在应用内加载网页）；已是最新标绿；检查失败标琥珀并保留「打开 Release 页」；「重新检查」可重复触发，检查中禁止连点。
- `Esc`、点遮罩、「关闭」都能退出，关闭后焦点回到原处；窗口 960 宽也不溢出。

### 验证

- `npm run lint`：0 报错；`npm test`：编码 30 + 导出 6 + 核心 119 + 界面 36 + 诊断 21 + 持久化 11 = 223 全过。
- `npm run test:desktop`：14 项全过，其中新增 4 项——帮助菜单含「检查更新」、弹窗显示当前版本、检查落到明确状态、弹窗可关闭。
- 真实安装版复测（1440×900 / DPR 1.25）：弹窗 430×约 240 CSS px；`当前版本 v1.3.7`、`最新版本 v1.3.6`，因为本地包比线上 Release 新，判定「已是最新版本」。
- 三种状态都实拍过：已是最新（绿）、发现新版本（蓝 + 去下载）、连不上服务器（琥珀 + 打开 Release 页）。
- 打包：`dist/51Lab-1.3.7-win-x64.exe` 110,806,325 B，SHA-256 `da8b2c627b779264c03b3b9277c45a05fd43050de6213a9c6e1ddb94dd1dc3f9`；`dist/51Lab-Setup-1.3.7-x64.exe` 121,779,121 B，SHA-256 `64cd5949d8c0fae819fcb79841a5b9b66dbd8b894da254fc9d3856cf42482698`。
- 拆包核对 `dist/win-unpacked/resources/app.asar`：`index.html` 691,132 B（含 `dlg-upd` 与「检查更新…」）、`hardware.html` 464,067 B、`package.json` 1.3.7、`sw.js` `c51lab-v28`，`c51-check-update` / `cleanReleaseNote` / `checkUpdate` 均在。
- 版本号 1.3.6 → 1.3.7；Service Worker 缓存 `c51lab-v27` → `c51lab-v28`。

## 1.3.6 — 2026-11-30（电路实验台文字可读性 · 桌面一级导航对齐）

这一版只处理两个界面问题：电路实验台在网页和桌面里的小字发虚、发挤；桌面一级导航「IDE / 开发板 / 电路实验台」的滑块与文字对不齐。

### 电路实验台文字

- `src/hardware.html` 末尾新增「可读性 2.0」覆盖层：正文回到 14px / 1.6，面板标题 14px，左栏说明和右栏读数抬到 11.5–13px，不再把 9–10.5px 的仪表标签当正文用。
- 界面字体改为中文优先的 `Microsoft YaHei UI → Microsoft YaHei → PingFang SC → Noto Sans SC → Segoe UI`，不再让中文落 Noto Sans SC、英文落 Segoe UI 两套字形混排；Windows 上中文和数字同一套字形。
- 去掉 `html.ios body` 的负字距和面板标题字距，中文不再被压扁。
- 预置电路标题、说明、参数行、实时读数、画布底栏、计算器说明、自测题干和选项分别抬到可读字号；画布丝印、SVG 元件编号和波形刻度保持原来的技术字体与字号，不改电路图本身。
- 同一份 `src/hardware.html` 同时覆盖网页版和桌面 iframe，不维护两套文字样式。

### 桌面一级导航

- 旧结构把「▾」作为按钮外的独立 18.8×22 按钮，滑块只包住文字；`IDE` 的内边距是 `6px 3px 6px 18px`，文字在滑块里天然偏右，箭头看起来像独立的小撇号。
- 箭头收进页签自己的右侧内边距：`.nav-split .nav-item` 左右统一 16px，`.nav-caret` 绝对定位在右侧 16px 内，滑块覆盖整枚页签。
- 箭头改为纯 CSS 线框（4px 边框旋转 45°），不再依赖字体里的 `▾` 字形；展开时旋转 180°，选中态跟随文字反色。
- 实测 1440 宽三种选中态：`IDE`、`开发板`、`电路实验台` 的文字中心与滑块中心偏差均为 0.00px；960 / 1482 宽无横向溢出。

### 验证

- `npm run lint`：0 错误。
- `npm test`：编码 30 + 导出 6 + 核心 119 + 界面 36 + 诊断 21 + 持久化 11 = 223 全过。
- `npm run test:desktop`：10 项全过，含 960 宽标题栏与菜单无横向溢出。
- 网页版浅色 / 深色 1366 宽、390 宽巡检：无横向溢出；桌面 1440×900 与 960×800 真实 Electron 窗口复测。
- 构建：`index.html` 684,158 B（668.1 KB），`hardware.html` 464,067 B（453.2 KB）。
- 本地桌面包：`dist/51Lab-1.3.6-win-x64.exe` 110,802,801 B，SHA-256 `367e1c7bafa88dcaca0f252896749ca26d0b30902d7e9620eba1db9d65aec5ba`；`dist/51Lab-Setup-1.3.6-x64.exe` 121,776,886 B，SHA-256 `877d35a8322014031e5823866d08d8eed39f13dcfceefee45ee193e109d9dfd7`。
- 拆包核对 `dist/win-unpacked/resources/app.asar`：`package.json` 版本 1.3.6，`sw.js` 缓存 `c51lab-v27`，`index.html` 684,158 B，`hardware.html` 464,067 B，`C51DesktopMenu` / `C51ToolchainExport` 均在。
- `dist/latest.yml` 指向 1.3.6，安装版 SHA-512 与打包产物实测一致；`dist/SHA256SUMS.txt` 已同步为上述两个 SHA-256。
- 版本号 1.3.5 → 1.3.6；Service Worker 缓存 `c51lab-v26` → `c51lab-v27`。
- 本次只做本地构建与验收，尚未上传 GitHub。

## 1.3.5 — 2026-11-30（桌面单行标题栏 · Keil / SDCC 工程导出）

这一版把桌面顶部导航收成软件式单行标题栏，并把「写代码 → 带走工程」的最后一段补上：可以导出 Keil C51 / SDCC 工程；仍然不做假烧录。

### 桌面标题栏

- 去掉原来的标题栏 + 独立菜单栏两层结构，合并为单行：品牌 / 「菜单」按钮 / 工程路径 / 状态胶囊 / 窗口按钮。
- 菜单改成「菜单 → 文件 / 编辑 / 视图 / 运行 / 帮助 → 具体命令」两级点击式下拉；支持「返回」、`Esc`、点击外部关闭，关闭后焦点回到菜单按钮。
- 菜单代码从 `src/app.js` 拆到 `src/desktop-menu.js`，`app.js` 只传宿主依赖，菜单不再和 IDE 状态机长在一起。
- 新增 `test-desktop.js`：在真实 Electron 窗口里验证菜单入口、五个根菜单、文件子菜单返回、`Esc` 焦点恢复、点击外部关闭、960 宽无横向溢出和「视图 → 开发板」切页，共 10 项。
- 1440 与 960 宽标题栏、菜单均无横向溢出。

### 工程导出

- 新增 `src/toolchain-export.js`：用纯函数生成 Keil C51 `.uvproj`（按工程分组、相对路径、AT89C52 / 8 KB Flash / 12 MHz、Create HEX）和 SDCC `Makefile`。
- 来源菜单和桌面「文件」菜单新增「导出 Keil C51 工程」「导出 SDCC 工程（实验性）」。
- Keil 包带 `README-导入Keil.md`，说明 STC89C52RC 改器件、STC-ISP 冷启动下载、`STARTUP.A51` 缺失时怎么补；SDCC 包带 `REGX52.H` / `reg52.h` 兼容头、Makefile 和 Keil 语法差异说明。
- 两个包都明确不包含烧录器；没有真板时仍不声称软件内可烧录。
- 新增 `test-export.js` 6 组结构回归；生成的 `.uvproj` 已通过 XML 解析。

### 发布与维护

- 版本号 1.3.4 → 1.3.5；Service Worker 缓存 `c51lab-v25` → `c51lab-v26`。
- README 桌面下载区、构建命令和截图同步 1.3.5；桌面截图改用真实 Electron 窗口重拍，新增菜单展开图。
- 新增 `tools/shots-desktop.js`、`tools/desktop-harness.js`；新增 `npm run test:desktop`、`npm run shots:desktop`。
- 根目录一次性验收脚本归档到 `_audit/`，`_audit/` 与审计截图目录加入 `.gitignore`。

### 验证

- `npm run lint`：0 错误。
- `npm test`：编码 30 + 导出 6 + 核心 119 + 界面 36 + 诊断 21 + 持久化 11 全过。
- `npm run test:desktop`：10 项全过。
- 构建：`index.html` 666.2 KB（682,177 B），`hardware.html` 449.1 KB。
- 本地桌面包：`dist/51Lab-1.3.5-win-x64.exe` 110,802,504 B，SHA-256 `fa8bdc35de3db1ff17bdefc0cdd161a90c4ca6286ba892fd22b387d53ef98e66`；`dist/51Lab-Setup-1.3.5-x64.exe` 121,776,044 B，SHA-256 `718c12d01ee000207a328be6f02c5381fe660e7fd5465d76bd7e4614417cc0ce`。
- 拆包核对 `app.asar`：`package.json` 版本 1.3.5，`sw.js` 缓存 `c51lab-v26`，`index.html` 682,177 B，单行标题栏、`C51DesktopMenu` 和 `C51ToolchainExport` 均在。
- `dist/latest.yml` 指向 1.3.5，安装版 SHA-512 与打包产物实测一致。
- 真实启动打包后的 `51实验台.exe`：应用版本 1.3.5、Electron 45.5.0，五个根菜单和文件菜单里的两个工程导出入口都在，1442 宽无横向溢出。
- 本次只做本地构建与验收，尚未上传 GitHub。

## 1.3.4 — 2026-11-29（直流电机 · AT24C02 掉电保存）

针对「大棚管理」单片机考核补上两个缺的硬件模型，默认引脚按虚拟板常用接法给，面板里可以改。

- 新增直流电机/风扇模型 `hw.motor`：支持 L298N 接法（IN1/IN2 定方向 + ENA PWM）和两脚 PWM 接法（IN1 正转、IN2 反转）；按 40 ms 滚动窗口统计占空比，输出 `speed`（-1～1）、`dir`（1/-1/0），常高按 100%、常低按 0% 处理。默认 IN1=P3.0、IN2=P3.1、ENA 不接，避开 DS1302 和 XPT2046 的引脚。
- 开发板右下角新增风扇矢量图：运行时按 `hw.motor.speed` 旋转叶片并显示「正转/反转 xx%」，停止时显示「停」。
- 新增 AT24C02 模型 `hw.eeprom`：完整 I2C 从机时序（START/STOP、地址 1010xxx、ACK、字节写、8 字节页内回卷、当前地址读、随机读、连续读、主机 ACK/NACK），SDA 按开漏处理。默认 SCL=P3.2、SDA=P3.3。
- EEPROM 数据放在 `createHardware()` 外，复位、重新编译都不丢；页面用 `localStorage` 持久化，刷新/重开浏览器后还在。面板显示已用字节数和写入次数，带「清空」按钮。
- 开发板「板载器件」新增「风扇 / 直流电机」和「AT24C02 掉电保存」两张卡：三/两个引脚下拉（P1.0～P1.7、P3.0～P3.7、不接），选择存 `c51lab.extpins.v1`，EEPROM 存 `c51lab.eeprom.v1`。
- 「板载器件」面板改版：八张卡按「时钟与采集 / 执行与存储 / 扩展模块」分组；标题 12px、说明 10px，状态统一成 pill（停止/空闲为灰态），DS1302 时间改成整行大号等宽读数，备用电池换成 iOS 式开关，EEPROM 和 LM358 补 4px 进度条，滑杆与引脚下拉重新画了轨道、滑块和 chevron；红外四键做成 2×2 实体按钮。
- 侧栏桌面宽度改为 `clamp(300px, 22vw, 344px)`，窄屏（≤1080）板载器件排三列、≤860 两列、≤680 单列，不再拖成一条长龙；所有白色叠色改成 `--fg-rgb`，浅色主题下读数、滑杆、进度条、按钮都可见。
- 字体统一：中文优先 `Noto Sans SC`，回退 `PingFang SC / HarmonyOS Sans SC / Microsoft YaHei UI / Microsoft YaHei`；英文用 Segoe UI，技术数值继续用 Cascadia Mono，等宽控件里的中文不再掉到宋体。
- 小字再放大：组标题、引脚、meta、说明提到 11px，副标签 10.5px，按钮 11.5px，DS1302 读数 14px；深色主题文字亮度提到 72%～78%，浅色主题墨色同步加深，浅色蓝色小标签和空闲 pill 单独加深，不再发灰。
- 讲义页字体收口：目录标题 13px、编号 10.5px、章节标签 11.5px，正文与要点 13px；目录灰字从 62% 提到 72%，编号/章节从 36% 提到 64%，正文 78%，自测题 70%，不再靠浅灰区分层级。
- 电路实验台（`hardware.html`）字体收口：中文优先 `Noto Sans SC`，英文 Segoe UI，数值/代码 Cascadia Mono；`--muted` 提到 74%、`--faint` 提到 58%（浅色 74% / 56%），元件库、参数面板、画布底栏、面包板、参数计算器、自测练习、引脚表的小字统一放大到 10～12.5px。
- 电路画布和 SVG 里的丝印、元件编号、引脚名仍使用等宽技术字体，不按 UI 字号放大；开发板页和 IDE 页未改。
- `test.js` 新增第 54 节电机 4 条、第 55 节 AT24C02 3 条断言，核心断言从 112 条增到 119 条。
- 版本号 1.3.3 → 1.3.4；Service Worker 缓存先升到 `c51lab-v21`（电机 / EEPROM），面板改版升到 `c51lab-v22`，字体优化升到 `c51lab-v23`，小字可读性调整升到 `c51lab-v24`，讲义 / 电路页统一升到 `c51lab-v25`。

### 本地桌面包

- 已生成 `dist/51Lab-1.3.4-win-x64.exe` 和 `dist/51Lab-Setup-1.3.4-x64.exe`，`dist/latest.yml` 指向 1.3.4，`dist/SHA256SUMS.txt` 已同步为这两个包的 SHA-256。
- 拆包核对 `dist/win-unpacked/resources/app.asar`：`package.json` 版本 1.3.4，`index.html` 642.2 KB、`hardware.html` 449.1 KB，`c51-read-bytes` / `c51-write-bytes` 和 `preload` 的 `readBytes` / `writeBytes` 均存在。
- Electron 启动验收：应用版本 1.3.4、Electron 45.5.0，`c51Desktop.isDesktop` 为真，`readBytes` / `writeBytes` 可用；写入 6 字节再读回，base64 与长度一致。
- 本次只做本地构建与验收，尚未上传 GitHub。

### 验证

- `npm test`：编码 30 + 核心 119 + 界面冒烟 36 + 诊断 21 + 持久化 11 全过。
- `npm run lint`：0 错误。
- 浏览器实测：写入 `I2cSend(0xA0/0x00/0x66)` + P3.0 上 50% PWM，面板显示「正转 51%」「1 字节」，`localStorage` 里第 0 字节为 0x66，无 pageerror。
- 面板改版实测：1366 / 1024 / 390 宽均无横向溢出（`scrollWidth === innerWidth`），深色与浅色主题都检查过；电池开关、温度滑杆、电机 IN1 下拉可正常写入 `c51lab.extpins.v1`。
- 字体实测：`CSS.getPlatformFontsForNode` 确认面板中文为 Noto Sans SC（标题/组标题匹配 Bold），英文 Segoe UI，数值 Cascadia Mono；最长 `26-11-29 20:45:00`、`反转 100%`、`255 字节` 都不截断。
- 讲义实测：1366 与 390 宽无横向溢出；目录 15 讲、活动项、正文 13px，390 宽胶囊条照常横向滑动。
- 电路实验台实测：1366 / 1024 / 390 宽无横向溢出；元件库、面包板、参数计算器、自测练习、画板模拟、引脚级仿真板六个子页均检查；元件库在 1366 下八类元件完整可见，无需先滚动；引脚表 40 脚仍在一屏内。

### 1.3.4 迭代 — 2026-11-29（讲义回归 · 矩阵键盘补行扫描）

讲义以「只读知识点」的形式回来了，例程仍然不回来；同时补上矩阵键盘的行扫描方向。

- 新增 `src/lessons.js`：15 节讲义（标题 / 所属知识点 / 预期现象 / 要点 / 自测题），由 `build.py` 注入，内容取自 1.3.3 的讲义文本，去掉可运行代码和通关判定。
- 恢复 IDE ▸ 讲义 二级页和「视图」菜单入口：左目录、右要点。没有例程下拉、没有「在编辑器打开」、没有通关进度，也不会往当前工程写入文件。
- 窄屏：761～1080 保持左右两栏；≤760 目录变成横向滑动的胶囊条，要点紧跟其后。
- 修复 4×4 矩阵键盘只支持「列拉低读行」的问题：现在「行拉低读列」同样能读到键（`src/hw.js`、`src/hardware.html` 两处模型都改了）。
- 修正键面编号：键码统一成行优先 `行×4 + 列 + 1`（左上角 1、右下角 16），和旧版键扫描函数的返回值、悬停提示、讲义文案对齐；之前键面印的是列优先，按印着 5 的键会返回 2。
- `test.js` 第 10 节补 5 条矩阵断言（行扫描 4 条 + 键码编号 1 条）。
- Service Worker 缓存版本升到 `c51lab-v20`。

### 验证

- `npm test`：编码 30 + 核心 112 + 界面冒烟 36 + 诊断 21 + 持久化 11 全过。
- `npm run lint`：0 错误。
- 浏览器验收 19/19：讲义入口、15 讲目录、第 11 讲内容、无「本节代码」、390 宽无横向溢出、列扫描 2 个键、行扫描 2 个键、引脚板矩阵模块。

### 1.3.4 迭代 — 2026-11-29（空白工程）

这一版把 IDE 从「带例程的课堂」收成「干净的空白工程」，开发板、时序图、电路实验台和硬件实验台保持不变。

- 移除 16 个内置例程、顶部例程下拉、例程切换 / 通关记录和讲义页；旧 `#ex=` 分享链接不再载入例程。
- 首次打开只有一页空白的 `main.c`，工程树为「未命名工程 / Target 1 / Source Group 1 / main.c」；关闭工程或断开磁盘文件夹后回到同一空白工程。
- 分享链接只带 `#p=` 工程数据；来源菜单和桌面菜单去掉「回到例程 / 讲义」。
- 删除 `src/examples.js`、`test-examples.js` 及多文件示例、旧工程函数示例入口；`build.py` 不再注入 `EXAMPLES`。
- 回归测试改为空白启动、旧链接忽略和分享持久化断言；同步清理 README、CONTRIBUTING 和架构图里的例程与讲义描述。

### 验证

- `npm test`：编码 30 + 核心 107 + 界面冒烟 + 诊断 21 + 持久化 11 全过。
- `npm run lint`：0 错误。
- 浏览器验收 21/21：空白首屏、运行、开发板 / 时序图 / 电路实验台导航、来源菜单和 390 宽布局。

## 1.3.3 — 2026-11-29

这一版先把源码编码补完整，再收口 IDE 的专注代码和长行阅读体验。

### 源码编码

- 新增独立的编码层：按字节识别 UTF-8、UTF-8 BOM、UTF-16LE/BE BOM，以及无 BOM 的 UTF-16；UTF-8 失败后先按 GB18030 四字节结构判断，再回退 GBK，无法识别时按 UTF-8 宽松打开并标记为不确定。
- 每个文件独立记录编码、BOM 和换行（CRLF / LF / CR），保存和导出 ZIP 时按各自原编码写回；新建文件继承当前工程里占多数的编码和换行；GBK 遇到 emoji 等不支持字符会明确报错，不会悄悄写成乱码。
- 保留原始字节：状态栏编码下拉右侧新增 `↻`，可按所选编码重新解码当前文件；不确定状态用琥珀色标出，鼠标悬停有说明，不再只在日志里提示。
- 纯 ASCII 旧文件跟随工程里真正带中文的文件编码，避免 GBK 工程里加中文注释后变成 UTF-8；GB18030 支持四字节区间，生僻字和 emoji 可按原编码写回。
- 新用户首次打开默认 UTF-8，状态栏直接显示 UTF-8。
- 导入文件、文件夹扫描、Keil `.uvproj/.uvprojx`、工程 JSON 和分享链接恢复都走同一套按字节读取；状态栏编码下拉可切换当前文件的保存编码。
- 桌面版补齐 `c51-read-bytes` / `c51-write-bytes`，直接按字节读写本地工程文件。

### IDE 阅读

- 顶部「专注代码」可临时收起开发板，把宽度让给编辑器；退出后恢复原布局。
- 长行代码在桌面和手机上右侧渐隐，手机端提示「↔ 横向滑动」，不再出现横向滚动条打断阅读。
- 编辑器当前行只保留行号栏焦点竖线，去掉整行淡色横带，125% DPI 下也干净。

### 验证

- `npm test`：编码 30 + 核心 126 + 例程 36 + 界面 21 + 诊断 21 + 持久化 9 全过。
- `npm run lint`：0 错误。
- 浏览器编码验收 26 项、磁盘读写 27 项、桌面字节 IPC 6 项、新文件继承 4 项、布局 0 异常；磁盘验收覆盖 ASCII 跟随、GB18030 四字节写回、重新解码、不确定提示和手机状态栏。
- 不确定文件的 ZIP 导出保留原始字节，不用 UTF-8 宽松解码后的替换字符覆盖原文件。

## 1.3.2 — 2026-11-29

这一版收口界面细节：输出区不再抢代码区，引脚板去掉常驻状态小字，电路实验台进入时回到默认子页，画布去掉蓝色底。

### IDE 输出区

- 输出区与编辑器之间新增拖拽条，可上下调整、双击恢复 194px；高度按工程记住，最小 96px，保留至少 40% 编辑区。
- 编译报错不再自动展开输出区；折叠时只保留 46px 状态条和红色错误计数。
- 错误列表只显示在「编译输出」页；切到「调试 / 串口」自动收起，调试和串口内容不再被压成一条缝。

### 开发板 / 引脚板

- 引脚板顶部不再常驻「引脚板 · 已停止 · P0=…」状态小字；只有错误时显示 5 秒。
- 引脚板详情卡从整段模块说明 + 4 条 bullet 精简为型号和电压；点引脚仍显示详情。
- 移除引脚板页头「滚轮缩放…」、端口「悬停看引脚去向」、底部滚动提示；底部空状态条自动隐藏。
- 首次进入的「快速开始」条移除。

### 电路实验台 / 面包板

- 从一级导航进入「电路实验台」时强制回到默认 `lab` 子页，不再沿用上次的「面包板」，修复两个标题看起来都是面包板的问题。
- 画布去掉淡蓝色径向渐变，改成中性深灰黑；点阵点从蓝灰改为中性灰。
- 面包板页维持独立子页：放板、插实物元件、拉杜邦线的入口都只在面包板页出现。

### 验证

- `npm test`：126 + 36 + 21 + 9 全过。
- `npx eslint src`：0 错误。

## 1.3.1 — 2026-11-28

这一版聚焦「看着干净、用着不出错」：重做画板模拟页的画法与符号，修掉蜂鸣器无声、执行行标记越界、面包板放大后被裁等几个真问题。

### 画板模拟：原理图改用网络标签

- 原理图不再给每个焊盘都拉一条长折线收在同一侧；改成「焊盘节点 + 网络标签」，只有悬停网表时才显示该网络的连接虚线。
- 元件符号重画：排针画成细长条 + 两侧焊盘刻度，USB-C 缩成窄壳，LED 去掉彩边，IC 不再把引脚号堆在框内；元件名缩短（CH340G / USB Hub / TVS 阵列）。
- 元件目录去掉了边框卡片，改成一行一条，选中用左侧竖条；网表行紧凑、网名不再上强调色。
- 画布按视口铺满（`SCH_K` + 统一 viewBox），PCB 视图单独保持 1:1。
- 网表与画布联动：鼠标移到某条网络，画布上对应的虚线、焊盘和标签一起高亮。
- PCB 走线按网络序号分通道排布，减少互相压线。

### 面包板

- 放下第一块面包板后自动适应视野。之前沿用上一页的 160% 缩放，830 点整板只会露出中间几列。

### 蜂鸣器与声音

- 修掉「有翻转计数但没声音」：同一个 P1.5 电平变化会先走位写、再走整口写，两处都记翻转，导致翻转间隔被算成 0、增益恒为 0。现在电平没真变就不再计数。
- 关着声音时蜂鸣器标签显示「· 声音关」，提示去右上角开声音。
- 浏览器把音频挂起后（切后台再回来），点一下页面会自动恢复 AudioContext。

### IDE

- 换文件后「执行行」标记超出当前文件行数时不再画到空白处（修掉编辑器底部的深色色带）。
- 当前行高亮的行号也做了同样的越界钳制。

### 界面清理

- 删掉 7 处纯装饰小字：开发板页头「运行当前工程，看板子反应」、板载器件说明、寄存器「悬停位块看含义」、变量监视「Watch」、电路实验台「搭电路 · 看现象 · 不运行代码」、讲义「点一条就能打开」、虚拟开发板「移到元件上看引脚」。
- 连接状态统一为「已连接 / 未连接」。
- 浅色模式下画板模拟左栏的元件名、网络名改深色，白卡片上不再看不见。

## 1.3.0 — 2026-11-28

面包板从「电路实验台」里独立出来，成为同级的第二个二级页。两页共用同一张无限画布，但各画各的，互不干扰。

### 面包板独立成页

- 主页面「电路实验台」工具条新增「面包板」标签（排在「电路实验台」之后），桌面版与网页版同步生效。
- `hardware.html` 顶部导航新增「面包板」页；进入后左栏只保留面包板（全尺寸 830 点 / 半尺寸 400 点）、10 类实物元件、8 色杜邦线三组。
- 面包板页的画布标题换成「面包板实验台」并带「面包板」徽标，副题实时显示当前板数与操作提示。

### 两页彻底分区

- 电路实验台页：左栏只留「预置电路」「怎么连线」「点一下放到画布」，画布只画原理图元件；面包板、实物元件、杜邦线只留在数据里，不再渲染。
- 面包板页：画布只画面包板、实物元件和杜邦线；原理图那套 V1 / R1 / D1 以及电流动画不再叠在白板上。
- 参数面板、实时结论、清空按钮、适应画布（fitView）都按当前页分流：面包板页「清空画布」只清板子与元件，电路实验台页只清原理图。
- 切页时自动清掉另一页的选中状态，右栏不会挂着一个看不见的对象。
- 面包板页恢复 Esc 取消待连、Delete 删除、空格拖动平移：原先 `curPage !== 'lab'` 把整组快捷键拦掉了。

### 回归

- 新增分区验收 13 项：lab 页三组入口隐藏且画布无板无孔、ban 页板与 830 孔正常渲染、来回切页数据不丢、ban 页清空只清面包板。
- 阶段 1～5 全部重跑通过：13 / 14 / 23 / 15 / 9 / 11 / 25 项；`npm test` 与 `eslint src` 均无问题。

## 1.2.9 — 2026-11-28

这一版把旧工程里常用的板载外设补全，并把语言层剩下的几个坑（负温、指针、`#if` 宏、定时器模式 0、红外解码）收掉。

### 收尾边界：语言语义、定时器模式 0、负温、红外解码

- `#if` 里可以用宏的数值参与比较（`#define VER 3` + `#if VER >= 2`），未定义的标识符仍按 0。
- `int` 按 C51 的 16 位有符号处理：`int n = 0xFFF6` 得到 -10，`Temp/16.0` 这类负温换算是正确值；`unsigned int` 仍是 0～65535。
- 指针基础支持：`&变量`、`&数组元素`、`*p` 读写、指针传参、`p[i]`、`p++/p--`、指针相减；越界会报中文错误。函数指针仍不支持。
- 定时器模式 0（13 位，TH 8 位 + TL 低 5 位）现在能正常计数、溢出和置 TF 标志。
- DS18B20 温度滑块扩到 -55～125℃，负温按 16 位补码读出（旧工程 `DS18B20_ReadT()` 直接得 -10.0）。
- 虚拟机语句时间从“每 200 条跳 1ms”改成“每 10 条让出 50µs”，平均仍是 5µs/条，但 560µs / 1690µs 这类时序不再被抹到 1ms 网格上。
- 修复红外帧时间单位错误（帧表是微秒、虚拟时间是毫秒，之前慢了 1000 倍，引导码会一直拉低）；现在轮询 P3.2 + 读定时器就能解出完整 32 位 NEC 键值。
- 板载器件面板补上 74HC595 点阵引脚说明，红外卡片改为“轮询或定时器都能解码”；板上悬停热区把原来挤在一起的「无线接口 / DS18B20 / 红外」拆成三个独立说明框。
- `test.js` 增加 15 条断言（126 条），覆盖上述语义、模式 0、负温和红外解码。

### 板载器件：点阵 / LM358 电压表 / 红外遥控

- 8×8 点阵按 74HC595 建模：SER=P3.4、RCLK=P3.5、SRCLK=P3.6，P0 行选低有效；板上点阵会按程序逐行点亮。
- LM358 把 P2.1 的 PWM 换算成 0～5V 平均电压（100ms 滚动窗口），右侧面板显示占空比和电压，不参与程序逻辑。
- 红外遥控按 NEC 建模：虚拟遥控器发 9ms+4.5ms 引导码和 32 位数据，P3.2 上按虚拟时间输出；程序用定时器/延时推进时间即可解码。
- 新增 6 条断言（`test.js` 111 条）。

### 板载器件：DS18B20 温度

- 1-Wire 从机建模（DQ=P3.7）：复位应答、`0xCC` 跳过 ROM、`0x44` 启动转换、`0xBE` 读 9 字节暂存器，温度按 16 位补码给。
- 忙等循环不推进虚拟时间，所以按“语句数”近似时序：复位低电平约 249 条、写 1 约 6 条、写 0 约 32 条；VM 每条语句调用一次 `hw.service()` 释放总线。
- 板载器件面板新增温度滑块（0～100℃，0.5 步进），旧工程的 `DS18B20_ReadT()` 直接读回 26.5。
- 新增 3 条模型断言（`test.js` 103 条）。

### 板载器件：DS1302 时钟 + XPT2046 模数

- DS1302 按三线移位建模（IO=P3.4 / CE=P3.5 / SCLK=P3.6）：BCD 读写、走时、写保护、备用电池；重新编译或复位不清时间，程序没跑时按真实时间走。
- XPT2046 按 CS/DCLK/DIN/DOUT 建模：0x94 电位器、0xD4 热敏、0xA4 光敏、0xE4 外部通道，返回 12 位数据；旧工程 `>>8` 后就是 0～255。
- 开发板右侧新增「板载器件」面板：DS1302 实时时间、备用电池开关、写入电脑时间；XPT2046 电位器 / 热敏 / 光敏三个滑块。
- 两台都是边沿驱动，不依赖微秒延时，所以没有改虚拟机的时间模型。
- 新增 5 条模型断言（`test.js` 100 条）。

### 旧工程兼容：浮点常量、强制转换、Px.y 点号

- 词法器把 `16.0` 识别成浮点常量，不再拆成 `16 . 0` 误判成“结构体成员 0”；`DS18B20.c` 里的 `T=Temp/16.0` 不再报「0」前面不是结构体变量（此前整库编译 0 Error，一调用就运行崩溃）。
- 除法：只要有一侧是浮点（浮点常量、`float` 变量或 `(float)` 转换）就按浮点除法算，纯整数仍然整除。
- 新增强制类型转换 `(int)` / `(unsigned char)` / `(unsigned int)` / typedef 别名，旧工程里的 `(unsigned int)(T*10)`、`(int)DS18B20_ReadT()` 可以直接用。
- `P3.0` 这种点号位名等价于 `P3_0`。
- `test.js` 增加 8 条兼容性断言（95 条）。

## 1.2.8 — 2026-11-28

### 例程通关与移动端编辑

- 16 条例程各加一条可判定的验收条件：灯的状态、数码管段码、LCD 两行文字、串口输出、按键按下后才成立的动作都算；运行中每三条语句判一次，达成后打勾。
- 讲义列表和顶部例程下拉显示 ✓，面板标题显示「已通关 n / 16」；进度存在 `mcu51.progress.v1`，换例程不丢。
- 需要互动的例程（按键、矩阵、外部中断、串口回显）不会因为只跑代码就误判通关，回归里逐条验证过。
- 手机宽度（≤760px）下编辑器正文 16px、行高 27px，行号、高亮层、光标标记一起改；`LINE_H` 改为按计算样式同步，窗口尺寸变化后不会错位。
- 编辑器下方新增软键盘工具条：Tab、`{}`、`()`、`""`、`;`、`//`、`/* */`、方向键、撤销 / 重做，按钮走和键盘一致的 `applyEdit()`，撤销栈和行号同步更新。

### 引脚板补齐 LCD1602、串口与多文件工程

- 引脚板下方新增板载外设区：LCD1602 按 RS=P2.6 / RW=P2.5 / E=P2.7、数据 P0 建模，E 下降沿写入显存，能显示两行 16 字符；串口输出实时显示到终端窗，可清空。
- LCD 写显存期间 P0 不再当数码管段码，避免「液晶一跑，数码管全乱」。
- 蜂鸣器同时认板上的 P2.5 和旧版例程里的 P1.5；LCD 写 RW（P2.5）时不会误响。
- 多文件工程切到引脚板时先压平成单个翻译单元再运行（`C51.flattenProject`），头文件只展开一次、重复 `sbit/sfr` 自动去重；压平后解析失败会退回当前文件。
- 引脚板代码含 `Pic[]` 时自动切到点阵解释；切换后能力提示只在 LCD12864 时出现。

### 新增例程：流水灯 + 按键全亮

- 新增第 16 个例程：8 个 LED 依次流水，每个 200ms；按住 K1 时 8 个灯全亮，松开后从 LED1 重新流水。
- 200ms 拆成 200 个 1ms，按键能在 1ms 左右响应；例程同时演示 `sbit`、`~(1 << i)` 和阻塞式等松手写法。

## 1.2.7 — 2026-11-28

### 电路实验台新增「面包板」实物实验

- 无限画布上可放全尺寸 830 点、半尺寸 400 点面包板；多块靠近自动磁吸拼接，电气仍然各自独立。
- 板体按实物建模：方孔阵列、中间 DIP 凹槽、四条红蓝电源轨、列号与 a–j 行标；孔距 20、孔径 5.6，元件落孔按真实引脚间距（电阻跨 4 列、DO-35 二极管跨 4 列、LED 跨 1 列）。
- 10 类实物元件：电阻、LED、二极管、按键、开关、蜂鸣器、电机、电位器、9V 电池、一位数码管；支持拖动吸附、旋转、Delete 删除。外观按实物重绘：电阻四色环 + 阻值标注、LED 透镜与阴极平边、二极管银环、开关金属罩拨钮、蜂鸣器出音孔、电位器 103 刻度盘、数码管七段。
- 8 色杜邦线，点两个孔即连一根，悬停高亮同一网络的所有孔。
- 参数面板可改阻值（10k / 4R7 这类写法都认）、电位器旋钮、LED 五色、开关拨合、按键按住松开、数码管共阴共阳切换。

### 教学级连通求解器

- 孔组用并查集建网络，杜邦线与元件内部导通都算导体；从电池正极网枚举到负极网，判「回路成立 / LED 接反 / 缺限流电阻 / 回路不完整 / 电源短路 / 负载直通 / 元件被短接 / 未接电源」。
- 板上有几块电池就各自求解一次再合并，两块电池各带一个小电路时互不干扰。
- 视觉反馈：LED 柔光点亮、数码管对应段发亮、蜂鸣器出声波弧、电机出转动弧、接反与缺电阻用虚线环、电池短路套红色脉动环。
- 右栏逐元件给状态与教学提示，只判通断与极性，不计算电流数值。

### 相机与手势

- 0.25×–4× 缩放、抓手拖动、双击复位、一键适应窗口；50 次滚轮缩放从 390ms 降到 0.7ms（用尺寸缓存替掉强制同步重排）。
- 小地图默认隐藏，缩放时淡入、停手 1.3 秒淡出，可手动钉住。
- 手机支持双指捏合缩放与双指拖动平移；相机位置写入本地，刷新后回到上次看的地方。

## 1.2.6 — 2026-11-27

### 桌面版导出直接存到「下载」

- 时序图页「导出 PNG / CSV」原本在桌面版会弹系统「另存为」对话框，和网页版直接下载的行为不一致；现在 `desktop/main.js` 接管 `will-download`，直接写进系统「下载」文件夹，重名自动加序号，不再弹框。
- `desktop/preload.js` 新增 `onDownload` 通道，导出完成后页面控制台提示「已保存到「下载」文件夹：51时序图.png」，失败时提示重试。

### 补测结论（九项未覆盖项）

- 安装版静默安装/卸载、长时间挂机、异常输入、串口发送、断点单步、分享链接还原、PWA 断网离线、高 DPI 布局全部通过，未发现新缺陷。

## 1.2.5 — 2026-11-27

### 清理滑块改造残留

- `src/app.js` 里删掉 1.2.2 去液态滑块后遗留的未使用变量（`var v = Math.min(1, Math.abs(s.vx) / 650)`），ESLint 从 1 个 error 归零，运行时行为不变。

## 1.2.4 — 2026-11-27

### 标题栏徽标统一

- 桌面壳标题栏左侧原来的蓝色「51」方块，换成与图标同一个线框魔方：22px，iOS 主题下 28px，`#5ee7e7` 描边，深色标题栏上清晰。
- 顺带去掉这个徽标的渐变底、字号与阴影，只留图形本身，省得和任务栏图标对不上。

## 1.2.3 — 2026-11-26

### 图标：2D 线框积木魔方

- 应用图标换成纯 2D 线框：三个方块拼成的等距结构只保留等宽棱边，去掉立体渲染、发光、光晕和背景植物；线色 `#5ee7e7`，底色 `#14161b`。
- ICO 按尺寸分版：16 / 24 px 用实心负形（实心六边形加深色分缝），32 px 以上用线框母版，避免小尺寸糊成一团。
- 网页 favicon 同步换新：`icon.svg` 改成同一几何的矢量线框，新增 `icon-192.png` / `icon-512.png`，`manifest.webmanifest` 补齐三档图标并把 `theme_color` 改成 `#5ee7e7`。

## 1.2.2 — 2026-11-26

### 滑块统一成方块

- 顶部「写代码 / 开发板 / 时序图 / 讲义」和分段控件的选中块，从圆角胶囊换成方块滑块：滑块 4px 圆角、轨道 8px 圆角，两端同一套形状。
- 去掉液态滑块那套形变（斜切、横向拉伸、边缘水泡鼓包），切换时只做纯平移，方块不会被拉成椭圆。
- 网页和桌面共用同一套滑块，颜色分别跟随各自主色：网页 iOS 蓝 `#007aff`、桌面深色蓝 `#3f9ad6`；文字反色压在滑块上。
- 选中态不再由按钮自己填底色，只保留一枚滑块，避免出现「滑块 + 底色」双层叠色。

## 1.2.1 — 2026-11-26

### 分段控件的滑动胶囊两端都保留

- 网页（iOS 皮肤）和桌面深色皮肤现在共用同一套分段控件滑块，切换时滑块在轨道里滑动，不再一边有滑块、一边只有文字变色。
- 深色皮肤下滑块改为淡蓝胶囊 + 亮蓝文字，替代原来那条蓝色下划线；开发板「功能板 / 引脚板」页签的重复下划线提示已去掉，选中状态只由滑块承担。
- `--seg-on` / `--seg-on-ink` 提到深色基础变量层，网页浅色、网页深色、桌面深色三处各有合适取值，不再依赖 iOS 变量块。

## 1.2.0 — 2026-11-26

### 桌面版视觉：改用线上同款深色皮肤

- 桌面窗口不再套 iOS 浅色皮肤，改回与线上一致的「深夜仪表台」深色视觉：`#0a0b0e` 底、发丝边框卡片、柔和蓝 `#3f9ad6` 强调色，和网页端观感统一。
- 分段控件在桌面深色下直接用基础皮肤的选中色，不再叠加 iOS 白色滑块，避免滑块在小控件里错位。
- 成功提示补深色兜底样式，底部的"已保存"胶囊在深色下正常可见；页面切页保留 240ms 淡入。
- 桌面版固定深色：隐藏标题栏旁的主题切换按钮，菜单「视图」里也不再有「切换浅色 / 深色主题」，避免切出半套浅色观感。
- 网页端不受影响，仍是 iOS 浅色 / 深色可切换的那一套。

## 1.1.2 — 2026-11-26

### 图标

- Windows 桌面应用图标更换为积木模块新设计：等距拼接的电路积木方块，青蓝发光线条，深色圆角底，不含文字。
- 生成脚本统一为 `build/make_icon.py`，由 `build/icon_src.png` 输出 512 母版 `icon.png` 与含 16–256 七尺寸的 `icon.ico`；旧的蓝芯 51 图标与中间废弃版本一并清理。
- 网页 favicon（`icon.svg` 与主站内联 SVG）本轮未改动。

## 1.1.1 — 2026-11-26

### 动效：从 Motion Prompt 264 条总表选配 6 个

- `#092` 页面转场：写代码 / 开发板 / 时序图 / 讲义切页时 240ms 淡入 + 6px 上移，结束后不保留 transform，避免常驻合成层。
- `#049` 模态对话框：遮罩 200ms 淡入，卡片 260ms 从 `0.96` 缩放到 `1` 并上移归位。
- `#056` 轻提示：更新提示从右下角滑入；保存工程后底部浮出 2.5s 的成功 Toast，自动淡出。
- `#011` 按压缩放：运行、更新代码、保存、圆形图标、小工具按钮按下缩到 `0.96`，80ms 回弹。
- `#125` 运行状态脉冲：状态点 1.8s 呼吸式缩放与透明度变化，不再让整块状态栏闪烁。
- `#060` 分段控件滑块：工程 / 输出小标签、开发板「功能板 / 引脚板」、时序图「时间窗口 / 横向缩放」统一使用白色滑块；程序化恢复视图和运行后同步按钮状态也会自动跟随。
- 所有动效尊重 `prefers-reduced-motion: reduce`；不做光标跟随、磁吸、涟漪、Dock 放大、全屏扫屏或无限装饰动画。

### 修复

- 页面转场动画不再使用 `animation-fill-mode: both`，避免页面 transform 在动画结束后常驻。
- 通用 Toast 补齐 `role="status"` / `aria-live="polite"`，不阻塞当前操作。

### 新增

- Windows 免安装版和安装版更新到 1.1.1，包含本轮 6 个微动效。

## 1.1.0 — 2026-11-26

### 视觉：iOS 风格桌面工作台

- 桌面版整体改成浅色优先的 iOS 工具皮肤：页面底色用 iOS 分组背景 `#F2F2F7`，面板改成白色 20px 大圆角卡片，配细发丝边框和轻阴影；深色模式对应纯黑底、`#1C1C1E` 卡片和 `#2C2C2E` 侧栏。
- 顶部导航从胶囊换成 iOS 分段控件：灰色轨道 + 白色滑块 + 黑色选中文字；强调色统一系统蓝 `#007AFF`，危险 / 警告 / 成功分别用 `#FF3B30` / `#FF9500` / `#34C759`。
- 标题栏和菜单栏改成半透明玻璃材质，菜单弹层圆角 14px；窗口按钮缩成 40×32 的轻量按钮，关闭悬停红底。
- 编辑器、工程树、开发板、端口监视、寄存器、变量监视、控制台、时序图、讲义、编译输出、右键菜单、代码补全、对话框和更新提示统一到同一套 iOS 语言；保留原有 IDE 功能密度和全部 JS 交互选择器。
- 首次启动默认跟随系统深浅色，手动切换仍记入 `c51.theme`；标题栏 / 菜单栏的高度、窗口拖动、最大化与关闭逻辑不变。
- 硬件实验台同步 iOS 化：元件库、预置电路、参数输入、实时计算、自测选项和引脚板侧栏改成白色 / 深色卡片，电路画布与 EDA 舞台继续保留深色“仪器画面”。
- 主站与硬件 iframe 通过 `postMessage` 实时同步主题，切换深浅色不需要重新加载硬件页；嵌入时硬件页露出分组背景，卡片之间留 4–6px 间距。
- 时序图空状态补一层极淡的工程网格，深色主题下不再与 canvas 自带提示叠字。
- 刷新 `docs/screenshots/desktop-code.png`、`desktop-board.png`、`desktop-hardware.png` 为 1440×900 的 iOS 版实拍图。
- Service Worker 缓存版本从 `c51lab-v9` 升到 `c51lab-v10`。

### 修复

- 修复时序图空状态在深色主题下 DOM 引导文案与 canvas 提示重叠的问题。
- 修复浅色主题下段控件未选中文字过淡、菜单文字对比度不足的问题。
- 硬件页里不存在的 `var(--err)` 全部改成 `var(--danger)`，避免错误色失效。

### 新增

- Windows 免安装版和安装版更新到 1.1.0，包含本轮 iOS 风格界面。

### 修复

- 移除工程树底部的「旧工程」按钮入口；示例代码、快捷键弹窗和工程树下方的来源说明保留，不再从界面直接载入该示例。
- Service Worker 缓存版本从 `c51lab-v5` 升到 `c51lab-v9`，确保线上刷新后不会再命中带「旧工程」按钮的旧页面，也能及时拿到例程切换确认弹窗、手机端布局和新版提示。
- 桌面壳加固：`C51_DEBUG_PORT` 只在未打包的开发模式生效，正式版不再可能打开远程调试端口；本地导航限制在应用自己的 `app.asar` 目录内，禁止跳转到任意 `file://` 路径。
- `#if` 条件编译不再用 `new Function` 执行表达式，改成纯整数表达式解析器（支持括号、算术、移位、比较、位运算、`&&` / `||` 和三目运算），并修复 `#else` / `#elif` 在条件为假时无法恢复父层启用状态的问题；补算术/位运算/逻辑组合、三目运算和 `#elif` 回归，`test.js` 共 64 条断言。
- 文本转义函数 `esc()` 补上双引号和单引号，降低以后把用户内容拼进 HTML 属性时的 XSS 风险；当前调用点仍全部按文本节点使用。
- 编译检查向 Keil 对齐：缺失的自定义尖括号头（如 `<headfile.h>`）、调用没有定义的函数（如 `disled`）现在按硬错误处理，不再以 `0 Error(s), 1 Warning(s)` 放行。
- 导出 zip 的提示不再说“Keil 能直接用”：明确只导出源码，Keil 里需要先新建工程再加文件；README 同步补上“不生成 hex / 不含 STC-ISP”的边界。
- 类型解析支持 `short`：`typedef unsigned short int uint16` / `signed short int int16` 这类旧工程 `headfile.h` 写法可以直接编译，不再报 15 个语法错误。
- 自动补全下拉在以下情况都会立即收起：在编辑器内点另一行、移动光标、点击编辑器外部、按 `Esc`。之前只监听失焦和滚动，点回同一个 `textarea` 不会触发 `blur`，下拉会一直挂在屏幕上。
- 撤销/重做、`Ctrl+/`、缩进、括号补全这类程序化编辑也会收起补全下拉；补全列表用方向键移动时会把选中项滚到可见区域。
- 补全不再在跨行块注释或字符串字面量里弹出；之前只检查当前行，注释块中间的内容也会触发。
- 运行中或暂停时改代码，状态栏会明确提示“当前仍是旧程序”；暂停后改代码，“继续”变成“重新运行”，点击会重新编译并从 `main` 重新开始，不再悄悄续跑旧 VM。
- 顶部新增「更新代码」按钮：保存当前代码并重新编译，开发板、端口、虚拟时间一起回到初始状态；在引脚板视图下也会把新代码送去并复位。
- Keil 工程导入修正多级目录读取：原先把目录名闭包在循环变量里，`a/b/c.c` 这类路径会拿错目录；现在按路径逐级解析。
- 补齐 `IP` 寄存器的位别名：`PX0` / `PT0` / `PX1` / `PT1` / `PS` 可以直接读写。原始旧工程 `Timer.c` 的 `PT0=0`、`Int0.c` 的 `PX0=1` 不会再报“变量没有定义”。
- 硬件实验室的构建戳改为构建时注入，和主站使用同一个时间；之前它写死成 `构建 11-18 14:33`，重新构建也不会变。
- Service Worker 缓存版本从 `c51lab-v4` 升到 `c51lab-v5`，发布后旧资源缓存整体失效，避免新版页面继续命中旧文件。

### 新增

- 桌面安装包已按本轮壳层重新生成：免安装版和安装版都包含自绘标题栏、菜单栏、窗口 IPC 与系统工程对话框；`dist/SHA256SUMS.txt` 同步更新。
- 桌面壳从「网页页头 + 系统窗口」升级为软件式外壳：自绘标题栏显示工程名、当前文件、未保存点和窗口控制按钮；新增「文件 / 编辑 / 视图 / 运行 / 帮助」菜单栏，动作直接复用页面里的既有逻辑。
- 桌面版改用无边框窗口，标题栏负责拖动，窗口四边仍可拉伸；最小化 / 最大化 / 关闭通过受控 IPC 完成，最大化状态会回写到标题栏按钮。
- 桌面版「保存工程文件」接入系统保存对话框，直接写 `.c51proj.json`；「打开工程文件」接入系统打开对话框，支持本工具工程和 Keil `.uvproj / .uvprojx`，不再依赖浏览器下载 / 文件选择流程。
- 「帮助 → 关于 51 实验台」显示应用版本和 Electron 版本；工程名、当前文件变化时标题栏即时同步。
- 桌面窗口优化：记住上次的窗口大小、位置和最大化状态；增加单实例锁，重复双击只唤醒已有窗口；最小窗口降到 960×600。
- 新版本提示：Service Worker 不再自动刷新打断编辑，发现新版本后只在右下角提示，点「刷新」才切换。
- 弹窗键盘操作：确认框支持 `Enter` 确认、`Esc` 取消，打开时聚焦确认按钮，关闭后焦点回到原来的控件。
- 手机端布局优化：工程树默认收起，点左上角按钮以浮层打开，选中文件后自动收起，不再挤占代码区；320px 窄屏下页头和快速开始条不再横向溢出。
- 例程切换确认：从例程列表或顶部下拉切换时，先弹窗确认；当前工程会先自动保存到浏览器，取消后下拉回到原例程。
- 新增 Windows 桌面版（Electron）：`desktop/main.js` 负责窗口、外链和权限，`desktop/preload.js` 只暴露只读桌面标识，不开放 Node API；页面仍是同一份离线 `index.html`。
- 新增免安装绿色版与 NSIS 安装版：`npm run dist:portable` / `npm run dist:installer`，产物在 `dist/`，带自定义芯片图标；安装版支持选择安装目录、桌面快捷方式和标准卸载。
- 桌面版沿用 Chromium 的 File System Access API，本地「打开文件夹 / 磁盘工程」可用；窗口 1440×900、最小 1024×640，外链交给系统浏览器。
- 工程树底部新增「旧工程」按钮：一键载入 `user/main.c` + `library/led/display/delay/key` 的多文件示例，`disled` / `display` / `keyscan` 都能编译运行。
- 工程树下方和快捷键弹窗补充「示例来源：旧版公开教程」，明确示例为虚拟硬件适配版本；保留「旧工程」入口，不改示例逻辑。
- 「开工程」支持 Keil `.uvproj / .uvprojx`：选中工程文件后，再选 `project.uvproj` 所在目录，按工程里的路径把源码读进来；导入的是浏览器内快照，要写回磁盘仍用「打开文件夹」。
- 工程树支持多级文件夹：按文件路径自动分层（`src/led.c` 会缩进到 `src/` 里），并接上了原本没入口的「＋文件夹」「重命名文件夹」「删除文件夹」。
- 新建文件夹时记住所属分组，改名 / 删除会同步更新折叠状态与分组映射。
- 分享链接带上文件夹归属，别人打开时树形一致。

### 视觉：深夜仪表台（A 风）

- 表面层级：页面近黑（`#0a0b0e`）+ 四阶表面（卡片 `#14161c`、内嵌 `#101218`、悬停提亮、编辑器下沉），层级靠亮度阶梯 + 1px 发丝边框，不再靠投影堆叠。
- 主色收敛：大面积用低饱和 `#3f9ad6`，高饱和 `#58b6f5` 只留给运行按钮、状态点和波形；导航选中态改成淡蓝底 + 细描边。
- 全面冷色化：暖白文字统一换成冷白（`228,234,242`），旧的暖色底与高饱和青蓝批量替换；页面加 64px 极淡网格，开发板工作台加淡蓝聚光 + 40px 刻度网格。
- 卡片统一：标题栏固定为「索引 + 标题 + 状态点」，所有读数用 tabular 等宽，卡片 hover 只提亮边框。
- 仪器化细节：端口 / 寄存器位点亮起带冷光；示波器网格透明度降到 3%，波形改冰蓝 1.7px 描边。
- 浅色主题按「越靠上越白」重建：卡片纯白、编辑器底 `#fbfcfe`，端口位点改淡蓝底深蓝字，板子投影减重。

### 视觉：原版精修（不动结构）

- 字号阶梯收敛：品牌、状态、构建信息、快速开始、面板提示、工程树、状态栏、端口图例统一抬到 10px 以上；代码字号 13px，行号列收窄到 44px。
- 浅色主题一致性：修掉快速开始条、引脚说明、硬件工具菜单、自动补全、对话框里写死的浅色文字与深色浮层；浅色下的悬停取景框改成深色。
- 开发板说明条从「带边框的外挂提示框」收成卡片内底栏（顶部一条发丝线，悬停时整条淡蓝），板子投影从 28/60 减到 20/44，台面不再被压黑。
- 手机端快速开始条不再把「快速开始」挤成竖排，步骤和关闭按钮可完整显示。

### 硬件实验室：电路画布

- 新增「适应」按钮：加载预置、恢复上次电路后自动把整张电路居中放进视口（最多放大 1.6 倍）；用户手动缩放/平移后不再自动打扰，窗口尺寸变化时仍会跟随重排。
- 预置加载后默认选中限流/分压电阻，右侧「元件参数」不再空着，进来就能拖阻值看电流变化。
- 导线改成低饱和黄铜色，通电后整条回路转冷蓝并带轻微辉光，和底部「电流=蓝」图例对上；未通电（如 RC 开关断开）保持黄铜色。
- 电流标注从元件 ID 位置移到上方，`→ 5 mA` 不再和 `R1` / `R2` 叠字。
- 修复通用求解器的地节点被重复命名成 `GND`、导致自由搭建电路永远「无解」的问题；现在自己搭的电源-电阻-地回路能正常显示节点电压、电流和功耗。
- 电容画布标签从错误的时间单位 `100 μs` 改成 `100 μF`；按键补上「闭合 / 断开」状态文字。
- 重做「三极管驱动继电器」预置：画布补上真正的 NPN 符号，改成共射极驱动 LED（Rc=150Ω、Ic≈18.7mA、Rb=7.5kΩ、β=100、饱和裕量 3.1×），右侧读数与画布拓扑一致；原预置既没有三极管，又给出 Ic≈239mA 的失真结果。
- 统一元件信息：每个元件固定显示「位号 + 参数 / 状态」（`V1`、`R1`、`D1`、`C1`、`SW1`、`Q1`、`G1`），预置里的 `RB1` / `RLED` 等语义位号保持不变；从元件库新放的元件按类型编号，不再一律显示成 `C1`。
- 补上引脚语义：LED / 二极管标 `A`（阳极）、`K`（阴极），三极管标 `B` / `C` / `E`；悬停任一引脚显示「位号 · 引脚角色 · 节点名」，未接线时直接写「未连接」。
- 元件符号统一视觉：本体改成冷白描边 + 细引线，电阻 / 二极管加玻璃感填充；电源补上两端引线并把 `+` / `−` 分色；LED 改成彩色发光片（阴极横线 + 点亮外发光）；三极管补外框和实心发射极箭头；按键补触点、闭合刀闸转蓝；引脚点按「已接线 / 未接线」区分透明度。
- 选中元件后右侧新增「旋转 90° / 复制 / 删除」操作条，把原本只藏在键盘快捷键里的 `R` / `Ctrl+D` / `Delete` 暴露出来；旋转后位号、参数、引脚字母保持水平，适应画布也按旋转后的包围盒计算。
- 左侧元件库补上「三极管」入口，删掉预置里的 `Q1` 后也能重新放置。
- 新元件从库里放置、以及复制元件时，会在视口中心或原件附近寻找空位，不再随机叠在已有元件上。
- 导线从点对点斜线改成带 7px 圆角的直角走线；按终点引脚朝向选择先横后竖 / 先竖后横，并在四条候选路径里避让其他元件的本体和参数标签，避免长线穿过 `RB1` 等文字。通电高亮、拖动跟随保持不变。
- 导线不再单击即删：单击先选中并高亮，同一网络上的导线和引脚一起亮起；右侧切到「导线详情」，显示两端位号、引脚角色、网络名和路径长度。按 `Delete` 删除，`Alt+单击`保留直接删除；点空白、按 `Esc`、撤销或切换预置会清掉选中态。
- 引脚悬停提示补上求解器节点电压（如 `V1 · + 正极 · 节点 N0 · 5 V`）；求解器失败时只对 GND 和理想电源已知端补值，浮空节点显示「电压未求解」，不猜值。

### 修复与可访问性

- 修复宽度 ≤1080px 时「时序图」正文高度塌成 0、整页只剩标题栏的问题；窄屏下面板现在保留 58vh 的可视波形区。
- 修复导出实验报告在编译报错时仍写「没有发现问题」的问题；现在读取真实的问题列表，没有问题时才写「没有发现问题」。
- 硬件实验室独立页补上 favicon，避免打开 `hardware.html` 时请求 `/favicon.ico` 产生 404。
- 主站和硬件页的胶囊导航补 `aria-current="page"`，切换页面时同步更新；主题和快捷键按钮补 `aria-label`，屏幕阅读器不再只念出「◐」「?」。

### 修复

- 收回开发板悬停时的跟随鼠标浮层：说明回到板面下方的固定说明条，不再有黑色浮层挡住板子。
- 离线缓存改成「页面网络优先 + 资源缓存优先」，并在新 Service Worker 接管时自动刷新一次：发布新版本后不会因为旧缓存一直看到旧页面（此前刷新一次仍会命中旧首页）。
- 修复 F12「跳转到定义」被自动补全的同名符号表覆盖，跳转行号变成 `undefined` 的问题；两张符号表改名为 `collectSymbols` / `completionSymbols`。
- 去掉 `hex2` 的重复定义（波形区改用 `hex2Byte`），端口读数不再出现 `NaN` 兜底路径。
- 清理未使用的 `pageInited` / `scopeEl` / `self` 变量。

### 工程化

- 新增 `package.json`：`build` / `test` / `lint` / `shots` / `verify` 五个脚本。
- 新增 ESLint 配置（`no-redeclare` / `no-dupe-keys` / `no-unused-vars` 等），源码零告警。
- 新增 GitHub Actions：构建 → 校验产物无占位符 → lint → 五套回归。
- 新增 `.github/workflows/release.yml`：推送 `v*` tag 时在 Windows 上打包免安装版 + 安装版，并用 `GITHUB_TOKEN` 创建 Release、上传两个 exe；也支持手动指定 tag。
- 新增 Issue / PR 模板、`CONTRIBUTING.md`、`LICENSE`（MIT）、`.editorconfig`、`.gitattributes`。

### 文档

- 重写 README：真实截图、架构说明、能力边界、路线图。
- 新增 `docs/screenshots/` 与 `tools/shots.js`：截图可一键复现，不再是"手工贴图"。

### 测试

- `test-ui.js` 增加 4 条文件夹相关断言（建文件夹、文件入夹、缩进层级、不重复出现）。
- 新增 `tools/verify.js`：在真实浏览器里验证 F12 跳转、文件夹树、事件接线。

### 编辑器、主题与离线

- 新增浅色主题：工具栏 ◐ 一键切换，选择记入 localStorage，刷新不丢；写死的暖白文字统一改成 `--fg-rgb` 变量，代码配色、端口位点、错误色都随主题切换，深色观感不变。
- 编辑器新增光标所在行高亮（marks 层实现，与错误行 / 执行行共用机制）。
- 新增工程快照：工具栏「快照」把当前工程（文件、分组、打开页签）存到浏览器，最多 8 个，可随时恢复 / 删除；工程 JSON 的序列化与恢复抽成 `projectData()` / `applyProjectData()`，与「存工程 / 开工程」共用。
- 新增 PWA 离线支持：`manifest.webmanifest` + `sw.js`（缓存优先 + 后台更新），http(s) 下自动注册，断网也能打开完整页面；`file://` 双击用法不受影响。
- 新增 `tools/verify-workspace.js`：真实浏览器验证主题切换与持久化、当前行高亮、快照保存 / 恢复 / 删除、Service Worker 注册与断网打开。

### 分享、报告与断点增强

- 分享链接默认以「只读模式」打开：对方可以运行、调试、看开发板，但不能直接改代码；点「复制为自己的工程」即可解除锁定并另存副本，避免误改别人的分享。
- 新增实验报告导出：工程树底部「报告」一键生成 Markdown，包含全部源码、编译与诊断结果、端口 / 寄存器 / 虚拟时间等运行观察和最近 30 条控制台记录，总结部分留空自行补充。
- 断点升级：Shift + 点行号设置条件断点（`count == 10`、`i >= 3`、`P2 != 0xFF`，满足才停）或日志断点（`log:i,count`，每次经过在控制台打印变量、不停下）；断点列表同步显示条件，条件存在 localStorage。
- 新增 `tools/verify-release.js`：真实浏览器验证只读分享全流程、条件断点命中、日志断点不暂停、报告下载与内容，共 15 条断言。
- Service Worker 缓存版本提升到 `c51lab-v2`，保证旧缓存不会遮住这批新功能。

### 教学与调试

- 新增 `src/diagnostics.js`：把内核报错翻成「下一步怎么改」，覆盖未定义变量、缺分号、数组越界、除零、sbit 写法、中文标点等 15 类；未定义的名字按编辑距离给「你是不是想写 TMOD」式建议。
- 编译期与运行期错误统一进问题列表，每条错误下附「建议：…」，点行号仍可跳源码。
- 编译通过后追加静态提醒：main 没有主循环、写了中断没开 `EA`、启动定时器没配 `TMOD`、`while (1);` 死等、位名写成 `P20` 等，只报高置信度的坑。
- 开发板新增「寄存器」面板：`TMOD / TCON / IE / SCON / PSW / ACC` 的十六进制值 + 8 位位域（悬停显示每一位含义），底部实时显示 T0 / T1 计数值、工作方式和运行状态。
- 变量监视支持手动 Watch：输入变量名回车加入，不存在的名字显示「未定义」，列表存 localStorage，可逐条移除；同时过滤空名字的脏数据。
- 新增 `test-diagnostics.js`（21 条断言，已并入 `npm test`）与 `tools/verify-teaching.js`（真实浏览器 16 条断言）。

### 视觉与体验

- 引入主色体系：`--accent`（青蓝）+ `--ok / --warn / --err`，运行按钮、当前页签、选中文件、焦点环、段控件选中态统一用主色。
- 提亮辅助文字：`--muted` 不透明度 .44 → .74、`--faint` .24 → .54；底色从暖棕 `#14100e` 改为中性深色 `#14161b`，不再与蓝色 PCB 撞色。
- 编译输出默认折叠成一行状态条（约 48px），编辑器可视高度从 563px 提升到 709px；点「展开」或底部页签可展开，编译报错时自动展开，折叠状态记入 localStorage。
- 开发板悬停元件时，说明以跟随鼠标的浮层呈现（靠近屏幕边缘自动翻面），触屏设备自动关闭。
- 面板标题不再换行，修复移动端「51 开发板」被挤成两行；硬件实验室同步这套配色。
- 统一滚动条与 `:focus-visible` 焦点环样式。

## 1.0.0 — 2026-11-16

首个公开版本：C51 教学级解释器、Keil 式多文件工程、虚拟开发板与引脚板、时序图、硬件实验室、15 个配套例程、GitHub Pages 在线体验。
