# STC8H8K64U 芯片说明

> 状态：2.3.48 可切换预览 + 工程导出。第六颗芯片，内核、外设、C51 / SDCC 头文件、板级 UI、七套示例工程与第 34～37 讲讲义均已在本地打通；**2.3.40 补齐比较器 B 版 4P2N、T3/T4 时钟输出与引脚冲突检查，2.3.41 把 USB 从机扩成可用的协议层（EP0 枚举、EP1 收发回显、中断向量 24 与简化主机），2.3.42 让主机支持 EP1~EP5 多端点调度与第四套示例，2.3.45 补齐 USB 主机协议（配置描述符两阶段读取与 >64 B 多包、通用控制传输 IN/OUT 数据阶段、STALL 与超时重试）、EP5 FIFO、USB 协议分析仪、主机控制请求面板，并新增第五套 88 B 长配置描述符 + 控制传输示例；2.3.45 继续补齐 T2 外部计数（P3.1/T2 下降沿、T2 卡片）、USB 占用 P3.0/P3.1 冲突检测、EAXFR 严格/宽松差异说明与 IAP_TPS=0 写保护拦截**；**2.3.46 新增 USB 字符串描述符（索引 0 语言 ID 0x0409、1~3 制造商/产品名/序列号，UTF-16LE 解码，未知索引 STALL）与端点类型建模（批量/中断/同步、方向、wMaxPacketSize、bInterval，未声明端点或方向不符 STALL 并记入分析仪），配套第六套示例与 C51/SDCC 导出宏**；**2.3.47 补齐同步端点真实流传输语义（按 wMaxPacketSize 分帧排队、NAK/STALL、无翻转位、FIFO 排空）、UTF-16LE 多语言字符串描述符（代理对与多语言 ID 列表）、主机自动读取 4 条字符串与 GET_STATUS/GET_INTERFACE/GET_CONFIGURATION/SET_INTERFACE/SET_FEATURE/CLEAR_FEATURE 标准请求缓存，UI 增加待发/停止状态与自动读取按钮**；2.3.48 补齐：1 ms 帧节拍下的端点帧调度与带宽预算（同步每帧包数、批量每帧窗口、中断按 bInterval 轮询，超预算同步包丢弃、窗口外 NAK 并计数）、枚举完成后自动串联读取字符串的兼容开关（默认关闭，可在面板或 API 打开）、第七套复合端点 + 类请求 + 端点停止示例，以及 C51/SDCC 新增导出宏；后续批次（本地分支，未发布）把 IN 侧纳入同一帧节拍/预算调度、补齐非 EP0 端点 ACK/NAK/STALL 握手与 FIFO 水位线模型（容量/峰值/溢出/满空标志）。回归用例见 `test-chip8h.js`（287 条），界面验收见 `tools/check-chip8h-ui.js`（108 条），讲义验收见 `test-lessons.js`（222 条）与 `tools/check-lesson-run-ui.js`（205 条）。

## 1. 规格与资源

- 芯片 id：`stc8h8k64u`，主频 **24 MHz**，纯 **1T** 内核（1 个时钟周期 = 1/24 µs），封装标为 **LQFP64**；IDE 菜单显示「预览」。
- 资源：64 KB Flash、256 B IRAM、8 KB XRAM。
- 芯片菜单位于 STC8A8K64S4A12 之后、STM32F103C8T6 之前，共六颗芯片。
- 开发板丝印自动改为 `STC 8H8K64U`，晶振丝印改为「晶振 24 兆」；板面右侧扩展口排针显示 P4～P7。

## 2. 内核与 GPIO

