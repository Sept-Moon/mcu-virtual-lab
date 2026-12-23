# STM32F103C8T6 接入设计（预览版）

> 状态：M0–M3 已完成并作为第 5 颗正式芯片接入主界面（`project.chipId`、工程保存、开发板整块切换、MDK-ARM 导出、固件导入/桌面编译闭环）。2.3.30 在外设广度上补了 **USART2/3 发送** 与 **I2C1 主机 + 板载 AT24C02**（491 项内核回归 + 46 项验收，示例 9 个）；2.3.31 继续补 **TIM3/TIM4 四路 PWM** 与 **USART1–3 接收/RXNE 中断**（583 项内核回归 + 57 项验收，示例 11 个）；2.3.32 接通 **74HC595 + 74HC138 8 位数码管** 与 **PB15 无源蜂鸣器**（608 项内核回归 + 64 项验收，示例 12 个），并修正 Thumb 移位立即数指令的进位标志；2.3.33 再把同一显示总线分出 **8×8 点阵**，并在 I2C1 上新增 **0x68 RTC 实时时钟**（647 项内核回归 + 74 项验收，示例 14 个）；2.3.34 接入 **DS18B20 单总线温度** 与 **DHT11 温湿度** 传感器（682 项内核回归 + 82 项验收，示例 16 个）。下文保留各阶段的接入与验收口径；导出只产出工程包，不烧写。
> 目标芯片：STM32F103C8T6（Cortex-M3，72 MHz，64 KB Flash，20 KB SRAM）。
> 本文只描述接入方案与验收口径，不代表当前版本已支持 STM32。

## 1. 为什么不能沿用 8051 外壳

现有 VM 的寄存器、SFR 表、指令节拍都围绕 8051 设计。STM32 换的是指令集与内存模型：

| 维度 | 8051 / STC | STM32F103 |
| --- | --- | --- |
| 指令集 | 变长 8051 机器码 | 定长 16 位 Thumb + 32 位 Thumb-2 |
| 寄存器 | A/B/DPTR/R0～R7 + SFR | R0～R15 + xPSR + 特殊寄存器 |
| 中断 | 固定向量表在 Flash 低地址 | NVIC，向量表可重定位 |
| 时钟 | 晶振直接分频 | RCC 时钟树（HSI/PLL/AHB/APB） |
| 存储器 | 64 KB 统一寻址 | Flash 0x08000000、SRAM 0x20000000、外设 0x40000000 |
| 工程 | Keil C51 / SDCC | MDK-ARM / CubeIDE |

因此 STM32 走独立 `ISA Core + Chip Model + Board Profile`，不修改现有 8051 路径，也不在 8051 板的引脚表里加 STM32 引脚。

## 2. 分层

```
┌──────────────────────────────────────────────┐
│ 界面：切芯、代码页、开发板、串口、时序        │
├──────────────────────────────────────────────┤
│ 芯片模型 stm32f103c8t6.js                    │
│   RCC / GPIO / USART1–3 收发 / I2C1 / TIM2–5 / SysTick / NVIC │
├──────────────────────────────────────────────┤
│ 板级描述 board-stm32f103.js                  │
│   LED、按键、串口引脚、丝印、面包板连接       │
├──────────────────────────────────────────────┤
│ ARM Thumb 核 src/arm.js（M0 已完成）          │
│   寄存器、内存映射、Thumb 指令、周期估算      │
└──────────────────────────────────────────────┘
```

### 2.1 ARM Thumb 核（M0，已完成）

文件：`src/arm.js`，导出 `ARM.ThumbCore`，不依赖 DOM，可在 Node 与浏览器运行。

已实现：

- 存储器：Flash 64 KB（只读）、SRAM 20 KB，8/16/32 位读写，未映射地址报错并带地址
- 复位：从 `0x08000000` 取初始 SP、`0x08000004` 取复位向量，自动清 Thumb 位
- 16 位 Thumb：移位立即数、ADD/SUB、MOV/CMP/ADD/SUB 立即数、数据处理（AND/EOR/移位/ADC/SBC/ROR/TST/NEG/CMP/CMN/ORR/MUL/BIC/MVN）、高寄存器 ADD/CMP/MOV、BX、LDR 字面量、寄存器偏移与 5 位立即数寻址、半字访问、SP 相对、ADR、ADD SP、PUSH/POP、CBZ/CBNZ、LDM/STM、条件分支、B、BL
- 标志位：N/Z/C/V 按 ARM 规则更新；`SVC` 先挂起并停机，作为异常模型的入口
- 周期：按指令类别估算（ALU 1、访存 2、分支 3、BL 4），后续由芯片模型换算虚拟时间

未实现（明确报错，不静默执行）：

- 32 位 Thumb-2 的绝大多数编码（仅 BL 两半字）
- 异常入口、NVIC、SysTick、位带、独占访问、浮点
- 外设寄存器（`0x40000000` 起）：由芯片模型接管，核本身不猜

回归：`node test-arm.js`，26 项，覆盖复位、ALU 标志、LDR/STR、PUSH/POP、循环、CBZ、BL、STM/LDM、未实现指令地址、未映射地址、SVC 挂起。

### 2.2 芯片模型（M1）

新增 `src/stm32f103.js`，提供与现有 `VM` 对齐的最小接口：

- `load(bytes)`：把 HEX/BIN 装进 Flash，按向量表复位
- `pump(statements, ms)`：执行指令直到时间片用完，维护虚拟毫秒
- `read/write`：外设窗口分发到各模块
- 事件输出：GPIO 电平变化、USART1 发送字节、TIM2 计数，供界面画波形与串口

第一批外设只做「能点灯、能串口打印」所需（2026-12-06 已全部落地并通过 `node test-stm32.js`）：

