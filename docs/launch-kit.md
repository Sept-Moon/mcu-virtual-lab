# 投放文案包（Launch Kit）

给外宣（Show HN / Reddit / V2EX / 知乎 / B 站 / awesome-list PR）准备的现成文案，复制粘贴即可；数字和功能以仓库 README 为准（2.3.29，五颗芯片、33 讲例程、MIT）。

- 在线体验：https://sept-moon.github.io/mcu-virtual-lab/
- 仓库：https://github.com/Sept-Moon/mcu-virtual-lab
- 桌面版：https://github.com/Sept-Moon/mcu-virtual-lab/releases
- 演示动图：`docs/screenshots/demo.gif`

**一句话（中文）**：浏览器里的 8051 / STM32 虚拟开发板与 IDE——写代码、跑开发板、量时序，不用买板子也不用先装商业 IDE。

**One-liner (EN)**: McuLab is an offline-ready 8051 / STM32 virtual dev board and IDE in a single web page — write C51, run the board, measure pin timing, no hardware or toolchain install needed.

> 如实说明：界面支持中文 / English 一键切换，讲义正文与实验报告纸面保持中文（方便直接交作业）；支持把当前代码、诊断、运行观察与时序波形导出为 HTML / Markdown / 打印 PDF 实验报告；Web 版不生成 hex，导出工程由本机工具链编译；桌面版可编译 STM32。

---

## 1. Show HN

**Title**

```
Show HN: McuLab – 8051/STM32 virtual dev boards and IDE in the browser
```

**First comment（作者自述）**

```
Hi HN, I'm a CS student and I built McuLab, a pure-frontend 8051/STM32 teaching simulator that runs as a single HTML file (also packaged as an offline Windows desktop app).

What you can do in one page:
- Write C51 in a CodeMirror 6 editor, compile & run in-browser with a small interpreter (no toolchain install)
- Watch a vector 8051 dev board: LEDs, 7-seg, 8x8 matrix, LCD1602/12864, keypad, buzzer, EEPROM, DS18B20, IR, servo-ish motor...
- Measure pin timing like a logic analyzer (P2.x lanes, UART TX bit lanes, A/B cursors, PNG/CSV export, zoomable overview)
- 5 switchable chips: STC89C52RC, STC15F2K60S2, STC12C5A60S2, STC8A8K64S4A12, and STM32F103C8T6 (Thumb core, GPIO/TIM2/EXTI/ADC1/SPI1, MDK-ARM export, load real hex)
- 32 built-in lessons with one-click "load & run → check measured values"
- Export .uvproj / SDCC projects; the desktop app can compile STM32 projects to real hex with a slim bundled toolchain and load it into virtual Flash

Caveats: teaching-grade, not cycle-accurate; UI & lessons are in Chinese for now (English UI is on the roadmap); flashing a real board is still done with vendor tools.

It's MIT-licensed. I'd love feedback on what to prioritize (English UI? more chips? deeper peripherals?).

Live demo: https://sept-moon.github.io/mcu-virtual-lab/
Source: https://github.com/Sept-Moon/mcu-virtual-lab
```

## 2. Reddit r/embedded

**Title**: `I made a browser-based 8051/STM32 virtual dev board with waveform timing and 32 lessons (MIT, open source)`

**Body**:

```
Hi r/embedded — I've been working on McuLab, a front-end-only MCU teaching simulator that runs in the browser (single HTML, works offline) with a packaged Windows desktop build.

Why I made it: when learning 8051/STM32 the feedback loop is slow — install a vendor IDE, buy a board, wire it, flash, debug. The tool shortens that loop to one page:

- C51 editor (CodeMirror 6) with breakpoints, step, call stack, multi-file project tree
- In-browser interpreter for STC89C52RC / STC15F2K60S2 / STC12C5A60S2 / STC8A8K64S4A12; STM32F103C8T6 via a small Thumb core (so far RCC/GPIO/USART1/SysTick/TIM2/EXTI/ADC1/SPI1)
- Virtual boards (8051 board with LEDs, 7-seg, matrix, keypad, LCD, 24C02, DS18B20, IR, NRF24L01 loopback; plus a separate STM32 dev board view)
- Logic-analyzer style timing view: pin lanes, UART TX bit lanes at the configured baud rate, A/B cursors, zoom, PNG/CSV export
- Export .uvproj / SDCC projects; MDK-ARM export for STM32; desktop app can compile STM32 to hex with a bundled slim arm-none-eabi-gcc and load it into the virtual Flash
- 32 lessons (in Chinese) with auto "load & run + judge by measured port/display/UART values"

Honest limits: it's teaching-grade, not cycle-accurate; per-statement timing model; UI is Chinese; web build doesn't emit hex.

MIT licensed. Demo: https://sept-moon.github.io/mcu-virtual-lab/ · Source: https://github.com/Sept-Moon/mcu-virtual-lab
Would love to hear what would make this actually useful to you (or your students): English UI, more STM32 peripherals, a headless/NPM core, etc.
```