- 定时器：T0、T1、T2（T2 走 `AUXR.T2R/T2_C/T/T2x12`，重装 `T2H/T2L`，带 `TM2PS` 预分频）、**T3 / T4**（`T4T3M` 启停与 12T/1T 选择、`T3H/T3L`、`T4H/T4L`、`TM3PS/TM4PS` 预分频、溢出标志 `AUXINTIF.T3IF/T4IF`、中断使能 `IE2.ET3/ET4`、向量 19/20；`T3T4PIN=1` 时定时器与时钟输出脚一起切到 P0.0~P0.3）。位别名 `T3R` / `T4R` 可直接读写。`T2_CT=1` 时 T2 改按 P3.1/T2 下降沿外部计数，开发板 `定时器 T2 · 外部计数` 卡片显示当前计数、重装值、溢出次数与有效边沿。
- **可编程时钟输出（T0～T4）**：频率为定时器溢出率 ÷ 2。T0 `INTCLKO.0` → P3.5、T1 `INTCLKO.1` → P3.4、T2 `INTCLKO.2` → P3.0；T3/T4 走 `T4T3M.0/.4`（T3CLKO/T4CLKO），默认 P0.5 / P0.7，`T3T4PIN`（0xFEAC bit0）=1 时随定时器一起切到 P0.1 / P0.3。写 `T3T4PIN` 后输出脚即时改道，板级「可编程时钟输出」卡片显示 T0～T4 五行引脚、分频、频率与启停状态。
- GPIO：P0～P7 均可按字节读写，P4～P7 同步到板面右侧 4×8 扩展口排针；端口模式寄存器 `P0M0/P0M1`～`P7M0/P7M1` 进 SFR 表（只保存方向值）。
- 中断与时钟：`IE2`、`IP2`、`AUXINTIF` 等扩展中断寄存器已建；`P_SW2.EAXFR` 作为扩展 XFR 访问门控：xdata 指针访问 0xFC00~0xFFFF 区在 `EAXFR=0` 时走严格拦截路径（不落盘、读回 0），而 `sfrNames` 中的 XFR 别名仍可按名读写（宽松路径，详见第 7 节）。

## 3. 串口与总线