| 模块 | 范围 | 验收 |
| --- | --- | --- |
| RCC | HSI 8 MHz、PLL×9 → 72 MHz、AHB/APB1/APB2 分频、GPIOA/B/C、USART1、TIM2 时钟使能 | 读回频率正确，未使能的外设写入无效 |
| GPIO | A/B/C 端口，CRL/CRH 模式与上下拉，ODR/IDR/BSRR/BRR | 推挽输出点亮 LED，输入读按键 |
| USART1 | PA9/PA10，8N1，波特率由 BRR 与 PCLK2 计算，TXE/TC/RXNE | 发送 `S` 能在串口页看到，波特率误差 < 2% |
| SysTick | LOAD/VAL/CTRL，递减到 0 置 COUNTFLAG 并触发异常 | 1 ms 节拍驱动延时 |
| NVIC | 使能/挂起/优先级，SysTick 与 USART1 向量 | 中断能进、能返回 |
| TIM2 | 向上计数、影子寄存器、输出比较 8 种 OCxM、PWM1/PWM2、CCxP 极性、更新中断（异常 44）、引脚复用输出、`TIM2_REMAP` 三组引脚 | 占空比、周期、边沿时间戳与计算值一致；向量 44 能进能返回 |
| EXTI | 16 条线（IMR/EMR/RTSR/FTSR/PR/SWIER），`AFIO_EXTICR1–4` 选端口，上升/下降/双沿采样，线 0–4 → IRQ 6–10、5–9 → IRQ 23、10–15 → IRQ 40 | PR 写 1 清、与 IMR 解耦；按键真的进异常 22 并在处理函数里清 PR；`SWIER` 软件触发同路 |
| NVIC（扩到 64 根） | ISER0/ISER1、ISPR0/ISPR1、ICER0、ICPR0，跨两组使能与挂起 | IRQ 40（EXTI15_10）经 ISER1 进异常 56；ICER 写 1 是真关而不是被当 OR |
| ADC1 | 规则通道序列（SQR1–SQR3，1～16 个通道）、每通道采样时间（SMPR1/SMPR2，1.5～239.5 周期）、ADON/CONT/CAL/RSTCAL、EXTSEL=111 的 SWSTART 软件触发、ALIGN 左对齐、EOC/AWD 标志与 `IRQ 18 / 异常 34`、模拟看门狗 HTR/LTR | 通道 0–7 → PA0–PA7、8/9 → PB0/PB1；ADCCLK = PCLK2/2/4/6/8（示例取 /6 = 12 MHz）；转换耗时 = 采样 + 12.5 个 ADC 时钟；读 DR 清 EOC；校准期间启动被忽略 |
| SPI1 | 主机帧级收发：CR1 的 MSTR/SPE/BR（八档分频）/CPOL/CPHA/LSBFIRST/DFF/SSM/SSI、CR2 的 SSOE/RXNEIE/TXEIE/ERRIE、SR 的 TXE/RXNE/BSY/OVR/MODF/CRCERR；`IRQ 35 / 异常 51`；`AFIO_MAPR` bit0 把 NSS/SCK/MISO/MOSI 从 PA4–PA7 挪到 PA15/PB3/PB4/PB5 | 一帧 = 8 位（DFF=1 时 16 位）× 1 个 SCK，SCK = PCLK2/BR（72 MHz 下 /128 = 562.5 kHz，一帧 1024 个内核周期）；一帧结束 TXE 回 1、BSY 清，RXNE 已满则置 OVR（旧数据留、新数据丢），否则 `rx = tx`（虚拟从机把 MOSI 回环到 MISO）；SPE=0 中止在途帧；MSTR && !SSM && !SSOE 且 NSS 被拉低 → MODF 并清 SPE/MSTR |
| USART2 / USART3（2.3.30） | PA2/PA3 与 PB10/PB11，时钟来自 APB1（PCLK1）；与 USART1 共用 `usartOn/usartBaud/readUsart/writeUsart`，`USART_INFO` 记录各端口引脚与门控位 | 三路发送队列独立计数，`board.txAll` 记录 `{port,byte,cycles}`；USART2/3 写 DR 分别进 `usartTx[2]/[3]`，不污染 USART1 队列；本阶段只建模 TX |
| I2C1 + AT24C02（2.3.30） | `I2C1_BASE 0x40005400`、CR1（PE/START/STOP/ACK/SWRST）、CR2（FREQ）、OAR1/2、DR、SR1（SB/ADDR/BTF/RxNE/TxE/AF）、SR2（MSL/BUSY/TRA）、CCR、TRISE、FLTR；默认 PB6/PB7 复用开漏，`AFIO_MAPR` bit1 重映射 PB8/PB9；板载 AT24C02 地址 0x50，256 字节 EEPROM | 写 CR1 的 START/STOP 自清；START→SB、地址阶段写 DR 发 A0/A1、收到匹配地址置 ADDR、写 SR1 后读 SR2 清 ADDR；写周期 1 ms（按 HCLK 换算）内寻址/错误地址回 NACK 并置 AF；支持重复 START 读回、读 DR 清 RxNE 并按 ACK 预取下一字节；`i2cEepromWrite/i2cEepromClear` 供面板手动写入与清空，EEPROM 复位保持；`i2cInfo` 给 UI 读数 |
| USART 接收（2.3.31） | 三路 USART 共用 64 字节接收队列；CR1.RE、RXNEIE，SR.RXNE/ORE；`injectUsartRx(n, data)` 注入字符串/字节数组/单字节；IRQ 37/38/39 → 异常 53/54/55 | 未开 UE/RE 时注入被丢弃；注入置 RXNE，读 DR 弹出字节，队列空清 RXNE，读 DR 清 ORE；队列满 64 字节后置 ORE 并计溢出；`usartInfo` 给出 `rxCount/rxPending/txEnabled/rxEnabled/overrun` |
| TIM3 / TIM4（2.3.31） | 与 TIM2 共用寄存器模型；`TIM3_BASE 0x40000400`（APB1ENR bit1，IRQ 29/异常 45）、`TIM4_BASE 0x40000800`（bit2，IRQ 30/异常 46）；TIM3 引脚重映射由 `AFIO_MAPR` bit11:10 控制（PA6/PA7/PB0/PB1 → PB4/PB5/PB0/PB1 → PC6–PC9），TIM4 固定 PB6–PB9 | 4 通道 PWM、8 种输出比较模式、PSC/ARR/CCR 影子寄存器、UIF/CCxIF、UIE/CCxIE 中断与 NVIC 进入异常 45/46；TIM3 支持部分/完全重映射；输入捕获、向下/中央对齐、从模式（复位/门控/触发/外部时钟 1）、编码器 1/2/3、外部时钟 2 与 ITR 触发已建模 |
| TIM5（通用定时器，本批次补齐） | `TIM5_BASE 0x40000C00`，APB1ENR bit3，IRQ 50/异常 66；与 TIM2/3/4 共用同一套通用定时器模型：CR1/CNT/PSC/ARR/CCR1–4/CCMR1–2/CCER/EGR/SR/DIER、影子寄存器、8 种输出比较模式、PWM1/PWM2、UIF/CCxIF、UIE/CCxIE 中断、向上/向下/中央对齐、输入捕获（ICxPSC/CCxP/CCxOF）、TRC 捕获、编码器 1/2/3、从模式（复位/门控/触发/外部时钟 1）与外部时钟 2；固定引脚 PA0/PA1/PA2/PA3，可作主定时器（ITR3 接入 TIM2/3/4）也可作从定时器（ITR0=TIM1、ITR1=TIM2、ITR2=TIM3、ITR3=TIM4） | 通道不做重映射（48 脚封装无 TIM5 重映射）；通道中断与更新中断共用 IRQ 50 一根线（DIER 位 0–4）；批次节拍按定时器分组推进，主/从定时器走拍不逐拍交错，两更新沿之间的逐拍计数以 TIM2 主定时器用例覆盖；滤波状态机按事件喂入而非逐拍采样，换算出的采样周期只作口径记录 |
| 板载显示与蜂鸣器（2.3.32） | 74HC595：SER=PB12、SRCLK=PB13、RCLK=PB14；74HC138 位选：A=PA8、B=PA11、C=PA12；无源蜂鸣器：PB15。`SRCLK` 上升沿移入、`RCLK` 上升沿锁存到 8 位显示缓冲，`displayInfo()` 给出段码字节与字符文本；`buzzerInfo()` 按 PB15 最近 12 个边沿估算频率，50 ms 无新边沿判停 | 段码 bit0~6=a~g、bit7=dp；兼容先选位/先锁存两种扫描顺序；蜂鸣器只做视觉脉冲与频率读数，不输出音频；GPIO 写入与每周期 `advance()` 采样，仅电平变化时推进；复位清显示缓冲与边沿 |
| 8×8 点阵（2.3.33） | 与数码管共用同一 74HC595/74HC138 显示缓冲；`matrixInfo()` 把缓冲按 8 行解析（行字节 bit7→bit0 对应屏幕左→右列），返回行数组、点亮像素数与锁存次数；面板「数码管 / 8×8 点阵」页签切换点亮目标 | 单次逐行锁存后保持稳定画面（等价持续扫描的稳定帧），不建模动态扫描刷新率；同一时刻只点亮一个显示目标 |
| 板载 I2C RTC（2.3.33） | I2C1 第二从机 0x68（DS1307 兼容寄存器布局）：0x00 秒（bit7 CH 停振）、0x01 分、0x02 时（24 小时制）、0x03 星期、0x04 日、0x05 月、0x06 年（20xx）、0x07 控制；BCD 编解码、`rtcSetTime()`、`rtcReadReg/rtcWriteReg()`、`rtcInfo()`；纽扣电池供电，MCU 复位保持走时 | 只建模 24 小时制；按虚拟时间走时（1 虚拟秒 = 1 s 仿真时间）；跨年/闰年进位，日期写值按当月天数收口；不支持 SQW 方波输出与 12 小时制；EEPROM 的 1 ms 写周期不作用于 RTC |
| DS18B20 单总线温度（2.3.34） | PC14（`DS18B20_PIN`）外部上拉：复位 ≥200us → 30~150us 存在脉冲 → ROM 0xCC → 功能 0x44（转换计数）/0xBE（读暂存器）；写时隙低 <30us=1、≥30us=0；读时隙下降沿输出，LSB 先发，0 拉低 30us；9 字节暂存器含 12 位温度 0.0625 °C/LSB、TH/TL 0x4B/0x46、配置 0x7F、固定字节与 CRC8（0x8C）；`dsScratchpad()` 实时按环境温度生成 | 只支持 0xCC + 0x44/0xBE，其它 ROM/功能指令回 idle；不建模寄生供电、告警搜索与 9/10 位分辨率配置；转换瞬时完成（不等待 750ms）；温度范围 0~50 °C |
| DHT11 温湿度（2.3.34） | PC15（`DHT11_PIN`）外部上拉：拉低 ≥15ms（示例 20ms）后释放 → 30us 后 80us 低 + 80us 高 → 40 位（每字节高位先发，50us 低 + 26/70us 高）；数据 `[湿度,0,温度,0,sum&0xFF]`，响应区间按 `hclk` 换算成绝对周期，`pinLevel()` 读回叠加传感器拉低 | 1 °C / 1 %RH 整数分辨率；起始低电平阈值放宽到 15ms（标准 18ms）；温湿度与累计读取统计由板级环境/分析器设置，MCU 复位保留环境与统计、清进行中的协议状态 |

