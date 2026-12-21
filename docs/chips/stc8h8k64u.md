# STC8H8K64U 芯片说明

> 状态：2.3.39 可切换预览 + 工程导出。第六颗芯片，内核、外设、C51 / SDCC 头文件、板级 UI 与示例工程均已在本地打通；**USB 与比较器 B 版 4P2N 尚未建模**。回归用例见 `test-chip8h.js`，界面验收见 `tools/check-chip8h-ui.js`。

## 1. 规格与资源

- 芯片 id：`stc8h8k64u`，主频 **24 MHz**，纯 **1T** 内核（1 个时钟周期 = 1/24 µs），封装标为 **LQFP64**；IDE 菜单显示「预览」。
- 资源：64 KB Flash、256 B IRAM、8 KB XRAM。
- 芯片菜单位于 STC8A8K64S4A12 之后、STM32F103C8T6 之前，共六颗芯片。
- 开发板丝印自动改为 `STC 8H8K64U`，晶振丝印改为「晶振 24 兆」；板面右侧扩展口排针显示 P4～P7。

## 2. 内核与 GPIO

- 定时器：T0、T1、T2（T2 走 `AUXR.T2R/T2_C/T/T2x12`，重装 `T2H/T2L`，带 `TM2PS` 预分频）、新增 **T3 / T4**（`T4T3M` 启停与 12T/1T 选择、`T3H/T3L`、`T4H/T4L`、`TM3PS/TM4PS` 预分频、溢出标志 `AUXINTIF.T3IF/T4IF`、中断使能 `IE2.ET3/ET4`、向量 19/20；`T3T4PIN=1` 时切到 P0.0/P0.1/P0.2/P0.3）。位别名 `T3R` / `T4R` 可直接读写。
- GPIO：P0～P7 均可按字节读写，P4～P7 同步到板面右侧 4×8 扩展口排针；端口模式寄存器 `P0M0/P0M1`～`P7M0/P7M1` 进 SFR 表（只保存方向值）。
- 中断与时钟：`IE2`、`IP2`、`AUXINTIF` 等扩展中断寄存器已建；`P_SW2.EAXFR` 作为扩展 XFR 访问门控，写 `P_SW2=0x80` 后才能通过 xdata 指针访问 0xFCxx / 0xFEBx / 0xFECx 区。

## 3. 串口与总线

- **UART1**：T1/T2 两种波特率源、`P_SW1` 四组引脚、FE 注入与接收溢出统计。
- **UART2**：8/9 位，T2 波特率源，备用引脚为 **P4.6 / P4.7**（与 STC8A 不同）。
- **UART3 / UART4**：新增，向量 17/18；默认引脚 P0.0/P0.1 与 P0.2/P0.3，可切到 P5.0/P5.1 与 P5.2/P5.3；波特率源可选 T2/T3/T4（`S3CON.S3ST3` 等），发送与接收帧在 VM 中独立计时；板级新增「串口 3 / 4 · 扩展 UART」卡片，显示引脚、波特率与收发记录。
- **SPI**：主机/从机，四组引脚（默认 SS=P5.4、MOSI=P1.3、MISO=P1.4、SCLK=P1.5），支持板载 SPI Flash。
- **硬件 I2C**：`I2CCFG` / `I2CMSCR` / `I2CMSST` / `I2CSLCR` / `I2CSLST` / `I2CSLADR` 等，四组引脚由 `P_SW2` bit5:4 选择：00=P1.5/P1.4、01=P2.5/P2.4、10=P7.7/P7.6、11=P3.2/P3.3。板级接 AT24C02。

## 4. 模拟与高级外设