- **UART1**：T1/T2 两种波特率源、`P_SW1` 四组引脚、FE 注入与接收溢出统计。
- **UART2**：8/9 位，T2 波特率源，备用引脚为 **P4.6 / P4.7**（与 STC8A 不同）。
- **UART3 / UART4**：向量 17/18；默认引脚 P0.0/P0.1 与 P0.2/P0.3，可切到 P5.0/P5.1 与 P5.2/P5.3；波特率源可选 T2/T3/T4（`S3CON.S3ST3` 等），发送与接收帧在 VM 中独立计时；板级有「串口 3 / 4 · 扩展 UART」卡片。
- **SPI**：主机/从机，四组引脚（默认 SS=P5.4、MOSI=P1.3、MISO=P1.4、SCLK=P1.5），支持板载 SPI Flash。
- **硬件 I2C**：`I2CCFG` / `I2CMSCR` / `I2CMSST` / `I2CSLCR` / `I2CSLST` / `I2CSLADR` 等，四组引脚由 `P_SW2` bit5:4 选择：00=P1.5/P1.4、01=P2.5/P2.4、10=P7.7/P7.6、11=P3.2/P3.3。板级接 AT24C02。
- **USB 从机（协议层）**：SFR 收录 `USBCON`(0xF4)、`USBADR`(0xFC)、`USBDAT`(0xEC)、`USBCLK`(0xDC，复位 0x20)；SIE 寄存器经 `USBADR`/`USBDAT` 间址访问（`USBADR.7=1` 读、`AUTORD` 自动递增）。`USBCON.ENUSB+PUEN` 接入/断开并置 `RSTIF`，`USBRST` 复位 SIE；`IE2.EUSB`（bit7）可作位别名读写。
  - SIE 间址寄存器：`INDEX`、`FADDR`（bit7 UPDATE 自清）、`POWER`、`INTRIN1/INTROUT1/INTRUSB`（读后自动清零，也兼容写 1 清）、`INTRIN1E/INTROUT1E/INTRUSBE`、`INMAXP/OUTMAXP`、`CSR0/INCSR1`、`INCSR2`、`OUTCSR1`、`OUTCSR2`、`COUNT0/OUTCOUNT1`、`OUTCOUNT2`、`FIFO0~5`（EP5 FIFO 为 `0x25`）；`FRAME` 每 1 ms 递增 1 帧。
  - EP0 控制传输：处理 `OPRDY/SOPRDY/DATEND/IPRDY/STSTL` 等状态位，支持多包 IN 数据（最多 16 包）与无数据状态响应；`SDSTL` 后主机识别 STALL 并结束传输或枚举。
  - 主机枚举（5 步）：接入 1 ms 后依次发起 `GET_DESCRIPTOR(Device)`、`SET_ADDRESS(0x15)`、`GET_DESCRIPTOR(Config · 头 9 B)`、`GET_DESCRIPTOR(Config · 全长)`、`SET_CONFIGURATION(1)`。配置描述符先只请求 9 字节头，校验后按头里的 `wTotalLength` 重新请求完整描述符；单包上限 64 B，超过 64 B 时由 EP0 分包读完（已在 88 B / 10 端点固件上验证 9 + 64 + 24 三笔事务），不完整或头无效会明确报错。解析配置描述符里的 EP1~EP5 所有端点（`inMaxp/outMaxp`、类型、interval），配置阶段逐个核对固件 `INMAXP/OUTMAXP` 与描述符一致，全部一致才标为端点就绪；枚举失败会记录原因。
  - 通用主机控制传输 `usbHostControl(setup, opts)`：枚举完成后可发起任意标准/类/厂商控制请求；`usbControlName` 解码 `GET_DESCRIPTOR`（Device/Config/String/DeviceQualifier）、`GET_STATUS`（设备/接口/端点）、`GET_CONFIGURATION`、`SET_CONFIGURATION`、`SET_ADDRESS`、`SET_INTERFACE`、`GET_INTERFACE`、`SET_FEATURE`、`CLEAR_FEATURE` 以及 `CLASS`/`VENDOR` 请求。支持 IN 数据阶段多包读取（每包 64 B、最多 16 包，DATA1/DATA0 翻转）、OUT 数据阶段（按 `opts.outData` 分包写入 OUT FIFO，等待固件 SOPRDY 清 OPRDY 后发下一包），无数据请求走状态阶段；`opts.timeoutMs`（默认 40 ms）控制响应超时，`opts.retries` 指定超时重试次数，STALL 直接失败不重试。每次结果记录在 `usbInfo().lastCtrl`（`seq/name/setup/dirIn/wLength/status/ok/error/data/outData/outSent/packets/outPackets/retries/startedAt/endedAt`），同时累计 `ctrlSeq/ctrlCount/ctrlRetries/ctrlBusy`。
  - EP1~EP5 收发：卡片选择 EP1~EP5 并输入文字点「发送」→ 主机把最多 8 字节包写入所选端点 OUT FIFO（不足补 0x00），置对应 `INTROUT1` 位；固件读该端点 FIFO 后写入 IN FIFO 并置 `INIPRDY`。IN 取包与 OUT 一样纳入 1 ms 帧节拍调度：批量 IN 共享每帧批量窗口、中断 IN 按 `bInterval` 轮询、同步 IN 按每帧包数预算，窗口外 NAK、同步超预算丢弃；本帧刚就绪的包先在本帧应答以兼容既有回显用例。非 EP0 端点按方向记录 ACK/NAK/STALL 握手计数与最近一次握手结果，HALT 端点双向返回 STALL，`CLEAR_FEATURE` 清除 HALT 时复位翻转位、队列与握手记录；各端点 IN/OUT FIFO 暴露容量、当前水位、历史峰值与满/空/溢出计数。中断向量 24 在 `IE2.EUSB + EA + INTRIN1E/INTROUT1E/INTRUSBE` 条件满足时派发到 `interrupt 24` 服务函数。
  - USB 协议分析仪：卡片内以时间线列出最近 40 条事务（`BUS / SETUP / IN / OUT / STATUS`），每条显示序号、时间、端点、方向、PID（`SETUP / DATA0 / DATA1 / STALL / TIMEOUT`）、长度、状态（`ACK / NAK / STALL / TIMEOUT`）与事务名；点任意行可在下方固定查看详情，`SETUP` 行解码 `bmRequestType / bRequest / wValue / wIndex / wLength` 与原始 8 字节，`IN/OUT` 行显示十六进制与 ASCII 数据；支持「暂停」冻结当前快照（期间新事务不刷新，点「继续」补齐）、「清空」归零并从 #1 重新计数；新增筛选下拉（全部事务 / 仅错误 NAK·STALL·超时 / EP0 控制 / EP1~EP5），筛选后只渲染匹配行并显示 `显示 n / total`，切换筛选会取消手动固定并自动选中最新可见事务，无匹配时显示「没有匹配的事务」；筛选栏还有「最新」按钮（取消手动固定、滚回底部并选中最新一条），未手动选行且未暂停时列表自动跟随底部，手动选行后刷新保留当前滚动位置；详情下方提供「复制详情」（异步剪贴板 + `execCommand` 回退）与「导出 CSV」（导出当前筛选结果，UTF-8 BOM，文件名 `usb-trace-<筛选>.csv`），无可选/可导出事务时按钮置灰。协议分析仪可由 `usbInfo().trace / traceSeq / traceSession` 读取，`usbClearTrace()` 清空。
  - USB 主机控制请求面板：枚举完成后八个快捷按钮可用，分别是 `GET_STATUS`（2 B）、`GET_STATUS(EP)`（端点状态 2 B）、`停止 EP1`（`SET_FEATURE` 端点 HALT）、`解除停止`（`CLEAR_FEATURE` 清除 HALT）、`类 IN`（类接口读 2 B）、`GET_CONFIGURATION`（1 B）、`GET_INTERFACE`（1 B）和 `厂商 OUT→IN`（先 `0x40/0x10` 写 `AB CD`，再 `0xC0/0x11` 读回 2 B）；每个按钮都调用 `usbHostControl`，等待完成后面板显示 ACK/STALL/超时结果与返回数据，同时把 SETUP/IN/OUT/STATUS 记录到协议分析仪。未枚举时按钮置灰并提示先完成枚举；当前固件未实现的请求会以 STALL 返回。