### 2.3 板级描述（M1）

新增独立 Board Profile，不改 8051 板：

- LED：PC13（低电平点亮）
- 按键：PA0（上拉，按下接地）
- 电位器：PA4（ADC_IN4，默认停在中点 1.65 V，面板上可直接拧）
- 串口：PA9 TX / PA10 RX，接虚拟串口监视器
- 排针：按端口列出 PA0–PA15、PB0–PB15、PC13–PC15 共 35 根，标「排针 · 按端口列出」
- 引脚读数：点任一引脚显示「模式 · 速度 · 电平」；TIM2 通道落在的引脚额外读占空比
- 时钟树：HSE/PLL/SYSCLK、APB1、APB2 实时读数
- 面包板：先只接 LED、按键、串口三处，避免一上来铺满

> 引脚图刻意不按 LQFP48 的 1–48 脚物理顺序排，只按端口分组。物理顺序依赖数据手册，记错就是硬伤；按端口分组与寄存器视角一致，标注也诚实。

### 2.4 界面接入（M1 已完成，M2 前五步已落地）

- 切芯菜单末尾新增「STM32F103C8T6 · Cortex-M3 · 72 MHz · 独立预览」入口，不加入 `C51.coreList`
- 打开的是独立面板（`#dlg-arm`），当前工程、芯片选择、编辑器和 localStorage 都不变
- 面板左侧是开发板视图：板卡外框（四角安装孔 + `USB` / `3V3 / 5V` 标签）、芯片块（`STM32F103C8T6` / `LQFP48 · Cortex-M3` / pin-1 圆点）、PA / PB / PC 三组排针引脚图（2.3.23 起板卡换成 28 项板载资源的完整开发板，可点 GPIO 33 个，PA13 / PA14 改由 SWD 排针体现）、板载器件行（PC13 LED、PA0 按键、PA9/PA10 USART1）、时钟树
- 引脚格交互：点一下选中并读「模式 · 速度 · 电平」，带 TIM2 通道的引脚额外读「TIM2_CHn 占空比」；引脚下方 2 px 色条按该通道真实占空比伸缩；正在被 ADC 采样的引脚换成蓝色电压条（0～3.3 V 映射满格）并在焊盘描一圈模拟口标记；SPI1 使能后 SCK/MISO/MOSI 三根脚在焊盘描一圈亮边（不逐位画电平），点开详情补 `SPI1_SCK` / `SPI1_MISO` / `SPI1_MOSI` 角色，软件管理 NSS 时 NSS 脚不标角色
- 引脚格颜色语义：高电平 → 蓝色焊盘 + 亮字；端口时钟未使能 → 整格压暗；选中 → 描边加粗；不靠悬停传达信息
- 板级全貌见 [stm32-preview.png](screenshots/stm32-preview.png)，PWM 态（三路占空比条 + PA1 详情）见 [stm32-board-pwm.png](screenshots/stm32-board-pwm.png)
- 引脚数据全部读内核：`gpioClockOn`、`pinMode`（CRL/CRH 的 MODEy/CNFy）、`readGpio`（IDR，含复用输出与上/下拉/按键语义）、`tim2Channel`（重映射后的真实 port/pin）、`extiInfo`（使能的 EXTI 线与 IRQ）
- 右侧六格状态：系统时钟、内核周期、虚拟时间、中断次数、USART1 发送字节、运行状态
- 十六个内置示例固件（`src/stm32-demo.js` 手写 Thumb 机器码）：点灯、串口 `Hello STM32`、SysTick 1 ms 计数、TIM2 PWM、EXTI 按键中断、ADC 采样、SPI1 主机交替发字节、I2C 读写 24C02（写 0x10=0x5A，重复 START 读回并点灯）、USART2/3 双串口（PA2/PB10 各发一行 115200 8N1）、TIM3/TIM4 四路 PWM（TIM3 PA6/PA7 1 kHz 20%/60%，TIM4 PB8/PB9 500 Hz 50%/75%，更新中断分别计数）、USART1 RX 回显（115200 8N1，RXNE 中断读 DR 原样写回，异常 53）、数码管/蜂鸣器（74HC595+74HC138 点亮 `12345678`，PB15 翻转输出约 1 kHz 方波）、8×8 点阵（同一显示总线逐行锁存 8 行爱心图案，40 点）、RTC 时钟（I2C1 100 kHz 从 0x68 连续读秒/分/时，USART1 输出 `RTC HH:MM:SS`）、DHT11 温湿度（PC15 起始 20ms + 轮询读 40 位存 5 字到 0x20000000，校验结果写 0x20000014）、DS18B20 温度（PC14 两次复位 + 0xCC/0x44/0xCC/0xBE，读 9 字节并按位反转还原到 0x20000000）
- TIM2 PWM 卡片：频率读数、更新事件计数、三路波形 canvas、PA1/PA2/PA3 占空比、PA1 占空比滑杆（直接写 `TIM2_CCR2`，影子寄存器下个周期生效）；TIM2 没使能时滑杆禁用、读数让位给「—」
- EXTI 卡片：按 `extiInfo()` 列出使能的线（引脚、单/双沿、IRQ 与异常号、PR 或「已开」），头部给置挂起次数与上/下沿计数、NVIC 已进的中断次数；「软件触发」按钮走 `extiTrigger()`（等价 SWIER 写 1），按住 PA0 按键则真的进异常 22
- 引脚详情在 EXTI 源引脚上补「EXTI0 双边沿 → IRQ 6」，避免只看到上拉输入猜不到中断归属
- ADC1 卡片：标出正在采的通道与引脚（如 `ADC_IN4 · PA4 · 连续`）、转换次数、最近一次 12 位码值与引脚电压、电压条（按码值占 4095 伸缩）、PA4 电压滑杆（直接写 `analogSet`，等价拧电位器）；底部写清 VREF+、采样周期与 ADCCLK。ADC 没上电时整卡灰化、滑杆禁用、读数让位给「—」
- ADC 示例的判据走内核真实结果：主循环把每次转换值存 `0x20000004`、次数存 `0x20000008`，码值过半量程（bit11=1）就点亮 PC13，所以拧滑杆能看到灯跟着变
- SPI1 卡片：头部给已完成的帧数、SCK 频率与分频；位流条按当前帧宽（8/16 格）画出最近一帧的 MOSI 位（`LSBFIRST` 时从右往左），高电平格用主色填；下面三行是本次发送 / 接收字节（两位十六进制）与 OVR / MODF 状态；底部两颗胶囊标「主机 · 模式 n · 位宽」与「SCK / MISO / MOSI 引脚」，脚注写明「虚拟从机把 MOSI 回环到 MISO」和一帧占多少内核周期。SPI 没使能时整卡灰化、位流条只留占位符
- SPI 示例的判据同样走内核：主循环交替发 `0xA5` / `0x5A`，等 RXNE 后读 DR（回环），字节存 `0x20000000`、帧数存 `0x20000004`；PA5/PA7 配成复用推挽，PA4 保持浮空输入（软件管理 NSS，避开板上电位器口）
- I2C1 · AT24C02 卡片（2.3.30）：头部状态灯与状态胶囊（未使能 / 空闲 / 寻址中 / 发送中 / 接收中 / 写周期 / NACK 停机 / 时钟关），元信息显示 SCK/SDA 引脚（重映射时标「重映射」）、速率（标准 / 快速）、总线上次模式与写/读/NACK 计数；下方 16×16 EEPROM 网格，行标 00–F0，非 `FF` 单元高亮、最近访问与选中格描边，底部给最近访问摘要和地址/值输入框（十六进制）与「写入 / 清空」按钮，调用 `i2cEepromWrite/i2cEepromClear` 后立即重绘
- 串口 USART1/2/3 卡片（2.3.30–2.3.31）：三行分别显示引脚、时钟域（72 MHz / 36 MHz）、波特率与 8N1、已发字节数与接收计数「收 N B」，使能的端口整行高亮，头部按使能路数显示「1 路使能 / 2 路使能」；下方「RX 注入」输入框与「注入」按钮向 USART1 接收队列注入文本（回车等价）；日志区在两路以上或 USART2/3 有输出时按 `[USART2]` / `[USART3]` 前缀分端口显示，否则保持 USART1 纯文本
- 定时器卡片（2.3.31，本批次扩到 TIM5）：TIM2 / TIM3 / TIM4 / TIM5 四栏并排，各栏给状态胶囊（未使能 / 运行中 / 已暂停 / 不支持）、频率、更新次数与四路通道引脚/占空比；通道使能且定时器运行时高亮并显示占比，引脚详情补 `TIMx_CHn 占空比` 读数
- 板载显示 · 蜂鸣器卡片（2.3.32–2.3.33）：标题右侧有「数码管 / 8×8 点阵」页签，两种视图共用同一显示缓冲；数码管模式显示 8 位字符（如 `12345678`）并逐段点亮板面 56 段，点阵模式显示 `N / 64` 并点亮板面 64 格中的对应像素（爱心示例 40 格）；右侧显示蜂鸣器「停止 / 鸣响 N kHz」并估算频率；板载状态条同步数码管/点阵、蜂鸣器与 RTC 读数，引脚详情补 `74HC595_SER/SRCLK/RCLK`、`74HC138_A/B/C` 与 `BUZZER`
- 板载 RTC 卡片（2.3.33）：大号虚拟时钟 + 日期、走时中/已停振状态、总线、读/写计数与 BCD 寄存器快照（秒/分/时 · 日/月/年），提供「同步本机时间」校时按钮；RTC 示例跑完后读计数为 3 / 0，PB6/PB7 引脚详情显示 `I2C1_SCL/SDA → AT24C02 / RTC`
- 板载传感器 · 温湿度卡片（2.3.34）：两栏分别显示 DS18B20 温度读数 + 环境温度滑杆 + 复位/转换/读取计数，以及 DHT11 温湿度读数 + 环境湿度滑杆 + 读取次数与最近 5 字节；两传感器共用环境温度，拖滑杆立即刷新读数与状态条；引脚详情补 `DS18B20_DQ`（PC14）、`DHT11_DATA`（PC15）
- 外设卡片实貌：[stm32-sensors.png](screenshots/stm32-sensors.png)（DS18B20 31.0 °C + DHT11 温湿度与读取字节）、[stm32-display.png](screenshots/stm32-display.png)（数码管显示 12345678 + 蜂鸣器 1 kHz）、[stm32-matrix.png](screenshots/stm32-matrix.png)（8×8 点阵 40 点爱心）、[stm32-rtc.png](screenshots/stm32-rtc.png)（RTC 0x68 读取 3 字节）、[stm32-tim34.png](screenshots/stm32-tim34.png)（TIM3/TIM4 四路 PWM：TIM3 1 kHz 20%/60%、TIM4 500 Hz 50%/75%）、[stm32-uartrx.png](screenshots/stm32-uartrx.png)（USART1 RX 回显：注入 Hi 后收 2 B、发 17 B）、[stm32-i2c.png](screenshots/stm32-i2c.png)、[stm32-usart23.png](screenshots/stm32-usart23.png)
- 用 `requestAnimationFrame` 每帧推进 2 ms 虚拟时间，不追真实 72 MHz，保证不同机器上节奏一致
- 面板底部一行：左边说明「不改当前工程、只含已建模外设、可载入固件、示例可导出」，右边五个按钮「载入固件 / 导出工程 / 运行 / 复位 / 关闭」；「载入固件」见 §2.6，「导出工程」按当前示例生成 zip，按钮当场换成「已导出 n 个文件」再复原，同时写一条日志
- 关闭面板即停帧、置暂停；重新打开会复位并自动运行当前示例