## 3. V2EX（节点：分享创造）

**标题**：`做了个浏览器里的 8051 / STM32 虚拟开发板 + IDE，单文件离线可用`

**正文**：

```
写了一天代码，攒了个「在浏览器里写 C51、跑开发板、量时序」的小工具：MCU 实验台（McuLab）。

- 纯前端单文件 index.html，双击就能跑，不联网也能用；另有 Windows 桌面版（Electron 壳 + 可离线编译 STM32）。
- 五颗芯片：STC89C52RC / STC15F2K60S2 / STC12C5A60S2 / STC8A8K64S4A12 / STM32F103C8T6
- 开发板：LED、数码管、点阵、矩阵键盘、LCD1602/12864、24C02、DS18B20、红外、NRF24L01 回环……
- 时序图：P2.x 引脚波形 + UART TX 按波特率逐位画帧，光标 A/B 量 Δt，支持缩放/总览/导出 PNG·CSV
- 33 讲配套讲义（含 LCD12864 图形模式），可一键「载入并运行」，按端口/数码管/串口实测值判定
- 可导出 .uvproj / SDCC / MDK-ARM 工程，桌面版能把 STM32 工程真编出 hex 装回虚拟 Flash

项目地址：https://github.com/Sept-Moon/mcu-virtual-lab
在线体验：https://sept-moon.github.io/mcu-virtual-lab/

代码基本都是自己写的，MIT 协议。欢迎拍砖/提需求，也欢迎 star 支持一下。
```

## 4. 知乎（回答 / 想法）

**想法文案**：

```
做了一个 8051 / STM32 的浏览器虚拟实验台：写 C51、跑开发板、看引脚时序一个页面搞定，纯前端单文件、离线可用，还配了 33 讲可自动判定的配套例程。MIT 开源，欢迎试用和提意见 👇
在线体验：https://sept-moon.github.io/mcu-virtual-lab/
GitHub：https://github.com/Sept-Moon/mcu-virtual-lab
```

## 5. B 站视频简介（35–60 秒）

**标题**：`不用买板子：浏览器里写 51 单片机，跑流水灯 + 看时序波形（开源）`

**简介**：

```
开源项目：MCU 实验台（McuLab）——浏览器里的 8051 / STM32 虚拟开发板 + IDE。
0:00 写 C51 流水灯代码
0:01 点运行，开发板 LED 流水
0:03 切到时序图，8 条 P2.x 波形逐条看
支持 5 颗芯片、33 讲例程、导出 Keil/SDCC 工程，MIT 开源。
在线体验：https://sept-moon.github.io/mcu-virtual-lab/
GitHub：https://github.com/Sept-Moon/mcu-virtual-lab
```

---

## 6. Awesome-list 收录 PR 文案（英文模板）

**PR 标题**：`Add McuLab — 8051/STM32 virtual dev board & IDE in the browser`

**PR 描述**：

```
Adds McuLab (https://github.com/Sept-Moon/mcu-virtual-lab), an MIT-licensed, pure-frontend 8051/STM32 simulator and IDE that runs in a single HTML file (offline-ready, optional Windows desktop app).

- 5 chips: STC89C52RC, STC15F2K60S2, STC12C5A60S2, STC8A8K64S4A12, STM32F103C8T6
- Vector dev boards + logic-analyzer timing view (pin lanes, UART TX bit lanes, A/B cursors)
- 32 built-in lessons; export .uvproj / SDCC / MDK-ARM projects; desktop app compiles STM32 to hex
- Live demo: https://sept-moon.github.io/mcu-virtual-lab/
```

**表格里的一行**：

```
- [McuLab](https://github.com/Sept-Moon/mcu-virtual-lab) — 8051/STM32 virtual dev boards and IDE in the browser; offline single-file frontend + Windows desktop app, 32 lessons, timing view.
```

**中文一行（中文列表）**：

```
- [MCU 实验台 McuLab](https://github.com/Sept-Moon/mcu-virtual-lab) — 浏览器里的 8051 / STM32 虚拟开发板与 IDE：五颗芯片、33 讲例程、时序波形，纯前端单文件离线可用。
```

## 7. 发帖注意

- 不是每个社区都一次性发：先把一个主贴发出去，2–3 天看反馈后再发下一个；同一条链接短时间跨多个社区容易被当 spam。
- 英文帖子（HN / Reddit）最好用英文回复；界面可切英文（右上角 EN），讲义正文与报告纸面仍为中文，如实说明即可。
- 先自己把在线页打开点一遍，确保没问任何登录/验证码；遇到报错直接贴到 Issue 模板里。
- 有人反馈 bug 时，先建 Issue 记下来，再回帖附上 Issue 链接。