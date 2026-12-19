# 参考笔记：avr8js 的分层与我们 VM 的对照

来源：<https://github.com/wokwi/avr8js>（MIT，README 读于 2026-12-19）。
这轮**不引入它的代码**，只把它的结构拿来对照 `src/vm.js` / `src/arm.js` / `src/stm32f103.js`。

## README 里的四条关键事实

1. 定位：avr8js 是「实现 AVR 8 位架构的 JavaScript 库」，是 wokwi.com Arduino 模拟器的「心脏但不是全身」。
2. 它**只实现 CPU 核**：要外面喂预编译机器码，外部硬件模型与胶水层自己接：
   `预编译机器码 → AVR8js ↔ 胶水层 ↔ 外部硬件功能仿真 → 给用户看的状态显示`。
3. 它配套推荐 `wokwi-elements`（只做视觉的 web components），明确「视觉只做视觉，功能仿真要自己写」。
4. README 给了 minimal / 6 LEDs / LED PWM / Serial Monitor / NeoPixel 等可运行示例，并带一套可回归的测试脚本。

## 和我们的对应关系

| avr8js 的分层 | 我们现在的对应物 |
|---|---|
| CPU 核（指令译码、周期计数） | `src/vm.js`（8051/STC 系列）、`src/arm.js`、`src/stm32f103.js`（Cortex-M3） |
| 预编译机器码入口（hex） | `loadHex()` 及 8051/STM32 的 hex 读取 |
| 胶水层（把引脚读写接到外设模型） | `src/hw.js` 的 port 模型、`hw.trace` 电平变化记录 |
| 外部硬件功能仿真 | `src/hw.js`（硬件篇 iframe，含电路实验台/面包板/引脚板） |
| 视觉显示 | `src/arm-board.js`、`c51-geom.json`、`arm-geom.json` 驱动的 SVG 开发板 |

## 可以借鉴的三点（已写进后续待办，不在本轮改）

1. **核心只有「座」**：avr8js 的 README 反复强调「我只做核心，外设/视觉是别的层」。
   我们的 `vm.js` 和 `hw.js` 目前也基本是这个边界——继续保持，不要往内核塞 UI 逻辑。
2. **示例驱动的验收**：avr8js 把 minimal / PWM / 串口 这类示例列成「能跑的最小回归面」。
   我们的 `test*.js` 已经在这么做（`test.js` 142 项、`test-stm32.js` 424 断言），方向一致。
3. **周期级时间轴**：我们已有 1 µs 分辨率与逐位帧时间轴（2.3.8 起），
   可以像 avr8js 一样在 README/文档中把「一条指令 → 若干周期 → 引脚翻转」写成可复现的例子。

## 参考但不采用

- 许可证：avr8js 是 MIT，可以看；但它是 AVR 架构，和 8051/STM32 指令集不同，代码没法直接用。
- `wokwi-elements` 是视觉层 web components，我们的开发板是 SVG 几何数据驱动（`*-geom.json`），不引。