暂不做（留到 M2 后续）：代码页绑定编译器、工程保存、串口页联动。导出走 §2.5 的独立工程包。

### 2.5 工程导出（M2 第五步，已完成）

- 面板底部「导出工程」按当前示例打一个 zip：`stm32f103c8-<示例>.uvprojx`、`main.c`、`system_stm32f103.c`、`stm32f103_regs.h`、`startup_stm32f103c8.s`、`readme.md`，外加 `Objects/`、`Listings/` 两个空目录占位；按钮样式见 [screenshots/stm32-export.png](screenshots/stm32-export.png)
- 工程文件按 uVision5 工程格式写：器件 STM32F103C8、IRAM 0x20000000/20 KB、IROM 0x08000000/64 KB、Cortex-M3；启动文件按汇编类型（FileType 2）入组，头文件搜索路径指向工程根目录
- 寄存器头是手写的，只覆盖已建模外设（RCC / FLASH / GPIO / AFIO / EXTI / TIM2–4 / ADC1 / USART1–3 / I2C1 / SPI1 / SysTick / SCB），基址与 `src/stm32f103.js` 导出的常量逐项核对；不引厂商库、不含 `HAL_*`
- 启动文件 59 项向量（16 系统 + 43 外设，含 11～15 号保留位），默认中断是死循环，`main.c` 里同名函数即接管；复位流程是 `SystemInit` → `__main`
- 每个示例的 `main.c` 都按面板上跑的那套参数写：PWM 是 PSC 71 / ARR 999 / CCR 250·500·750，ADC 是 ADCPRE /6 + 通道 4 + 55.5 周期 + 连续转换，SPI 是 /128 分频 + SSM/SSI + TXE→RXNE 轮询
- 不导出未建模外设（DMA、低功耗、从机 SPI 等），避免「导出能编译、仿真不认」；本工具不烧写，说明里写清
- 未做真编译验证：本机只有 51 的编译器，没有 ARM 工具链，导出包是否能编过要在装了 ARM 编译器的环境里再确认；离线只补了两项：下载到的 zip 用 `zipfile` 验过 CRC，各示例的 `main.c` 与 `system_stm32f103.c` 用预处理器加语法解析器跑过一遍，都通过；2.3.30 起示例增至九个（新增 `demoI2c()` 与 `demoUart2()`），2.3.31 增至十一个（新增 `demoTim34()` 与 `demoUartRx()`），2.3.32 增至十二个（新增 `demoDisplay()`），2.3.33 增至十四个（新增 `demoMatrix()` 与 `demoRtc()`），2.3.34 增至十六个（新增 `demoDht()` 与 `demoDs18b20()`）