- 自定义 SETUP 编辑器（面板内可展开）：输入 `bmReq`、`bReq`、`wValue`、`wIndex`、`wLen`（十六进制）和 `OUT 数据`（空格分隔的十六进制字节，如 `AB CD`）；`bmReq` bit7 决定 IN/OUT，OUT 且 `wLength>0` 时要求提供 OUT 数据，字段非法或缺少 OUT 数据会在面板内红字提示且不产生事务；`wLength` 上限 1024。发送后走与快捷按钮相同的完成轮询与结果展示。
  - 板级「USB 从机 · 枚举与端点」卡片显示接入/上拉/地址、寄存器摘要、枚举进度（0/5～5/5）与 VID/PID、EP0 与 EP1 摘要、端点列表（`EPn IN/OUT 8 B`）、主机 OUT/IN 计数、端点选择框、EP 日志（`> EPn OUT` / `< EPn IN`，十六进制 + ASCII）、主机控制请求面板、读写/复位计数与上述协议分析仪。

## 4. 模拟与高级外设

- **ADC**：15 路外部 + 1 路内部基准，12 位、15 通道总数；外部通道 0=P1.0、1=P1.1、2=P5.4、3=P1.3、4=P1.4、5=P1.5、6=P1.6、7=P1.7、8～14=P0.0～P0.6，通道 15 为内部 **1.190 V** 基准（Vcc 5.00 V 折算）。默认左对齐（`(ADC_RES<<4)|(ADC_RESL>>4)`），`ADCCFG.SPEED` 分档，`ADCTIM` / `ADCEXCFG` 已收录。
- **模拟比较器 B 版 4P2N**：扩展寄存器 `CMPEXCFG`（0xFEAE，需先 `P_SW2.EAXFR=1`）决定输入源：`CMPPS[1:0]`（bit1:0）=00/01/10/11 依次选 P3.7 / P5.0 / P5.1 / ADC 通道；`CMPNS`（bit2）=0 选 P3.6、=1 选内部 1.190 V 基准；`CHYS[7:6]` 对应 0/10/20/30 mV 迟滞。`CMPEN=CMPCR1.7`、`CMPOE=CMPCR1.1`，输出默认从 P3.4 出，`P_SW2.3=1` 切到 P4.1，`CMPCR2.7` 反相。B 版下不再用 `CMPCR1.PIS/NIS` 选输入；板级比较器卡片新增「正端 / 负端 / 迟滞」一行显示当前输入源，摘要行同时标出 CMP+ 电压、CMP- 电压与输出脚。
- **高级 PWM（PWMA / PWMB）**：
  - 两个独立组，各 4 通道，共 8 路：PWMA 向量 26、PWMB 向量 27；各带 `CCMR1~4`、`CCER1/2`、`PSCRH/L`、`ARRH/L`、`CCRxH/L`、`DTR` 死区、`OEN` 与 `CR1`（CEN / 对齐方式）。
  - 默认引脚：PWM1=P1.0/P1.1（P/N 互补）、PWM2=P5.4/P1.3、PWM3=P1.4/P1.5、PWM4=P1.6/P1.7；PWMB PWM5～PWM8=P2.0～P2.3。`PWMA_PS/PWMB_PS` 切引脚组（0 默认 / 1=P2.0~P2.7 / 2=P6.0~P6.7）。
  - 输出受 `CCER` 通道使能、`CCMR` PWM 模式 1/2、`ENO`、`OEN.MOE` 与 `CR1.CEN` 共同控制；每周期按 CCR/ARR 逐拍更新引脚与占空比。板级「高级 PWM · PWMA / PWMB」卡片显示两组频率、对齐方式、死区与 8 通道 P/N 引脚和占空比条。