- **ADC**：15 路外部 + 1 路内部基准，12 位、15 通道总数；外部通道 0=P1.0、1=P1.1、2=P5.4、3=P1.3、4=P1.4、5=P1.5、6=P1.6、7=P1.7、8～14=P0.0～P0.6，通道 15 为内部 **1.190 V** 基准（Vcc 5.00 V 折算）。默认左对齐（`(ADC_RES<<4)|(ADC_RESL>>4)`），`ADCCFG.SPEED` 分档，`ADCTIM` / `ADCEXCFG` 已收录。板级 16 路滑杆与内部基准换算可用。
- **高级 PWM（PWMA / PWMB）**：
  - 两个独立组，各 4 通道，共 8 路：PWMA 向量 26、PWMB 向量 27；各带 `CCMR1~4`、`CCER1/2`、`PSCRH/L`、`ARRH/L`、`CCRxH/L`、`DTR` 死区、`OEN` 与 `CR1`（CEN / 对齐方式）。
  - 默认引脚：PWM1=P1.0/P1.1（P/N 互补）、PWM2=P5.4/P1.3、PWM3=P1.4/P1.5、PWM4=P1.6/P1.7；PWMB PWM5～PWM8=P2.0～P2.3。`PWMA_PS/PWMB_PS` 切引脚组（0 默认 / 1=P2.0~P2.7 / 2=P6.0~P6.7）。
  - 输出受 `CCER` 通道使能、`CCMR` PWM 模式 1/2、`ENO`、`OEN.MOE` 与 `CR1.CEN` 共同控制；每周期按 CCR/ARR 逐拍更新引脚与占空比。板级「高级 PWM · PWMA / PWMB」卡片显示两组频率、对齐方式、死区与 8 通道 P/N 引脚和占空比条。
- **MDU16 硬件乘除法器**：XFR 地址 `0xFCF0~0xFCF7`（MD3~MD0 为 32 位 A，MD5/MD4 为 16 位 B，ARCON 选模式，OPCON bit0 ENOP 启动、bit2 MDOV 完成、除 0 置 MDOV 错误）；支持右移/左移/规格化、16×16 乘、16÷16 除、32÷16 除。板级「MDU16 乘除法器」卡片显示 A/B、模式、结果与运算次数。
- **看门狗 WDT**、**片内 EEPROM / IAP**（`IAP_TPS`、`iap.mem`、越界与完成标志）、**模拟比较器**（内部基准 1.190 V，输出 P3.4/P4.1，`P_SW2` bit3 切脚）：复用「看门狗 · EEPROM · 比较器」卡片。

## 5. 示例工程与导出

- 工程菜单新增「打开高级 PWM + MDU 示例工程（STC8H）」：PWMA 1 kHz（PWM1/2 带互补 N，占空比 25/50/75/12.5%），PWMB 500 Hz（PWM5~7 输出 25/50/75%），MDU16 计算 100000÷333 = 300 余 100，UART3 以 9600 bps 打印 `STC8H OK`。
- 导出：C51 工程附带 `STC8H8K64U.H`（标准 SFR、位定义、XFR 的 `XBYTE[...]` 宏与 `REGX52.H` 兼容垫片）；SDCC 工程附带 `stc8h8k64u.h` 与 xdata 绝对地址宏。C51 / SDCC 导出头均覆盖 P4~P7、T3/T4、S3/S4、I2C、ADC、PWMA/PWMB、MDU 与 EAXFR 相关寄存器。

## 6. 尚未建模 / 已知边界

- **USB**：只保留寄存器/引脚占位，不实现 USB 协议与端点。
- **比较器 B 版 4P2N**：未建模，仍按已有比较器模型。
- **引脚冲突检查**：新串口/PWM/I2C 的备用引脚组暂未纳入 `pinConflicts` 自动冲突提示。
- **T3/T4 时钟输出**：`core.clockOut` 暂未把 T3/T4 输出接到外部引脚波形。
- **EAXFR 语义**：为方便教学，`sfrNames` 中列出的 XFR 别名可直接按名访问；xdata 指针访问 0xFCxx/0xFExx 区已按 `P_SW2.EAXFR` 严格门控，二者宽松度不同。
- **IAP_TPS**：只保存寄存器值，不影响模拟耗时。