### 2.6 固件装载（M3，已完成）

导出的工程编出来的 `.hex` 要能回到面板里跑，这条路才算闭环。新增 `src/stm32-firmware.js`（UMD，和 `stm32-export.js` 同构）负责「读、验、写」，面板只做选择与状态。

- `parseHex`：逐行校验长度与校验和，记录类型 `00/01/02/03/04/05` 都认，缺结束记录直接报错，不做「读到哪算哪」的宽容解析
- `parseBin`：裸二进制按 `0x08000000` 起铺；`inspect` 查四件事——向量表完整性（`0x08000000` 起 8 字节）、SP 落在 `0x20000000..0x20005000` 且 4 字节对齐、Reset 的 bit0 = 1、镜像不越界 64 KB
- `loadInto`：整片 Flash 先清零再写段，然后 `cpu.reset()` 按新向量表起跑——不残留上一份镜像的尾巴，也就不需要「擦除失败」这类假状态
- 面板：底部「载入固件」按钮 + 隐藏文件框（`.hex` / `.bin`）+ 状态条（文件名 · 字节数 · SP · 入口 · 清除）；载入成功把示例按钮全部取消高亮，`demo='external'`
- 外部固件下「导出工程」被拒（没有对应源码），「复位」不是重置寄存器而是重写同一份镜像再按向量表重来并停在暂停，「清除」收起状态条回到点灯示例
- 校验不过就停在原地：状态条转红、日志写第一条原因，上一份镜像继续跑，不拿半截镜像顶上去
- 指令集同步扩容（见 §4「指令覆盖」）：真实产物一上来就死在 20～29 步，根因是 `ADD Rd,SP,#imm8` 被当成 `ADR`、32 位数据处理的 `i` 位判据漏号、`thumbExpandImm` 展开规则整个错、`MOVW/MOVT` 的 `i` 位缺失、`UBFX/SBFX` 未实现、IT 块未执行；芯片侧则缺 `FLASH` 接口与 `RCC` 的 `PLLRDY` 就绪位（真实固件卡在等 PLL 锁定的循环里空转二十万步）
- `docs/firmware/` 放 7 份真实产物（572～752 B），既当样本也当夹具；回归里遍历整个目录，加样本自动纳入
- 截图：[stm32-firmware.png](screenshots/stm32-firmware.png)（载入 `blink.hex` 后的状态条与面板）、[stm32-firmware-uart.png](screenshots/stm32-firmware-uart.png)（载入 `uart.hex` 后 USART1 发出 13 B）

### 2.7 本批次：TIM5 通道补齐、fDTS 滤波换算与第二组外设可行性（feat/stm32-next3）

#### 2.7.1 TIM5 通道与通用定时器对齐

TIM5 此前只建模时基与更新事件，本批次把它并入 TIM2/3/4 那一套通用定时器逻辑，复用同一组寄存器读写、捕获/比较、编码器、从模式与挂起中断路径，不另起一份实现：

- 寄存器：`CR1/CNT/PSC/ARR/CCR1–4/CCMR1/CCMR2/CCER/EGR/SR/DIER`，PSC/ARR/CCR 影子寄存器，向上/向下计数、中央对齐（CMS 1/2/3）；
- 输出比较：8 种 OCxM、PWM1/PWM2、CCxP 极性、CCxIF 与 CCxIE 通道中断；
- 输入捕获：CCxS=01/10、ICxPSC 分频、CCxP 极性、CCxOF 溢出、捕获计数；TRC 捕获（CCxS=3，触发事件把 CNT 锁进 CCRx）；
- 编码器模式：SMS=001/010/011（011 为 TI1/TI2 双沿），TI1/TI2 边沿计数、另一路电平定方向、CCxP 反相；
- 从模式：SMS=100 复位 / 101 门控 / 110 触发 / 111 外部时钟 1，外部时钟模式 2（ECE bit14），TS 选 ITR0–3 / TI1FP1 / TI2FP2 / ETR；
- 引脚固定 PA0/PA1/PA2/PA3（F103C8 无 TIM5 重映射）；TIM5 既可作主定时器（更新事件经 ITR3 接入 TIM2/3/4），也可作从定时器（ITR0=TIM1、ITR1=TIM2、ITR2=TIM3、ITR3=TIM4）；
- 中断：更新与四路通道共用一根 `IRQ 50 / 异常 66`，挂起条件为 DIER 位 0（UIE）或位 1–4（CC1–4IE）任意置位。
- 面板定时器卡片扩为 TIM2/3/4/5 四栏，实貌见 [stm32-tim5-panel.png](screenshots/stm32-tim5-panel.png)（TIM3/TIM4 示例运行，TIM2/TIM5 未使能）。

边界：TIM5 通道不做重映射；批次节拍按定时器分组推进，主/从定时器走拍不逐拍交错，两更新沿之间的逐拍计数仍以 TIM2 主定时器用例覆盖。

#### 2.7.2 fDTS 与滤波采样时钟换算

ICxF / ETF 数字滤波在 RM0008 中由两级时钟决定：先由 `CR1.CKD[1:0]` 把 `fCK_INT` 分频出 `fDTS`（00=1、01=2、10=4，11 保留按 4 处理），再由滤波编码选择采样时钟源 `fCK_INT / fDTS / fDTS/2 / fDTS/4` 与连续采样次数 N。本批次把这张表落到模型里：

- `timDtsDiv(id)`：读 CKD 位，返回 fDTS 对 fCK_INT 的分频比；
- `timFilterInfo(id, code)`：返回 `{clk, clkCode, n, perSampleCycles, windowCycles}`——`n` 为连续采样次数，`perSampleCycles` 为单次采样占多少个 fCK_INT 周期，`windowCycles = n × perSampleCycles` 为观测窗口长度；
- 时钟源编码：0=fCK_INT、1=fDTS、2=fDTS/2、3=fDTS/4；单次采样周期 = fCK_INT 分频比 ×（fDTS 派生时钟的再分频系数 1/2/4）。

