<div align="center">

<img src="./docs/images/banner.svg" alt="McuLab" width="100%" />

<p>
  <a href="https://github.com/Sept-Moon/mcu-virtual-lab/actions/workflows/ci.yml">
    <img src="https://github.com/Sept-Moon/mcu-virtual-lab/actions/workflows/ci.yml/badge.svg" alt="CI" />
  </a>
  &nbsp;|&nbsp;
  <a href="https://github.com/Sept-Moon/mcu-virtual-lab">
    <img src="https://img.shields.io/badge/GitHub-181717?style=flat-square&logo=github&logoColor=white" alt="GitHub" />
  </a>
</p>

<p align="center">
  <b>简体中文</b> &nbsp;|&nbsp; <a href="./README.en.md">English</a>
</p>

<p align="center">
  <img src="./icon.svg" alt="McuLab Logo" width="96" height="96" />
</p>

<h3 align="center">MCU 实验台｜浏览器里的 8051 / STM32 虚拟开发板与 IDE</h3>

<p align="center">
  <a href="https://github.com/Sept-Moon/mcu-virtual-lab/stargazers">
    <img src="https://img.shields.io/github/stars/Sept-Moon/mcu-virtual-lab?style=for-the-badge&logo=github" alt="Stars Badge" />
  </a>
  <a href="./LICENSE">
    <img src="https://img.shields.io/badge/License-MIT-blue.svg?style=for-the-badge" alt="MIT License Badge" />
  </a>
  <a href="https://github.com/Sept-Moon/mcu-virtual-lab/releases">
    <img src="https://img.shields.io/github/v/release/Sept-Moon/mcu-virtual-lab?style=for-the-badge" alt="Release" />
  </a>
</p>

<p align="center">
  <a href="https://github.com/Sept-Moon/mcu-virtual-lab/network/members">
    <img src="https://img.shields.io/github/forks/Sept-Moon/mcu-virtual-lab?style=for-the-badge&logo=github&color=orange" alt="Forks Badge" />
  </a>
  <a href="https://github.com/Sept-Moon/mcu-virtual-lab/issues">
    <img src="https://img.shields.io/github/issues/Sept-Moon/mcu-virtual-lab?style=for-the-badge&color=F48D73" alt="Issues Badge" />
  </a>
  <a href="https://github.com/Sept-Moon/mcu-virtual-lab/graphs/contributors">
    <img src="https://img.shields.io/github/contributors/Sept-Moon/mcu-virtual-lab?style=for-the-badge&color=2088FF" alt="Contributors Badge" />
  </a>
  <a href="https://github.com/Sept-Moon/mcu-virtual-lab/commits/main">
    <img src="https://img.shields.io/github/last-commit/Sept-Moon/mcu-virtual-lab?style=for-the-badge&color=blueviolet" alt="Last Commit" />
  </a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black" alt="JavaScript" />&nbsp;
  <img src="https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white" alt="HTML5" />&nbsp;
  <img src="https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white" alt="CSS3" />&nbsp;
  <img src="https://img.shields.io/badge/Desktop-Electron-47848F?style=for-the-badge" alt="Electron 桌面版" />&nbsp;
  <img src="https://img.shields.io/badge/离线可用-2ea44f?style=for-the-badge" alt="离线可用" />
</p>

**在浏览器里写 C51、跑开发板、量时序——不用买板子，也不用先装商业 IDE。**

纯前端内核 · 零运行时依赖 · 离线可用 · 可选 Windows 桌面版 · 可导出 C51（.uvproj）/ SDCC 工程 · STM32 工程导出与桌面端真编

<sub>Pure-frontend 8051 / STM32 virtual lab · no runtime dependency · offline-ready · optional Windows desktop build</sub>

<p align="center">
  <a href="https://sept-moon.github.io/mcu-virtual-lab/">在线体验</a> ·
  <a href="https://github.com/Sept-Moon/mcu-virtual-lab/releases">下载桌面版</a> ·
  <a href="https://github.com/Sept-Moon/mcu-virtual-lab/issues">反馈 Issue</a> ·
  <a href="CONTRIBUTING.md">参与贡献</a>
</p>

> 2026-12-06 起账号改名为 `Sept-Moon`，在线地址随之变为新域名。旧域名 `syh-student.github.io/51-mcu-virtual-lab/` 已失效（GitHub Pages 不跟随改名跳转），浏览器里的本地工程按域名隔离，旧地址下存的工程不会自动带过来，请在新地址重新保存一次。

</div>

![演示：写代码 → 运行 → 流水灯 → 时序图](docs/screenshots/demo.gif)

## 这是什么

一个把"写代码 → 编译 → 看现象 → 量时序"压进同一个网页的 MCU 学习工具。

- **不用等硬件**：没有开发板、没有 USB 线、没有烧录器，双击一个 HTML 就能开始。
- **不用装工具链**：自带 C51 教学级解释器，编译和运行都在本地浏览器里完成，不联网。
- **看得见波形**：每个引脚的电平变化都被记录下来，可以像逻辑分析仪那样量时间差。
- **37 讲找得到**：讲义目录按芯片分成五组，组头可折叠、顶部可搜索标题和章节，跨 30 多讲也能两步定位。

它不试图替代商业 IDE + 真板子，目标是**把入门的反馈回路缩短到一秒**：改一行，按 F5，立刻看到哪盏灯亮了、数码管显示什么、串口吐出了什么。

## 亮点速览

| 亮点 | 说明 |
| --- | --- |
| 浏览器内闭环 | 写代码、编译运行、看开发板现象、量时序在同一页面完成；自带教学级解释器，不联网也能跑 |
| 六款芯片可切换 | STC89C52RC、STC15F2K60S2、STC12C5A60S2、STC8A8K64S4A12、STC8H8K64U、STM32F103C8T6，板级面板与寄存器模型随型号同步切换 |
| 工程可导出带走 | 支持导出 C51 `.uvproj` 与 SDCC 工程；STM32 可导出 `.uvprojx` 工程包，桌面端能用随包精简工具链真编出 hex 并装回虚拟 Flash |
| 引脚时序可测量 | 引脚电平与串口收发进入波形，支持时间窗口、缩放、光标 A/B 测 Δt，可导出 PNG / CSV |
| 37 讲配套例程 | 讲义按芯片分组、顶部可搜索，例程可一键载入运行，并按端口、数码管、串口等实测值给出判定 |
| 电路实验台 | 元件库拖拽连线、撤销重做、网格吸附、滚轮缩放，原理图 ↔ PCB 双视图与参数计算器 |
| 可选桌面版 | Windows 独立窗口，与网页共用同一套页面内核；不想装浏览器环境时可直接用 |

## 界面

| 开发板：8 个 LED、数码管、点阵、键盘一屏看全 |
| --- |
| ![开发板](docs/screenshots/board.png) |

| 写代码：编辑器 + 工程树 + 编译输出 | 时序图：引脚波形与光标测量 |
| --- | --- |
| ![写代码](docs/screenshots/code.png) | ![时序图](docs/screenshots/scope.png) |

| 引脚板：40 脚实物排布 | 硬件实验室：电路实验台 |
| --- | --- |
| ![引脚板](docs/screenshots/pins.png) | ![硬件实验室](docs/screenshots/hardware.png) |

| 讲义目录：按芯片分组，顶部搜索 |
| --- |
| ![讲义目录](docs/screenshots/lesson-nav.png) |

| STC12 七讲：第 26～29 讲已补齐 | 第 28 讲：真实 PCA 捕获 |
| --- | --- |
| ![STC12 讲义](docs/screenshots/stc12-lessons-29.png) | ![PCA 捕获](docs/screenshots/stc12-28-pca-signal.png) |

| 例程判定：SPI 读回 Flash ID | 第 28 讲判定：5000 / 10000 计数 |
| --- | --- |
| ![SPI 判定](docs/screenshots/stc12-26-spi.png) | ![PCA 判定](docs/screenshots/stc12-28-pca-compare.png) |

| 第 30 讲：STC8 硬件 SPI + 串口2 | 运行后：读回 Flash ID 并回显 |
| --- | --- |
| ![STC8 第 30 讲](docs/screenshots/stc8-lesson-30.png) | ![STC8 运行](docs/screenshots/stc8-lesson-30-run.png) |

| STC8H：T2 外部计数卡片（初值/重装/溢出/边沿） | 390px 窄屏：USB 卡片折叠与工具行不溢出 |
| --- | --- |
| ![STC8H T2 外部计数](docs/screenshots/stc8h-t2.png) | ![STC8H USB 折叠窄屏](docs/screenshots/stc8h-usb-fold-390.png) |

| STM32：TIM2/3/4 编码器 1/2、外部时钟 2（ETR）、ITR 复位/触发 | STC8H：字符串描述符与多类型端点（批量/中断/同步） |
| --- | --- |
| ![STM32 TIM 编码器 / 外部时钟 2 / ITR 面板](docs/screenshots/stm32-tim-modes.png) | ![STC8H USB 字符串描述符与端点类型](docs/screenshots/stc8h-usb-str.png) |

手机上也能用（开发板页会自适应竖屏）：

<img src="docs/screenshots/mobile.png" alt="移动端" width="320">

> 顶部演示 GIF 由 `npm run shots:demo` 录制生成，其余截图由 `npm run shots` 用真实浏览器渲染生成，改界面后可以一键重拍，不存在"图文不一致"；桌面版四张是 1440×900 的 Electron 窗口实拍（`npm run shots:desktop`）。

桌面版和网页共用同一份页面内核，但窗口外壳已经改成软件式结构：单行自绘标题栏、收进标题栏的「菜单」下拉和窗口控制，不再是浏览器的网页页头。桌面窗口直接用线上那套 **深夜仪表台深色皮肤**：`#0a0b0e` 底、`#14161c` 卡片、发丝边框、`#3f9ad6` 柔和蓝强调色，和网页端观感一致；桌面固定深色，不提供浅色切换。分段控件的选中块是方块滑块（4px 圆角），两端同一套形状，颜色跟随各自主色。IDE 的功能密度、工程树和快捷键都保留，没有照搬手机的单列布局。

| 桌面版 · 写代码 | 桌面版 · 硬件实验台 |
| --- | --- |
| ![桌面版写代码](docs/screenshots/desktop-code.png) | ![桌面版硬件实验台](docs/screenshots/desktop-hardware.png) |

| 桌面版 · 原生开发板 | 桌面版 · 菜单收进标题栏 |
| --- | --- |
| ![桌面版开发板](docs/screenshots/desktop-board.png) | ![桌面版菜单](docs/screenshots/desktop-menu.png) |

## 桌面版（Windows）

如果不想依赖浏览器、或者想要一个独立的桌面窗口，可以直接用打包好的 Electron 版。

| 版本 | 文件 | 特点 |
| --- | --- | --- |
| 单文件免安装版 | `McuLab-2.3.48-win-x64.exe`（110.90 MB） | 双击即用，不写注册表；首次启动会解压到临时目录 |
| 安装版 | `McuLab-Setup-2.3.48-x64.exe`（127.13 MB） | 可选安装目录、创建桌面快捷方式、可从"应用和功能"卸载 |
| 绿色 zip 包 | `McuLab-2.3.48-win-x64.zip`（159.31 MB） | 一次性解压后直接运行，无需每次启动自解压；冷启动更快（见 `docs/desktop-portable-startup.md`） |