- **MDU16 硬件乘除法器**：XFR 地址 `0xFCF0~0xFCF7`（MD3~MD0 为 32 位 A，MD5/MD4 为 16 位 B，ARCON 选模式，OPCON bit0 ENOP 启动、bit2 MDOV 完成、除 0 置 MDOV 错误）；支持右移/左移/规格化、16×16 乘、16÷16 除、32÷16 除。板级「MDU16 乘除法器」卡片显示 A/B、模式、结果与运算次数。
- **看门狗 WDT**、**片内 EEPROM / IAP**（`IAP_TPS`、`iap.mem`、越界与完成标志；`IAP_TPS=0` 时 IAP 触发被拦截并置 `IAP_CONTR.CMD_FAIL=0x10`）：复用「看门狗 · EEPROM · 比较器」卡片。

## 5. 引脚冲突检查

`pinConflicts` 除既有外设外，对 STC8H 已覆盖：

- 高级 PWM 的 P 输出与 N 互补输出（按 `PWMA_PS/PWMB_PS` 的默认 / P2 / P6 三组引脚解析，仅输出使能且 MOE 打开时占用）。
- UART3/UART4 的默认脚 P0.0~P0.3 与切换脚 P5.0~P5.3（`S3CON/S4CON & 0x10`）。
- 硬件 I2C 四组引脚中的当前组（`I2CCFG.7` 使能时）。
- T0~T4 时钟输出（含 T3T4PIN 切换后的 P0.1/P0.3）。
- B 版比较器启用后的 `CMP+` 与 `CMP-` 物理脚（P3.7 / P5.0 / P5.1 / P3.6，ADC 与内部 REF 不占脚）。
- USB 从机接入（`USBCON` 使能）占用 P3.0/P3.1，与 UART1（默认 P3.0/P3.1）及 T2 外部计数输入 P3.1/T2 冲突时给出告警。

## 6. 示例工程与导出