| 滤波编码 | 采样时钟源 | N | CKD=01（fDTS=fCK_INT/2）窗口 | CKD=10（fDTS=fCK_INT/4）窗口 |
| --- | --- | --- | --- | --- |
| 0001 | fDTS | 2 | 4 fCK_INT 周期 | 8 fCK_INT 周期 |
| 0100 | fCK_INT | 6 | 6 fCK_INT 周期 | 6 fCK_INT 周期 |
| 1000 | fDTS/2 | 8 | 32 fCK_INT 周期 | 64 fCK_INT 周期 |
| 1010 | fDTS/4 | 8 | 32 fCK_INT 周期 | 64 fCK_INT 周期 |
| 1100 | fDTS/2 | 12 | 48 fCK_INT 周期 | 96 fCK_INT 周期 |

边界（刻意保留）：输入事件按「事件」喂入模型，而不是按 fCK_INT 逐拍采样；滤波状态机仍按「连续 N 次同电平才更新滤波电平」的逐采样口径判定，换算出的 `perSampleCycles/windowCycles` 只作为面板读数与回归断言口径，不逐拍驱动滤波状态机。旧的采样数字段（`TIM_FILTER_SAMPLES`、通道 `icF`/`etf` 原始编码）保持兼容。

### 2.8 DMA / SPI2 / I2C2 可行性评估（本批次未实现）

结论先行：**本批次三项均不实现**，对应外设地址访问仍抛 `ArmError`，不静默返回 0。逐项依赖、工作量与风险如下。

| 外设 | 基址 / 时钟使能 | 引脚 | 中断 | 模型依赖与工作量 | 结论 |
| --- | --- | --- | --- | --- | --- |
| DMA1 | `0x40020000`，AHB1ENR bit0 | 无直接引脚 | 通道 1–7 → IRQ 11–17 | 需新建 DMA 引擎：ISR/IFCR、7 路 CCR/CNDTR/CPAR/CMAR；每路请求源（ADC1、USART1/3、SPI1、TIM1/2）要在各自外设模型里补「置 DMA 请求」钩子；传输宽度、增量、优先级、半传输/传输完成/错误中断与内存↔外设方向都要接；现有帧级外设没有请求线，寄存器骨架在没有真实请求源时不产生可观察行为。工作量：大（新引擎 + 多路接线 + 回归夹具），风险：请求时序与真实器件不一致会误导定时器/串口波形判断 | 不实现，留待请求源需要成批接入时统一做 |
| DMA2 | `0x40020400`，AHB1ENR bit1 | 无直接引脚 | 通道 1–5 → IRQ 18–22 | 同上；挂接 TIM1/ADC1/SPI1/I2S1/USART1 请求，当前这些源在模型里都没有 DMA 请求路径 | 不实现 |
| SPI2 | `0x40003800`，APB1ENR bit14 | PB13 SCK / PB14 MISO / PB15 MOSI（默认，无重映射） | IRQ 36 | 寄存器层可照搬 SPI1 主机帧级路径（CR1/CR2/SR/DR、BR 分频、CPOL/CPHA、TXE/RXNE/OVR/MODF）；但 PB13/PB14/PB15 已被板载 74HC595（SRCLK/RCLK）与 PB15 蜂鸣器占用，第二路 SPI 没有板载从机可回环，面板无独立观察点；再开一路 SPI 要处理与显示总线的引脚冲突 | 不实现；后续若加外部从机器件，可复用 SPI1 帧级模型补第二实例 |
| I2C2 | `0x40005800`，APB1ENR bit10 | PB10 SCL / PB11 SDA（与 USART3 TX/RX 复用） | EV IRQ 33 / ER IRQ 34 | 寄存器层可照搬 I2C1 主机状态机（START/ADDR/ACK/DR/SR1/SR2/CCR/TRISE）；但 PB10/PB11 与 USART3 复用，板上没有 I2C2 从机（AT24C02/RTC 都挂在 I2C1），没有可观察的第二总线；I2C1 主机 + 两个从机已覆盖协议演示路径 | 不实现；后续若加第二颗 I2C 器件再补 |

当前边界：`DMA1 0x40020000`、`DMA2 0x40020400`、`SPI2 0x40003800`、`I2C2 0x40005800` 地址区间读写一律抛 `ArmError`（带地址）。模型内未建模外设清单以 `src/stm32f103.js` 顶部注释与报错串为准。

## 3. 里程碑与验收

