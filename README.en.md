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
  <img src="./icon.svg" alt="McuLab Logo" width="96" height="96" />
</p>

<h3 align="center">MCU Lab | 8051 &amp; STM32 virtual dev boards and IDE in your browser</h3>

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
  <a href="./README.md">简体中文</a> &nbsp;|&nbsp; <b>English</b>
</p>

**Write C51 in the browser, run the board, measure timing — no hardware to buy, no vendor IDE to install first.**

Pure-frontend core · zero runtime dependencies · works offline · optional Windows desktop build · export C51 (`.uvproj`) / SDCC projects · STM32 project export with real compilation on desktop

<p align="center">
  <a href="https://sept-moon.github.io/mcu-virtual-lab/">Live demo</a> ·
  <a href="https://github.com/Sept-Moon/mcu-virtual-lab/releases">Download desktop app</a> ·
  <a href="https://github.com/Sept-Moon/mcu-virtual-lab/issues">Report an issue</a> ·
  <a href="CONTRIBUTING.md">Contributing</a>
</p>

> The GitHub account was renamed to `Sept-Moon` on 2026-12-06 and the site URL changed accordingly. Projects saved in your browser are scoped per origin, so old projects stored under the previous address are not carried over — save them again on the new site.

</div>

![Demo: write code → run → flowing LEDs → timing view](docs/screenshots/demo.gif)

## What is this

A microcontroller learning tool that squeezes **write code → compile → see the result → measure timing** into a single web page.

- **No hardware needed**: no board, no USB cable, no programmer — open one HTML file and start.
- **No toolchain to install**: a built-in teaching-grade C51 interpreter compiles and runs entirely in your browser, offline.
- **Waveforms you can see**: every pin transition is recorded, so you can measure time differences like with a logic analyzer.
- **37 lessons built in**: the lesson list is grouped by chip (collapsible groups, searchable titles and sections) so you can reach any lesson in two steps.

It does not try to replace a commercial IDE plus a real board. The goal is to **shorten the beginner's feedback loop to one second**: change a line, press F5, and immediately see which LED is on, what the 7-segment display shows, and what the UART printed.

## Highlights

| Highlight | What it means |
| --- | --- |
| In-browser loop | Write code, compile & run, watch the board, measure timing on one page; the teaching interpreter works offline |
| Six switchable chips | STC89C52RC, STC15F2K60S2, STC12C5A60S2, STC8A8K64S4A12, STC8H8K64U, STM32F103C8T6 — board panels and register models follow the selected part |
| Exportable projects | Export C51 `.uvproj` and SDCC projects; STM32 exports a `.uvprojx` bundle; the desktop app compiles it to a real hex with a slim bundled toolchain and loads it into virtual Flash |
| Measurable pin timing | Pin levels and UART frames go into the waveform view with time windows, zoom, A/B cursors for Δt, PNG / CSV export |
| 37 hands-on lessons | Grouped by chip, searchable, one-click load & run, judged against measured port / display / UART values |
| Circuit lab | Drag-and-drop schematic capture, undo/redo, grid snap, zoom, schematic ↔ PCB views, calculators |
| Optional desktop app | Standalone Windows window sharing the same page core — handy when you don't want a browser environment |

## Screenshots

| Development board: 8 LEDs, 7-seg, matrix, keypad on one page |
| --- |
| ![Development board](docs/screenshots/board.png) |

| Code: editor + project tree + build output | Timing: pin waveforms & cursors |
| --- | --- |
| ![Code](docs/screenshots/code.png) | ![Timing](docs/screenshots/scope.png) |

| Pin board: 40-pin physical layout | Hardware lab: circuit workbench |
| --- | --- |
| ![Pin board](docs/screenshots/pins.png) | ![Hardware lab](docs/screenshots/hardware.png) |

| Lessons: grouped by chip, searchable | STC12 lessons 26–29 | Lesson 28: PCA capture |
| --- | --- | --- |
| ![Lesson directory](docs/screenshots/lesson-nav.png) | ![STC12 lessons](docs/screenshots/stc12-lessons-29.png) | ![PCA capture](docs/screenshots/stc12-28-pca-signal.png) |

| Demo verdict: SPI reads back Flash ID | Lesson 28 verdict: 5000 / 10000 counts |
| --- | --- |
| ![SPI verdict](docs/screenshots/stc12-26-spi.png) | ![PCA verdict](docs/screenshots/stc12-28-pca-compare.png) |

| Lesson 30: STC8 hardware SPI + UART2 | After run: Flash ID read back and echoed |
| --- | --- |
| ![STC8 lesson 30](docs/screenshots/stc8-lesson-30.png) | ![STC8 running](docs/screenshots/stc8-lesson-30-run.png) |

| STC8H: T2 external counter card (reload / overflow / edges) | 390 px narrow screen: USB card folded, tool row fits |
| --- | --- |
| ![STC8H T2 external counter](docs/screenshots/stc8h-t2.png) | ![STC8H USB folded narrow screen](docs/screenshots/stc8h-usb-fold-390.png) |

| STM32: TIM2/3/4 encoder 1/2, external clock 2 (ETR), ITR reset/trigger | STC8H: string descriptors and multi-type endpoints (bulk/interrupt/isochronous) |
| --- | --- |
| ![STM32 TIM encoder / external clock 2 / ITR panel](docs/screenshots/stm32-tim-modes.png) | ![STC8H USB string descriptors and endpoint types](docs/screenshots/stc8h-usb-str.png) |

Also usable on phones (the board view adapts to portrait):

<img src="docs/screenshots/mobile.png" alt="Mobile" width="320">

> The demo GIF at the top is recorded by `npm run shots:demo`. All screenshots above are rendered by `npm run shots` in a real browser, so they always match the UI. The four desktop shots are captured from a 1440×900 Electron window (`npm run shots:desktop`).

The desktop app shares the same page core but has a native-style shell: a custom single-row title bar, a 「Menu」 dropdown folded into it, and window controls. It uses the same dark "midnight console" skin as the website (`#0a0b0e` background, `#14161c` cards, hairline borders, soft blue accent) and is dark-only. Segmented controls use square slider thumbs (4px radius). IDE density, project tree and shortcuts are kept intact.