- 示例 1「打开高级 PWM + MDU 示例工程（STC8H）」：PWMA 1 kHz（PWM1/2 带互补 N，占空比 25/50/75/12.5%），PWMB 500 Hz（PWM5~7 输出 25/50/75%），MDU16 计算 100000÷333 = 300 余 100，UART3 以 9600 bps 打印 `STC8H OK`。
- 示例 2「打开比较器 + T3 时钟输出 + USB 示例工程（STC8H）」：`CMPEXCFG=0x04`（P3.7 对内部 1.19 V，0 mV 迟滞），`CMPCR1=0x82` 使能比较器并把 CMPO 从 P3.4 输出；T3 12T 重装 `0xFFF0/0xFFF0`，`T4T3M=0x09` 使能并输出 62.5 kHz 到 P0.5；`USBCLK=0x20`、`USBCON=0x90` 接入主机，`USBADR=0x00`、`USBDAT=0x95` 把设备地址设为 0x15。该示例不打开 USB 中断，因此主机停在 `GET_DESCRIPTOR(Device) 等待 EP0`，用于展示未响应时的提示。
- 示例 3「打开 USB 枚举 + EP1 回显示例工程（STC8H）」：设备描述符 VID 0x1209 / PID 0x0001，配置描述符 32 B 含 EP1 IN(0x81)/OUT(0x01) 各 8 字节中断端点；固件用 `interrupt 24` 响应标准 SETUP 请求，EP1 OUT 收到数据后读 FIFO1 并回写到 IN FIFO1，主函数打开 `IE2 |= 0x80; EA = 1;`。运行后卡片自动显示「已枚举 · 1 个端点就绪」，在输入框输入文字点「发送」即可看到 EP1 OUT/IN 两行日志与回显。第 36 讲讲义直接载入这段示例，并演示分析仪里的 5 步枚举与 9 B/32 B 两段配置描述符读取。
- 示例 4「打开多端点 USB 回显示例工程（STC8H）」：设备描述符 VID 0x1209 / PID 0x0003，配置描述符 60 B 声明 EP1、EP2、EP3 三对 IN/OUT 各 8 字节中断端点；`SET_CONFIGURATION` 循环配置 EP1~EP3 的 INMAXP/OUTMAXP，`interrupt 24` 按 `INTROUT1` 位逐个读对应 FIFO1~3 并回写到同端点 IN FIFO。运行后显示「已枚举 · 3 个端点就绪」，在端点下拉切换 EP1/EP2/EP3 发送文字即可看到对应端点日志；选择未声明的 EP4/EP5 发送会在控制台提示被拒绝。第 37 讲讲义载入这段示例；详见截图 `docs/screenshots/stc8h-usb-multi.png`。
- 示例 5「打开 USB 控制传输示例工程（STC8H）」：设备描述符 VID 0x1209 / PID 0x0005，配置描述符 **88 B**（`wTotalLength=0x0058`，1 接口 10 端点描述符）声明 EP1~EP5 五对 IN/OUT 各 8 字节中断端点；EP0 响应 `GET_STATUS`、`GET_CONFIGURATION`、`GET_INTERFACE`、`SET_INTERFACE`，厂商控制请求 `0x40/0x10` 接收 OUT 数据阶段 2 B 写入 `WrBuf/P1/P2`，`0xC0/0x11` 把最近 2 B 读回；`GET_DESCRIPTOR(Config)` 先返回 9 B 头，再按总长分 64 B + 24 B 两包发送，`interrupt 24` 按 `INTROUT1` 位处理 EP1~EP5 回显。运行后卡片显示「已枚举 · 5 个端点就绪」，协议分析仪能直接看到 9 + 64 + 24 三笔 IN 数据；点主机控制请求面板四个按钮可现场验证标准请求、厂商 OUT 数据阶段与 IN 读回，再向 EP5 发送文字验证 FIFO5=0x25。详见截图 `docs/screenshots/stc8h-usb-ctrl.png`。
- 示例 6「打开 USB 字符串描述符示例工程（STC8H）」：设备描述符 VID 0x1209 / PID 0x0006，53 B 配置描述符声明 EP1 批量 IN/OUT 64 B、EP2 中断 IN/OUT 8 B（bInterval=10）、EP3 同步 IN 16 B；字符串描述符含索引 0 语言 ID 0x0409 与 1~3 制造商/产品名/序列号，未知索引返回 STALL。运行后卡片显示「端点：EP1 IN/OUT 64 B · Bulk · EP2 IN/OUT 8 B · Interval 10/Interrupt · EP3 IN 16 B · Isochronous」与解码后的字符串，面板「字符串描述符」分组可逐个读取；向 EP3 发送或向未声明端点发送会被 STALL 并记入协议分析仪。详见截图 `docs/screenshots/stc8h-usb-str.png`。
- 示例 7「打开 USB 类请求与端点停止示例工程（STC8H）」：46 B 复合配置描述符声明 EP1 批量 IN/OUT 64 B、EP2 中断 IN 8 B（bInterval=1）、EP3 同步 IN 16 B（bInterval=1）；EP0 响应 `GET_STATUS`（设备/接口/端点，端点状态 bit0 反映 HALT）、`SET_FEATURE`/`CLEAR_FEATURE`（端点停止与清除）与类接口 IN（`0xA1/0x01` 返回 2 B 递增计数）。运行后在主机控制面板点 `GET_STATUS(EP)`、`停止 EP1`、`解除停止`、`类 IN` 可现场观察端点停止状态与类请求结果，帧调度/带宽行显示每帧包数、丢弃与 NAK 计数。详见截图 `docs/screenshots/stc8h-usb-class.png`。
- 讲义第 34～37 讲：第 34 讲 `stc8h-pwm-mdu`（PWMA 1 kHz / PWMB 500 Hz / MDU16 100000÷333 / UART3 打印 `STC8H OK`），第 35 讲 `stc8h-cmp-clock-usb`（比较器 B、T3 62.5 kHz 时钟输出、USB 接入与设地址 0x15），第 36 讲 `stc8h-usb-enum-echo`（USB 枚举 + EP1 回显），第 37 讲 `stc8h-usb-multi`（多端点 EP1~EP3 回显），均可一键复制或载入并运行，载入后自动跳到 IDE 并给出判定。
- 导出：C51 工程附带 `STC8H8K64U.H`（标准 SFR、位定义、XFR 的 `XBYTE[...]` 宏与 `REGX52.H` 兼容垫片）；SDCC 工程附带 `stc8h8k64u.h` 与 xdata 绝对地址宏。2.3.40 修正 C51 头 `T3CLKO/T4CLKO` 掩码为 `0x01/0x10`，补 `T3T4SEL`、`ENUSB/USBRST/PUEN`、四个 USB SFR 与 `CMPEXCFG`（SDCC 头同步）；2.3.41 补 `EUSB` 与 USB 协议层 SIE 偏移/CSR0/端点/中断位宏（`USB_CSR0=0x11`、`USB_FIFO0=0x20`、`USB_EP0IF=0x01` 等）；2.3.46 补 `USB_DT_*`、`USB_EP_TYPE_CTRL/ISO/BULK/INT`、`USB_EP_DIR_IN/OUT`、`USB_FIFO5` 宏与配置参考注释；2.3.47 补标准请求码 `USB_REQ_GET_STATUS/CLEAR_FEATURE/SET_FEATURE/GET_DESCRIPTOR/SET_CONFIGURATION/GET_INTERFACE/SET_INTERFACE` 与端点停止特性选择器宏；2.3.48 补 `USB_REQ_SET_ADDRESS/GET_CONFIGURATION`、`USB_FEATURE_DEVICE_REMOTE_WAKEUP/TEST_J/TEST_K` 与 `USB_RECIP_DEVICE/INTERFACE/ENDPOINT` 接收方宏。