| 阶段 | 内容 | 验收 |
| --- | --- | --- |
| M0（已完成） | ARM Thumb 核、存储器、复位、26 项回归 | `node test-arm.js` 全过；未实现指令必须报错 |
| M1（已完成） | 芯片模型 RCC/GPIO/USART1/SysTick/NVIC + 独立板级面板 + 三个示例固件 | `node test-stm32.js` 48 项、`node tools/check-stm32-ui.js` 21 项全过：LED 翻转、`Hello STM32`、SysTick 1 ms、按键、复位、关闭后工程不变 |
| M2 第一步（已完成） | TIM2：影子寄存器、输出比较/PWM1/PWM2、CCxP 极性、更新中断（异常 44）、引脚复用输出与重映射、边沿记录；面板 PWM 卡片与 PA1 滑杆、`pwm` 示例固件；开发板视图（35 格排针、引脚读数、占空比条） | `node test-stm32.js` 102 项、`node tools/check-stm32-ui.js` 41 项全过：1 kHz、占空比 25/50/75%、滑杆改占空比后读数跟随、向量 44 进出、未建模模式写 `board.faults`；引脚图 35 格顺序正确、占空比条对齐三路 PWM、点 PA1 读 `TIM2_CH2` |
| M2 第二步（已完成） | EXTI：16 条线、EXTICR 选端口、双沿采样、PR/IMR 解耦、SWIER 软件触发；NVIC 扩到 ISER1/ISPR1（IRQ 40 → 异常 56）；面板 EXTI 卡片（线列表、上/下沿计数、软件触发按钮）、`exti` 示例固件（按键翻转 PC13 + SRAM 计数） | `node test-stm32.js` 159 项、`node tools/check-stm32-ui.js` 61 项全过：PR 写 1 清、IMR 关闭仍置 PR、ICER 真关、IRQ 9 进异常 25、IRQ 40 经 ISER1 进异常 56、按键按下/松开各一次、软件触发一次；面板卡片读到 `PA0 双边沿 IRQ 6 · 异常 22`、PA0 详情带 `EXTI0` |
| M2 第三步（已完成） | ADC1：规则通道序列与逐通道采样时间、ADON/CAL/RSTCAL 时序、SWSTART 软件触发、ALIGN 左对齐、EOC/AWD 与 IRQ 18（异常 34）、模拟通道 0–9 映射到 PA0–PA7/PB0/PB1、PA4 电位器；面板 ADC 卡片（通道/码值/电压条/滑杆）、`adc` 示例固件（轮询 EOC、存值与计数、半量程点灯） | `node test-stm32.js` 228 项、`node tools/check-stm32-ui.js` 87 项全过：ADCPRE 四档频率、55.5+12.5=68 个 ADCCLK、1.65 V→2048、3.3 V→4095、EXTSEL≠111 时 SWSTART 无效、校准期间启动被忽略、单次与连续模式、左对齐 0xFFF0、AWD 置位与 SR 的 rc_w0、EOC 进异常 34 且读 DR 后不重入；面板卡片读到 `ADC_IN4 · PA4 · 连续`、滑杆从 1.650 V 拖到 0.300 V 时码值 2048→372、PC13 跟着灭 |
| M2 第四步（已完成） | SPI1 主机：CR1/CR2/SR/DR 与八档 BR、模式 0～3、8/16 位、SSM/SSOE、TXE/RXNE/BSY/OVR/MODF、`IRQ 35 / 异常 51`、`AFIO_MAPR` bit0 两组引脚；面板 SPI1 卡片（帧数、位流条、收发字节、异常）、`spi` 示例固件（交替发 A5/5A + 回环接收） | `node test-stm32.js` 285 项、`node tools/check-stm32-ui.js` 106 项全过：八档分频、562.5 kHz 下 1023 周期不出帧 / 1024 周期出一帧、16 位帧走两拍、TXE=0 写 DR 记告警、第二帧未读置 OVR 且旧值保留、读 DR 后再读 SR 清 OVR、SPE=0 中止在途帧、MODF 清 SPE/MSTR、SSM=1 与 SSOE=1 不误触、RXNE 进异常 51 且读 DR 后不重入；面板读到 `SCK 562.5 kHz · /128`、位流条 `10100101` 与 `0xA5` 收发一致、切走后卡片灰化归零 |
| M2 第五步（已完成） | MDK-ARM 工程导出：`src/stm32-export.js` 按当前示例生成 `.uvprojx` + `main.c` + `system_stm32f103.c` + 手写寄存器头 + 59 项向量启动文件 + 说明；面板底部「导出工程」按钮 | `node test-stm32.js` 388 项、`node tools/check-stm32-ui.js` 127 项全过：七个示例都能导、文件清单固定、uvprojx 标签配对且器件/存储区正确、寄存器基址与内核常量逐项一致、每个 `main.c` 用到的大写标识符都在头文件里有定义、各示例关键数值与面板一致；浏览器里真下载到 `stm32f103c8-spi.zip` 并检查 PK 头、六个文件名、器件行、SPI 启动向量与 `0xA5/0x5A`，切到 ADC 后文件名和内容跟着换 |
| M2（完成） | 后续只剩发版（用户说「发」才推） | 未做真编译：本机无 ARM 工具链，`.uvprojx` 的可编译性待有编译器的环境复核 |
| M3 固件导入闭环（已完成） | 指令集扩到能跑真实产物（32 位立即数展开、`MOVW/MOVT`、`UBFX/SBFX`、IT 块、`ADD Rd,SP` 修正）；芯片补 `FLASH` 接口与 `RCC` 就绪位；新增 `src/stm32-firmware.js`（hex/bin 解析、向量表与 SP 校验、整片重写后复位）；面板「载入固件」+ 状态条 | `node test-stm32.js` 424 项、`node tools/check-stm32-ui.js` 146 项全过：7 套真实产物各跑 2 万步零错误，PC13 亮、串口出 `Hello STM32`、TIM2 起更新、ADC 出码值、SPI 出帧；坏镜像被拒且旧镜像继续跑；外部固件下导出被拒、复位走重载、清除回示例 |
| 2.3.30 外设广度（已完成） | USART2/3 发送与独立计数；I2C1 主机状态机 + 板载 AT24C02 256 字节 EEPROM；新增 `I2C 读写 24C02` 与 `USART2/3 双串口` 示例、寄存器头宏与 C 示例；板级 EEPROM 网格与三路串口卡片 | `node test-stm32.js` 491 项、`node tools/check-armboard-ui.js` 46 项全过：100 kHz 从 CCR 算出、1 ms 写周期内 NACK、重复 START 读回 0x5A、错误地址 NACK、复位保持与手动写/清空；USART2/3 队列隔离、各 18 B、日志分端口前缀；I2C 示例点灯、PA2 详情 `USART2_TX` |
| 2.3.31 外设广度（已完成） | TIM3/TIM4 通用定时器（4 通道 PWM、更新/比较中断 45/46、TIM3 重映射、TIM4 固定引脚）；USART1/2/3 接收队列、RXNE 中断（异常 53/54/55）、读取清标志与 ORE 溢出；新增 `TIM3/4 PWM`、`USART1 RX 回显` 示例、寄存器头宏与 C 示例；板级定时器卡片、串口 RX 计数与注入框 | `node test-stm32.js` 583 项、`node tools/check-armboard-ui.js` 57 项全过：TIM3 1 kHz 20%/60%、TIM4 500 Hz 50%/75%、部分/完全重映射、异常 45/46；注入 Hi 后示例逐字节回显、收 2 B 发 17 B、异常 53 进 2 次；PA6/PB8 引脚详情与 PA10 `USART1_RX`；RX 队列 64 字节上限与 ORE |
| 2.3.32 板载显示与发声（已完成） | 74HC595+74HC138 8 位七段数码管（段码缓冲、两种扫描顺序、板面 56 段点亮）、PB15 无源蜂鸣器（边沿计数、频率估算、50 ms 停振判停、SVG 声波脉冲）、`displayInfo()/buzzerInfo()`、`buildDisplay()` 示例与 `display` C 导出；修正 Thumb 移位立即数进位标志 | `node test-stm32.js` 608 项、`node tools/check-armboard-ui.js` 64 项全过：示例显示 `12345678`（37 段点亮）、PB15 约 1 kHz、复位清空；595 串入/锁存与两种扫描顺序；引脚 `74HC595_SER` / `74HC138_A` / `BUZZER`；导出头宏与 C 示例自洽 |
| 2.3.33 点阵与 RTC（已完成） | 显示总线分出 8×8 点阵（`matrixInfo()`、页签切换、爱心图案 40 点）；I2C1 新增 0x68 RTC（BCD 寄存器、复位保持走时、CH 停振、跨年/闰年、面板时钟卡与校时按钮）；`buildMatrix()`、`buildRtc()` 示例与 `matrix`/`rtc` C 导出；修正 Thumb 移位立即数 Rd/Rm 译码 | `node test-stm32.js` 647 项、`node tools/check-armboard-ui.js` 74 项全过：点阵 64 格亮 40 格、两页签切换显存互斥；RTC 默认 2026-12-21 12:00:00、写 RTC/停振/闰年/复位保持、示例读 3 字节输出 `RTC HH:MM:SS` 与 0 NACK；校时按钮与 `AT24C02 / RTC` 引脚角色；导出 `I2C_RTC_ADDR` 宏与 C 示例自洽 |
| 2.3.34 板载传感器（已完成） | PC14 DS18B20 1-Wire（复位/存在、0xCC/0x44/0xBE、9 字节暂存器、CRC8、12 位温度）与 PC15 DHT11（20ms 起始、40 位响应、校验字节）；共享环境温湿度与 `sensorInfo()`；`buildDht()`/`buildDs18b20()` 示例与 `dht11`/`ds18b20` C 导出；传感器卡片滑杆、计数与最近字节；修正位测试隔离位 | `node test-stm32.js` 682 项、`node tools/check-armboard-ui.js` 82 项全过：滑杆 26°C/68% 联动；DHT11 读 `44 00 1A 00 5E` 校验和通过；DS18B20 31°C 读 9 字节 `F0 01 4B 46 7F FF 0C 10 D2` CRC 一致，复位 2/转换 1/读取 1；PC14 `DS18B20_DQ`、PC15 `DHT11_DATA`；导出宏与 C 示例自洽 |
| feat/stm32-next3（本批次） | TIM5 四路通道/输出比较/输入捕获/TRC/编码器/从模式并入 TIM2–4 通用模型；CKD→fDTS 分频与 ICxF/ETF 采样时钟源、fCK_INT 周期窗口换算；面板定时器卡片加 TIM5 栏；DMA1/DMA2/SPI2/I2C2 评估后不实现（§2.8） | `node test-stm32.js` 903 项全过；`npm test` 其余套件全绿；ARM 板 UI / adv UI 检查与截图以本机实际能跑的浏览器环境为准，未跑部分在交付回报中如实标注 |
| 后续（未定） | STC12/15/8 已列缺口；第 6 颗新芯片候选（STC8H8K64U 优先） | — |