| Desktop · Code | Desktop · Hardware lab |
| --- | --- |
| ![Desktop code](docs/screenshots/desktop-code.png) | ![Desktop hardware](docs/screenshots/desktop-hardware.png) |

| Desktop · Native board view | Desktop · Menu folded into title bar |
| --- | --- |
| ![Desktop board](docs/screenshots/desktop-board.png) | ![Desktop menu](docs/screenshots/desktop-menu.png) |

## Desktop app (Windows)

| Edition | File | Notes |
| --- | --- | --- |
| Portable | `McuLab-2.3.48-win-x64.exe` (110.89 MB) | Run directly, no registry writes; extracts to a temp folder on first launch |
| Installer | `McuLab-Setup-2.3.48-x64.exe` (127.13 MB) | Choose install folder, desktop shortcut, uninstall from "Apps & features" |
| Green zip | `McuLab-2.3.48-win-x64.zip` (159.31 MB) | Extract once and run directly; no per-launch self-extraction, faster cold start (see `docs/desktop-portable-startup.md`) |

All three 2.3.48 packages ship `sw.js` cache `c51lab-v98` and keep only the zh-CN / en-US Electron language packs; SHA-256 checksums are in `SHA256SUMS.txt` on the Release page (covering the portable exe, installer exe and green zip). The release assets are the two exes, the green zip and `SHA256SUMS.txt`; no `latest.yml` is published. Older releases are on the [Releases](https://github.com/Sept-Moon/mcu-virtual-lab/releases) page.

- The desktop app is **offline**: `index.html`, `hardware.html` and the virtual machine are all inside the package. On first launch you get a blank `main.c`.
- File pickers ("Open folder / disk project") work in Electron; only local file selection is granted, no Node API is exposed.
- Packages are **not code-signed**, so Windows SmartScreen may warn about an unknown publisher — click "More info → Run anyway".
- First launch stores window and local project cache under `%APPDATA%\MCU实验台`; uninstalling does not remove it automatically.
- The window remembers its size, position and maximized state; launching again focuses the existing window instead of opening a second one.
- Custom draggable title bar shows project name, current file, unsaved dot, and min/max/close buttons; edges remain resizable.
- The 「菜单」 button opens File / Edit / View / Run / Help with Esc / click-outside to close and focus restored to the button.
- "Save project file" and "Open project file" use native dialogs (`.c51proj.json`, plus `.uvproj / .uvprojx` on open).
- File → Export C51 project (`.uvproj`) produces a ZIP with the project file, sources and import notes, tailored to the current chip. File → Export SDCC project (experimental) produces a ZIP with `Makefile`, compatibility headers, chip headers and sources (with C51 keywords rewritten for SDCC: `sfr` / `sbit` / `sfr16` / `interrupt` / `using`, `code` / `data` / `xdata` ...). Real-board flashing is still done with the vendor's IDE / download tool — the app does not pretend to flash hardware.
- The Timing view's "Export PNG / CSV" writes straight to the system Downloads folder (auto-numbering duplicate names).
- Help → About shows the app version and Electron version; Help → Check for updates compares the current version with the latest GitHub Release (falls back to jsDelivr if GitHub is unreachable, and says so clearly if both fail).

Build from source:

```bash
npm install
npm run desktop          # development mode, opens the Electron window
npm run test:desktop     # real Electron shell regression (Windows desktop)
npm run shots:desktop    # regenerate desktop screenshots
npm run arm:slim         # extract the slim ARM toolchain shipped with the app (required before packaging)
npm run dist:portable    # build portable exe: dist/McuLab-<version>-win-x64.exe
npm run dist:installer   # build installer: dist/McuLab-Setup-<version>-x64.exe
npm run dist:dir         # build green directory package: dist/win-unpacked/
npm run dist:zip         # build green zip: dist/McuLab-<version>-win-x64.zip
npm run dist:release     # build portable + installer + zip in one pass (used by release CI)
```

> `dist/` is git-ignored; releases upload the two exes and the green zip through GitHub Release.
>
> `npm run arm:slim` picks about 60 files (about 60 MB) the IDE needs from a local ARM toolchain into `desktop/vendor/arm-gcc-slim/` and self-checks by compiling a sample with an empty `PATH`. Add `--download` if no local toolchain is present.
>
> Release flow: pushing a `v*` tag triggers `.github/workflows/release.yml`, which prepares the toolchain on a Windows runner, rebuilds both exes plus the green zip and creates a GitHub Release with the two exes, the green zip and `SHA256SUMS.txt` (SHA-256 covers all three packages).

## Quick start

**Online**: open <https://Sept-Moon.github.io/mcu-virtual-lab/>.

**Local**: clone/download the repo, open `index.html` in Edge or Chrome. No network, no server needed.

```bash
# rebuild root index.html after editing src/
python build.py

# full regression suite, pure Node, no browser needed
npm test

# desktop shell regression (real Electron window, Windows)
npm run test:desktop
```

> "Connect to a folder on your computer (disk project)" needs the File System Access API (Edge / Chrome only); everything else works in any modern browser.

## Features

### Writing code

- **Teaching-grade C51 interpreter**: variables, arrays, functions, `static`, `typedef`, `struct` (including arrays and nesting), `if/while/for/do/switch`, built-in SFR names, float constants, casts, `P3.0`-style bit names.
- **IDE-style multi-file projects**: Project → Target → Source Group, per-file compile then link; per-file `static`, cross-file `extern`; multi-level folders and drag-to-regroup.
- **C51 project import**: `.uvproj / .uvprojx` — pick the project file then its folder; sources are read following the paths recorded in the project. You can also just "Open folder" and edit the original project in place.
- **Source encodings**: bytes are read and auto-detected as UTF-8, UTF-8 BOM, GBK / GB18030 (including 4-byte rare characters and emoji) or UTF-16 with BOM; each file remembers its original encoding and CRLF/LF line endings, and is written back in the same encoding on save, rename and ZIP export.
- **IDE feel**: syntax highlighting (CodeMirror 6 since 2.3.27), auto-indent, bracket pairing, auto-complete, `Ctrl+/` comment toggle, breakpoints, step in/over/out, call stack, find & replace, F12 go to definition; a "Focus code" toggle hides the board to give the editor more width. Project menu ▸ Project snapshots supports renaming, exporting one or all snapshots as JSON, and importing with validation, dedupe and auto-rename; the problems panel has previous / next problem navigation (F8 / Shift+F8) that jumps to the file, line and highlight.
- **Chinese / English UI**: the `EN / 中文` button in the header toggles the interface and remembers the choice. IDE chrome, shortcuts, board silkscreen, pinout page and circuit-lab tools are translated; lesson bodies remain in Chinese on purpose.
- **Structured build output**: level / file / line / message — filterable and clickable, not a wall of log text.
- **Portable projects**: `.c51proj.json` keeps the project's `chipId`; older projects default to STC89C52RC. The current code can also be compressed into a share link.
- **Six chips**: switch between STC89C52RC / STC15F2K60S2 / STC12C5A60S2 / STC8A8K64S4A12 / STC8H8K64U / STM32F103C8T6 from the top dropdown. STC8H8K64U (2.3.48) is a 24 MHz 1T preview chip: 64 KB Flash / 8 KB XRAM, T0–T4 with pin-level programmable clock outputs, UART1–4, SPI and hardware I2C with four pin groups, 15+1-channel 12-bit ADC (channel 15 internal 1.190 V reference), advanced PWM PWMA/PWMB with four channels each (complementary outputs, dead time, MOE, pin-group switching, interrupts 26/27), MDU16 hardware multiply/divide unit, watchdog, EEPROM/IAP, B-version 4P2N analog comparator (CMPEXCFG selects P3.7/P5.0/P5.1/ADC against P3.6/1.190 V REF with 0–30 mV hysteresis) and a USB device protocol layer (EP0 enumeration, EP1–EP5 IN/OUT 8-byte echo, interrupt vector 24; USB host with 5-step enumeration including two-stage config-descriptor read for >64 B descriptors, generic control transfers with IN/OUT data stages and timeout retries, EP5 FIFO, a USB protocol analyzer with error / EP0–EP5 filters plus Latest / Copy detail / Export filtered CSV and scroll-follow behavior, and a host-control request panel with GET_STATUS / GET_CONFIGURATION / GET_INTERFACE / vendor OUT→IN plus an expandable custom SETUP editor), plus dedicated side-panel cards (including a USB card), six runnable examples (the fifth uses an 88 B config descriptor, EP1–EP5 and a vendor control loopback; the sixth adds USB string descriptors — language ID 0x0409 plus manufacturer / product / serial in UTF-16LE — with bulk 64 B, interrupt 8 B and isochronous 16 B endpoints, and requests to undeclared or direction-mismatched endpoints STALL and are recorded in the analyzer; since 2.3.47 isochronous/bulk streaming queues packets by wMaxPacketSize with NAK/STALL/data-toggle and FIFO drain semantics, string descriptors decode UTF-16LE with multiple language IDs, the host can auto-read all four strings, and standard requests GET_STATUS / GET_INTERFACE / GET_CONFIGURATION / SET_INTERFACE / SET_FEATURE / CLEAR_FEATURE are cached; since 2.3.48 frame scheduling/bandwidth budgets, an opt-in auto-read-on-enum switch (off by default), demo-firmware endpoint class requests, and a seventh composite/class-request example are modeled) and lessons 34–37 covering the first four examples; pin-conflict checks cover the new peripherals; C51 and SDCC headers are generated. The USB host is a teaching-level protocol model; see `docs/chips/stc8h8k64u.md` (Chinese). Switching to STM32 swaps the whole main "board" view for a full STM32F103 dev board (8-digit 7-seg with 74HC138 + 74HC595, 8×8 LED matrix, 4×4 keypad, 4 independent keys, buzzer, RTC coin cell, 24C02 socket, CH340 USB-UART, AMS1117-3.3, power switch, Micro-USB, 8 LEDs, ADC pot, BOOT jumpers, reset key, SWD header, DS18B20 / DHT11 headers, IR receiver, WiFi header, PA/PB/PC IO headers, 5V/GND terminals — 33 clickable GPIOs). The code editor loads a register-level skeleton, and the lessons page notes that lessons cover 8051 only. On desktop the app finds `arm-none-eabi-gcc` (bundled slim toolchain first, then `ARM_GCC_DIR`, `%LOCALAPPDATA%\51Lab\toolchains\arm-gcc`, `~/.xpack`, Arm GNU Toolchain under `Program Files`, `PATH`) and compiles straight to hex into virtual Flash. Per-chip peripherals are detailed in the support matrix below.
- **Chip-aware C51 / SDCC export**: exports C51 `.uvproj` (device, memory sizes, chip header, `REGX52.H` shim) or SDCC (`Makefile`, compatibility headers, headers generated from register tables, keyword rewriting). Verified by actually compiling the exported STC12 / STC15 / STC8 bundles with SDCC 4.4.0.
- **Blank start**: first launch gives you an empty `main.c`; compile, run, breakpoints and the board all work as usual.
- **Lessons & example programs**: 37 lessons in IDE ▸ Lessons (port output, software delay, key debounce, 7-seg, LCD1602, LCD12864 graphics mode, timer interrupts, UART, external interrupts, matrix keypad, UART2 + SPI Flash, 16-bit software PWM, PCA 16-bit capture, UART2 9-bit address filtering, PCA 16-bit compare timer, SPI master WCOL, UART2 9th-bit parity, STC12 ADC, PCA 9-bit PWM, UART2 + BRT, hardware SPI master, LVD interrupt 6, PCA real capture, T0 clock output + UART1 FE, STC8H PWM/MDU16/UART3, comparator B/T3 clock/USB attach, USB enumeration + EP1 echo, USB multi-endpoint echo). Each lesson has expected behavior, key points and an example that can be copied or loaded-and-run (with a snapshot of the current project first), then judged against measured port / display / UART / SPI Flash / ADC / PWM / USB values.
- **Mobile editing**: on narrow screens the editor body grows to 16px (avoiding iOS zoom-on-focus) with a soft-key toolbar below (Tab / `{}` / `()` / quotes / `;` / `//` / `/* */` / arrows / undo / redo); keys use the same editing path as the keyboard, 36px tall, don't steal focus or selection, and insert at the remembered cursor after blur. A "收起" key dismisses the keyboard; the cursor line scrolls back into view. Horizontally overflowing code fades on the right with a "↔ swipe" hint.
- **Non-disruptive updates**: when the Service Worker finds a new version it shows a small notice; you switch when you click "Refresh". Dialogs accept Enter / Esc.

### Virtual board

- **Function board**: 8 LEDs, K1–K4 keys, 4×4 matrix keypad, 7-segment display, LCD1602, buzzer, DC motor (fan), AT24C02 EEPROM — all drawn as 1:1 vectors. Matrix keypad rows on P1.7–P1.4 and columns on P1.3–P1.0; both scan styles work. Motor defaults to IN1=P3.0, IN2=P3.1; AT24C02 defaults to SCL=P3.2, SDA=P3.3.
- **On-board devices**: DS1302 RTC, XPT2046 3-channel ADC, DS18B20 1-Wire temperature, 74HC595-driven 8×8 matrix, IR NEC remote, LM358 PWM voltmeter, AT24C02 I2C EEPROM, DC motor/fan. The right-hand "on-board devices" panel groups them into clock & acquisition / actuation & storage / expansion modules, with controls to set time, move sliders, press the remote, change motor/EEPROM pins and clear EEPROM.
- **STC15 UART2 / SPI**, **CCP capture / compare**, **16-bit software PWM / programmable clock out**, and **Timer T2 external counter** have dedicated cards; the same cards adapt to STC8 register semantics when an STC8 project is selected. The STC15 T2 card shows `P3.1/T2`, current count, hidden reload value, overflow count and valid edges, with a single-pulse button and a 100 Hz / 1 kHz / 10 kHz pulse source.
- **UART1 receive stats**: the serial bar shows `RX N · Drops M` for every UART1-capable chip; a frame completing while `RI` is still set is dropped (SBUF is not overwritten) and counted as an overrun, with a one-time log hint. STC15/STC12/STC8 share the same `serial1Stats()` / error-frame checkbox path.
- **Pin board**: 40-pin physical layout; the same code runs on another board face; chip name and silkscreen follow the project's part; includes LCD1602 and UART output windows. STM32 projects have no 8051 pin board (the tab is greyed out; pins are clicked on the board headers).
- **Realistic timing**: 12 MHz crystal (89C52 machine cycle 1 µs; STC15 / STC12 reset to 12T and can switch to 1T via `AUXR`; STC8 T0/T1 via `AUXR.T0x12/T1x12`, T2 via `T2x12`; switching 12T↔1T while a timer runs rebases from the old divider instead of recounting past time), timers 0/1/2, external interrupts 0/1, UART1/2, STC15 hardware SPI, and ADC conversion time (STC12/15 `SPEED1:0` = 540/360/180/90 clocks; STC8 `ADCCFG.SPEED` = 32–512 clocks). STC15 Timer T2 models hidden reload registers (`T2H/T2L` writes while running only update the next reload) and external counting (`AUXR.T2_CT=1`, falling edges on `P3.1/T2`). The virtual GD25Q80 SPI Flash enforces `WREN`/`WEL`, wraps page programs within 256-byte pages, and supports SR2, chip erase and a fixed 64-bit unique ID. On STC8 boards, P4–P7 are drawn as a clickable 4×8 expansion header on the right edge, and a memory panel reports capacity plus estimated static/stack bytes while blocking out-of-range XRAM accesses. Since 2.3.8 the visible program time advances per a statement cost table (empty statement 2 µs, declaration/control 5 µs, expressions from 4 µs, about 5 µs per statement on average) instead of a 50 µs grid; UART1/UART2 frame bits are scheduled bit by bit.

### Timing view (logic analyzer)

- Records the complete pin waveform of a run; cleared on the next run.
- Time windows: whole run / 200 ms / 1 s / 5 s; horizontal zoom 1× / 4× / 16×.
- Besides P0–P3, UART TX also enters the waveform: `U1 TX` and `U2 TX` lanes, one bit per slot, drawn with start / data / stop bits at the configured baud rate.
- A/B cursors measure Δt, hover reads port values, export PNG / CSV; a 「总览」 button plots all P1.x lanes as one zoomable overview chart (uPlot, since 2.3.27); Ctrl/⌘ + wheel zooms around the pointer.

### Hardware lab (`hardware.html`)

- **Circuit workbench**: component library, drag-and-drop wiring, undo/redo, grid snap, wheel zoom, autosave.
- **Board simulation**: schematic ↔ PCB dual views, netlist, DRC checks.
- **Calculators**: LED current limiting, resistor color code / SMD reading, voltage divider, RC, transistor bias, power check.

## Shortcuts

| Key | Action | Key | Action |
| --- | --- | --- | --- |
| `F5` / `Ctrl+Enter` | Run | `F9` | Toggle breakpoint |
| `F10` / `F11` / `Shift+F11` | Step over / into / out | `F12` / `Ctrl+click` | Go to definition |
| `Ctrl+F` | Find & replace | `Ctrl+Z` / `Ctrl+Y` | Undo / redo |
| `Ctrl+/` | Toggle line comment | `Esc` | Exit fullscreen board |

## Project structure

```text
.
├── index.html            # build output: GitHub Pages entry, do not edit by hand
├── hardware.html         # build output: hardware lab (standalone page, loaded in an iframe)
├── src/
│   ├── index.template.html   # page skeleton; CSS / JS injected at build time
│   ├── style.css
│   ├── vm.js                 # C51 preprocessing / lexer / parser / VM / project-level linking
│   ├── hw.js                 # 8051 virtual hardware models (LED, 7-seg, keys, LCD, UART)
│   ├── arm.js                # ARM Cortex-M3 / Thumb minimal core (pure logic, Node-testable)
│   ├── stm32f103.js          # STM32F103C8T6 chip model (RCC / GPIO / USART / TIM / …)
│   ├── arm-board.js          # STM32 board wiring and board view in the main UI
│   ├── stm32-demo.js          # STM32 example firmware generator (hand-written Thumb machine code)
│   ├── stm32-firmware.js     # STM32 HEX / bin firmware loading and image validation
│   ├── stm32-export.js        # MDK-ARM (.uvprojx) project packager
│   ├── encoding.js           # source encoding detection & write-back
│   ├── diagnostics.js        # build diagnostics & static hints
│   ├── lessons.js            # lesson texts (37 lessons, loadable & runnable)
│   ├── i18n.js               # UI zh / en dictionary and dynamic-text translation
│   ├── desktop-menu.js       # desktop title-bar menu
│   ├── toolchain-export.js   # C51 (.uvproj) / SDCC project packagers (pure functions, Node-testable)
│   ├── snapshots.js          # snapshot name validation, import parsing, merge/dedupe and export wrapper (pure functions, Node-testable)
│   ├── prob-nav.js           # previous / next problem navigation rules (pure functions)
│   ├── app.js                # UI, project tree, editor, timing view, sharing
│   └── hardware.html         # hardware lab (single file)
├── desktop/                  # Electron main process & preload (window, external links, permissions)
├── build.py                  # stitches src/ into the two HTML files
├── test*.js                  # Node regression suites
├── tools/                    # browser acceptance scripts & screenshot generators
└── docs/                     # architecture notes, chip docs, screenshots
```

**Build flow**:

```text
src/*.js + style.css + index.template.html
                  │
           python build.py
                  │
        ┌─────────┴─────────┐
   index.html          hardware.html
```

The web core has no runtime npm dependencies — concatenation is the build. Electron is used only for development / packaging; the product embeds the same HTML.

## Testing

```bash
npm test          # 17 Node suites, no browser needed
npm run lint      # ESLint, zero warnings
npm run test:desktop  # real Electron window (Windows desktop)
npm run test:ui   # real-browser UI acceptance suites (needs local Chrome / puppeteer)
npm run test:a11y # axe-core WCAG 2.0/2.1/2.2 A/AA audit of index.html & hardware.html
```

CI runs two jobs on every push / PR (see `.github/workflows/ci.yml`): `test` on ubuntu (build → placeholder check → lint → wording check → docs image-reference check → Node regression suites) and `browser` on windows (real-browser acceptance: C51 board `check-c51-board.js`, STM32 board `check-armboard-ui.js` and `check-armboard-adv-ui.js`, STC8H USB / protocol analyzer `check-chip8h-ui.js`, lesson directory `check-lesson-nav-ui.js`, 37-lesson load-and-run loop `check-lesson-run-ui.js`, mobile soft keys `check-softkeys-ui.js`, strict axe-core accessibility audit `check-a11y.js --strict`). The full per-suite breakdown is in the [Chinese README](./README.md#测试).

## FAQ

**Do I need to buy a board or install a toolchain?**
No. The web version compiles and runs with its built-in interpreter; for a standalone window, download the Windows desktop app.

**Can the browser compile a hex file?**
The web version does not produce hex. Export a project and build it with a local toolchain; on desktop, STM32 projects can be compiled to hex with the bundled slim ARM toolchain and loaded into virtual Flash. 8051 still goes export → compile locally.

**Where are projects stored? Will they be lost if I switch computers?**
Projects live in browser local storage, scoped per origin. Save as `.c51proj.json` or share link to move them.

**Does it work on phones or tablets?**
Narrow screens adapt to portrait with a soft-key toolbar; complex panels and multi-file projects are still best on desktop.

**How does it relate to a commercial IDE or a real board?**
It is a teaching-grade simulator meant to shorten the beginner feedback loop; it does not replace a commercial IDE or on-target debugging. See "Known boundaries" below.

**Can exported projects be flashed directly?**
Export bundles do not include download tools or programmers. Flash with the matching hardware and a USB-UART adapter after compiling locally.

**Which chips are supported?**
See the chip support matrix below; ESP32 is out of scope.

## Known boundaries

This is a **teaching-grade simulator**, not a cycle-accurate instruction-level emulator:

- The simulator itself does not produce `.hex`; export a C51 / SDCC project and compile with a local toolchain. Export bundles do not include a flash programmer.
- Exported C51 projects match the current chip (STC89C52RC uses the `AT89C52` skeleton with 8 KB Flash / 12 MHz; STC15 / STC12 / STC8 use their own devices, 60/60/64 KB Flash and chip headers; STC15/STC12 need the STC device pack in the vendor IDE; STC-ISP installs headers under `C51\INC\STC`, add that to Include Paths or copy the header if the IDE reports C318). STC15's `include/REGX52.H` is only a shim redirecting to `STC15.H`.
- SDCC projects are experimental skeletons: standard C51 subset works, keywords are rewritten automatically. Chip headers are generated from register address tables — verified by compiling the exported STC12/STC15/STC8 bundles with SDCC 4.4.0, but not every macro from the vendor headers is reproduced.
- STC15 extended-RAM PWM macros need `P_SW2 |= 0x80` before access; 16-bit macros keep the vendor's `unsigned int` form (SDCC is little-endian; use the H/L macros when byte order matters).
- C51 subset covers `union` (scalar / 1-D array / bitfield shared storage), bitfields and function pointers (global, local, parameter, indirect call), and now supports nested unions (struct / union inside a union, arrays, bitfields, whole-struct assignment and `->` access), `typedef` function pointers, functions returning function pointers and struct function-pointer members. Function pointers remain teaching-grade JS function objects and cannot be converted to/from real addresses.
- NRF24L01 is an SPI slave plus a virtual peer on the same channel: register read/write, TX/RX FIFO, STATUS, FLUSH and self-to-self loopback; no real RF channel, address matching, ACK timing or packet loss.
- LCD12864 supports ST7920 basic character commands (clear, home, row addresses, character writes) and GDRAM graphics mode (`0x34`/`0x36` graphics on/off, two `0x80|addr` writes for vertical/horizontal address, 16-bit word writes with RS=1); both the main board and pinout page render lit pixels (64 rows × 16 word columns).
- IR NEC is waveform-level: timer, delay or polling on P3.2 can all decode the 32-bit key.
- English UI scope: app chrome, dialogs, board silkscreen and pinout / circuit-lab tools are translated; lesson bodies stay in Chinese. Language choice is stored in `localStorage` (`c51.lang`) and synced to embedded iframes.
- Statement timing follows a cost table (about 5 µs per statement on average, with extra cost for calls and division); it is not cycle-accurate per instruction, but no longer quantised to 50 µs.
- STC15F2K60S2: L4 complete — T0/T1 12T/1T, T2 auto-reload with hidden reload registers and `P3.1/T2` external count (`T2_CT`), vector 12, P4/P5 SFRs, 8-channel 10-bit ADC, 8/7/6-bit PWM, 16-bit software PWM, UART1 (FE + receive-overrun stats) / UART2 (8/9-bit frames; overrun counted and flagged in the card), SPI master/slave with CPOL/CPHA and WCOL, programmable clock output, PCA 16-bit capture / compare / software timer, CCF/interrupt 7, three CCP pin groups. UART2 frame-error flags are not modelled.
- STC12C5A60S2: L4 — T0/T1 12T·1T, INT0/1, UART1 (FE, BRT source via `AUXR.S1BRS`, mode-0 /6) / UART2 (modes 0/1/2/3), hardware SPI, 8-channel 10-bit ADC, 2-channel PCA (9-bit PWM / capture / compare / software PWM), T0/T1 clock output, LVD interrupt 6. 40-pin board, 60 KB Flash, 1280 B SRAM; P4.0–P4.3 only exist at SFR / pin label level.
- STC8A8K64S4A12: switchable preview + export — P0–P7, T0/T1/T2 (T2 `T2_CT` external count on P3.1/T2 with T2 card), UART1 (4 pin groups via `P_SW1`), UART2, hardware SPI (4 pin groups), 16-channel 12-bit ADC (channel 15 referenced to internal 1.344 V), 4-channel PCA/CCP/PWM (6–10-bit PWM driving pins per tick), watchdog, on-chip EEPROM/IAP, analog comparator, enhanced PWM (8 channels, 15-bit period, dual toggle points, `Cn_S`, fault detect, interrupts 22/23), complementary + dead-band presets. P4–P7 are SFR-level with board byte/bitmap cards; 40-pin preview board with LQFP64 silkscreen; C51 / SDCC exportable; lessons 30–32 cover SPI + UART2, watchdog + EEPROM, comparator.
- STC8H8K64U: switchable preview + export (2.3.48) — 24 MHz 1T, P0–P7, T0–T4 (T3/T4 prescalers, `T4T3M`, vectors 19/20, T2 `T2_CT` external count on P3.1/T2 with T2 card, T0–T4 clock outputs routed to pins with `T3T4PIN` remap), UART1–4 (`S3CON`/`S4CON`, vector 17/18, pin switching), SPI and hardware I2C with four pin groups, 15+1-channel 12-bit ADC (channel 15 internal 1.190 V reference, left-aligned), advanced PWM PWMA/PWMB (four channels each, complementary N outputs, DTR dead time, MOE, pin-group switching, interrupts 26/27), MDU16 multiply/divide unit (16×16, 16÷16, 32÷16, shifts, normalize), watchdog, IAP/EEPROM, B-version comparator (`CMPEXCFG` input mux + hysteresis), USB device protocol layer (EP0 enumeration, EP1–EP5 IN/OUT 8-byte echo, interrupt vector 24; USB host with 5-step enumeration including two-stage config-descriptor read for >64 B descriptors, generic control transfers with IN/OUT data stages and timeout retries, EP5 FIFO, USB protocol analyzer with filters, Latest / Copy detail / Export filtered CSV and scroll follow, host-control request panel with custom SETUP); board adds Advanced PWM, MDU16, UART3/4 and USB cards, a 5-row clock-output card, five runnable examples (PWMA 1 kHz + PWMB 500 Hz + MDU16 100000÷333 + UART3 `STC8H OK`; comparator B + T3 62.5 kHz clock + USB attach; USB enumeration + EP1 echo; multi-endpoint EP1–EP3 echo; 88 B config descriptor + control transfers + EP1–EP5 echo) and lessons 34–37; pin-conflict checks cover the new peripherals (including USB occupying P3.0/P3.1 vs UART1/T2); IAP operations are blocked with `CMD_FAIL` when `IAP_TPS=0`; C51 / SDCC exportable; since 2.3.47 sync-endpoint streaming, UTF-16LE multilingual strings, auto-read and standard request caching are modeled; since 2.3.48 frame scheduling/bandwidth budgets, opt-in auto-read during enumeration, endpoint class requests and a seventh example are modeled.
- STM32F103C8T6: official chip since 2.3.20 (new / save / export; no in-browser compile) — ARM Thumb core plus common Thumb-2 encodings; RCC, GPIOA/B/C, SysTick, NVIC, USART1/2/3 TX + RX (RX injection, 64-byte queue, RXNE interrupt, line-level bit sampling with start-bit validation, framing error FE, parity error PE, 9-bit frames, EIE/PEIE error interrupts, IRQ 37/38/39), TIM2/3/4 (4-channel PWM, update/compare interrupts 44/45/46; down-counting, center-aligned mode, input capture with ICxPSC/CCxP/CCxOF/CCxIE and slave reset/gated/trigger/external-clock-1 modes; TIM3 partial/full remap, TIM4 fixed PB6–PB9) plus encoder modes 1/2/3 (mode 3 counts both edges; SMS fields now follow RM0008: reset 100 / gated 101 / trigger 110 / external clock 1 111, external clock 2 enabled by ECE bit14), ITR reset/gated/trigger slave modes with TIM5 update as ITR3 source, TRC capture (CCxS=3) and ETF/ETPS/ICxF filter sample voting (fDTS prescaler recorded only); TIM5 channels/output compare/input capture/encoder, cycle-accurate fDTS filtering and DMA/SPI2/I2C2 are not modeled. TIM1 advanced timer (4 main + 3 complementary outputs, BDTR four-range dead-time generator, MOE/AOE/BKE break with BKIN input, repetition counter RCR, update/compare/break interrupts 41/43/40, partial remap PA7/PB0/PB1 with BKIN PA6), IWDG watchdog (LSI 40 kHz, unlock/reload/start keys, 7 prescalers, timeout reset with cause and reset counter), internal RTC (BDCR RTCEN/RTCSEL for LSE/LSI/HSE÷128, 20-bit prescaler, 32-bit seconds counter, second/alarm/overflow flags, IRQ 3 / exception 19, backup domain preserved across reset), internal Flash controller (KEYR unlock, page/mass erase, half-word programming, EOP/PGERR/WRPRTERR; the last 1 KB page `0x0800FC00` is reserved as power-loss data storage and survives reset and firmware reload), EXTI (interrupt 22), ADC1, SPI1, I2C1 master with an on-board AT24C02 EEPROM; built-in examples now twenty (blink, UART Hello, SysTick 1 ms, TIM2 PWM, EXTI key, ADC sampling, SPI1 master, I2C read/write 24C02, USART2/3 dual serial, TIM3/4 PWM, USART1 RX echo, 7-seg + buzzer, 8×8 matrix, RTC clock, DHT11 temp/humidity, DS18B20 temp, TIM1 complementary PWM, IWDG watchdog, internal RTC alarm, Flash data page); board adds a TIM1 complementary PWM / dead-time / break card (main & complementary pins and duty, MOE, BKIN break button) and an IWDG / internal RTC / internal Flash system card (reload button, remaining-time bar, second/alarm flags, data-page first word and clear button); I2C1 default PB6/PB7 (remap PB8/PB9), 100 kHz/Fast mode from CCR, START/STOP/repeated START, address/data NACK, 1 ms write busy window, 256-byte EEPROM shown as a 16×16 grid with manual write and clear (retained across reset); USART2 on PA2/PA3 and USART3 on PB10/PB11 with separate TX/RX counters and per-port log prefixes; board adds a TIM2/3/4 status card (frequency, updates, four-channel duty), an RX Inject box for USART1, an on-board display/buzzer card (8-digit 7-seg and 8×8 LED matrix share the 74HC595 on PB12–14 + 74HC138 digit select on PA8/PA11/PA12 and switch via tabs; PB15 passive buzzer with edge-estimated frequency), an I2C RTC at 0x68 (DS1307-compatible BCD registers, coin-cell backed across MCU reset, live card with sync-to-local-time button), and a sensor card for DS18B20 on PC14 (1-Wire reset/presence, 0xCC/0x44/0xBE, 9-byte scratchpad with CRC8, 12-bit 0.0625 °C/LSB) and DHT11 on PC15 (20 ms start, 40-bit response, 5-byte checksum), with shared ambient temperature/humidity sliders (0–50 °C / 20–90 %RH, preserved across MCU reset); MDK-ARM export (`.uvprojx`, `main.c`, startup with 59 vectors, register headers covering USART1–3 / TIM2–4 / I2C1 master + RTC, notes); load `.hex` / `.bin` firmware into virtual Flash and run from the vector table; 7 sample firmwares in `docs/firmware/`. On desktop, Build compiles with the bundled toolchain. See [docs/stm32-integration-design.md](docs/stm32-integration-design.md).
- ESP32 is out of scope (different ISA and wireless stack).

## Chip support matrix

Following the L1–L4 levels in [docs/chip-architecture.md](docs/chip-architecture.md) (L1 core / L2 timers & interrupts / L3 serial & buses / L4 analog & advanced peripherals):

| Chip | Status | L1 Core | L2 Timers / IRQ | L3 Serial / Bus | L4 Analog / Advanced | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| STC89C52RC | Supported (default) | ✅ | ✅ T0/T1, INT0/1 | ✅ UART1; I2C / 1-Wire bit-banged on GPIO | — (no on-chip ADC/PWM/PCA) | On-board LCD, 7-seg, keys, AT24C02, NRF24L01 all work |
| STC15F2K60S2 | Supported | ✅ | ✅ T0/T1 12T/1T, T2 (hidden reload registers + `P3.1/T2` external count via `T2_CT`), INT0/1 | ✅ UART1 (FE + receive overrun stats) / UART2, hardware SPI master/slave | ✅ 8-ch 10-bit ADC, 8/7/6-bit PWM, 16-bit software PWM, PCA capture/compare, clock output | 12T↔1T switch while running rebases timers; T2 card provides single-step pulses / 1 kHz source; UART2 timed from T2 baud; 16 bit-level SCLK edges enter the waveform; UART2 overrun frames counted and highlighted in the card, UART2 frame-error flags not modelled |
| STC12C5A60S2 | L4 supported | ✅ | ✅ T0/T1 12T/1T (rebased when switched while running), INT0/1 | ✅ UART1 (FE / BRT source / receive overrun stats) / UART2 (modes 0/1/2/3), hardware SPI master/slave | ✅ 8-ch 10-bit ADC (ADRJ=AUXR1.2), 2-ch PCA 9-bit PWM / capture / compare / software PWM, PCA clock sources, P4 pin switching, T0/T1 clock output, LVD interrupt 6 | 40-pin board, 60 KB Flash, 1280 B SRAM; P4.0–P4.3 only at SFR / pin label level |
| STC8A8K64S4A12 | Switchable preview + export (2.3.17) | ✅ | ✅ T0/T1 (mode 0 = 16-bit auto-reload), T2 (12T↔1T rebased while running, `T2_CT` external count on P3.1/T2), INT0/1 | ✅ UART1 (T1/T2 baud sources, four pin groups, FE injection + receive overrun stats), UART2 (8/9-bit, T2 baud), hardware SPI (four pin groups) | ✅ 16-ch 12-bit ADC (ch 15 vs internal 1.344 V), 4-ch PCA/CCP/PWM (6–10-bit per-tick pin drive), watchdog, 1 KB EEPROM (IAP, 512 B pages, `SWRST`), analog comparator, enhanced PWM (8 channels, dual toggle points, fault detection) | 64 KB Flash, 8 KB XRAM, 256 B IRAM; P0–P7 readable/writable, P4–P7 SFR-level with board cards; 40-pin preview board, LQFP64 silkscreen; lessons 30–32; see `docs/chips/stc8a8k64s4a12.md` |
| STC8H8K64U | Switchable preview + export (2.3.48) | ✅ | ✅ T0–T4 (T3/T4 prescalers, `T4T3M`, vectors 19/20, T2 `T2_CT` external count on P3.1/T2) + pin-level T0–T4 clock outputs | ✅ UART1–4, hardware SPI (4 pin groups), hardware I2C (4 pin groups incl. P7.7/P7.6) | ✅ 15+1-ch 12-bit ADC (1.190 V ref), PWMA/PWMB advanced PWM (8 channels, complementary + dead time), MDU16, WDT, IAP/EEPROM, B-version 4P2N comparator, USB device protocol layer (EP0 enumeration, EP1–EP5 IN/OUT 8-byte echo, vector 24, host with 5-step enumeration, >64 B config descriptors, generic control transfers, EP5 FIFO, and protocol analyzer) | 24 MHz 1T, 64 KB Flash / 8 KB XRAM, LQFP64 silkscreen, P4–P7 extension header, dedicated cards + five examples + lessons 34–37, pin-conflict checks (including USB on P3.0/P3.1); `IAP_TPS=0` blocks EEPROM operations with `CMD_FAIL`; 2.3.47 sync-endpoint streaming, UTF-16LE multilingual strings, auto-read and standard request caching; 2.3.48 frame scheduling/bandwidth, opt-in auto-read, class requests and seventh example; teaching-level USB host model |
| STM32F103C8T6 | Official chip (2.3.20; new / save / export; no browser compile) | 🔧 Thumb subset (incl. common Thumb-2 encodings) | 🔧 TIM2–4 PWM/update IRQ, down/center-aligned count, input capture, slave reset/gated/trigger/ext-clock-1 | 🔧 USART1–3 TX/RX (bit-sampled RX with FE/PE + error IRQ) · I2C1 master (AT24C02) | 🔧 TIM2–4 · TIM1 · EXTI · ADC1 · SPI1 · IWDG · RTC · Internal Flash | ARM Thumb core, RCC / GPIO / USART1–3 / TIM1–4 / IWDG / internal RTC / internal Flash / I2C1 / SysTick / NVIC / EXTI / ADC1 / SPI1; full STM32 dev board view (33 clickable GPIOs); 20 examples (incl. TIM1 complementary PWM, IWDG watchdog, internal RTC alarm, Flash data page, I2C 24C02, USART2/3, TIM3/4 PWM, USART1 RX echo, 7-seg + buzzer, 8×8 matrix, RTC, DHT11, DS18B20); EEPROM grid with manual write/clear; timer, TIM1, display/buzzer/matrix, RTC, sensor and system-peripheral cards; MDK-ARM project export; load hex/bin firmware; desktop Build uses bundled toolchain; see [docs/stm32-integration-design.md](docs/stm32-integration-design.md) |
| ESP32 | Out of scope | — | — | — | — | Different ISA and wireless stack |

To add a chip, see [docs/chip-architecture.md](docs/chip-architecture.md#13-加一颗芯片的步骤): describe the chip table, pass core regression, wire up the UI, add the top-level acceptance tests and `docs/chips/<id>.md`.

## Roadmap (shipped highlights)

- [x] Pointers, array indexing, function pointers; `union` / bitfields
- [x] I2C (AT24C02), NRF24L01 loopback, 595 matrix / IR NEC / LM358 voltmeter, DS18B20, DC motor, DS1302 / XPT2046
- [x] Export C51 (`.uvproj`) / SDCC projects; NRF24L01, ADC, PWM, PCA, SPI and UART2 lessons
- [x] STC15F2K60S2 as the second chip (L4)
- [x] STC12C5A60S2 as the third chip (L4)
- [x] STC8A8K64S4A12 as the fourth chip (preview + export, watchdog / EEPROM / comparator / enhanced PWM)
- [x] STM32F103C8T6 (Thumb core, board view, TIM2–4 PWM / EXTI / ADC1 / SPI1, MDK-ARM export, firmware import, desktop compile, USART1–3 TX/RX + RXNE interrupt, I2C1 master with AT24C02, 8-digit 7-seg + 8×8 matrix via 74HC595/74HC138, PB15 buzzer, I2C RTC 0x68, DS18B20 + DHT11 sensors)
- [x] 37 lessons with "load & run → judge" (including STC8H lessons 34–37)
- [x] UART1/UART2 bit-by-bit framing, statement-time table, TX lanes in the timing view
- [x] Mobile editor experience (soft keys, swipe hint, focus-preserving toolbar)
- [x] CodeMirror 6 editor core, scope overview chart & wheel zoom, WCAG audit tooling (2.3.27)

Feature requests are welcome in [Issues](https://github.com/Sept-Moon/mcu-virtual-lab/issues); see [CONTRIBUTING.md](CONTRIBUTING.md) for how to contribute.

## Credits & license

The C51 interpreter, virtual hardware models, lesson texts, sample code, UI and build scripts in this project are original work released under the MIT License. Chip part numbers, register names, addresses, bit definitions and project file formats are functional interface facts used only to describe compatibility; this version does not copy vendor header files, third-party tutorial text, lessons, original projects or sample code.

Releases up to `v2.3.1` were removed on 2026-12-05; old tags and assets are no longer available, and the remote `main` history was squashed to a single commit the same day. Since 2.3.2, lessons 1–15 and the hardware chapters have been rewritten as independent implementations. If you believe anything in the repository is substantially similar to your work, please open an Issue with the file, line numbers and comparison material and we will review and fix it. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for third-party components and boundaries.

### Trademarks & affiliation

This project is not affiliated with, authorized by or otherwise connected to Arm, Keil, STC, Microchip, WCH or their products. Device part numbers (e.g. AT89C52, STC89C52RC, AT24C02, CH340) and project format names (e.g. `.uvproj`) appear only to describe target compatibility; all trademarks are the property of their respective owners. No vendor logos, trademark fonts or official assets are used.