## 7. 尚未建模 / 已知边界

- **USB 主机/协议边界**：仍是教学级主机模型，只覆盖单个设备；枚举固定为上述 5 步、地址固定 0x15、配置值 1，挂在 1 ms 帧节拍下运行，不模拟真实总线电气、位填充、NRZI、SOF 中断、多设备热插拔或控制传输之外的批量/同步/中断传输节拍。`usbHostControl` 可发起任意 SETUP 并支持 IN 多包（≤16 包）、OUT 数据阶段（每包 64 B）与无数据状态，但只按 64 B 固定包长与 DATA1/DATA0 翻转，不建模端点 0 的 maxpacket 协商、ZLP 自动策略与最大包长变化；超时以 1 ms 帧粒度近似，重试只重发 SETUP，不模拟错误计数/总线恢复。固件端 EP1~EP5 都有寄存器与 FIFO（含 FIFO5=0x25），示例 4 只声明 EP1~EP3，示例 5 声明全部五对 IN/OUT 并验证了 EP5 收发；未提供独立接口类协议。2.3.47 起字符串描述符按 UTF-16LE 解码（含代理对与多语言 ID 列表，非法长度/类型返回空）；2.3.48 起主机自动读取默认作为独立 API（索引 0→1→2→3），打开「枚举后自动读取字符串」开关后，5 步枚举完成即串联读取，日志如实记录；帧调度/带宽为教学模型（2.3.48 起）：中断端点按 bInterval 轮询、批量端点共享每帧传输窗口、同步端点按每帧包数预算，OUT 与 IN 两侧超额同步包丢弃、调度窗口外 NAK 并分别计数；非 EP0 端点建模了 ACK/NAK/STALL 握手（同步端点无握手）与端点 FIFO 水位线（容量/峰值/溢出/满空标志），但均为教学级语义，不建模真实总线带宽、FIFO 字节级水位时序、重传与流控；SET_FEATURE/CLEAR_FEATURE 已按端点停止建模，演示固件已覆盖 GET_STATUS / SET_FEATURE / CLEAR_FEATURE / 类接口 IN 等，其余未支持请求仍 STALL。USB 协议分析仪保留最近 40 条事务，记录的是主机侧解析后的事务摘要，不含位级波形与时间戳精度断言。
- **EAXFR 语义**：为方便教学，`sfrNames` 中列出的 XFR 别名（如 `CLKDIV`）可直接按名访问；xdata 指针访问 0xFCxx/0xFExx 区已按 `P_SW2.EAXFR` 严格门控（`EAXFR=0` 按越界拦截、不落盘、读回 0），二者宽松度不同，回归用例分别验证两条路径。
- **IAP_TPS**：保存寄存器值并约束 IAP 触发窗口——`IAP_TPS=0` 时触发 IAP 会被拦截（置 `IAP_CONTR.CMD_FAIL=0x10`、写日志、清 `IAP_CMD`，不读写/擦除 EEPROM）；写入合法 `IAP_TPS`（如 24）后正常执行。仍不按 IAP_TPS 精确换算擦写耗时。