三个 2.3.48 包内 `sw.js` 均为 `c51lab-v98`（仅保留 zh-CN / en-US 语言包）；SHA-256 见 Release 里的 `SHA256SUMS.txt`（覆盖单文件便携 exe、安装版 exe 与绿色 zip）。本仓发布流程上传两个 exe、绿色 zip 与 `SHA256SUMS.txt`，不提供 `latest.yml`。绿色 zip / 目录包冷启动实测见 `docs/desktop-portable-startup.md`。已发布版本也可以从 [Releases](https://github.com/Sept-Moon/mcu-virtual-lab/releases) 页面下载。

- 桌面版仍然是**离线**的：`index.html`、`hardware.html`和虚拟机都在安装包里，不联网也能运行；首次打开是一个空白 `main.c`。
- 文件选择器（"打开文件夹 / 磁盘工程"）在 Electron 里可用，权限只给本地文件选择，不开放 Node API。
- 安装包**未做代码签名**，Windows SmartScreen 可能显示"未知发布者"；点"更多信息 → 仍要运行"即可。这是个人项目的正常现象，不是文件损坏。
- 首次启动会在 `%APPDATA%\MCU实验台` 下保存窗口和本地工程缓存；卸载安装版不会自动删除这些缓存，需要的话手动清理。
- 桌面窗口会记住上次的大小、位置和最大化状态；重复启动会唤醒已开着的窗口，不会叠出多个实例。
- 桌面版有独立的标题栏：显示工程名、当前文件、未保存点和最小化 / 最大化 / 关闭按钮；标题栏可拖动，窗口四边仍可拉伸。
- 桌面版采用与线上一致的「深夜仪表台」深色视觉：`#0a0b0e` 底、发丝边框卡片、柔和蓝强调色，标题栏与菜单同一套配色；桌面窗口固定深色，不提供浅色切换。
- 从 Motion Prompt 264 条动效总表里选了 6 个克制动效：页面淡入转场、模态卡片缩放、Toast 滑入、按钮按压缩放、运行状态点脉冲、分段控件滑块；时长控制在 240–300ms，不做光标跟随、全屏扫屏或常驻装饰动画。（网页端为标准 iOS 浅色 / 深色皮肤，桌面深色皮肤保留切页淡入与提示动效。）
- 菜单收进标题栏的「菜单」按钮，按 IDE 习惯分成「文件 / 编辑 / 视图 / 运行 / 帮助」；进入子菜单后可返回，`Esc` 或点击外部关闭，关闭后焦点回到菜单按钮。
- 「保存工程文件」在桌面版使用系统保存对话框，直接写 `.c51proj.json`；「打开工程文件」使用系统打开对话框，支持 `.c51proj.json` 和 C51 工程文件 `.uvproj / .uvprojx`，不再走浏览器下载目录。
- 「文件 → 导出 C51 工程（.uvproj）」生成带 `.uvproj`、源码和导入说明的 ZIP；导出器会按当前工程芯片选择器件与头文件，STC15 工程不再套 89C52 模板。「文件 → 导出 SDCC 工程（实验性）」生成带 `Makefile`、兼容头、芯片头和源码的 ZIP；SDCC 包会在导出副本里自动把 `sfr` / `sbit` / `sfr16` / `interrupt` 和 `code` / `data` / `xdata` 等 C51 写法转成 SDCC 关键字，C51 包保持原源码；STC15 / STC12 / STC8 还会附带按芯片资料地址表生成的 `STC15F2K60S2.H` / `STC12C5A60S2.H` / `STC8A8K64S4A12.H`，直接 `#include` 即可；STC15 头还会带入 `PWMC`、`PWM2T1`～`PWM7CR` 等扩展 RAM 宏。STC8 的 C51 包自带 `STC8A8K64S4A12.H` 与 `REGX52.H` 垫片，Include Paths 已指向 `.\include`；SDCC 包已用 4.4.0 真实编译通过。真板烧录仍由厂商 IDE + 下载工具完成，软件不假装能直接烧。
- 时序图页的「导出 PNG / CSV」和网页版行为一致：点一下直接写进系统「下载」文件夹，重名自动加序号（`MCU时序图 (2).png`），不再弹「另存为」对话框；导出完成后控制台会提示具体文件名，失败时提示重试。
- 「帮助 → 关于 MCU 实验台」显示当前应用版本和 Electron 版本；工程名或当前文件变化时，标题栏同步更新。
- 「帮助 → 检查更新…」点一下就去查 GitHub 上的最新 Release，弹窗里并排显示**当前版本**和**最新版本**：有新版标蓝并给出「去下载新版本」，已经是最新则标绿。GitHub 连不上时自动退到 jsDelivr 读 `package.json` 里的版本号；两边都失败只会明确说"连不上更新服务器"，不会瞎编版本号，也可以直接点「打开 Release 页」。

从源码运行 / 打包：

```bash
npm install
npm run desktop          # 开发模式，直接开 Electron 窗口
npm run test:desktop     # 真实 Electron 桌面壳回归（Windows 桌面环境）
npm run shots:desktop    # 重拍桌面版 README 截图
npm run arm:slim         # 抽取随包分发的精简 ARM 工具链（打包前必须先跑）
npm run dist:portable    # 生成免安装版：dist/McuLab-<版本>-win-x64.exe
npm run dist:installer   # 生成安装版：dist/McuLab-Setup-<版本>-x64.exe
npm run dist:dir        # 生成绿色目录包：dist/win-unpacked/
npm run dist:zip        # 生成绿色 zip 包：dist/McuLab-<版本>-win-x64.zip
npm run dist:release    # 一次产出 portable + installer + zip（发布流程使用）
```

> `dist/` 已在 `.gitignore` 里，构建产物不提交到仓库；发布时通过 GitHub Release 上传两个 exe 与绿色 zip。
>
> `npm run arm:slim` 会把本机完整工具链里 IDE 用得到的 60 个文件（约 60 MB）挑到 `desktop/vendor/arm-gcc-slim/`，并自检一遍（清空 `PATH` 真编一套示例）。这份目录同样不进仓库（`desktop/vendor/` 已忽略），打包时由 `extraResources` 拷进安装目录的 `resources/vendor/`；机器上没有完整工具链时加 `--download` 让脚本自己下官方包。
>
> 发布流程：推一个 `v*` tag（例如 `v1.0.0`）会触发 `.github/workflows/release.yml`，在 GitHub 的 Windows runner 上先 `node tools/make-arm-slim.js --download` 备好工具链，再重新打包并自动创建 Release、上传两个 exe、绿色 zip 和 `SHA256SUMS.txt`（SHA-256 覆盖三个包）；也可以在 Actions 页面手动运行并填 tag。

## 快速开始

**在线**：打开 <https://Sept-Moon.github.io/mcu-virtual-lab/>。

**本地**：下载仓库，双击 `index.html`，用 Edge / Chrome 打开。无需联网、无需服务器。

```bash
# 从源码构建（改 src/ 之后必须重新生成根目录的 index.html）
python build.py

# 整套回归，纯 Node，不依赖浏览器
npm test

# 桌面壳回归（真实 Electron 窗口，Windows 桌面环境）
npm run test:desktop
```

> 「连接电脑上的文件夹（磁盘工程）」需要 File System Access API，只有 Edge / Chrome 支持；其余功能所有现代浏览器可用。

## 功能

### 写代码

- **C51 教学级解释器**：变量、数组、函数、`static`、`typedef`、`struct`（含结构体数组与嵌套）、`if/while/for/do/switch`、内置 SFR 名；支持 `16.0` 这类浮点常量、`(int)` / `(unsigned char)` 强制转换和 `P3.0` 点号位名。
- **IDE 式多文件工程**：Project → Target → Source Group，逐文件编译后链接；`static` 按文件隔离，`extern` 跨文件引用；工程树支持多级文件夹与拖拽换组。
- **C51 工程导入**：开工程支持 `.uvproj / .uvprojx`：选中工程文件后，再选它所在目录，按工程文件里记录的路径把 `.c/.h` 读进来；也可以直接用「打开文件夹」读写原工程。
- **源码编码**：按字节读取，自动识别 UTF-8、UTF-8 BOM、GBK / GB18030（含四字节生僻字和 emoji）以及带 BOM 的 UTF-16；每个文件独立记录原编码和 CRLF/LF 换行，保存、改名和导出 ZIP 时按各自原编码写回。新用户首次打开默认 UTF-8；已有工程里新建文件会继承当前工程里占多数的编码和换行。状态栏的编码下拉可切换保存编码，右侧 `↻` 可按所选编码重新读取原文件；识别不了的编码会标成琥珀色“不确定”，不会静默当成 UTF-8。纯 ASCII 的旧文件会跟随工程里带中文的文件，避免在 GBK 工程里加一行注释就变成 UTF-8。
- **IDE 手感**：语法高亮、自动缩进、括号配对、自动补全、`Ctrl+/` 注释、断点、单步（进入/越过/跳出）、调用栈、查找替换、F12 跳转到定义；顶部「专注代码」可临时收起开发板，把宽度让给编辑器。工程菜单「工程快照…」支持快照重命名、导出单个/全部 JSON、导入校验与合并去重；问题面板可点上/下一个错误（F8 / Shift+F8）在诊断间循环跳转并定位高亮当前行。
- **中英文界面**：右上角 `EN / 中文` 一键切换并记住选择；IDE、快捷键、功能板丝印、引脚板与电路实验台界面均提供英文，讲义正文保持中文，避免代码与作业内容被误翻。
- **结构化编译输出**：级别 / 文件 / 行号 / 说明，可筛选、点击跳转；不是一坨日志。
- **工程可带走**：存成 `.c51proj.json` 换台电脑继续改；工程文件带 `chipId`，打开后按原芯片构建，旧工程缺省按 STC89C52RC；也能把当前代码压成分享链接。
- **六颗芯片**：顶部型号下拉可在 STC89C52RC / STC15F2K60S2 / STC12C5A60S2 / STC8A8K64S4A12 / STC8H8K64U / STM32F103C8T6 间切换。STC8H8K64U（2.3.48）为 24 MHz 1T 内核：64 KB Flash / 8 KB XRAM，T0~T4、UART1~4、SPI 四组引脚、硬件 I2C 四组引脚（含 P7.7/P7.6）、15+1 路 12 位 ADC（通道 15 内部 1.190 V 基准）、高级 PWM PWMA/PWMB 各 4 通道（互补 N、死区 DTR、MOE、引脚组切换、中断 26/27）、MDU16 硬件乘除法器、看门狗、EEPROM/IAP 与模拟比较器；侧栏有「高级 PWM · PWMA / PWMB」「MDU16 乘除法器」「串口 3 / 4」「USB 从机 · 枚举与端点」卡片，可编程时钟输出覆盖 T0~T4，C51 / SDCC 均可导出；2.3.40 已补 B 版 4P2N 比较器与 T3/T4 时钟输出，2.3.41 补 USB 从机协议层（EP0 枚举、EP1 IN/OUT 收发回显、中断向量 24 与简化主机），2.3.42 把简化主机扩到 EP1~EP5 多端点调度、端点选择与第四套示例，2.3.43 桌面版沿用网页同一套皮肤并重打桌面包，2.3.45 为主机补两阶段配置描述符读取（先读 9 B 头再按 wTotalLength 读全长，支持 >64 B 多包）、通用控制传输（标准/类/厂商请求、IN/OUT 数据阶段、STALL、超时重试）、EP5 FIFO、USB 协议分析仪与主机控制请求面板（GET_STATUS / GET_CONFIGURATION / GET_INTERFACE / 厂商 OUT→IN 一键发起，另可展开「自定义 SETUP」填写任意 bmReq/bReq/wValue/wIndex/wLen 与 OUT 数据；分析仪支持按错误或 EP0~EP5 筛选，并带「最新 / 复制详情 / 导出当前筛选 CSV」、自动跟底与手动选行保留滚动位置），新增第五套「长配置描述符 + 控制传输」示例（88 B 配置描述符、EP1~EP5、厂商写读回环），并新增 USB 字符串描述符（语言 ID 0x0409 与制造商/产品名/序列号，UTF-16LE 解码）与多类型端点示例（EP1 批量 64 B、EP2 中断 8 B 周期 10、EP3 同步 16 B），主机访问未声明端点/方向不符/同步端点批量收发会 STALL 并记入协议分析仪；第六套「USB 字符串描述符 + 多类型端点」示例已加入示例列表；2.3.47 起同步端点按 wMaxPacketSize 分帧排队并模拟 NAK/STALL/数据翻转与 FIFO 排空，字符串描述符支持 UTF-16LE 与多语言语言 ID，主机可自动读取 4 条字符串并缓存 GET_STATUS / GET_INTERFACE / GET_CONFIGURATION / SET_INTERFACE / SET_FEATURE / CLEAR_FEATURE 等标准请求结果，界面同步显示待发/停止状态与自动读取按钮；2.3.48 起增加 1 ms 帧节拍下的端点帧调度/带宽预算（同步每帧包数、批量每帧窗口、中断按 bInterval 轮询，超预算丢弃/窗口外 NAK 计数），枚举自动读取字符串改为可开关（默认关闭以兼容旧流程），演示固件支持 GET_STATUS / SET_FEATURE / CLEAR_FEATURE / 类接口 IN 等请求，并新增第七套「复合端点 + 类请求 + 端点停止」示例。另有第 34～37 讲 STC8H 讲义，详见 `docs/chips/stc8h8k64u.md`。切到 STM32F103C8T6 时主界面「开发板」整块换成一块完整开发板（8 位数码管 + 74HC138 译码器 + 74HC595 锁存器、8×8 点阵屏、4×4 矩阵键盘、4 个独立按键、无源蜂鸣器、RTC 钮扣电池、24C02 EEPROM 座、CH340 USB 转串口、AMS1117-3.3、电源开关、Micro-USB、8 个 LED、ADC 电位器、BOOT 跳线、复位键、SWD 排针、DS18B20 / DHT11 口、红外接收、WiFi 接口、PA / PB / PC 三组 IO 排针、5V·GND 端子，共 28 项；整板纯色平涂、不含任何渐变，同类元器件与 8051 板同一套画法；可点的是 33 个 GPIO，PA13 / PA14 由 SWD 排针体现），代码页换成寄存器写法的骨架，讲义页顶部写明只覆盖 8051；「引脚板」tab 置灰（引脚在开发板排针上），「硬件工具」四块写明只支持 8051 系列。STM32 工程能新建、保存、导出 MDK-ARM 工程。桌面版会自动找 `arm-none-eabi-gcc`（依次是随安装包分发的精简工具链、`ARM_GCC_DIR`、`%LOCALAPPDATA%\51Lab\toolchains\arm-gcc`、`~/.xpack`、`Program Files` 下的 Arm GNU Toolchain、`PATH` 任一处），找到就点「编译」直接出 hex 并装进虚拟 Flash 开跑，不用再来回导出。**安装包里已经带了一份精简工具链**（只留 Cortex-M3 / `-O0` / `-nostdlib` 纯 C 编译要用的 60 个文件，约 60 MB，含许可证），所以装完就能编，不用联网也不用手动装；机器上另有完整工具链时也能用。网页版没有本地编译器，仍走导出 + 载入固件。切芯不原地改旧工程：先保存并写入「快照」，再选择“新建空白工程”或“复制源码并新建”；Build target、自动补全、中断向量、功能板丝印和引脚板都会跟着当前芯片走。STC15 已支持 T0/T1 的 12T/1T、T2 自动重装（向量 12）、`AUXR` / `IE2` / `P4` / `P5`、8 路 10 位 ADC、8/7/6 位 PWM、16 位软件 PWM、UART2（8/9 位帧）、SPI 主机/从机与 `CPOL/CPHA`、可编程时钟输出，以及 PCA 的 16 位捕获、`ECOM+MAT` 比较/软件定时器和中断 7；STC12C5A60S2 已到 L4：GPIO、T0/T1 12T·1T、INT0/INT1、UART1（含 `SMOD0=1` 的 FE、`S1BRS` 的 BRT 源）/UART2（方式 0/1/2/3，BRT 或固定波特率）、硬件 SPI、8 路 10 位 ADC、2 路 PCA（9 位 PWM、捕获、比较、软件 PWM）、P4 切脚、T0/T1 时钟输出和 LVD 中断 6。STC8A8K64S4A12 为 2.3.16 可切换预览 + 导出闭环：已接入核表、P0～P7、T0/T1/T2（T2 向量 12）、UART1（T1/T2 两种波特率源）、16 路 12 位 ADC、4 路 PCA/CCP/PWM，以及第二批 L4 外设硬件 SPI（`P_SW1` 四组引脚）和串口2（`S2SM0` 单选 8/9 位、波特率固定来自 T2、`P_SW2.0` 切到 P4.0/P4.2），C51 / SDCC 工程可导出；2.3.14 又接入看门狗、片内 EEPROM（IAP）和模拟比较器，并把 P4～P7 以字节+位图形式摊到板级面板；2.3.15 补齐第 19 章 Enhanced PWM（8 通道、双翻转点、`Cn_S` 引脚切换、故障检测、中断 22/23）；2.3.16 加「互补 + 死区」一键预设。
- **STM32 外设（2.3.30–2.3.38）**：`I2C1` 主机 + 板载 `AT24C02`（默认 PB6/PB7，`AFIO_MAPR` bit1 可重映射到 PB8/PB9；标准/快速模式按 `CCR` 计算，支持 START/STOP、重复 START、地址/数据 NACK、1 ms 写周期忙等；板载 256 字节 EEPROM 以 16×16 网格显示，非 `FF` 单元高亮，可点选地址手动写入或一键清空，复位不清 EEPROM）。`USART1/2/3` 均支持发送与接收：发送分开计数，USART2 走 PA2/PA3、USART3 走 PB10/PB11，波特率分别按 APB1/APB2 时钟计算；接收侧为 64 字节队列 + RXNE/RXNEIE 中断（IRQ 37/38/39），面板「RX 注入」可向 USART1 注入文本。`TIM2/TIM3/TIM4` 三颗通用定时器均支持 4 通道 PWM、更新/比较中断（异常 44/45/46）；TIM3 支持 `AFIO_MAPR` bit11:10 部分/完全重映射（PB4/PB5 或 PC6–PC9），TIM4 固定 PB6–PB9。板载 8 位七段数码管由 74HC595（SER/SRCLK/RCLK = PB12/PB13/PB14）+ 74HC138（A/B/C = PA8/PA11/PA12）驱动，按位选与锁存时序逐段点亮板面 56 段（兼容先选位/先锁存两种扫描顺序）；无源蜂鸣器接 PB15，内核按最近边沿估算翻转频率并驱动板面声波脉冲。8×8 点阵与数码管共用同一 74HC595+74HC138 显示缓冲，面板页签切换显示目标（行字节 bit7→bit0 对应左→右列）。I2C1 总线新增 0x68 RTC（DS1307 兼容 BCD 秒/分/时/日/月/年寄存器，纽扣电池供电，MCU 复位保持走时；面板卡片显示时钟/寄存器并可「同步本机时间」）。PC14 接 DS18B20 单总线温度（1-Wire 复位/存在脉冲、0xCC/0x44/0xBE、9 字节暂存器与 CRC8、12 位 0.0625 °C/LSB），PC15 接 DHT11 温湿度（20 ms 起始、40 位响应、5 字节含校验和）；环境温湿度由传感器卡片滑杆控制（0~50 °C / 20~90 %RH，共用环境温度，MCU 复位保留）。2.3.38 新增 **TIM1 高级定时器**（4 路主输出 + 3 路互补输出、BDTR 死区四段编码、MOE/AOE/BKE/BKP 刹车与 BKIN 输入、重复计数器 RCR、更新/比较/刹车中断异常 41/43/40、TIM1 部分重映射 PA7/PB0/PB1 + BKIN PA6）、**IWDG 独立看门狗**（LSI 40 kHz、解锁/重载/启动键值、7 档预分频、超时复位并记录复位原因与次数）、**内部 RTC**（BDCR RTCEN/RTCSEL 选 LSE/LSI/HSE÷128，20 位预分频、32 位秒计数、闹钟/秒/溢出标志、RTC 中断 IRQ3/异常 19，备份域跨复位保留）与 **内部 Flash 控制器**（KEYR 解锁、CR 页擦/整片擦/半字编程、SR EOP/PGERR/WRPRTERR；末页 `0x0800FC00` 1 KB 保留作掉电保存数据页，跨复位/重新装载固件保留），示例固件增至 20 个（新增 `TIM1 互补 PWM`、`IWDG 看门狗`、`内部 RTC 闹钟`、`Flash 数据页`），面板新增 TIM1 互补 PWM/死区/刹车卡片（主/互补引脚与占空比、MOE、BKIN 刹车按钮）与 IWDG / 内部 RTC / 内部 Flash 系统外设卡片（喂狗按钮、剩余时间进度条、秒/闹钟标志、数据页首字与清空按钮）。边界：2.3.45 起 USART1–3 RX 支持线路逐位采样、起始位校验、帧错误 FE/校验错误 PE/9 位帧与 EIE/PEIE 错误中断；TIM2–4 支持向下计数、中央对齐、输入捕获（ICxPSC、CCxP、CCxOF、CCxIE）、编码器模式 1/2/3（3 为双沿；SMS 位域已按 RM0008 重构：复位 100 / 门控 101 / 触发 110 / 外部时钟 1 为 111，外部时钟 2 由 ECE bit14 使能）、ITR 复位/门控/触发从模式（含 TIM5 更新事件作为 ITR3 源）、TRC 捕获（CCxS=3）与 ETF/ETPS/ICxF 滤波采样判决（按采样数逐次判定，fDTS 分频仅记录口径）；仍未建模 TIM5 通道/输出比较/输入捕获/编码器、滤波按 fCK_INT 周期精确计时与 DMA/SPI2/I2C2；I2C 只建模主机，TIM1 完全重映射需 PE 口（48 脚封装不支持，记告警并退回默认引脚），蜂鸣器只出视觉与频率读数不出声，RTC 按虚拟时间走时（1 虚拟秒 = 1 s 仿真时间），DS18B20 只支持 0xCC+0x44/0xBE 且无寄生供电，DHT11 做 1 °C / 1 %RH 整数分辨率、起始低电平阈值放宽到 15 ms。
- **按芯片导出 C51（.uvproj）/ SDCC 工程**：来源菜单或桌面「文件」菜单可导出 C51 工程（`.uvproj`、源码、导入说明）和 SDCC 工程（`Makefile`、兼容头、源码）。C51 导出会按当前 `chipId` 生成：STC89C52RC 仍用 `AT89C52`（8 KB Flash、12 MHz）骨架；STC15F2K60S2 改成 `STC15F2K60S2` 器件、60 KB Flash、2 KB SRAM、`STC15F2K60S2.H` 寄存器文件和 `include/REGX52.H` 兼容垫片；STC12C5A60S2 生成 60 KB Flash、1280 B SRAM、`STC12C5A60S2.H` 寄存器文件，并提示安装 STC 器件包；STC8A8K64S4A12 生成 64 KB Flash、8 KB XRAM、256 B IRAM 的工程，包内自带 `include/STC8A8K64S4A12.H` 和转向它的 `REGX52.H`，Include Paths 指向 `.\include`，不依赖目标 IDE 的器件包头。STC-ISP 6.86 默认把头文件装在 `C51\INC\STC`；Keil 默认只查 `C51\INC`，编译报 C318 时把该子目录加入 Include Paths，或把对应型号头文件复制到 `C51\INC`。SDCC 包仍是实验性骨架，但导出时会自动生成一份改写副本：`sfr` / `sbit` / `sfr16` / `interrupt` / `using` 转成 `__sfr` / `__sbit` / `__sfr16` / `__interrupt` / `__using`，`code` / `data` / `xdata` 等转成 `__code` / `__data` / `__xdata` 等；注释和字符串不改。STC15 / STC12 / STC8 还会附带按芯片资料地址表生成的 `include/STC15F2K60S2.H` / `include/STC12C5A60S2.H` / `include/STC8A8K64S4A12.H`，并各带一个 `STC15.H` / `STC12.H` 转发头；标准 8051 SFR 由 `<8051.h>` 提供，扩展 SFR 和位才写入芯片头。生成头与芯片资料头逐项核对：STC12 为 55 个 SFR / 21 个位，STC15 为 81 个 SFR / 42 个位，STC8 覆盖 P00～P77 位名以及本版建模的 ADC/PCA 寄存器（I2C 的 5 个扩展 SFR 用 `XBYTE` / `__xdata` 绝对地址宏，因为 `sfr` 只认 80H～FFH），重叠项地址全部一致。`sfr16` 会按低字节地址打包转成 `__sfr16`；STC15 头还会带入 `PWMC`、`PWMCH`、`PWMCL`、`PWMCKS` 和 `PWM2T1`～`PWM7CR` 等扩展 RAM 宏（宏体已改成 `__xdata`）。芯片头是地址表生成，不是芯片资料头文件逐字复制；芯片资料头文件里的其它自定义宏不会逐条搬运。已用导出器实际生成 STC12 / STC15 / STC8 三套 ZIP，在 SDCC 4.4.0 上 `sdcc -c`、链接、`packihx` 全通过（`firmware.hex` 440 B / 448 B / 414 B；STC8 样例访问本版建模的 ADC/PCA 寄存器）。两个包都不包含烧录器。
- **空白起步**：首次打开不预置例程，只有一页空白的 `main.c`；直接写自己的代码，编译、运行、断点和开发板都照常使用。
- **讲义与例程**：IDE ▸ 讲义 里有 37 节知识点（端口输出、软件延时、按键消抖、数码管、LCD1602、LCD12864 图形模式、定时器中断、串口、外部中断、矩阵键盘、UART2 + SPI Flash、16 位软件 PWM、PCA 16 位捕获、UART2 9 位帧地址过滤、PCA 16 位比较定时器、SPI 主机 WCOL 写冲突、UART2 第 9 位奇偶校验、STC12 ADC 采样、PCA 9 位 PWM、UART2 + BRT、硬件 SPI 主机、LVD 中断 6、PCA 16 位真实捕获、T0 时钟输出 + UART1 FE、STC8H USART3/高级 PWM/MDU16、STC8H 比较器 B/T3 时钟/USB 接入、STC8H USB 枚举回显、STC8H USB 多端点回显等），每节给预期现象、要点和配套例程；每节都附一段配套例程——第 1～15 讲入门例程（点灯、闪烁、流水灯、按键控制、流水+按键、按键计数、数码管、LCD1602、蜂鸣器、综合计数、矩阵键盘、定时器秒表、串口 Hello、外部中断、串口回显），第 16～22 讲 STC15（UART2 + SPI Flash、16 位软件 PWM、PCA 16 位捕获、UART2 9 位帧、PCA 16 位比较、SPI 主机 WCOL、UART2 奇偶校验），第 23～29 讲 STC12（ADC 8 档灯柱、PCA 9 位 PWM 呼吸灯、UART2 + BRT 回显、硬件 SPI 读 JEDEC ID、LVD 中断 6、PCA 真实捕获（5000/10000 计数）、T0 时钟输出 + UART1 FE），第 30～32 讲 STC8（SPI 读 Flash ID + 串口2 上报；看门狗 131 ms 窗口 + EEPROM 上电计数；比较器对 1.344 V 越限并把结果送出 P4.1），第 33 讲 LCD12864 图形模式（GDRAM 画边框和心形），以及第 34～37 讲 STC8H（PWMA/PWMB + MDU16 + UART3 打印；比较器 B + T3 时钟 + USB 接入与设地址；USB 枚举 + EP1 回显；多端点 EP1~EP3 各自回显），都可一键复制，也都支持「载入并运行」：先给当前工程留一份「快照」，再新建对应芯片工程写入例程，运行后按端口、数码管、串口、SPI Flash、ADC、PWM、MDU16 或 USB 端点的实测值给出判定，并可直接跳到开发板看结果。
- **移动端编辑**：窄屏下编辑器正文放大到 16px（避免 iOS 聚焦时整页放大），下方有 Tab / `{}` / `()` / 引号 / 分号 / `//` / `/* */` / 方向键 / 撤销重做工具条，按钮走和键盘同一套编辑逻辑；软键 36px 高，点按时不抢编辑器焦点和选区，失焦后仍按上次记住的光标插入；末尾「收起」主动收键盘；键盘弹出/收起时光标所在行自动滚回视野。横向超出的代码右侧渐隐，并提示「↔ 横向滑动」。
- **更新不打断编辑**：Service Worker 发现新版本时只在右下角提示，点「刷新」才切换；确认框支持 `Enter` 确认、`Esc` 取消。

### 开发板

- **功能板**：LED ×8、独立按键 K1～K4、4×4 矩阵键盘、数码管、LCD1602、蜂鸣器、直流电机（风扇）×1、AT24C02 EEPROM，1:1 矢量绘制。矩阵键盘行接 P1.7～P1.4、列接 P1.3～P1.0，列拉低读行、行拉低读列两种扫描写法都能读到键。电机默认 IN1=P3.0、IN2=P3.1、ENA 不接（避开 DS1302/XPT2046），AT24C02 默认 SCL=P3.2、SDA=P3.3。
- **板载器件**：DS1302 三线时钟、XPT2046 三路 AD、DS18B20 单总线温度、74HC595 驱动 8×8 点阵、红外 NEC 遥控、LM358 PWM 电压表、AT24C02 I2C 掉电保存与直流电机/风扇；开发板右侧「板载器件」面板按「时钟与采集 / 执行与存储 / 扩展模块」分组，可调时间、拧滑块、按遥控器、改电机/EEPROM 引脚、清空 EEPROM；桌面侧栏 300～344px 自适应，窄屏自动排成三列 / 两列 / 单列，中文优先 Noto Sans SC、回退微软雅黑 UI，技术数值用等宽字体，深色与浅色主题都适配；讲义页与电路实验台的界面文字沿用同一套字体栈和字号档位，电路画布/SVG 丝印保留技术字体。
- **STC15 片内串口2 / SPI**：切到 STC15 后侧栏展开「STC15 片内」分组。UART2 卡可直接从输入框往 RxD2 发字节、看程序回显，实时显示 `P_SW2.0` 切换后的 P1.0/P1.1 或 P4.6/P4.7、8/9 位帧、`RB8` 和 T2 算出的波特率；第 9 位可选 0/1，`S2SM2=1` 时只收地址帧。SPI Flash 卡内置一颗 GD25Q80（JEDEC `EF 40 18`），支持读 ID、读状态、页编程、4KB 扇区擦除和 64KB 十六进制预览，也能切成 MOSI→MISO 回环从机；`P_SW1` 可在 P1/P2/P5+P4 三组引脚间切换，选到无效的 11 组合会直接标「无效」；卡上还会显示主机/从机、`CPOL/CPHA`、采样边沿，从机模式可让外部主机发一字节并看 MISO 回读；接收按 2 级缓冲建模，连续多字节未读时按到达顺序读出，卡上显示 `RX n/2`。UART2 按 T2 波特率逐位排帧（11719 bps 下 10 位一帧约 0.85 ms，`S2TI` 到停止位才置位），SPI 主机 8 位在波形里画出 16 个带时间戳的 SCLK 边沿（375 kHz 一帧约 21.3 µs）。切到 STC8 后同一组卡片继续可用，但按 STC8 手册取值：SPI 由 `P_SW1.B3:B2` 选四组引脚（`11` 组合 = SS P3.5 / MOSI P3.4 / MISO P3.3 / SCLK P3.2，STC15 上却是无效组合），串口2 的 8/9 位只由 `S2SM0` 一位决定（8 位方式也是带起止位的 10 位帧），`P_SW2.0=1` 切到 RXD2_2=P4.0、TXD2_2=P4.2；串口条还会按 `P_SW1.B7:B6` 显示 UART1 当前的四组引脚（P3.0/P3.1、P3.6/P3.7、P1.6/P1.7、P4.3/P4.4）。
- **STC15 CCP 捕获 / 定时器**：同一分组有一张三行卡，显示 `CCP0~2` 的当前引脚、捕获/比较/PWM 模式和 16 位十六进制读数；程序配 `CAPP/CAPN` 后引脚边沿会把 `CH:CL` 锁存到 `CCAPnH:CCAPnL`，配 `ECOM+MAT` 后可按 `CCAPnH:CCAPnL` 比较并置 `CCF0~2`，`ECCF` + `EA` 走中断 7。`P_SW1` 的 `CCP_S1:CCP_S0` 支持 `P1/P3/P2` 三组，`11` 无效；PWM 卡显示 8/7/6 位模式和占空比。2.3.7 起卡片顶部新增「波形源」：选 CCP0/CCP1/CCP2、100 Hz 或 1 kHz，打开开关就把方波直接送到对应引脚，STC12/STC15 都能不飞线做真实捕获，边沿按虚拟时间精确锁存。
- **STC15 16 位软件 PWM / 可编程时钟**：新增两张卡。软件 PWM 用 PCA 高速输出 `ECOM+MAT+TOG`，中断里改写 `CCAPnH:CCAPnL`，卡片显示通道、实测 16 位周期、实测占空比和翻转频率；固定比较值测不出周期时回退到寄存器比较值。可编程时钟卡显示 `T0CLKO=P3.5`、`T1CLKO=P3.4`、`T2CLKO=P3.0` 和 `SysClkO`（P5.4 或 P1.6）的开关与频率，`INT_CLKO`、`CLK_DIV` 改动后实时刷新。
- **引脚板**：按 40 脚实物排布，同一份代码换个板面继续跑（STM32 工程没有 8051 引脚板，按钮置灰，引脚改在开发板排针上点）；芯片名与丝印跟随工程型号，STC15 工程会用 STC15 核；下方带 LCD1602 和串口输出窗，多文件工程会自动压平后运行。
- **时序真实**：12 MHz 晶振（89C52 机器周期 1 μs；STC15 / STC12 复位 12T，可用 `AUXR` 切 1T；STC8 的 T0/T1 由 `AUXR.T0x12/T1x12` 切 1T，T2 由 `T2x12` 切 1T）、定时器 0/1/2、外部中断 0/1、串口 1/2 收发与 STC15 硬件 SPI。2.3.8 起程序可见时间按语句耗时表逐条推进（空语句 2 µs、声明/控制语句 5 µs、表达式 4 µs 起，平均约 5 µs/条），不再量化到 50 µs 网格；UART1/UART2 都按波特率逐位排起始位、数据位和停止位。

### 时序图

- 记录一次运行的完整引脚波形，下次运行自动清空。
- 全程 / 200 ms / 1 s / 5 s 时间窗口，1×/4×/16× 横向缩放。
- 除 P0～P3 外，2.3.8 起串口发送也进波形：`U1 TX`、`U2 TX` 各占一条 1 位泳道，按波特率画出起始位、数据位和停止位。
- 光标 A/B 量 Δt、悬停读端口值、导出 PNG / CSV。

### 硬件实验室（`hardware.html`）

- **电路实验台**：元件库、拖拽连线、撤销重做、网格吸附、滚轮缩放、画布自动保存。
- **画板模拟**：原理图 ↔ PCB 双视图、网络表、DRC 检查。
- **参数计算器**：LED 限流、色环 / 贴片读数、分压、RC、三极管偏置、功耗校验。

## 快捷键

| 按键 | 功能 | 按键 | 功能 |
| --- | --- | --- | --- |
| `F5` / `Ctrl+Enter` | 运行 | `F9` | 切换断点 |
| `F10` / `F11` / `Shift+F11` | 单步越过 / 进入 / 跳出 | `F12` / `Ctrl+点击` | 跳转到定义 |
| `Ctrl+F` | 查找替换 | `Ctrl+Z` / `Ctrl+Y` | 撤销 / 重做 |
| `Ctrl+/` | 整行注释切换 | `Esc` | 退出全屏看板 |

## 项目结构

```text
.
├── index.html            # 构建产物：GitHub Pages 入口，不要手改
├── hardware.html         # 构建产物：硬件实验室（独立页面，iframe 加载）
├── src/
│   ├── index.template.html   # 页面骨架，构建时填入 CSS / JS
│   ├── style.css
│   ├── vm.js                 # C51 预处理 / 词法 / 语法 / 虚拟机 / 工程级链接
│   ├── hw.js                 # 8051 虚拟硬件模型（LED、数码管、按键、LCD、串口）
│   ├── arm.js                # ARM Cortex-M3 / Thumb 最小核（纯逻辑，可 Node 测）
│   ├── stm32f103.js          # STM32F103C8T6 芯片模型（RCC / GPIO / USART / TIM / …）
│   ├── arm-board.js          # 主界面 STM32 板级接线与板级视图
│   ├── stm32-demo.js         # STM32 示例固件生成器（手写 Thumb 机器码）
│   ├── stm32-firmware.js     # STM32 HEX / bin 固件装载与镜像校验
│   ├── stm32-export.js       # MDK-ARM（.uvprojx）工程包生成器
│   ├── encoding.js           # 源码编码识别与按原编码写回
│   ├── diagnostics.js        # 编译诊断与静态提醒
│   ├── lessons.js            # 讲义文本（知识点 + 可选例程；37 讲可载入运行）
│   ├── i18n.js               # 界面中英文词典与动态文案翻译
│   ├── desktop-menu.js       # 桌面标题栏菜单（文件 / 编辑 / 视图 / 运行 / 帮助）
│   ├── demo-firmware.js       # STC8 / STC8H 示例固件源码（独立模块，构建时内联到 app.js 之前）
│   ├── toolchain-export.js   # C51（.uvproj）/ SDCC 工程包生成器（纯函数，Node 可测）
│   ├── snapshots.js          # 快照名称校验、导入解析、合并去重与导出包装（纯函数，Node 可测）
│   ├── prob-nav.js           # 问题面板上/下一个错误的循环与边界规则（纯函数）
│   ├── app.js                # 界面、工程树、编辑器、时序图、分享
│   └── hardware.html         # 硬件实验室（单文件）
├── desktop/
│   ├── main.js               # Electron 主进程：窗口、外链、权限
│   └── preload.js            # 暴露窗口控制、工程打开/保存和只读版本信息，不开放 Node API
├── build/
│   ├── icon.ico              # Windows 应用图标
│   └── make_icon.py          # 图标生成脚本
├── build.py              # 把 src/ 拼成两个 HTML
├── test.js               # 虚拟机与硬件模型回归（159 条）
├── test-chip.js          # 第二颗芯片 STC15 定时器/中断/UART1 FE·溢出/UART2/SPI/CCP/时钟/T2 外部计数与重装寄存器/12T 切换重基准/内存边界回归（199 条）
├── test-chip8.js         # 第四颗芯片 STC8A8K64S4A12 核表/GPIO/定时器/T2 外部计数/UART1/ADC/PCA/SPI/UART2/硬件 I2C/增强型 PWM/故障注入/ETADC 示例/导出/内存边界回归（254 条）
├── test-chip8h.js        # 第六颗芯片 STC8H8K64U 核表/P0~P7/EAXFR/T3·T4/T2 外部计数/时钟输出/UART3·4/SPI/I2C/ADC/高级 PWM/MDU16/USB 枚举·分析仪·控制传输/长描述符示例 5/字符串描述符与多类型端点/同步端点流传输/多语言字符串/自动读取/标准请求缓存/帧调度与带宽/自动读取开关/示例 7 类请求/比较器 B/引脚冲突/导出回归（277 条）
├── test-c51-toolchain.js # 本机编译器通道：找安装位置、临时目录真编译、报错行号（7 条）
├── test-timing.js        # 语句耗时表、UART1/UART2 逐位帧与 TI/S2TI 时刻、串口波形边沿（13 条）
├── test-ui.js            # 极简 DOM 桩跑界面代码（树、编辑器、事件）
├── test-encoding.js      # 编码识别、写回与状态栏回归（30 条）
├── test-export.js        # C51 / SDCC 工程包结构回归（15 组）
├── test-lessons.js       # 讲义 UART2 + SPI Flash / 软件 PWM / PCA 捕获 / UART2 9 位帧 / PCA 比较 / SPI WCOL / UART2 奇偶校验 / STC12 ADC·PWM·BRT·SPI·LVD·PCA 捕获·时钟输出例程 / STC8 SPI + 串口2 / 看门狗+EEPROM / 比较器 / STC8H 四讲例程（222 条）
├── test-desktop.js       # 真实 Electron 窗口的桌面壳回归（24 项）
├── test-snapshot-nav.js  # 快照重命名/导入导出/合并去重与旧数据兼容、快照差异对比/恢复撤销、问题面板筛选后上/下一个错误跳转（68 条）
├── test-diagnostics.js   # 编译诊断与静态提醒
├── test-persistence.js   # 工程存档、空白启动与分享持久化
├── tools/
│   ├── shots.js          # 用 puppeteer 生成网页版 README 截图
│   ├── shots-tim-modes.js # 重拍 STM32 TIM2/3/4 编码器/外部时钟 2/ITR 面板截图
│   ├── shots-desktop.js  # 用真实 Electron 窗口生成桌面版截图
│   ├── minify-built.js   # 发布构建时用 esbuild 压缩内联 CSS/JS（可选，缺依赖自动跳过）
│   ├── desktop-harness.js  # 启动 Electron + 连接调试端口
│   ├── check-chip-ui.js  # 真实浏览器切芯验收与截图
│   ├── check-uart2-spi-ui.js  # STC15 UART2/SPI 板级验收与截图
│   ├── check-ccp-ui.js      # STC15 CCP 捕获/比较板级验收与截图
│   ├── check-stc15-batch3-ui.js # STC15 第三批 PWM/时钟/9 位帧/SPI 从机验收与截图
│   ├── check-export-ui.js   # STC15 导出确认框、chipId 快照与日志验收
│   ├── check-lesson-uart2-spi-ui.js # 第 16 讲 UART2 + SPI Flash 代码块、复制与 STC15 运行验收
│   ├── check-lesson-softpwm-ui.js # 第 17 讲软件 PWM 代码块、复制、占空比与窄屏验收
│   ├── check-lesson-pca-capture-ui.js # 第 18 讲 PCA 16 位捕获代码块、复制、CCP 卡与窄屏验收
│   ├── check-lesson-uart9-ui.js # 第 19 讲 UART2 9 位帧代码块、复制、地址过滤与窄屏验收
│   ├── check-lesson-pca-compare-ui.js # 第 20 讲 PCA 16 位比较代码块、复制、软件定时器与窄屏验收
│   ├── check-lesson-spi-wcol-ui.js # 第 21 讲 SPI 主机 WCOL 代码块、复制、写冲突与窄屏验收
│   ├── check-lesson-uart2-parity-ui.js # 第 22 讲 UART2 奇偶校验代码块、复制、DU/EU 与窄屏验收
│   └── verify.js         # 真实浏览器里验证交互（F12、文件夹等）
└── docs/
    ├── chip-architecture.md  # 多芯片架构约定（ISA / 芯片 / 板级三层）
    ├── chips/
    │   └── stc15f2k60s2.md   # STC15 内核现状、未实现项与测试证据
    └── screenshots/          # 截图产物
```

**构建流程**：

```text
src/*.js + style.css + index.template.html
                  │
           python build.py
                  │  + tools/minify-built.js（压缩内联 CSS/JS）
        ┌─────────┴─────────┐
   index.html          hardware.html
  （单文件 约 1727 KB）  （独立页面）
```

网页内核没有运行时 npm 依赖，拼字符串就是构建；桌面壳只在开发 / 打包阶段使用 Electron，产物仍把同一份 HTML 装进包里。

## 测试

```bash
npm test          # 十七套全跑，不依赖浏览器
npm run lint      # ESLint，源码零告警
npm run test:desktop  # 真实 Electron 窗口，Windows 桌面环境
npm run test:chip-ui  # 真实浏览器切芯验收（需要本机 Chrome）
npm run test:uart2-spi  # 真实浏览器 STC15 UART2/SPI 验收
npm run test:ccp-ui     # 真实浏览器 STC15 CCP 捕获/比较验收
npm run test:batch3     # 真实浏览器 STC15 第三批 PWM/时钟/9 位帧/SPI 从机验收
npm run test:export-ui  # 真实浏览器 STC15 导出确认框、chipId 快照与日志验收
npm run test:lesson-ui  # 真实浏览器讲义验收（第 1~15 讲入门例程 + 第 16~22 讲 STC15 + 第 23~29 讲 STC12 + 第 30~32 讲 STC8 + 第 33 讲 LCD12864 + 第 34~37 讲 STC8H）
npm run test:lesson-run # 只跑全部 37 讲的「载入并运行 → 判定」闭环
npm run test:softkeys-ui # 真实浏览器手机软键盘工具条验收（390 宽：焦点、选区、收起）
npm run test:softpwm-lesson-ui  # 只跑第 17 讲：代码块、复制、占空比与窄屏
npm run test:pca-capture-ui     # 只跑第 18 讲：代码块、复制、CCP 卡与窄屏
npm run test:uart9-lesson-ui    # 只跑第 19 讲：代码块、复制、地址过滤与窄屏
npm run test:pca-compare-ui     # 只跑第 20 讲：代码块、复制、软件定时器与窄屏
npm run test:spi-wcol-ui        # 只跑第 21 讲：代码块、复制、WCOL 写冲突与窄屏
npm run test:uart2-parity-ui    # 只跑第 22 讲：代码块、复制、DU/EU 奇偶校验与窄屏
```

| 套件 | 覆盖什么 | 规模 |
| --- | --- | --- |
| `test-encoding.js` | UTF-8 / UTF-8 BOM / GBK / GB18030 / UTF-16 识别，CRLF 写回与状态栏标签 | 30 条断言 |
| `test-export.js` | C51 `.uvproj` 分组与文件路径、STC89/STC15/STC8 器件与内存、`REGX52.H` 兼容垫片、STC8 自包含 C51 头、SDCC Makefile、SDCC 源码关键字转换（含 `sfr16` 与宏体 `xdata`）与汇编文件不转换、STC12/STC15/STC8 SDCC 芯片头地址与 STC15 扩展 RAM 宏、空工程报错 | 15 组 |
| `test-lessons.js` | 讲义 UART2 + SPI Flash 例程：上电读参数、`?` 查询、`W` 写入、其他字节回显、重新上电保持；16 位软件 PWM 例程：PCA 中断 7、边沿测周期/占空比、`PWM_HIGH` 参数化；PCA 16 位捕获例程：T0CLKO 自捕获、`highCnt/periodCnt`、P3.5 捕获模式；UART2 9 位帧例程：`S2CON=0xB0`、地址 0x32 命中/不命中、数据帧丢弃与恢复、`OK/NO/DA/DC` 日志；PCA 比较例程：`CCAPM0=0x49`、10 ms 比较中断、比较值重装、`total/ticks` 心跳；SPI WCOL 例程：`SPCTL=0xD3`、连续两次 `SPDAT`、WCOL 置位/清零、当前传输继续、只发生 2 次交换；UART2 奇偶校验例程：`S2CON=0x90`、逐位异或、`S2TB8/S2RB8` 掩码、`DU/EU` 判定、清 `S2RI`；STC12 七讲：ADC 注入 0/640/512/1023 后 `P2=0xFF/0xE0/0xF0/0x80`、PCA 9 位 PWM 46875 Hz 且占空比在变、UART2 BRT 9615 bps 回显 `[A]/[Z]`、SPI 读回 `EF 40 18`、LVD 两次注入 `LVD 1/LVD 2` 且 LVDF 清 0、PCA 捕获 140 ms 内高电平 5000、周期 10000、关掉波形源不产生边沿、重复写设置不丢事件、T0 `2500 Hz` 且 FE 打印后清 0；STC8H 四讲：PWMA/PWMB 频率与占空比、MDU16 300 余 100、UART3 输出 `STC8H OK`、比较器 B/T3 62.5 kHz/USB 地址 0x15、USB 两阶段枚举与 EP1 回显、多端点 EP1~EP3 回显 | 222 条断言 |
| `test.js` | 端口位操作、数码管扫描、按键消抖、矩阵键盘（列扫描 + 行扫描 + 键码编号）、LCD、定时器与中断（模式 0/1/2）、串口、多文件链接、宏与条件编译（含 `#if` 里的宏数值）、struct / union / 位域 / 函数指针、指针、有符号 int、IP 位别名、工程压平、浮点常量与强制转换、DS1302 / XPT2046 / DS18B20（含负温）/ 595 点阵 / LM358 / 红外 / 直流电机 PWM 与方向 / AT24C02 读写与掉电保留 / LCD12864 / NRF24L01 回环 | 159 条断言 |
| `test-chip.js` | STC15F2K60S2：默认 12T、AUXR 1T、T2 自动重装/独立重装寄存器（运行中写 T2H/T2L 不重置当前计数）、T2 外部计数（P3.1/T2 下降沿、T2_CT、溢出中断 12、单步/脉冲源）、运行中 12T/1T 重基准、UART1 帧错误 FE（SMOD0/方式锁存/波特率不受影响）、UART1 接收溢出丢帧统计（`serial1Stats`/日志/RI 未清不覆盖 SBUF）、UART2 收发/中断/波特率/引脚/9 位帧、SPI Flash 与回环/从机/CPOL/CPHA/主机与从机 WCOL、三组引脚切换、CCP 捕获/16 位比较/TOG/中断 7、6/7 位 PWM、16 位软件 PWM、可编程时钟、端口模式寄存器，以及 89C52 上误用 T2 / ADC_CONTR / S2CON 的明确报错、ADC SPEED1:0 四档转换时序与 SPI Flash WEL/页回绕/UID/SR2/整片擦除、容量与 XRAM 越界拦截 | 199 条断言 |
| `test-chip12.js` | STC12C5A60S2：核表边界、GPIO/P4、端口模式、T0/T1 12T 与 AUXR 1T、运行中 12T/1T 重基准、INT0/INT1、UART1（含 FE/BRT 源/UART_M0x6/接收溢出丢帧）、LVD 中断 6、ADC（AUXR1.ADRJ）、2 路 9 位 PWM（EPCnH/EPCnL）与 PCA 时钟（T0 溢出/ECI 上升沿）、捕获/比较/中断 7/P4 捕获、SPI Flash/回环/中断 9/P4 切脚、UART2 方式 0/1/2/3 与 BRT 波特率/引脚/中断 8/9 位帧、T0/T1 时钟输出、ADC SPEED1:0 四档时序、容量与 XRAM 0x0400 越界拦截、导出器件描述 | 129 条断言 |
| `test-chip8.js` | STC8A8K64S4A12：核表与 AUXR 复位、P0～P7 与位寻址、T0/T1 模式 0 16 位自动重装、T0 模式 3 自动重装与 NMI 锁存、T1 模式 3 停止、T2 自动重装/T2IF/中断 12/时钟输出、UART1 方式 0/2 与 T1/T2 两种波特率源、16 路 12 位 ADC 左右对齐、4 路 PCA/PWM 占空比/频率/10 位 PWM 重装/`P_SW1` 引脚组、UART2 的 `S2SM0` 单选 8/9 位与 T2 波特率/`P_SW2` 引脚/轮询接收、SPI 四组引脚（含 `11`）/3 MHz 分频/读 JEDEC、C51 / SDCC 导出头（含 UART2/SPI SFR）、看门狗 `WDT_CONTR`（PS 分频/喂狗/溢出复位/0xC1 反面案例）、片内 EEPROM/IAP（5A→A5 触发、页擦、乱序与 IAPEN=0 报 CMD_FAIL）、模拟比较器（1.344 V 判限、`P_SW2` 切 P3.4/P4.1 输出、中断 21）、软件复位 `SWRST`、P4～P7 扩展口、绝对 xdata 与扩展 SFR 寻址、I2C 板级读数与示例例程、增强型 PWM（8 通道/双翻转点/`Cn_S`/HLD/中断 22/T2 时钟/故障检测/导出宏/示例工程/互补死区、四组一键、三相互补预设、ETADC 触发 ADC、故障注入与中断计数、PWM 触发 ADC 示例、ADCCFG.SPEED 32～512 时钟转换时序、容量/静态栈估算与 XRAM 0x2000 越界拦截、T2 运行中 12T→1T 重基准、T2 外部计数（`T2_CT` 置位 AUXR、P3.1 下降沿与溢出中断 12）、UART1 错误帧 FE 注入与接收统计） | 254 条断言 |
| `test-timing.js` | 语句时间不再落在 50 µs 网格；UART1 一帧 0.3 ms 时 TI 仍为 0、1.2 ms 后完成；UART1 发送/接收逐位边沿与帧宽、RI 延迟；UART2 发送逐位边沿、S2TI 到停止位才置位 | 13 条断言 |
| `test-arm.js` | ARM Thumb 最小核 + Thumb-2 子集：复位向量、存储器映射、16 位指令、BL/CBZ/PUSH/POP/LDM/STM，32 位数据处理与立即数展开、MOVW/MOVT、UBFX/SBFX、IT 块、ADD Rd,SP 与 ADR 区分，未实现编码报错 | 38 条断言 |
| `test-arm-toolchain.js` | 桌面版 ARM 通道：找 gcc、7 套导出工程真编译、hex 校验与装载、跑满 2 万步；仓库里有精简集时再验「优先用随包那份」与「清空 `PATH` 也能真编」；没有工具链时跳过 | `npm test`（36 条断言） |
| `test-stm32.js` | STM32F103C8T6 芯片模型：RCC（含就绪位）/GPIO/USART1–3/SysTick/NVIC、TIM1 高级定时器（互补 PWM、死区四段编码与 CKD、RCR 重复计数、MOE/AOE/BKE 刹车、BKIN 与异常 40/41/43、部分/完全重映射告警）、TIM2–4（PWM、更新与比较中断、TIM2/TIM3 重映射、向下计数、中央对齐、输入捕获/CCxOF/CCxIE、从模式复位/门控/触发/外部时钟 1、编码器模式 1·2（含输入极性）、外部时钟模式 2（ETR 极性/预分频）、ITR 触发/复位/门控从模式、TRC 捕获（CCxS=3）、编码器 3 双沿与 SMS 按 RM0008 重构、TIM5 时基与 ITR3 复位/门控/触发、ETF/ETPS/ICxF 滤波采样判决）、IWDG（解锁/重载/启动、/32 分频超时复位与复位原因/次数）、内部 RTC（BDCR 时钟选择、CNF 写保护、SECF/ALRF/OWF、32 位溢出、闹钟与异常 19、备份域跨复位保留）、内部 Flash 控制器（KEYR 解锁、页擦/整片擦/半字编程、EOP/PGERR/WRPRTERR、末页 1 KB 掉电保存页跨 load/loadInto 保留、清空数据页）、EXTI 与 ISER1、ADC1（含校准与 ADCCLK）、SPI1（含八档分频、OVR/MODF）、I2C1 主机 + 板载 AT24C02、USART 接收队列/ORE/RXNE 中断（异常 53–55）、USART1–3 RX 线路逐位采样（起始位中点校验、帧错误 FE、校验错误 PE、9 位帧、EIE/PEIE 错误中断）、总线边界、固件装载、真实编译产物、MDK-ARM 导出包（59 项向量、寄存器头基址与本核对、20 个示例关键数值）、板载显示/点阵/蜂鸣器、I2C RTC、DS18B20、DHT11 与 4 套 2.3.38 示例固件 | `npm run test:stm32`（893 条断言） |
| `test-ui.js` | 用极简 DOM 桩跑真实界面代码：工程树、文件夹、新建文件、断点、自动缩进、Ctrl+/ 等 | 36 条断言 |
| `test-diagnostics.js` | 编译诊断的 did-you-mean、静态提醒与误报防护 | 22 项 |
| `test-persistence.js` | 空白启动、工程存档、启动恢复、分享工程与文件夹结构持久化、工程芯片号 | 15 项 |
| `test-snapshot-nav.js` | 快照重命名（空名/重名/超长校验）、导入导出（包装对象/旧版裸数组/坏 JSON/坏 schema/坏版本、内容去重、同名自动改名、8 条上限、旧 localStorage 兼容）、快照差异对比/行级差异/恢复撤销、撤销栈持久化（localStorage/1 条上限/坏数据兜底）、问题搜索增强（多关键词 AND/行号/高亮/计数/空状态）与筛选后上/下一个错误导航（循环/首尾边界/空列表） | 89 项 |
| `tools/check-chip-ui.js` | 真实浏览器切芯验收：自绘深色下拉、弹窗宽度、取消回退、复制源码、快照、刷新持久化、功能板/引脚板丝印同步、390px 窄屏不裁切 | `npm run test:chip-ui` |
| `tools/check-chip8-ui.js` | 真实浏览器 STC8 验收（99 项）：菜单「预览」标记、新建空白工程、板级 ADC/PCA 分组、4 路 PWM/CCP 引脚、12 位量程、通道 15 锁死滑杆并显示 1101、波形源选项与 PWM 读数、引脚板 LQFP64 预览丝印、C51 / SDCC 确认框与导出快照、成功日志显示 STC8 目标器件/芯片头、`P4=0xFE` 与 UART1 发送 `S`、编译目标显示 STC8、SPI 第 4 组引脚与 2.7 µs 时序、串口2 的 T2 波特率与收发、串口条按 `P_SW1.B7:B6` 显示 UART1 四组引脚、工程菜单 I2C 示例（卡片读数 + 串口 `I2C:5A`）、增强型 PWM 示例（周期 4095 / 2930 Hz / 62.5% / 75.0% / P1.4 / P6.5）、互补死区预设（PWM2/3、0.5 µs→6 计数、两路 49.9%、波形两路矩形与两段死区、四组一键后八路 49.9%、三相互补（相位 0/1365/2731、波形三条高边与六段死区、两条相位参考线、游标随计数移动）、故障注入按钮（按住高阻 + 波形压灰 + 松开恢复）、PWM 触发 ADC 示例（周期 1023 / 50.0% / TADC 512 / 中断计数累加 / 串口 ADC 与 IRQ 值））、390 宽不溢出 | `npm run test:chip8-ui` |
| `tools/check-ext-memory-ui.js` | 真实浏览器 STC8 扩展口与存储容量验收（14 项）：32 个扩展排针引脚、P4=0x55/P5=0x0F/P6=0xF0/P7=0x00 的 12 高/20 低着色、扩展口卡片同步、悬停 P4.0 提示、64 KB/256 B/8 KB 容量、静态 18 B/栈 2 B、0x2000 越界提示、切到 STC15 后隐藏排针并只显示 P4/P5、390 宽不溢出 | `npm run test:ext-memory-ui` |
| `tools/check-t2-serial-ui.js` | 真实浏览器 STC15 T2 外部计数与串口接收统计验收（14 项）：STC15 下 T2 卡片显示、P3.1/T2 与初值/重装 0xFFF0、单步 3 次计 0xFFF3、累计 16 个沿溢出 1 次并重装、1 kHz 脉冲源边沿持续增长、串口卡「收 1 · 丢帧 2」标红、错误帧控件与 FE 状态、390 宽不溢出 | `npm run test:t2-serial-ui` |
| `tools/check-chip8h-ui.js` | 真实浏览器 STC8H 验收（106 项）：芯片菜单/新建、高级 PWM·MDU16·串口 3/4·比较器 B·USB 卡片、七套示例（含 USB 字符串描述符与多类型端点：EP1 批量 64 B、EP2 中断 8 B 周期 10、EP3 同步 16 B，制造商/产品名/序列号解码与自动读取 4 条字符串；第七套复合端点 + 类请求 + 端点停止示例及帧调度/带宽、自动读取开关状态）、USB 协议分析仪筛选/复制/导出/折叠、自定义 SETUP 预设与最近历史、STC8H T2 外部计数卡片（初值/重装 0xFFF0、单步 3 次 0xFFF3、累计 16 沿溢出重装）、390px 窄屏不溢出、切回 STC8A 收起 | `node tools/check-chip8h-ui.js` |
| `tools/check-uart2-spi-ui.js` | 真实浏览器 STC15 UART2/SPI 验收（31 项）：卡片展开、UART2 发送/回显/引脚/波特率、UART2 接收统计「收 2 · 丢帧 0」与程序不读 S2RI 时连发 3 帧「收 1 · 丢帧 2」标红、SPI Flash ID/读写/回环/擦除/首字节、三组引脚与无效组合、切回 89C52 收起 | `npm run test:uart2-spi` |
| `tools/check-ccp-ui.js` | 真实浏览器 STC15 CCP 验收：捕获模式与 16 位读数、`ECOM+MAT` 比较、`CCF` 状态、`P_SW1=01` 两卡同步、`11` 无效、390px 窄屏不溢出 | `npm run test:ccp-ui` |
| `tools/check-stc15-batch3-ui.js` | 真实浏览器 STC15 第三批验收：7 位 PWM 占空比与位数、16 位软件 PWM 周期/频率、T0CLKO/SysClkO 频率、UART2 9 位帧回显、SPI 从机/CPOL/CPHA、390px 窄屏不溢出 | `npm run test:batch3` |
| `tools/check-export-ui.js` | 真实浏览器导出验收：STC89 仍提示 AT89C52、STC15 提示器件包与兼容垫片、导出快照带 `chipId`、成功日志显示 STC15 目标器件；SDCC 确认框说明自动转换与芯片头、快照类型为 `sdcc` | `npm run test:export-ui` |
| `tools/check-lvd-ui.js` | 真实浏览器 STC12 LVD 验收：开发板 LVD 卡显示 `LVDF/ELVD/EA`、注入后 `LVDF 1`、中断 6 的 ISR 清回 0、清 LVDF 日志、390px 不溢出 | `npm run test:lvd` |
| `tools/check-lesson-uart2-spi-ui.js` | 真实浏览器讲义验收：第 16 讲代码块与复制按钮、STC15 运行后 `R=0`、`?`/`W` 与 Flash 首字节、重新运行保持、390px 不横向溢出 | `npm run test:lesson-ui` |
| `tools/check-lesson-softpwm-ui.js` | 真实浏览器讲义验收：第 17 讲代码块与复制按钮、STC15 运行后软件 PWM 卡显示 `CCP0/P1.1`、周期 `0x4000`、占空 `25.0%`、`183.1 Hz`、390px 不横向溢出 | `npm run test:softpwm-lesson-ui` |
| `tools/check-lesson-pca-capture-ui.js` | 真实浏览器讲义验收：第 18 讲代码块与复制按钮、STC15 运行后 CCP 卡显示 `CCP0/P3.5` 捕获、CCP0 非零 16 位读数、T0/P3.5 `1.953 kHz`、变量监视 `highCnt/periodCnt` 约 `250/500`、390px 不横向溢出 | `npm run test:pca-capture-ui` |
| `tools/check-lesson-uart9-ui.js` | 真实浏览器讲义验收：第 19 讲代码块与复制按钮、STC15 运行后 UART2 卡显示 `9 位帧 · RB8=0`、发地址 `2` 回 `OK`、数据 `A` 回 `DA`、其他地址 `3` 回 `NO` 并丢弃后续数据、重新命中后 `C` 回 `DC`、390px 不横向溢出 | `npm run test:uart9-lesson-ui` |
| `tools/check-lesson-pca-compare-ui.js` | 真实浏览器讲义验收：第 20 讲代码块与复制按钮、`CCAPM0=0x49`、`CMOD=0x02`、`PERIOD=0xEA60`、STC15 运行后 CCP 卡显示 `CCP0/P1.1` 比较模式、变量监视 `total` 约 200 次/2 s、`ticks` 0～49、390px 不横向溢出 | `npm run test:pca-compare-ui` |
| `tools/check-lesson-spi-wcol-ui.js` | 真实浏览器讲义验收：第 21 讲代码块与复制按钮、`SPCTL=0xD3`、`SPDAT=0x9F` 后紧跟第二次 `SPDAT=0x00`、`WCOL` 置位与写 1 清零、SPI 卡 `WCOL=0`/`Flash · 2 B`、变量监视 `wcol=1`/`cleared=0`/`first=255`/`second=239`、390px 不横向溢出 | `npm run test:spi-wcol-ui` |
| `tools/check-lesson-uart2-parity-ui.js` | 真实浏览器讲义验收：第 22 讲代码块与复制按钮、`S2CON=0x90`、`Parity`、`p ^= (b & 0x01)`、`S2TB8/S2RB8` 掩码、UART2 卡 `9 位帧 · RB8=0`/`T2 · 11719 bps`、`0x55` 第 9 位 0 回 `DU`、翻成 1 回 `EU`、变量监视 `okCount=1`/`errCount=1`、390px 不横向溢出 | `npm run test:uart2-parity-ui` |
| `tools/check-lesson-run-ui.js` | 真实浏览器讲义闭环：入门十五讲、STC15 七讲、STC12 七讲、STC8 第 30 讲与 STC8H 第 34～37 讲（PWMA/PWMB + MDU16 + UART3、比较器 B + T3 + USB 接入、USB 枚举回显、USB 多端点回显）都能一键载入、自动切芯并判定通过；载入后自动跳到 IDE；例程互切不弹确认、学生代码先确认、390px 不溢出 | `npm run test:lesson-run` |
| `tools/check-lesson-nav-ui.js` | 真实浏览器讲义导航验收：五组芯片与 16/7/7/3/4 讲计数、保留原讲次编号（第 33 讲挂在 8051 组末尾，第 34～37 讲挂在 STC8H 组）、组头折叠、搜索跨组命中与 `n / 37 讲` 计数、空状态、清除与 `Esc`、搜索结果直接选中第 25 讲、题目板块已不存在、390 宽胶囊排可横滑且页面不溢出 | `npm run test:lesson-nav` |
| `tools/check-softkeys-ui.js` | 真实浏览器手机软键盘验收：390 宽工具条显示、软键 36px、点按不丢焦点/选区、失焦后按记住的光标插入、「收起」主动 blur、方向键移动、页面不横向溢出 | `npm run test:softkeys-ui` |
| `tools/check-stm32-ui.js` | 真实浏览器 STM32 面板验收（85 项）：开发板 35 格排针与引脚读数、TIM2/3/4 卡片（PWM 占空比、编码器 1/2、外部时钟 2（ETR）、ITR1 复位从模式的模式与方向读数）、EXTI 卡片与软件触发、ADC 卡片与电压滑杆、SPI1 卡片与位流条、七个示例切换与灰化、暂停/复位/关闭、底部「导出工程」真实下载 zip（PK 头、六个文件、器件行、启动向量、收发字节）、「载入固件」全流程（状态条四段信息、外部固件下示例失焦与导出被拒、坏固件转红且旧镜像继续跑、清除回示例） | `npm run test:stm32-ui` |
| `tools/check-snapshot-diff-ui.js` | 真实浏览器快照差异/回滚与问题筛选跳转验收（28 项）：快照行按钮、差异弹窗与文件级/行级差异、对比对象切换、恢复二次确认与一步撤销、撤销栈刷新后仍可撤销、问题搜索多关键词 AND/行号/高亮/空状态、关键词+级别筛选与 x/y 跳转、深浅色与无脚本报错 | `npm run test:ui` |
| `tools/check-armboard-adv-ui.js` | 真实浏览器 STM32 高级外设验收（24 项）：20 个示例按钮、TIM1 卡片运行/1 kHz/100 拍死区/部分重映射引脚/三路主与互补占空比、点刹车后 MOE 关断与 AOE 释放恢复、IWDG 超时/剩余/进度条/喂狗计数、内部 RTC 运行 1 秒后命中闹钟并清标志、Flash 数据页 #1→#2→清空→#1 与魔数 0xA55A、390 宽单列不溢出、无脚本报错 | `npm run test:stm32-adv-ui` |

桌面壳另有 `test-desktop.js`：真实 Electron 窗口里验证菜单入口、五个根菜单、文件子菜单返回、`Esc` 焦点恢复、点击外部关闭、960 宽无横向溢出、「视图 → 开发板」切页，以及引脚板 STC15 的 IE2/T2 实际运行与丝印同步，共 24 项（另校验桌面版沿用网页统一皮肤 `html.ios.desktop`）。

CI 在每次 push / PR 时跑两条 job（见 `.github/workflows/ci.yml`）：

- `test`（ubuntu）：构建 → 校验产物无残留占位符 → lint → 文案断言 → 展示文档图片引用检查 → Node 回归（`npm test`）。
- `browser`（windows）：真实浏览器验收 —— C51 开发板 `check-c51-board.js`、STM32 开发板 `check-armboard-ui.js` 与 `check-armboard-adv-ui.js`、STC8H USB/协议分析仪与 T2 卡片 `check-chip8h-ui.js`、讲义目录 `check-lesson-nav-ui.js`、37 讲载入并运行闭环 `check-lesson-run-ui.js`、手机软键盘 `check-softkeys-ui.js`、无障碍审计 `check-a11y.js --strict`。

想在真实浏览器里验证：`npm install && npm run verify`（会下载一次 Chrome）。

## 常见问题

**需要买开发板或额外装工具链吗？**
不用。网页版在浏览器内用自带解释器完成编译与运行；想脱离浏览器，可下载 Windows 桌面版。

**浏览器里能直接编译出 hex 吗？**
网页版本身不生成 hex。需要 hex 时先导出工程，再由本机工具链编译；桌面版对 STM32 工程带一份精简 ARM 工具链，可直接真编出 hex 并装载进虚拟 Flash 运行，8051 工程仍走「导出 → 本机编译」。

**工程保存在哪里？换电脑会丢吗？**
工程存在浏览器本地、按域名隔离；可另存为 `.c51proj.json` 或压成分享链接带走，换设备后重新导入即可。

**手机或平板能用吗？**
窄屏下编辑器与开发板页自适应竖屏，配有软键盘工具条；复杂面板和多文件工程仍建议在桌面端操作。

**它和商业 IDE、真实开发板是什么关系？**
定位是教学级仿真，目标是把入门反馈回路压到最短；不替代商业 IDE 与真板在线调试，当前建模范围与限制见「已知边界」。

**导出的工程能直接烧到真板吗？**
导出包不含下载工具和烧录器，真板下载仍需对应硬件与 USB 转串口；工程在本机工具链编译通过后，可自行用烧录器写入。

**目前支持哪些芯片？**
完整覆盖与状态见「芯片支持矩阵」；ESP32 不在当前范围。

## 已知边界

这是**教学级仿真**，不是指令级模拟器：

- 当前仿真器本身不生成 `.hex`；要 HEX 请先导出 C51 / SDCC 工程，由本机工具链编译。导出包不含下载工具 / 烧录器，真板下载仍需 STC89C52RC + USB 转串口
- 导出的 C51 工程按当前芯片生成：STC89C52RC 仍用 `AT89C52`（8 KB Flash、12 MHz）骨架；STC15F2K60S2 用 `STC15F2K60S2` 器件（60 KB Flash、2 KB SRAM、12 MHz）和 `STC15F2K60S2.H` 寄存器文件；STC12C5A60S2 用 `STC12C5A60S2` 器件（60 KB Flash、1280 B SRAM、12 MHz）和 `STC12C5A60S2.H` 寄存器文件；STC8A8K64S4A12 用 `STC8A8K64S4A12` 器件（64 KB Flash、8 KB XRAM、256 B IRAM、12 MHz），包内自带 `include/STC8A8K64S4A12.H`，不依赖器件包头。前三种需要目标 IDE 安装 STC 器件包；STC-ISP 6.86 默认把头文件装在 `C51\INC\STC`，Keil 默认只查 `C51\INC`，C318 时把该子目录加入 Include Paths，或把对应型号头文件复制到 `C51\INC`。STC15 包内 `include/REGX52.H` 只是转向 `STC15.H` 的兼容垫片，不包含完整器件头
- SDCC 包是实验性工程骨架：标准 C51 子集可用，导出时会自动把 `sfr` / `sbit` / `sfr16` / `interrupt` / `using` 转成 `__sfr` / `__sbit` / `__sfr16` / `__interrupt` / `__using`，并把 `code` / `data` / `xdata` 等转成 `__code` / `__data` / `__xdata` 等；C51 工程包保留原源码。STC15 / STC12 / STC8 包会附带按芯片资料地址表生成的芯片头，可直接 `#include <STC15F2K60S2.H>` / `<STC12C5A60S2.H>` / `<STC8A8K64S4A12.H>`，不要重复声明同名 `sfr` / `sbit`；STC15 头还带 `PWMC`、`PWMCH`、`PWMCL`、`PWMCKS` 和 `PWM2T1`～`PWM7CR` 扩展 RAM 宏。芯片头不是芯片资料头逐字复制，芯片资料头文件里的其它自定义宏不会逐条搬运。已用导出器实际生成 STC12 / STC15 / STC8 三套 ZIP，在 SDCC 4.4.0 上 `sdcc -c`、链接、`packihx` 全通过（440 B / 448 B / 414 B `firmware.hex`）；这验证的是芯片头、关键字改写和 Makefile 链路，未覆盖芯片资料头里的全部复杂宏
- STC15 扩展 RAM PWM 宏读写前需置 `P_SW2 |= 0x80`；16 位宏沿用芯片资料的 `unsigned int` 写法，SDCC 为小端，需要固定字节顺序时请改用对应的 H/L 宏
- C51 子集已覆盖 `union`（标量 / 一维数组 / 位域共享存储）、位域和函数指针（全局、局部、参数传递与间接调用），并已支持嵌套 union（union 内嵌 struct / union、数组、位域、struct 整体赋值与 `->` 访问）、`typedef` 函数指针、返回函数指针和结构体函数指针成员；函数指针内部仍是教学级 JS 函数对象，不支持与真实地址互转
- NRF24L01 是 SPI 从机 + 同信道虚拟对端：支持寄存器读写、TX/RX FIFO、STATUS、FLUSH 和“自己发给自己”的回环；不模拟真实射频信道、地址匹配、ACK 时序和丢包
- LCD12864 支持 ST7920 基础字符指令（清屏、回 home、0x80/0x90/0x88/0x98 四行地址、字符写入）和 GDRAM 图形模式（0x34/0x36 开关图形、0x80|addr 连写设垂直/水平地址、RS=1 写入 16 位字），主界面功能板与引脚板显示点亮像素；图形缓冲区按 64 行 × 16 字列建模
- 红外 NEC 是波形级仿真：程序用定时器、延时或轮询 P3.2 都能解出 32 位键值
- 语句时间按语句耗时表逐条推进（空语句 2 µs、声明/控制语句 5 µs、表达式 4 µs 起，函数调用和除法另加），平均约 5 µs/条；不是逐指令周期精确，但已不再量化到 50 µs 网格
- STC15F2K60S2 当前完成 L4：T0/T1 的 12T/1T、T2 自动重装、向量 12、P4/P5 SFR、8 路 10 位 ADC、8/7/6 位 PWM、16 位软件 PWM、UART2（8/9 位帧）、SPI 主机/从机与 CPOL/CPHA、主机/从机 WCOL 单缓冲写冲突、可编程时钟输出，以及 PCA 的 16 位捕获、`ECOM+MAT` 比较/软件定时器、`CCF`/中断 7 和三组 CCP 引脚。UART2 已按 T2 波特率逐位排帧（11719 bps 下 10 位一帧约 0.85 ms，`S2TI` 到停止位才置位），SPI 主机的 16 个 SCLK 边沿以位级时间戳记入波形；程序可见时间自 2.3.8 起按语句耗时表推进，已不再按 50 µs 节拍量化。UART1 支持 `SMOD0=1` 时的帧错误标志 FE（`SCON.7`），错误帧仍按整帧投递，板级串口卡已有「错误帧」勾选框和 `FE 0/1` 状态；STC15 的 UART2 没有硬件校验/帧错误标志，第 9 位校验由软件完成。SPI 接收按 2 级缓冲建模，连续多字节未读时按到达顺序读出，第三字节覆盖暂存级。16 位软件 PWM 的中断改写示例已补（讲义第 17 讲），PCA 16 位捕获自测示例已补（讲义第 18 讲），UART2 9 位帧地址过滤示例已补（讲义第 19 讲），PCA 16 位比较定时器示例已补（讲义第 20 讲），SPI 主机 WCOL 写冲突示例已补（讲义第 21 讲），UART2 第 9 位奇偶校验示例已补（讲义第 22 讲），板级卡会从 PCA 边沿记录实测周期和占空比；工程文件保存 `chipId`，IDE 型号下拉、切芯弹窗、功能板/引脚板同步已接，详见 `docs/chips/stc15f2k60s2.md`
- STC12C5A60S2 当前完成 L4：T0/T1 12T·1T、INT0/INT1、UART1（含 FE，可用 `AUXR.S1BRS` 切 BRT、`UART_M0x6` 方式 0 六分频）/2、硬件 SPI、8 路 10 位 ADC、2 路 PCA（9 位 PWM/捕获/比较/软件 PWM）、T0/T1 时钟输出和 LVD 中断 6。开发板 LVD 卡提供「注入低电压」「清 LVDF」和 `LVDF/ELVD/EA` 状态，便于直接验证中断 6。UART2 支持方式 0/1/2/3：方式 0 固定 `Fosc/12`，方式 2 固定 `Fosc/64`（`S2SMOD=1` 时 `/32`），方式 1/3 走 BRT 独立波特率发生器；默认 RxD2/TxD2=P1.2/P1.3。SPI 默认 P1.4～P1.7；ADC 的 ADRJ 在 `AUXR1.2`；PCA 只有 2 路，默认 CCP0/CCP1=P1.3/P1.4，9 位比较值由 `EPCnH:CCAPnH` 与 `EPCnL:CCAPnL` 重装；PCA 时钟支持 SYSclk 分频、T0 溢出（按 T0 方式/初值算溢出率）和 ECI 外部上升沿。`AUXR1` 的 `S2_P4` / `SPI_P4` / `PCA_P4` 已能切到 P4.0～P4.3，但 40 脚板只引出 P4.4～P4.7，P4.0～P4.3 只在 SFR 和引脚标签层生效，详见 `docs/chips/stc12c5a60s2.md`
- STC15 配套例程（讲义第 16 讲）用 `S2CON & 0x02` / `S2CON & 0x01` 访问 UART2 收发标志，不写 `S2TI` / `S2RI` 位名：真芯片的 `S2CON` 不可位寻址，真实 Keil 会报 `C202`；示例已通过 Keil C51 V9.54 编译（0 error / 0 warning，data=9.0 xdata=1 code=338）
- STC15 配套例程（讲义第 17 讲）用 `interrupt 7` 改写 `CCAP0H:CCAP0L`：`PWM_PERIOD=0x4000`、`PWM_HIGH=0x1000`、`CCAPM0=0x4D`、`CMOD=0x02`，12 MHz 下实测 25.0% 占空比、约 183.1 Hz；真实 Keil C51 V9.54 编译 0 error / 0 warning（data=9.1 xdata=0 code=110）
- STC15 配套例程（讲义第 18 讲）用 `T0CLKO` 在 P3.5 产生约 1.953 kHz 方波，`CCP0` 同引脚自捕获：`CMOD=0x00`、`CCAPM0=0x31`、中断 7 读 `CCAP0H:CCAP0L`，理论高电平 `0x0100`、周期 `0x0200`；VM 实测约 `0x0103`/`0x0202`（±3 个计数）。代码用 `P3 & 0x20` 读引脚，避开 STC15 头文件 `P35` 与 VM `P3_5` 的命名差异；真实 Keil C51 V9.54 编译 0 error / 0 warning（data=9.1 xdata=7 code=181）
- STC15 配套例程（讲义第 19 讲）用 UART2 9 位帧做地址过滤：`S2CON=0xB0`（9 位 + REN + SM2）、`MY_ADDR=0x32`，地址帧命中后清 `S2CON & 0x20` 接收数据，其他地址重新置位；`S2CON` 不可位寻址，代码全用掩码访问 `RB8/SM2/TI/RI`。VM 实测日志 `R → OK → DA → NO →（丢弃 B）→ OK → DC`；真实 Keil C51 V9.54 编译 0 error / 0 warning（data=9.1 xdata=0 code=134），讲义源码与 Keil 源码 SHA-256 前 16 位均为 `39ccf4ce15187b59`
- STC15 配套例程（讲义第 20 讲）用 PCA 16 位比较做 10 ms 软件定时器：`CCAPM0=0x49`（ECOM+MAT+ECCF）、`CMOD=0x02`、`PERIOD=0xEA60`，ISR 清 `CCF0` 后读回 `CCAP0H:CCAP0L` 并加 60000，先写低字节再写高字节；`total` 每 10 ms 加一，`ticks` 每 50 次翻转 `P2.0`。真实 Keil C51 V9.54 编译 0 error / 0 warning（data=9.0 xdata=3 code=126），讲义源码与 Keil 源码 SHA-256 前 16 位均为 `f53d2b0f9a9f593d`
- STC15 配套例程（讲义第 21 讲）演示 SPI 主机单缓冲写冲突：`SPCTL=0xD3`（SPI/32、375 kHz）、`SPSTAT=SPIF|WCOL`，先写 `SPDAT=0x9F` 启动 JEDEC ID，传输中再写 `SPDAT=0x00` 置 `WCOL`，新字节丢弃、当前传输继续；等 `SPIF` 后读回 `0xFF`，写 `SPSTAT=SPIF|WCOL` 清标志，再正常写 `0x00` 读回 `0xEF`。VM 实测 `wcol=1`、`cleared=0`、`first=0xFF`、`second=0xEF`，只发生 2 次真实交换；真实 Keil C51 V9.54 编译 0 error / 0 warning（data=9.0 xdata=4 code=96）
- STC15 配套例程（讲义第 22 讲）把 UART2 第 9 位当偶校验位：`S2CON=0x90`（9 位 + REN、SM2=0），`Parity()` 逐位异或算 8 位数据的校验位，发送前用 `S2CON |= 0x08` / `S2CON &= ~0x08` 写 `S2TB8`；接收后读 `S2BUF`、用 `S2CON & 0x04` 取 `S2RB8`，合法帧回 `D` + 数据 + CRLF，错误帧回 `E` + 数据 + CRLF，并累计 `okCount`/`errCount`。VM 实测上电 `R`，`0x55` 第 9 位 0 回 `DU`、翻成 1 回 `EU`、`0x01` 第 9 位 1 回 `D\x01`，`S2RI` 每次清掉；真实 Keil C51 V9.54 编译 0 error / 0 warning（data=9.0 xdata=2 code=171）

引脚板已覆盖 LED、数码管、点阵、按键、矩阵键盘、蜂鸣器、LCD1602/LCD12864、NRF24L01、直流电机、AT24C02 和串口收发。多文件工程会先压平成单个文件再跑，遇到 `static` 重名这类压平后解析不过的写法，会自动退回「只运行当前文件」。

## 芯片支持矩阵

按 [docs/chip-architecture.md](docs/chip-architecture.md) 的 L1～L4 分级（L1 核心 / L2 定时器与中断 / L3 串口与总线 / L4 模拟与高级外设）：

| 芯片 | 状态 | L1 核心 | L2 定时器/中断 | L3 串口/总线 | L4 模拟/高级 | 说明 |
| --- | --- | --- | --- | --- | --- | --- |
| STC89C52RC | 已支持（默认） | ✅ | ✅ T0/T1、INT0/1 | ✅ UART1；I2C/单总线走 GPIO | —（片内无 ADC/PWM/PCA） | 板载 LCD、数码管、按键、AT24C02、NRF24L01 全部可用 |
| STC15F2K60S2 | 已支持 | ✅ | ✅ T0/T1 12T/1T、T2（独立重装寄存器 + P3.1/T2 外部计数 `T2_CT`）、INT0/1 | ✅ UART1（含 FE、接收溢出丢帧统计）/2、硬件 SPI 主机/从机 | ✅ 8 路 10 位 ADC（SPEED1:0 四档 540/360/180/90 时钟）、8/7/6 位 PWM、16 位软件 PWM、PCA 捕获/比较、时钟输出 | 运行中切 12T/1T 会重基准；T2 卡片提供单步脉冲/1 kHz 源；UART2 按 T2 波特率计时；SPI 主机 16 个 SCLK 位级边沿进波形；UART1 FE 与溢出统计统一在串口卡，UART2 帧错误/溢出标志未建模；虚拟 SPI Flash 支持 WEL、SR1/SR2、页内回绕、整片擦除与唯一 ID；XRAM 1792 B 越界拦截 + 容量面板 |
| STC12C5A60S2 | L4 已支持 | ✅ | ✅ T0/T1 12T/1T（运行中切换重基准）、INT0/1 | ✅ UART1（含 FE/BRT 源/接收溢出统计）/2（方式 0/1/2/3）、硬件 SPI 主机/从机 | ✅ 8 路 10 位 ADC（ADRJ=AUXR1.2、SPEED1:0 四档时序）、2 路 PCA 9 位 PWM、捕获/比较、软件 PWM、PCA 时钟（SYSclk 分频/T0 溢出/ECI 沿）、P4 切脚、T0/T1 时钟输出、LVD 中断 6 | 40 脚板、60 KB Flash、1280 B SRAM；P4.0～P4.3 只在 SFR/引脚标签层生效；ECI 频率按边沿间隔估算；XRAM 1024 B 越界拦截 + 容量面板 |
| STC8A8K64S4A12 | 2.3.17 可切换预览 + 导出 | ✅ | ✅ T0/T1（模式 0 为 16 位自动重装）、T2（运行中切 12T/1T 重基准、P3.1/T2 外部计数 `T2_CT`）、INT0/1 | ✅ UART1（T1/T2 两种波特率源、`P_SW1` 四组引脚、FE 注入/接收溢出统计）、串口2（8/9 位，T2 波特率）、硬件 SPI 主机/从机（四组引脚） | ✅ 16 路 12 位 ADC（通道 15 按片内 1.344 V 基准折算，ADCCFG.SPEED 32～512 时钟分档）、4 路 PCA/CCP/PWM（6/7/8/9/10 位 PWM 均逐拍驱动引脚）、看门狗 WDT（PS 分频、溢出复位与 `WDT_FLAG`）、片内 EEPROM 1 KB / 512 B 页（IAP 读写擦、`CMD_FAIL`、`SWRST` 软复位）、模拟比较器（CMP+ 可 P3.7 或 ADC 通道、CMP- 可 1.344 V 或 P3.6、向量 21、CMPO 可走 P3.4/P4.1）、增强型 PWM（8 通道、15 位周期、双翻转点、`Cn_S` 切 P2/P1/P6、`PWMnHLD`、中断 22/23、故障检测） | 64 KB Flash、8 KB XRAM、256 B IRAM；P0～P7 可读写，P4～P7 已画到板面右侧「扩展口」32 针排针（悬停/点击看实时电平），侧栏有存储器容量面板并拦截 XRAM 越界；40 脚预览板、LQFP64 丝印；C51 / SDCC 可导出；讲义第 30～32 讲已接 SPI + 串口2、看门狗 + EEPROM、比较器例程；详见 `docs/chips/stc8a8k64s4a12.md` |
| STC8H8K64U | 2.3.48 可切换预览 + 导出 | ✅ | ✅ T0~T4（T3/T4 预分频、`T4T3M`、`T3R/T4R`、`T3T4PIN` 切脚、向量 19/20、T2 支持 `T2_CT` 外部计数 P3.1/T2）、T0~T4 可编程时钟输出接引脚波形 | ✅ UART1（四组引脚 + FE/溢出统计）、UART2（备用 P4.6/P4.7）、UART3/4（向量 17/18，默认 P0.0~P0.3 可切 P5.0~P5.3，T2/T3/T4 波特率源）、硬件 SPI（四组引脚）、硬件 I2C（`P_SW2` bit5:4 四组引脚，含 P7.7/P7.6） | ✅ 15+1 路 12 位 ADC（通道 15 内部 1.190 V 基准，左对齐）、高级 PWM PWMA/PWMB 各 4 通道（互补 N 输出、死区 DTR、MOE、`PWMA_PS/PWMB_PS` 切脚、中断 26/27）、MDU16 硬件乘除法器（32/16、16/16、16×16、移位/规格化）、看门狗、IAP/EEPROM、B 版 4P2N 比较器（`CMPEXCFG` 选 P3.7/P5.0/P5.1/ADC 对 P3.6/1.190 V REF，0~30 mV 迟滞）、USB 从机协议层（EP0 枚举、EP1~EP5 IN/OUT 8 字节收发回显、中断向量 24；USB 主机 5 步枚举（配置描述符先读 9 B 头再按总长读，支持 >64 B 多包）、通用控制传输（IN/OUT 数据阶段、STALL、超时重试）、EP5 FIFO 与 USB 协议分析仪） | 24 MHz 1T、64 KB Flash / 8 KB XRAM；第六颗芯片，LQFP64 丝印、板面 P4~P7 扩展口、侧栏新增「高级 PWM · PWMA / PWMB」「MDU16 乘除法器」「串口 3 / 4」「USB 从机 · 枚举与端点」卡片与七套示例工程（PWMA 1 kHz + PWMB 500 Hz + MDU16 100000÷333 + UART3 打印 OK；比较器 B + T3 62.5 kHz 时钟 + USB 接入；USB 枚举 + EP1 回显；多端点 EP1~EP3 切换回显；88 B 长配置描述符 + 标准/厂商控制请求 + EP1~EP5 回显；第七套复合端点 + 类请求 + 端点停止）；讲义第 34～37 讲覆盖前四套 STC8H 示例，第五套示例用来现场演示主机控制请求面板与协议分析仪；引脚冲突检查覆盖新外设（含 USB 占用 P3.0/P3.1 与串口1/T2 冲突提示）；IAP_TPS=0 时拦截 EEPROM 擦写并置 CMD_FAIL；C51 / SDCC 均可导出；2.3.47 补同步端点流传输、UTF-16LE 多语言字符串、自动读取与标准请求缓存；2.3.48 补帧调度/带宽预算、枚举自动读取开关、类请求固件与第七套示例；USB 主机为教学级协议模型，详见 `docs/chips/stc8h8k64u.md` |
| STM32F103C8T6 | 2.3.20 正式芯片（新建/保存/导出，浏览器内不编译） | 🔧 Thumb 子集（含 Thumb-2 常用编码） | 🔧 TIM2–4 PWM/更新中断 | 🔧 USART1–3 收发 · I2C1 主机（AT24C02） | 🔧 TIM2–4 · TIM1 · EXTI · ADC1 · SPI1 · IWDG · RTC · 内部 Flash | ARM Thumb 最小核 + RCC / GPIOA·B·C / SysTick / NVIC / USART1 / TIM2 / TIM3 / TIM4（TIM2 影子寄存器、输出比较 8 种模式、PWM1/PWM2、极性、更新中断 44、引脚复用与重映射；TIM3/TIM4 复用同套逻辑，更新中断 45/46，TIM3 支持部分/完全重映射；2.3.45 起 TIM2–4 支持向下计数、中央对齐、输入捕获（ICxPSC/CCxP/CCxOF/CCxIE）与从模式（复位/门控/触发/外部时钟 1），USART1–3 RX 按线路逐位采样并置 FE/PE、支持 9 位帧与 EIE/PEIE 错误中断）已落地；Thumb-2 覆盖 32 位数据处理（含立即数展开、`MOVW/MOVT`、`UBFX/SBFX`、IT 块条件执行）、`LDM/STM/PUSH/POP.W`、`MUL/SDIV/UDIV`、`UXTB/UXTH`、`CLZ`、`B.W/B<c>.W/BL`，够跑真实产物；切芯后主界面开发板整块换成 STM32 完整开发板（28 项板载资源：8 位数码管与 74HC138 / 74HC595、8×8 点阵、4×4 矩阵键盘、4 个独立键、无源蜂鸣器、RTC 钮扣电池、24C02、CH340、AMS1117-3.3、8 个 LED、ADC 电位器、BOOT 跳线、复位键、SWD 排针、DS18B20 / DHT11、红外与 WiFi 接口、PA / PB / PC 三组排针共 33 个可点 GPIO、5V·GND 端子；纯色平涂、无渐变），左栏是开发板视图，点引脚可读「模式 · 速度 · 电平」，定时器通道引脚额外显示占空比与 2 px 占空比条，正在被采样的模拟引脚换成电压条，SPI1 的三根信号脚在焊盘上描一圈亮边、点开补 `SPI1_SCK` / `SPI1_MISO` / `SPI1_MOSI` 角色；内置点灯、串口 `Hello`、SysTick 1 ms、TIM2 PWM、EXTI 按键、ADC 采样、SPI1 主机、I2C 读写 24C02、USART2/3 双串口、TIM3/4 PWM、USART1 RX 回显、数码管 + 蜂鸣、8×8 点阵、RTC 时钟、DHT11 温湿度、DS18B20 温度共 20 个示例（2.3.38 新增 TIM1 互补 PWM、IWDG 看门狗、内部 RTC 闹钟、Flash 数据页）（2.3.30–2.3.34 新增 I2C1 主机 + 板载 AT24C02、USART1–3 收发与 RX 注入、TIM3/TIM4 四路 PWM、74HC595+74HC138 数码管与 PB15 蜂鸣器、8×8 点阵、0x68 RTC、DS18B20 / DHT11 单总线传感器：EEPROM 16×16 网格可点选写入/清空，显示卡片可切换数码管 / 8×8 点阵（40/64 格点亮）并显示 `12345678` 与蜂鸣器频率，RTC 卡片显示走时时钟/BCD 寄存器并可同步本机时间，传感器卡片用滑杆调环境温湿度并显示 DS18B20 / DHT11 读数与读取计数，定时器卡片显示三颗定时器频率/更新/四路占空比，引脚详情标 `I2C1_SCL/SDA → AT24C02 / RTC`、`USARTn_TX`、`USARTn_RX`、`TIMn_CHx`、`74HC595_*`/`74HC138_*`/`BUZZER`、`DS18B20_DQ`、`DHT11_DATA`）；EXTI 卡片刻出使能的线（引脚、双沿、IRQ/异常号、PR 或已开）并给软件触发按钮，按住 PA0 真的进异常 22 并翻转 PC13；ADC 卡片给出通道、12 位码值、引脚电压、电压条与 PA4 电压滑杆（转换值过半量程点亮 PC13）；SPI1 卡片刻出主机/从机、模式、位宽、SCK 频率与分频、最近一帧的 MOSI 位流、收发字节与 OVR/MODF 状态（虚拟从机把 MOSI 回环到 MISO）；面板底部的「导出工程」会把当前示例打包成 MDK-ARM 工程（`.uvprojx` + `main.c` + `system_stm32f103.c` + 手写寄存器头 + 59 项向量的启动文件 + 说明），只含已建模外设、不引厂商库；紧邻的「载入固件」能把 `.hex` / `.bin` 真实编译产物写进虚拟 Flash 按向量表运行（状态条给出字节数、SP 与入口，校验不过就拒绝装载），`docs/firmware/` 放 7 份样本，于是「导出 → 编译 → 装回来」在同一个页面闭环；能新建/保存工程并导出 MDK-ARM；桌面版点「编译」会用随安装包分发的精简 ARM 工具链真编出 hex 并装进虚拟 Flash 开跑，浏览器里不编译（点编译只给提示），见 [docs/stm32-integration-design.md](docs/stm32-integration-design.md) |
| ESP32 | 不在当前范围 | — | — | — | — | 不同指令集与无线协议栈，不塞进 8051 外壳 |

新增芯片的步骤见 [docs/chip-architecture.md](docs/chip-architecture.md#13-加一颗芯片的步骤)：先写芯片描述表，再跑核心回归、接 UI、补最高 L 级别的验收和 `docs/chips/<id>.md`。

## 路线图

- [x] 指针、数组下标与函数指针
- [x] I2C 从机（AT24C02 掉电保存）
- [x] 导出 C51（.uvproj）/ SDCC 工程（软件侧闭环，不代替真板烧录）
- [x] NRF24L01 无线（虚拟对端回环）
- [x] 点阵 595 / 红外 NEC / LM358 电压表
- [x] DS18B20 单总线温度（含负温）
- [x] 直流电机 / 风扇（方向 + PWM 调速）
- [x] DS1302 时钟与 XPT2046 模数
- [x] 定时器模式 0（13 位）
- [x] 引脚板补齐 LCD1602 / LCD12864 与串口
- [x] union / 位域（结构体内按位宽独立截断）
- [x] STC15F2K60S2 第二颗芯片（L4 内核：定时器、ADC、8/7/6 位 PWM、16 位软件 PWM、UART2 8/9 位、SPI 主机/从机、CCP 捕获/比较/中断 7、可编程时钟；IDE 型号切换、切芯/槽位/预检、功能板/引脚板同步已完成）
- [x] STC12C5A60S2 第三颗芯片（L4 内核：T0/T1 12T·1T、INT0/INT1、UART1/2、硬件 SPI、8 路 10 位 ADC、2 路 PCA、T0/T1 时钟输出、LVD 中断 6；型号切换、切芯弹窗、只读试用、C51 导出、功能板/引脚板同步已完成）
- [x] STC8A8K64S4A12 第四颗芯片预览 + 导出（核表、P0～P7、T0/T1/T2、UART1 四组引脚、16 路 12 位 ADC（通道 15 内部基准）、4 路 PCA/CCP/PWM（含逐拍引脚驱动）、硬件 SPI 四组引脚、串口2、C51 / SDCC 导出；型号切换、空白工程、LQFP64 预览丝印已完成；2.3.14 补看门狗、片内 EEPROM（IAP）、模拟比较器与 P4～P7 位图卡片；2.3.15 补第 19 章 Enhanced PWM 8 通道；2.3.16 补互补 + 死区预设）
- [x] STC8H8K64U 第六颗芯片预览 + 导出（24 MHz 1T、P0~P7、T0~T4、UART1~4、SPI/I2C 四组引脚、15+1 路 12 位 ADC 1.190 V 基准、PWMA/PWMB 高级 PWM 8 通道互补与死区、MDU16、WDT/IAP/比较器；板级卡片、示例工程、C51/SDCC 头与浏览器验收；2.3.39；2.3.40 补 B 版比较器、T3/T4 时钟输出与引脚冲突检查；2.3.41 补 USB 从机协议层：EP0 枚举、EP1 IN/OUT 收发回显、中断向量 24、简化主机与第三套示例；2.3.42 扩到 EP1~EP5 多端点调度、端点选择、带端点号日志与第四套多端点回显示例；2.3.43 桌面版沿用网页统一皮肤并重打桌面包；2.3.45 补 USB 主机两阶段配置描述符读取（>64 B 多包）、通用控制传输（IN/OUT 数据阶段、STALL、超时重试）、EP5 FIFO、USB 协议分析仪、主机控制请求面板、第五套 88 B 长描述符/控制传输示例与第 34～37 讲 STC8H 讲义）
- [x] STM32F103C8T6 预览（M0：ARM Thumb 最小核与 26 项指令回归 ✅；M1：RCC / GPIO / USART1 / SysTick + 独立板级 + 切芯入口 ✅；M2 全部收尾：TIM2 PWM ✅（102 项内核回归 + 41 项浏览器验收）、开发板视图 ✅（35 格排针 + 引脚读数 + 占空比条）、EXTI 外部中断 ✅（159 项内核回归 + 61 项浏览器验收，按键走异常 22）、ADC1 规则通道 ✅（228 项内核回归 + 87 项浏览器验收，PA4 电位器滑杆 1.65 V→2048、3.3 V→4095）、SPI1 主机 ✅（285 项内核回归 + 106 项浏览器验收，562.5 kHz 一帧 1024 周期、MOSI 回环、OVR/MODF 与异常 51）、MDK-ARM 工程导出 ✅（388 项内核回归 + 127 项浏览器验收，七个示例各出一套 `.uvprojx` + `main.c` + 启动文件）；M3 固件导入闭环 ✅（424 项内核回归 + 146 项浏览器验收，7 套真实产物装载后跑满 2 万步，PC13 亮、串口出字、TIM2 更新、ADC 出码值）；2.3.30 补 I2C1 主机 + 板载 AT24C02 与 USART2/3 发送 ✅（491 项内核回归 + 46 项浏览器验收，九个示例与导出头同步更新）；2.3.31 补 TIM3/TIM4 四路 PWM 与 USART1–3 接收/RXNE 中断 ✅（583 项内核回归 + 57 项浏览器验收，11 个示例与导出头同步更新））
- [x] 讲义例程「载入并运行 → 判定」（第 1～15 讲入门例程 + 第 16～22 讲 STC15 + 第 23～29 讲 STC12 + 第 30～32 讲 STC8 + 第 33 讲 LCD12864 图形 + 第 34～37 讲 STC8H，37 讲全覆盖；自动切芯、快照保护、载入后直达 IDE，按端口/LED/数码管/LCD/蜂鸣器/矩阵键盘/串口/中断/PCA/ADC/SPI/USB 端点实测值判定）
- [x] UART2 + SPI Flash 配套例程（上电读参数 / `?` 查询 / `W` 保存 / 回显）
- [x] 16 位软件 PWM 配套例程（讲义第 17 讲，PCA 中断 7 改写比较值，板级实测周期/占空比）
- [x] PCA 16 位捕获配套例程（讲义第 18 讲，T0CLKO 自捕获测高电平/周期，P3.5 捕获模式）
- [x] UART2 9 位帧配套例程（讲义第 19 讲，地址 0x32 过滤、匹配后收数据、不匹配丢弃）
- [x] PCA 16 位比较配套例程（讲义第 20 讲，10 ms 软件定时器、比较值重装、500 ms 心跳）
- [x] SPI 主机 WCOL 配套例程（讲义第 21 讲，单缓冲写冲突、WCOL 置位/清零、当前传输继续）
- [x] UART2 9 位帧奇偶校验配套例程（讲义第 22 讲，`S2TB8/S2RB8` 掩码、偶校验、`DU/EU` 判定、错误帧后继续接收）
- [x] SPI 接收 2 级缓冲（连续多字节未读时按到达顺序读出，第三字节覆盖暂存级；SPI 卡显示 `RX n/2`）
- [x] UART2 按 T2 波特率收发计时（11719 bps 一帧约 0.85 ms）；SPI 主机 16 个 SCLK 位级边沿带时间戳进波形
- [x] UART1 帧错误 FE（`SMOD0=1` 时 `SCON.7`，STC15 / STC12 均有 VM 入口与回归）
- [x] 程序可见时间按语句耗时表推进（空语句 2 µs、控制语句 5 µs，平均约 5 µs/条，不再量化到 50 µs）
- [x] UART1/UART2 按波特率逐位收发，TI/S2TI 到停止位才置位；时序图新增 `U1 TX` / `U2 TX` 泳道
- [x] 移动端编辑器输入体验（软键盘、手势）

欢迎在 [Issues](https://github.com/Sept-Moon/mcu-virtual-lab/issues) 里提需求；参与方式见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 来源与版权

本项目中的 C51 解释器、虚拟硬件模型、讲义文字、示例代码、界面与构建脚本均为本项目实现，按 MIT 许可证发布。芯片型号、寄存器名称、地址、位定义和工程文件格式属于功能性接口事实，仅用于说明兼容性；当前版本未复制芯片资料头文件、第三方教程原文、讲义、原始工程或示例代码。

GitHub Releases 中的 `v2.3.1` 及更早版本已在 2026-12-05 清理，旧 tag 与下载资产不再提供；同一天已将远端 `main` 的提交历史压缩为单一提交，旧提交不再从远端历史可访问，旧版本内容仅保留在本地备份中。自 2.3.2 起，第 1～15 讲与硬件篇文案已全部重写为独立实现，当前树不再依赖旧教程的代码或讲稿。若你认为仓库中仍有内容与你的作品实质性相似，请通过 Issues 指出具体文件、行号和比对材料，我们会核对并修正。第三方组件与资料的边界见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

### 商标与关联说明

本项目与 Arm、Keil、STC、Microchip、沁恒等厂商及其产品无隶属、代理或合作关系。文档与界面中出现的器件型号（如 AT89C52、STC89C52RC、AT24C02、CH340）、工程格式名称（如 `.uvproj`）仅用于说明目标板型号与文件格式兼容性，相关商标与产品名称归各自权利人所有；本项目未使用任何厂商的 Logo、商标字体或官方素材。