## 4. 风险与边界

- **指令覆盖**：M3 已把 Thumb-2 扩到「能跑裸机真实产物」——7 套导出工程编出来的固件全部跑过 2 万步。仍未实现：`REV.W`、`SXTB/SXTH` 的 32 位形式、`TBB/TBH`、`BFI/BFC`、`LDRD/STRD`、`ADR.W`、`hw2` bit11=0 的负偏移单寄存器形式；遇到会抛「未实现的 Thumb-2 指令」并停机，不静默跳过。带 `printf`、浮点、RTOS 的产物没试过，别当成「什么都能跑」。
- **性能**：逐指令解释 72 MHz 目标，实时性靠「虚拟时间」而非真实主频，界面按语句片让步；高频定时器中断要限制每片最多触发的次数。
- **外设精度**：USART 波特率、TIM 周期按寄存器计算，不模拟模拟量误差；ADC 只做「电压 → 12 位码值」的线性映射（VREF+ 3.3 V、满量程 4095），不模拟噪声、失调与温漂，校准只走 83 个 ADC 时钟的时序与 CAL 自清，不产生偏移量；内部温度/参考通道给固定读数。
- **命名与商标**：界面只出现芯片型号与工程格式，不出现厂商 Logo、IDE 品牌名；导出文件格式说明按功能性事实描述。
- **不破坏现有路径**：所有 STM32 代码放在独立模块，8051 的 `vm.js`、板级、测试不改行为；切芯只多一个分支。
- **SPI 只做帧级**：逐位不驱动 SCK/MOSI 引脚电平（面板 2 ms 才渲染一次，只看噪声），改用位流条呈现最近一帧；MISO 用「虚拟从机把 MOSI 回环」代替真实从机，读回的必然是刚发出去的字节，面板与文档都写明，不能当成接了一颗真 Flash；从机模式、半双工、只收、硬件 CRC、I2S 一律写 `board.faults`，不静默。
- **I2C / 串口 / 定时器边界（2.3.30–2.3.31）**：I2C1 只建模主机（不支持从机、SMBus、10 位地址、总线仲裁、时钟延展），EEPROM 写周期按固定 1 ms 忙等、不模拟页写滚动与真实器件 ACK 轮询；AT24C02 是板载 256 字节存储模型，不对应外部真实芯片。USART 接收只通过 `injectUsartRx` 入队，不模拟逐位采样时序、帧错误/噪声与 TXE/TC 中断。TIM2/3/4/5 已建模输入捕获、TRC 捕获（CCxS=3，触发事件把 CNT 锁进 CCRx）、向下/中央对齐、从模式（SMS=100 复位/101 门控/110 触发/111 外部时钟 1）、编码器 1/2/3（SMS=001/010/011，011 为 TI1/TI2 双沿）、外部时钟 2（ECE bit14 使能，ETR 极性与 ETPS 预分频）与 ITR0–ITR3；TIM5 与 TIM2/3/4 共用同一套通用定时器模型，可作主/从定时器。ICxF/ETF 数字滤波按 CKD→fDTS 与滤波编码换算采样时钟源与 fCK_INT 周期窗口（口径见 §2.7.2），但状态机仍按事件逐采样判定，不逐拍采样。未建模 DMA1/DMA2、SPI2、I2C2，逐项评估见 §2.8：SPI2 引脚 PB13/PB14/PB15 已被板载 595/蜂鸣器占用、I2C2（PB10/PB11，与 USART3 复用）无板载从机，SPI1/I2C1 主机帧级路径已覆盖同类收发；DMA 各请求源（ADC/USART/SPI/TIM）尚未接线，寄存器骨架在没有真实请求源时不产生可观察行为，故访问 DMA1/SPI2/I2C2/DMA2 地址一律抛 ArmError，不静默返回 0。TIM3 完全重映射引脚在 48 脚封装未引出，仅寄存器层可读。板载数码管仅支持共阴段码且与 8×8 点阵共享一组 138/595，面板同一时刻只点亮一个显示目标；RTC 按虚拟时间走时，只建模 24 小时制，不支持 SQW 输出与 12 小时制；DS18B20 只支持 0xCC + 0x44/0xBE、无寄生供电/搜索 ROM/分辨率切换，转换瞬时完成；DHT11 为 1°C/1%RH 整数分辨率、起始低电平阈值放宽到 15ms；蜂鸣器只做板面视觉与频率读数，不出声。
- **导出包已经真编译过**：7 套导出工程用 arm-none-eabi 工具链在裸机配置下编出了 `.hex`（572～752 B），装回虚拟核各跑 2 万步无错，产物留在 `docs/firmware/` 当样本与夹具。但 `.uvprojx` 本身没在 IDE 里打开过——工程文件字段按格式要求填，能不能被 IDE 认要在装了该 IDE 的环境复核；导出包也不含烧写器和器件包。
- **装载只认裸机镜像**：要求 `0x08000000` 起有完整向量表、SP 在 SRAM 区间、Reset 的 bit0 为 1。带 bootloader 偏移、做了重定位、或镜像分片跨过 64 KB 的固件会被拒绝——这是刻意的，宁可拒绝也不跑半截。

## 5. 下一步

1. ～～EXTI：外部中断线与引脚复用、挂起/屏蔽位，接按键做「按下即中断」～～（已完成，见 §3 M2 第二步）
2. ～～ADC1：规则通道 + 滑杆输入，接现有波形卡片～～（已完成，见 §3 M2 第三步）
3. ～～SPI1 主机：只做发送与状态位，不接 Flash 模型也能验收～～（已完成，见 §3 M2 第四步）
4. ～～MDK-ARM 工程导出：`.uvprojx` + `main.c` + 启动文件，只含已建模外设～～（已完成，见 §3 M2 第五步）
5. ～～固件导入闭环：`.hex` / `.bin` 装进虚拟 Flash 运行，产物可回灌～～（已完成，见 §2.6）
6. ～～USART2/3 发送与 I2C1 主机 + 板载 AT24C02～～（已完成，见 §3 2.3.30 行）
7. ～～TIM3/TIM4 四路 PWM 与 USART1–3 接收/RXNE 中断～～（已完成，见 §3 2.3.31 行）
8. ～～74HC595+74HC138 8 位数码管与 PB15 无源蜂鸣器～～（已完成，见 §3 2.3.32 行）
9. ～～8×8 点阵与 I2C RTC（0x68）～～（已完成，见 §3 2.3.33 行）
10. ～～DS18B20 单总线温度与 DHT11 温湿度～～（已完成，见 §3 2.3.34 行）
11. 后续：STC12/15/8 已知缺口与第 6 颗新芯片（STC8H8K64U 优先）

TIM2/3/4/5 未建模项（DMA1/DMA2、SPI2、I2C2）访问一律抛 ArmError；未建模外设地址访问抛 ArmError，不静默算错。