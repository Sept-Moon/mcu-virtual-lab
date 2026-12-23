/* 界面多语言（中文 / English）
   设计目标：不改动业务逻辑，只做「界面外壳」翻译。
   - 静态与动态 DOM 文本、title / aria-label / placeholder 通过精确词典 + 少量规则翻译；
   - 切回中文时按记录的原值恢复，不会污染源码、讲义正文与代码区；
   - 语言选择存 localStorage('c51.lang')，刷新后保持。 */
(function () {
  'use strict';
  var KEY = 'c51.lang';
  var lang = 'zh';
  try {
    var qlang = new URLSearchParams(location.search).get('lang');
    if (qlang === 'en' || qlang === 'zh') lang = qlang;
    else lang = localStorage.getItem(KEY) === 'en' ? 'en' : 'zh';
  } catch (e) {}

  /* 精确词典：中文（去掉首尾空白后）→ English */
  var EN = {
    /* 顶部栏 / 全局 */
    '分享': 'Share',
    '复制带工程的分享链接': 'Copy share link with project',
    '快捷键': 'Shortcuts',
    '快捷键一览': 'Keyboard shortcuts',
    '查看快捷键': 'View keyboard shortcuts',
    '切换浅色 / 深色主题': 'Toggle light / dark theme',
    '切换浅色或深色主题': 'Toggle light or dark theme',
    '切到浅色主题': 'Switch to light theme',
    '已停止': 'Stopped',
    '运行中': 'Running',
    '已暂停': 'Paused',
    '已就绪': 'Ready',
    '就绪': 'Ready',
    '未运行': 'Not running',
    '未连接': 'Not connected',
    '待命': 'Idle',
    '未启用': 'Disabled',
    '空': 'Empty',
    '未按下': 'Released',
    '未发': 'Not sent',
    '检查中…': 'Checking…',
    '正在连接更新服务器…': 'Connecting to update server…',
    '最新版本': 'Up to date',
    '当前版本': 'Current version',
    '检查更新': 'Check for updates',
    '重新检查': 'Check again',
    '去下载': 'Download',
    '新版本已准备好，刷新后启用。': 'A new version is ready. Refresh to apply.',
    '刷新': 'Refresh',
    '稍后再说': 'Later',
    '关闭': 'Close',
    '确定': 'OK',
    '取消': 'Cancel',
    '实验台': 'Workbench',
    '桌面版': 'Desktop',
    '菜单': 'Menu',
    '打开应用菜单': 'Open app menu',
    '应用菜单': 'App menu',
    '最小化': 'Minimize',
    '最大化': 'Maximize',
    '跳到主工作区': 'Skip to workspace',

    /* 导航与工具栏 */
    '页面导航': 'Page navigation',
    'IDE 下面的页面': 'Pages under IDE',
    '开发板下面的页面': 'Pages under Board',
    '讲义': 'Lessons',
    '开发板': 'Board',
    '时序图': 'Timing',
    '电路实验台': 'Circuit Lab',
    '运行': 'Run',
    '继续': 'Resume',
    '更新代码': 'Update',
    '更新代码：保存当前代码并重新编译；开发板回到初始状态': 'Update: save and rebuild, then reset the board',
    '暂停': 'Pause',
    '进入': 'Step In',
    '越过': 'Step Over',
    '跳出': 'Step Out',
    '复位': 'Reset',
    '速度': 'Speed',
    '运行速度': 'Run speed',
    '芯片': 'Chip',
    '选择芯片': 'Choose chip',
    '切换芯片': 'Switch chip',
    '当前工程绑定的芯片；切换会新建工程，不会原地改旧工程': 'Chip bound to this project. Switching creates a new project instead of modifying the old one.',
    '当前工程芯片：STC89C52RC': 'Current chip: STC89C52RC',
    '当前工程芯片：STC89C52RC；切换会新建工程，不会原地改旧工程': 'Current chip: STC89C52RC. Switching creates a new project instead of modifying the old one.',
    '运行控制：暂停 / 单步进入 / 越过 / 跳出 / 复位': 'Run controls: Pause / Step In / Step Over / Step Out / Reset',
    '单步进入': 'Step In',
    '单步越过': 'Step Over',
    '单步跳出': 'Step Out',
    '单步进入（F11）：进到函数里面': 'Step In (F11): go inside function calls',
    '单步越过（F10）：整段跳过函数调用': 'Step Over (F10): skip over function calls',
    '单步跳出（Shift+F11）：跑完当前函数': 'Step Out (Shift+F11): finish the current function',
    '继续运行': 'Resume',

    /* 工程侧栏 / 编辑器 */
    '显示 / 隐藏工程树': 'Show / hide project tree',
    '显示或隐藏工程树': 'Show or hide project tree',
    '打开的文件': 'Open files',
    '当前打开的工程': 'Current project actions',
    '当前工程的操作': 'Current project actions',
    '整理': 'Format',
    '缩进改 4 空格、清行尾空白': 'Re-indent with 4 spaces and trim trailing whitespace',
    '专注代码：收起右侧开发板，给编辑器更多宽度': 'Focus mode: hide the board panel to give the editor more width',
    '切换专注代码模式': 'Toggle focus mode',
    '查找': 'Find',
    '查找 / 替换': 'Find / Replace',
    '替换': 'Replace',
    '全部': 'All',
    '替换为': 'Replace with',
    '上一个（Shift + Enter）': 'Previous (Shift + Enter)',
    '下一个（Enter）': 'Next (Enter)',
    '替换当前匹配': 'Replace current match',
    '替换全部': 'Replace all',
    '关闭（Esc）': 'Close (Esc)',
    '工程': 'Project',
    '大纲': 'Outline',
    '还没连接电脑上的文件夹': 'Not connected to a folder on your computer',
    '重新读取磁盘上的目录': 'Reload folder from disk',
    '打开文件夹': 'Open Folder',
    '选择电脑上的文件夹，直接读写里面的真实文件': 'Choose a folder on your computer to read and write real files directly',
    '＋文件': '+File',
    '＋文件夹': '+Folder',
    '＋分组': '+Group',
    '导入': 'Import',
    '保存': 'Save',
    '保存工程': 'Save Project',
    '打开工程': 'Open Project',
    '导出': 'Export',
    '报告': 'Report',
    '新建 .c / .h / .txt 文件': 'New .c / .h / .txt file',
    '新建分组（Source Group）': 'New group (Source Group)',
    '新建文件夹（可以写 a/b 这样的多级路径）': 'New folder (nested path like a/b allowed)',
    '从电脑选择 .c / .h 文件，也可以直接把文件拖进来': 'Pick .c / .h files from your computer, or drop them here',
    '把所有改动写回磁盘（Ctrl + S）': 'Write all changes to disk (Ctrl + S)',
    '把整个工程（文件、分组、标签）保存成一个 .json 文件': 'Save the whole project (files, groups, tabs) as a .json file',
    '打开工程：选一次工程根目录，自动查找 project.uvproj / .uvprojx 或 .c51proj.json': 'Open project: pick a root folder; finds project.uvproj / .uvprojx or .c51proj.json',
    '导出源码 ZIP；C51（.uvproj）/ SDCC 工程在来源菜单或「菜单 → 文件」里导出': 'Export source ZIP; C51 (.uvproj) / SDCC projects via the source menu or Menu → File',
    '导出实验报告：代码 + 诊断 + 运行状态（Markdown）': 'Export lab report: code + diagnostics + run state (Markdown)',
    '导出实验报告': 'Export lab report',
    '生成报告': 'Generate report',
    '工程列表': 'Project list',
    '新建文件': 'New file',
    '新建空白工程': 'New blank project',
    '当前工程': 'Current project',
    '空白工程': 'Blank project',
    '空白工程。先写 main.c，再按 F5 运行。': 'Blank project. Write main.c, then press F5 to run.',
    'C 源文件（.c）': 'C source (.c)',
    '头文件（.h）': 'Header (.h)',
    '文本文件（.txt）': 'Text file (.txt)',
    '类型': 'Type',
    '名称': 'Name',
    '创建': 'Create',
    '在分组中新建文件': 'Create file in group',
    '复制并新建': 'Duplicate & create',
    '复制源码并新建': 'Duplicate source & create',
    '未命名工程': 'Untitled Project',
    'Project: 未命名工程': 'Project: Untitled Project',
    'C51 代码编辑器': 'C51 code editor',
    '代码补全': 'Code completion',
    '代码输入辅助键': 'Code input helper keys',
    '光标左移': 'Move cursor left',
    '光标右移': 'Move cursor right',
    '光标上移': 'Move cursor up',
    '光标下移': 'Move cursor down',
    '撤销': 'Undo',
    '重做': 'Redo',
    '收起软键盘': 'Hide helper keys',
    '收起': 'Collapse',
    '展开': 'Expand',
    '当前文件编码': 'Current file encoding',
    '当前文件编码：UTF-8（切换后按新编码保存）': 'Current file encoding: UTF-8 (saved with the new encoding after switching)',
    '按所选编码重新读取原文件': 'Reload the original file using the selected encoding',
    '按状态栏所选编码重新读取原文件（未保存的改动会丢）': 'Reload the original file using the encoding selected in the status bar (unsaved changes will be lost)',
    '预览': 'Preview',
    '导出 PNG': 'Export PNG',
    '导出 CSV': 'Export CSV',
    '适应': 'Fit',
    '静音': 'Mute',
    '音量+': 'Volume+',
    '清空': 'Clear',
    '清除': 'Clear',
    '复制代码': 'Copy code',
    '清空输出': 'Clear output',

    /* 底部输出区 */
    '编译输出': 'Build Output',
    '调试': 'Debug',
    '串口': 'Serial',
    '编译': 'Build',
    '展开或收起输出区（拖动上沿可调高度）': 'Expand or collapse output area (drag the top edge to resize)',
    '展开输出区，看完整编译日志': 'Expand output area to see the full build log',
    '拖动调整输出区高度': 'Drag to resize output area',
    '拖动调整输出区高度，双击恢复默认': 'Drag to resize output area; double-click to reset',
    '还没运行。按 F5 运行，或点工具栏的播放键。': 'Not running yet. Press F5 or click Play in the toolbar.',
    '调用栈': 'Call stack',
    '断点': 'Breakpoints',
    '点行号设断点 · Shift+点设条件 / 日志': 'Click a line number to set a breakpoint · Shift+click for conditional / log breakpoints',
    '点「运行」后显示局部变量和全局变量；也可以在下面输入变量名加入监视': 'Run the program to see locals and globals, or add a variable name below to watch it',
    '变量监视': 'Watch',
    '输入变量名，回车加入监视': 'Type a variable name and press Enter to watch',
    '添加监视变量': 'Add watch variable',
    '把输入的变量加入监视列表': 'Add the entered variable to the watch list',
    '端口监视': 'Port Monitor',
    '串口输出': 'Serial output',
    '发送': 'Send',
    '输入文本发到板子（写进 SBUF、置 RI）': 'Type text to send to the board (writes SBUF, sets RI)',
    '主机发一字节（从机模式）': 'Host sends one byte (slave mode)',
    '发到 RxD2（写 S2BUF、置 S2RI）': 'Send to RxD2 (writes S2BUF, sets S2RI)',
    '从机收 —': 'Slave RX —',
    '全程': 'Full run',
    '总览': 'Overview',

    /* 开发板页 */
    '开发板视图': 'Board view',
    '虚拟开发板': 'Virtual Board',
    '功能板': 'Functional Board',
    '引脚板': 'Pinout',
    '全屏看板': 'Fullscreen',
    '放大看板': 'Enlarge Board',
    '切到功能板': 'Switch to functional board',
    '悬停元件看引脚说明': 'Hover a component to see pin details',
    '点引脚看配置与电平。': 'Hover or click pins to see configuration and levels.',
    '串口发送': 'Serial TX',
    'I2C 读写 24C02': 'I2C + 24C02',
    'USART2/3 双串口': 'USART2/3',
    'TIM3/4 PWM': 'TIM3/4 PWM',
    'USART1 RX 回显': 'USART1 RX Echo',
    '数码管 + 蜂鸣': '7-seg + Buzzer',
    '8×8 点阵': '8×8 Matrix',
    'RTC 时钟': 'RTC Clock',
    'DHT11 温湿度': 'DHT11 Temp/Humidity',
    '板载传感器 · 温湿度': 'On-board Sensors · Temp/Humidity',
    '读取中': 'Reading',
    'DS18B20 · 1-Wire 温度（PC14）': 'DS18B20 · 1-Wire Temp (PC14)',
    'DHT11 · 单总线温湿度（PC15）': 'DHT11 · 1-Wire Temp/Humidity (PC15)',
    '环境温度': 'Ambient temp',
    '环境湿度': 'Ambient humidity',
    '两个传感器共用环境温度；拖动滑杆改变温湿度后运行对应示例即可读取新的温度/湿度数据。引脚详情标 PC14=DS18B20_DQ、PC15=DHT11_DATA。': 'Both sensors share the ambient temperature; drag the sliders and run the matching example to read the new values. Pin details show PC14=DS18B20_DQ and PC15=DHT11_DATA.',
    '板载显示 · 蜂鸣器': 'On-board Display · Buzzer',
    '8 位七段数码管': '8-digit 7-seg display',
    '8×8 点阵屏': '8×8 LED matrix',
    '点阵': 'Matrix',
    '74HC595 段/行数据 · 74HC138 位/行选 · PB12–14 / PA8·11·12': '74HC595 seg/row data · 74HC138 digit/row select · PB12–14 / PA8·11·12',
    '无源蜂鸣器': 'Passive buzzer',
    'PB15 翻转驱动 · 最近边沿估算频率': 'Driven by PB15 toggling · frequency from recent edges',
    '未点亮': 'Off',
    '显示中': 'Showing',
    '停止': 'Stopped',
    '数码管': '7-seg',
    '板载 RTC · 0x68': 'On-board RTC · 0x68',
    '同步本机时间': 'Sync local time',
    '走时中': 'Running',
    '已停振': 'Halted',
    '读 / 写': 'Read / Write',
    'BCD 秒/分/时 · 日/月/年': 'BCD sec/min/hr · date/month/year',
    'RTC 由纽扣电池供电，MCU 复位后继续走时；秒/分/时/日/月/年为 BCD 寄存器，可点「同步本机时间」校时。': 'The RTC is coin-cell backed and keeps running across MCU reset; seconds/minutes/hours/date/month/year are BCD registers. Click "Sync local time" to set it.',
    '未使能': 'Disabled',
    '引脚': 'Pins',
    '速率': 'Speed',
    '总线': 'Bus',
    '写 / 读 / NACK': 'Write / Read / NACK',
    '最近访问：—': 'Last access: —',
    '地址': 'Addr',
    '值': 'Value',
    '写入': 'Write',
    '串口 USART1 / 2 / 3': 'Serial USART1 / 2 / 3',
    '仅发送': 'TX only',
    '每路独立计数；只建模发送（TX），输出按 [USARTn] 分端口显示。': 'Each port counts separately; TX only, output is prefixed with [USARTn].',
    'RX 注入': 'RX Inject',
    '向 USART1 RX 注入文本': 'Text to inject into USART1 RX',
    '注入': 'Inject',
    '三路串口支持发送与接收；TX / RX 分开计数，RX 可注入字节，日志按端口前缀显示。': 'All three USARTs support TX and RX; TX/RX counted separately, RX accepts injected bytes, log prefixed per port.',
    '定时器 TIM2 / 3 / 4': 'Timers TIM2 / 3 / 4',
    'TIM1 互补 PWM': 'TIM1 Complementary PWM',
    'IWDG 看门狗': 'IWDG Watchdog',
    '内部 RTC 闹钟': 'Internal RTC Alarm',
    'Flash 数据页': 'Flash Data Page',
    'TIM1 · 互补 PWM / 死区 / 刹车': 'TIM1 · Complementary PWM / Dead-time / Break',
    '刹车': 'Break',
    '释放刹车': 'Release Break',
    '主输出 MOE': 'Main output MOE',
    '重映射': 'Remap',
    '刹车输入 BKIN': 'Break input BKIN',
    '关断': 'Off',
    '使能': 'On',
    '释放': 'Released',
    '有效': 'Active',
    '无': 'None',
    '无 · 默认引脚': 'None · default pins',
    '部分重映射': 'Partial remap',
    '完全（不支持）': 'Full (unsupported)',
    '主': 'Main',
    '互补': 'Comp',
    '部分重映射：主输出 CH1~3 → PA8~PA10，互补 CH1N~3N → PA7 / PB0 / PB1，BKIN = PA6（低有效）。占空比、死区与 MOE 实时反映寄存器状态；点「刹车」拉低 BKIN，AOE 在下一个更新事件自动恢复输出。': 'Partial remap: main outputs CH1~3 → PA8~PA10, complementary CH1N~3N → PA7 / PB0 / PB1, BKIN = PA6 (active low). Duty, dead-time and MOE reflect live registers; click "Break" to pull BKIN low, and AOE restores outputs on the next update event.',
    '系统外设 · IWDG / 内部 RTC / 内部 Flash': 'System Peripherals · IWDG / Internal RTC / Internal Flash',
    'IWDG 独立看门狗': 'IWDG Watchdog',
    '超时': 'Timeout',
    '剩余': 'Remaining',
    '喂狗 / 复位': 'Reloads / Resets',
    '最近复位': 'Last reset',
    '上电': 'Power-on',
    '喂狗': 'Reload',
    'LSI 40 kHz；IWDG 示例按住 PA0 停止喂狗，约 150 ms 后复位。': 'LSI 40 kHz; in the IWDG example hold PA0 to stop reloading and reset after about 150 ms.',
    '内部 RTC · 秒/闹钟': 'Internal RTC · Seconds / Alarm',
    '未选时钟': 'No clock',
    '时钟': 'Clock',
    '秒计数': 'Seconds cnt',
    '闹钟值': 'Alarm',
    '已走 / 命中': 'Elapsed / Hits',
    'BDCR 选 LSE / LSI / HSE÷128；CRL.CNF=1 写预分频、计数与闹钟。': 'BDCR selects LSE / LSI / HSE÷128; set CRL.CNF=1 to write prescaler, counter and alarm.',
    '内部 Flash 数据页': 'Internal Flash Data Page',
    '上电计数 / 魔数': 'Boot count / Magic',
    '编程 / 擦除': 'Programs / Erases',
    '首字（hex）': 'First word (hex)',
    '已锁定': 'Locked',
    '已解锁': 'Unlocked',
    '末页 1 KB 保留作掉电保存区；复位或重新装载示例后内容保留。': 'The last 1 KB page is reserved for power-loss storage; contents survive reset or demo reload.',
    '频率': 'Freq',
    '更新': 'Updates',
    '模式': 'Mode',
    '内部时钟': 'Internal clock',
    '编码器 1': 'Encoder 1',
    '编码器 2': 'Encoder 2',
    '编码器 3': 'Encoder 3',
    '门控': 'Gated',
    '触发': 'Trigger',
    '外部时钟 1': 'Ext clock 1',
    '外部时钟 2': 'Ext clock 2',
    '向上': 'Up',
    '向下': 'Down',
    '不支持': 'Unsupported',
    '空闲': 'Idle',
    '板载器件': 'On-board Devices',
    '时钟与采集': 'Clock & Sensing',
    '执行与存储': 'Actuators & Storage',
    'DS1302 时钟': 'DS1302 RTC',
    '备用电池': 'Backup battery',
    '写入电脑时间': 'Set to PC time',
    'XPT2046 模数': 'XPT2046 ADC',
    '电位器': 'Potentiometer',
    '热敏': 'Thermistor',
    '光敏': 'Photoresistor',
    '温度': 'Temperature',
    'DS18B20 温度': 'DS18B20 Temperature',
    '支持负温': 'Supports negative temperatures',
    '风扇 / 直流电机': 'Fan / DC Motor',
    '停': 'Stop',
    '不接': 'Not connected',
    'PWM 调速 · IN1/IN2 定方向 · ENA 不接时按两线电机驱动': 'PWM speed · IN1/IN2 direction · ENA unconnected = 2-wire drive',
    'AT24C02 掉电保存': 'AT24C02 EEPROM',
    '默认工程': 'Default project',
    '开发板页：按 K1~K4 独立按键': 'Board page: press K1–K4 standalone keys',
    '开发板页：4×4 矩阵键盘（QWER / ASDF / ZXCV / 1234）': 'Board page: 4×4 matrix keypad (QWER / ASDF / ZXCV / 1234)',
    '关闭查找栏 / 退出全屏看板': 'Close find bar / exit fullscreen board',
    '板载按键': 'On-board keys',
    '按住把故障源拉到有效电平，松开恢复': 'Hold to drive the fault input active; release to restore',
    '按住注入故障': 'Hold to inject fault',
    '注入低电压': 'Inject low voltage',
    '按住': 'Hold',
    '声音：关': 'Sound: Off',
    '声音：开': 'Sound: On',
    '抖动：关': 'Debounce: Off',
    '抖动：开': 'Debounce: On',
    '模拟真实按键 5~20 ms 的接触抖动，用来验证消抖代码': 'Simulate 5–20 ms contact bounce to test debouncing code',
    '无线：关': 'Wireless: Off',
    '无线：开': 'Wireless: On',
    '启用 NRF24L01：P1.0 CE、P1.1 CSN、P1.2 SCK、P1.3 MOSI、P1.4 MISO；虚拟对端同信道回环': 'Enable NRF24L01: P1.0 CE, P1.1 CSN, P1.2 SCK, P1.3 MOSI, P1.4 MISO; virtual peer loops back on the same channel',
    '在 LCD1602 和 LCD12864（ST7920，字符 + GDRAM 图形）之间切换；两块屏共用 P0 与 P2.5~P2.7': 'Switch between LCD1602 and LCD12864 (ST7920, text + GDRAM graphics); both share P0 and P2.5–P2.7',
    '屏：1602': 'LCD: 1602',
    '屏：12864': 'LCD: 12864',
    '12864·G': '12864·G',
    '12864': '12864',
    '1602': '1602',
    '下拉查看引脚状态': 'Open to view pin states',
    '退出全屏': 'Exit fullscreen',
    '退出全屏（Esc）': 'Exit fullscreen (Esc)',
    '适应窗口': 'Fit to window',

    /* 引脚板 / 硬件小工具里能共用的部分 */
    '虚拟实验台': 'Virtual Lab',
    '电路实验台工具': 'Circuit lab tools',
    '面包板': 'Breadboard',
    '画板模拟': 'Drawing simulation',
    '点灯': 'LED Blink',
    '熄灭': 'Off',
    '示例固件': 'Example firmware',
    '外部固件': 'External firmware',
    '芯片型号': 'Chip model',
    '载入 hex 或 bin 固件到 Flash 并运行': 'Load hex or bin firmware into Flash and run',
    '这块板只跑虚拟核：示例是手写机器码，也可以载入真实编译产物；不改当前工程，也不参与 c51 编译。': 'This board runs only the virtual core: examples are hand-written machine code, and real compiled binaries can be loaded. It does not modify the current project or take part in C51 builds.',
    '主控芯片': 'MCU',
    '晶振 12 兆': '12 MHz',
    '8 位数码管 · P0 段选': '8-digit 7-seg · P0',
    '8×8 点阵 · 595 驱动': '8×8 matrix · 595',
    '4×4 键盘': '4×4 Keypad',
    '独立按键 · 低有效': 'Keys · active low',
    '液晶接口': 'LCD',
    '无线模块接口': 'Wireless socket',
    'USB 供电口': 'USB power',
    'USB 转串口': 'USB-UART',
    '电源开关': 'Power switch',
    '排阻': 'Resistor array',
    '位选译码': 'Digit select decoder',
    '段驱动': 'Segment driver',
    '按键': 'Keys',
    '电源': 'Power',
    '电容': 'Capacitor',
    '红外接收': 'IR receiver',
    '蜂鸣器提示音': 'Buzzer tone',
    'P0~P3 排针': 'P0–P3 pins',
    '扩展口 P4～P7': 'Extension P4–P7',
    '扩展模块': 'Extension',
    '扩展口': 'EXT',
    'P4～P7 与板面右侧扩展口排针同步，悬停或点击引脚可看电平': 'P4–P7 stay in sync with the right-edge extension header; hover or click a pin to read its level',
    '存储器与容量': 'Memory & Capacity',
    'Flash': 'Flash',
    'IRAM': 'IRAM',
    'SRAM': 'SRAM',
    'XRAM': 'XRAM',
    '静态变量': 'Static vars',
    '栈峰值': 'Peak stack',
    'XRAM 已用': 'XRAM used',
    '最高地址': 'Top address',
    'XRAM 越界访问会被拦截并提示；Flash 显示标称容量。': 'Out-of-range XRAM accesses are blocked and reported; Flash shows nominal capacity.',

    /* 讲义页外壳（正文与例程保持中文） */
    '讲义目录': 'Lesson Index',
    '搜索讲义或章节': 'Search lessons or chapters',
    '清除搜索': 'Clear search',
    '没有匹配的讲义。': 'No matching lessons.',
    '本节要点': 'Key Points',
    '要点': 'Key Points',
    '配套例程': 'Example Program',
    '载入并运行': 'Load & Run',
    '确认载入': 'Confirm & Load',
    '讲义只覆盖 8051 系列；STM32 的要点见「开发板」页的板上提示。': 'Lessons cover the 8051 family only. For STM32, see the tips on the Board page.',
    '本节要点（英文界面下讲义正文仍为中文）': 'Key Points (lesson text remains in Chinese in English UI)',

    /* 快捷键弹窗 */
    '运行 / 暂停（Ctrl + Enter 同效）': 'Run / Pause (Ctrl + Enter also works)',
    '在当前行切换断点': 'Toggle breakpoint on current line',
    '跳转到定义（Ctrl + 点击等效）': 'Go to definition (same as Ctrl+click)',
    '撤销 / 重做': 'Undo / Redo',
    '整行注释切换': 'Toggle line comment',
    '缩进 / 反缩进（可多行）': 'Indent / Outdent (multi-line)',
    '写回磁盘（仅在打开文件夹时）': 'Write to disk (only when a folder is open)',
    '跳到「开发板」页，板子更大': 'Go to the Board page for a larger view',
    '板子再铺满整个窗口': 'Fill the window with the board',
    '把整次运行的引脚波形画成一张可缩放的总览图': 'Draw the whole run as a zoomable overview',
    '把本次运行的全部电平变化存成表格': 'Save all logic transitions from this run as a table',
    '把当前波形存成图片': 'Save the current waveform as an image',
    '单击放 A 光标，再点放 B 量时间差；双击清除': 'Click to place cursor A, click again for B to measure the interval; double-click to clear',
    '点击图表放光标': 'Click the chart to place a cursor',
    '时间窗口': 'Time window',
    '横向缩放': 'Horizontal zoom',
    '波形源通道': 'Waveform source channel',
    '波形源频率': 'Waveform source frequency',
    '波形源': 'Waveform source',
    '还没有波形': 'No waveform yet',
    '通道': 'Channel',
    '全部四组': 'All four groups',
    '三相 120° 互补': 'Three-phase 120° complementary',
    '互补通道组': 'Complementary channel group',
    '应用互补': 'Apply complementary',
    '占空比': 'Duty',
    '占空 —': 'Duty —',
    '周期': 'Period',
    '周期 —': 'Period —',
    '死区': 'Dead time',
    '低通平均': 'Low-pass average',
    '轮询 / 定时器': 'Polling / Timer',
    '增强型 PWM · 8 通道': 'Enhanced PWM · 8 channels',
    '参数计算器': 'Parameter calculator',
    '选一组通道，按当前 PWM 时钟算双沿死区': 'Pick a channel group and compute dual-edge dead time from the PWM clock',
    '每个周期在 T1 翻低、T2 翻高；右侧数字是中断 22 里该通道的触发次数': 'Each period drives T1 low and T2 high; the number on the right is the trigger count in interrupt 22',
    '可编程时钟输出': 'Programmable clock output',
    '定时器 T2 · 外部计数': 'Timer T2 · External counter',
    '计数': 'Count',
    '溢出': 'Overflow',
    '边沿': 'Edges',
    '重装': 'Reload',
    '单步脉冲': 'Single pulse',
    '往 P3.1/T2 注入连续下降沿': 'Inject continuous falling edges on P3.1/T2',
    '脉冲源频率': 'Pulse source frequency',
    'T2_CT=0：定时模式；T2_CT=1 且 T2R=1 时对 P3.1 下降沿计数': 'T2_CT=0: timer mode; T2_CT=1 with T2R=1 counts falling edges on P3.1',
    '看门狗': 'Watchdog',
    '看门狗 · EEPROM · 比较器': 'Watchdog · EEPROM · Comparator',
    'STC15 / STC12 片内': 'STC15 / STC12 on-chip',
    'STC8H 片内': 'STC8H on-chip',
    'STC8 片内': 'STC8 on-chip',
    '串口 3 / 4 · 扩展 UART': 'UART3 / 4 · Extended UART',
    'S3CON/S4CON 控制方式与波特率；发送与接收帧在 VM 中独立计时': 'S3CON/S4CON set mode and baud rate; TX and RX frames are timed independently in the VM',
    'MDU16 乘除法器': 'MDU16 Multiply/Divide Unit',
    '被除数 A': 'Dividend A',
    '除数 B': 'Divisor B',
    '结果': 'Result',
    '运算次数': 'Operations',
    'ARCON / OPCON 控制': 'Controlled by ARCON / OPCON',
    '32 位乘 16 位、32÷16 与 16÷16；结果回写 MD0~MD5，结束时置 OPCON.DONE': '32×16 multiply, 32÷16 and 16÷16 divide; results are written back to MD0–MD5 with OPCON.DONE set on completion',
    '高级 PWM · PWMA / PWMB': 'Advanced PWM · PWMA / PWMB',
    '主输出': 'Main output',
    '写 0 次': '0 writes',
    'PWMA · 4 通道（带互补 N）': 'PWMA · 4 channels (with complementary N)',
    'PWMB · 4 通道': 'PWMB · 4 channels',
    'P 为主通道、N 为互补通道；占空比按 CCR/ARR 换算，PWM 模式 1/2 才输出': 'P is the main channel and N the complementary output; duty is CCR/ARR, active only in PWM mode 1/2',
    '未选择': 'None', '右移': 'Shift right', '左移': 'Shift left', '规格化': 'Normalize',
    '16×16 乘': '16×16 multiply', '16÷16 除': '16÷16 divide', '32÷16 除': '32÷16 divide',
    '除数为 0': 'Divide by zero', '边沿对齐': 'Edge aligned', '中心对齐': 'Center aligned',
    '已发': 'Sent', '收发中': 'TX/RX',
    '片内 ADC': 'On-chip ADC',
    '比较器': 'Comparator',
    '正端': 'CMP+', '负端': 'CMP−', '迟滞': 'Hysteresis',
    '上拉': 'Pull-up',
    'USB 从机 · 基础寄存器': 'USB device · Basic registers',
    'main.c 还是空的': 'main.c is empty',
    '写代码按「运行」，或打开示例工程': 'Write code and press Run, or open an example',
    'USB 从机 · 枚举与端点': 'USB device · Enumeration & endpoints',
    '主机发 EP1 OUT（最多 8 字节）': 'Host EP1 OUT (up to 8 bytes)',
    '主机发所选端点 OUT（最多 8 字节）': 'Host OUT to selected endpoint (up to 8 bytes)',
    '文字发 OUT（≤8B）': 'Text to OUT (≤8B)',
    '主机发送端点': 'Host endpoint',
    'EP1 日志：等待主机接入': 'EP1 log: waiting for host',
    'EP 日志：等待主机接入': 'EP log: waiting for host',
    'EP 日志：等待主机发送': 'EP log: waiting for host data',
    'EP 日志：枚举完成后可发送': 'EP log: send after enumeration',
    'EP 日志：等待运行': 'EP log: waiting to run',
    '端点：未配置': 'Endpoints: not configured',
    '协议分析仪': 'Protocol analyzer',
    '已枚举': 'Enumerated',
    '已使能': 'Enabled',
    '已接入': 'Attached',
    '开': 'On',
    '关': 'Off',
    '枚举': 'Enumeration',
    '等待上拉': 'Waiting for pull-up',
    '主机控制请求': 'Host control requests',
    '等待枚举': 'Waiting for enumeration',
    '未接入': 'Not attached',
    '传输中': 'Transferring',
    '厂商 OUT→IN': 'Vendor OUT→IN',
    '0x40/0x10 写 AB CD，再 0xC0/0x11 读回 2 B': '0x40/0x10 writes AB CD, then 0xC0/0x11 reads back 2 B',
    '枚举完成后可发起控制请求，结果同步到协议分析仪。': 'Control requests unlock after enumeration; results appear in the analyzer.',
    '等待运行 USB 示例': 'Run a USB example first',
    '等待 USB 接入主机': 'Waiting for USB attach',
    '枚举完成后可发起控制请求': 'Available after enumeration',
    '点击按钮发起标准/厂商控制请求；当前固件未实现的请求会返回 STALL': 'Click to send standard/vendor control requests; unsupported ones return STALL',
    '正在执行控制传输…': 'Control transfer in progress…',
    '控制传输无结果': 'No control result',
    '自定义 SETUP': 'Custom SETUP',
    'OUT 数据 hex（如 AB CD）': 'OUT data hex (e.g. AB CD)',
    '数字按十六进制填写；bmReq 最高位 1=IN、0=OUT，OUT 数据按字节空格分隔。': 'Enter hexadecimal values; bmReq bit 7 = 1 for IN / 0 for OUT; separate OUT bytes with spaces.',
    'bmRequestType（十六进制）': 'bmRequestType (hex)',
    'bRequest（十六进制）': 'bRequest (hex)',
    'wValue（十六进制）': 'wValue (hex)',
    'wIndex（十六进制）': 'wIndex (hex)',
    'wLength（十六进制）': 'wLength (hex)',
    'OUT 数据（十六进制）': 'OUT data (hex)',
    '筛选': 'Filter',
    '全部事务': 'All transactions',
    '仅错误（NAK/STALL/超时）': 'Errors only (NAK/STALL/timeout)',
    'EP0 / 控制': 'EP0 / Control',
    '显示全部': 'Showing all',
    '没有匹配的事务': 'No matching transactions',
    '最新': 'Latest',
    '复制详情': 'Copy detail',
    '复制结果': 'Copy result',
    '已复制结果': 'Result copied',
    '没有可复制的结果': 'Nothing to copy',
    '常用预设': 'Presets',
    '最近使用': 'Recent',
    '厂商 IN': 'Vendor IN',
    '厂商 OUT': 'Vendor OUT',
    '没有可复制的事务': 'Nothing to copy',
    '复制失败，请手动选择文本': 'Copy failed; select the text manually',
    '当前筛选没有可导出的事务': 'No transactions to export in this filter',
    '已导出': 'Exported',
    '自定义 SETUP：bmReq 需填 1~2 位十六进制': 'Custom SETUP: bmReq must be 1–2 hex digits',
    '自定义 SETUP：bReq 需填 1~2 位十六进制': 'Custom SETUP: bReq must be 1–2 hex digits',
    '自定义 SETUP：wValue 需填 1~4 位十六进制': 'Custom SETUP: wValue must be 1–4 hex digits',
    '自定义 SETUP：wIndex 需填 1~4 位十六进制': 'Custom SETUP: wIndex must be 1–4 hex digits',
    '自定义 SETUP：wLen 需填 1~4 位十六进制': 'Custom SETUP: wLen must be 1–4 hex digits',
    '自定义 SETUP：wLength 上限 1024': 'Custom SETUP: wLength limit is 1024',
    '自定义 SETUP：OUT 数据需为偶数位十六进制（如 AB CD）': 'Custom SETUP: OUT data must be an even number of hex digits (e.g. AB CD)',
    '自定义控制传输 · 无结果': 'Custom control transfer · no result',
    '0 条事务': '0 transactions',
    '等待 USB 事务…': 'Waiting for USB transactions…',
    'USB 协议分析时间线': 'USB protocol analyzer timeline',
    '打开 USB 枚举 + EP1 回显示例工程（STC8H）': 'Open USB enumeration + EP1 echo example (STC8H)',
    '打开多端点 USB 回显示例工程（STC8H）': 'Open multi-endpoint USB echo example (STC8H)',
    '打开 USB 控制传输示例工程（STC8H）': 'Open USB control-transfer example (STC8H)',
    '打开 USB 字符串描述符示例工程（STC8H）': 'Open USB string-descriptor example (STC8H)',
    '批量': 'Bulk', '中断': 'Interrupt', '同步': 'Isochronous', '控制': 'Control',
    '字符串描述符': 'String descriptors', '字符串': 'String',
    '字符串 制造商': 'String manufacturer', '字符串 产品名': 'String product', '字符串 序列号': 'String serial',
    '字符串 自动读取': 'String auto-read', '正在自动读取字符串描述符…': 'Auto-reading string descriptors…',
    '制造商': 'Manufacturer', '产品名': 'Product', '序列号': 'Serial number', '语言 ID': 'Language ID',
    'ENUSB=0 · USBCON.ENUSB+PUEN 接入，USBADR/USBDAT 间址访问 SIE': 'ENUSB=0 · Set USBCON.ENUSB+PUEN to attach; access SIE through USBADR/USBDAT',
    'T0/T1/T2 由 INTCLKO 使能；T3/T4 在 T4T3M，T3T4PIN=1 时切到 P0.1/P0.3': 'T0/T1/T2 are enabled by INTCLKO; T3/T4 live in T4T3M and move to P0.1/P0.3 when T3T4PIN=1',
    '打开比较器 + T3 时钟输出 + USB 示例工程（STC8H）': 'Open Comparator + T3 clock output + USB example (STC8H)',
    '单总线': '1-Wire',
    '寄存器': 'Registers',
    '运行后显示 TMOD / TCON / IE 等寄存器的值和每一位': 'Run to show TMOD / TCON / IE register values and bits',
    '命令': 'Command',
    '字节': 'Bytes',
    '字地址': 'Word address',
    '应答': 'ACK',
    '擦除': 'Erase',
    '保存当前工程': 'Save current project',
    '快照': 'Snapshot',
    '工程快照': 'Project Snapshots',
    '工程槽位': 'Project Slots',
    '槽位名称': 'Slot name',
    '快照名称，例如：定时器秒表完成版': 'Snapshot name, e.g. Timer stopwatch finished',
    '存入新槽位': 'Save to new slot',
    '切换会先保存当前工程；每个槽位保留自己的芯片和源码。': 'Switching saves the current project first; each slot keeps its own chip and source.',
    '快照保存在当前浏览器里，最多 8 个；换电脑或换浏览器请用「保存工程」导出文件。': 'Snapshots are stored in this browser (up to 8). To move to another computer or browser, export a project file.',
    '工程快照…': 'Project snapshots…',
    '导入快照': 'Import snapshots',
    '导出全部': 'Export all',
    '重命名': 'Rename',
    '恢复': 'Restore',
    '重命名快照': 'Rename snapshot',
    '输入新的快照名称（不超过 40 个字，不能与其他快照重名）。': 'Enter a new snapshot name (max 40 characters, and it must be unique).',
    '快照名称不能为空。': 'Snapshot name cannot be empty.',
    '快照名称太长，最多 40 个字。': 'Snapshot name is too long (max 40 characters).',
    '还没有快照可以导出。': 'No snapshot to export.',
    '导入失败：文件不是有效的 JSON，可能已损坏。': 'Import failed: the file is not valid JSON and may be corrupted.',
    '导入失败：文件不是本工具的快照格式。': 'Import failed: this file is not a snapshot from this tool.',
    '导入失败：快照文件版本比当前工具新，请先更新工具。': 'Import failed: the snapshot file is newer than this tool. Please update the tool first.',
    '导入失败：快照文件结构不完整，缺少快照条目。': 'Import failed: the snapshot file is incomplete and has no entries.',
    '导入失败：部分条目缺少工程文件，已自动跳过。': 'Import failed: some entries have no project files and were skipped automatically.',
    '导入失败：文件读取中断，请重试。': 'Import failed: the file could not be read. Please try again.',
    '快照差异对比': 'Snapshot diff',
    '对比快照': 'Compare snapshot',
    '对比': 'Compare',
    '撤销上次恢复': 'Undo last restore',
    '选择对比对象': 'Select comparison side',
    '新增': 'Added',
    '移除': 'Removed',
    '修改': 'Modified',
    '未变': 'Unchanged',
    '两侧工程完全一致。': 'The two projects are identical.',
    '没有可对比的快照。': 'No snapshot available to compare.',
    '… 仅展示前 80 行': '… only the first 80 lines are shown',
    '搜索问题…': 'Search problems…',
    '搜索问题': 'Search problems',
    '‹ 上一个': '‹ Previous',
    '下一个 ›': 'Next ›',
    '上一个错误': 'Previous error',
    '下一个错误': 'Next error',
    '上一个错误（Shift + F8）': 'Previous error (Shift + F8)',
    '下一个错误（F8）': 'Next error (F8)',
    '迁移预检': 'Migration preflight',
    '当前工程：未命名工程': 'Current project: Untitled Project',
    '工程管理': 'Project Manager',


    /* 开发板丝印补充 */
    '蜂鸣器 · 停': 'Buzzer · Stop',
    '时钟电池': 'RTC battery',
    '模数转换 XPT2046': 'ADC XPT2046',
    '数模转换 LM358': 'DAC LM358',
    '风扇 · 停': 'Fan · Stop',
    'AIN0 电位器': 'AIN0 Potentiometer',
    'AIN1 热敏': 'AIN1 Thermistor',
    'AIN2 光敏': 'AIN2 Light',
    'LM358 电压表': 'LM358 Voltmeter',
    '74HC595 点阵': '74HC595 Matrix',
    'P0 行选低有效': 'P0 row select active low',
    '红外遥控': 'IR Remote',
    '控制台': 'Console',
    '时序图 · 逻辑分析仪': 'Timing · Logic Analyzer',
    '点「运行」或按 F5，这里会记下整次运行的引脚变化': 'Press Run or F5 to record pin changes for the whole run',
    '跳出当前函数': 'Step out of current function',
    '8051 开发板': '8051 Board',
    '整板': 'Full board',
    '芯片特写': 'Chip close-up',
    '脚名：关': 'Pin labels: Off',
    '脚名：开': 'Pin labels: On',
    '逻辑分析仪：关': 'Logic analyzer: Off',
    '逻辑分析仪：开': 'Logic analyzer: On',
    'RS=P2.6 · RW=P2.5 · E=P2.7 · 数据 P0': 'RS=P2.6 · RW=P2.5 · E=P2.7 · Data P0',
    '装上': 'Mount',
    '串口 UART': 'UART Serial',
    'P2.4 单总线': 'P2.4 1-Wire',
    '暂存器': 'Scratchpad',
    '最近': 'Latest',
    '对时': 'Sync time',
    'XPT2046 触摸': 'XPT2046 Touch',
    '详情': 'Details',
    '51 实验板': '51 Lab Board',
    '40 脚一览': '40-pin Overview',
    '点一行定位': 'Click to locate',
    '还没有串口输出': 'No serial output yet',
    '还没有收发': 'No packets yet',
    '元件库': 'Components',
    '基础元件': 'Basic',
    '电阻': 'Resistor',
    '二极管': 'Diode',
    '三极管': 'Transistor',
    '示例电路': 'Example Circuits',
    'LED 限流电路': 'LED Current Limiting',
    '分压采样电路': 'Voltage Divider',
    'RC 充放电': 'RC Charge/Discharge',
    '三极管开关驱动 LED': 'Transistor LED Switch',
    '拖动引脚连线，Delete 删除。': 'Drag pins to wire; Delete to remove.',
    '清空画布': 'Clear Canvas',
    '抓手': 'Pan',
    '小地图': 'Minimap',
    '高电平': 'High',
    '低电平': 'Low',
    '电流': 'Current',
    '元件参数': 'Component Params',
    '阻值': 'Resistance',
    '旋转': 'Rotate',
    '复制': 'Copy',
    '删除': 'Delete',
    '实时计算': 'Live Calculation',
    '限流电阻': 'Limiting resistor',
    'LED 电流': 'LED current',
    'LED 压降 Vf': 'LED drop Vf',
    '电阻功耗': 'Resistor power',

    /* 电路实验台 / 面包板 / 画板模拟 / 参数计算器 */
    '全尺寸 830 孔': 'Full-size 830 holes',
    '半尺寸 400 孔': 'Half-size 400 holes',
    '点两个孔连线。': 'Click two holes to wire.',
    '实物元件': 'Real Parts',
    '四脚按键': '4-pin Button',
    '滑动开关': 'Slide Switch',
    '9V 电池': '9V Battery',
    '蜂鸣器': 'Buzzer',
    '直流电机': 'DC Motor',
    '一位数码管': '1-digit 7-seg',
    '电解电容': 'Electrolytic Cap',
    '瓷片电容': 'Ceramic Cap',
    '色环电感': 'Color-ring Inductor',
    '光敏电阻': 'Photoresistor',
    '热敏电阻': 'Thermistor',
    '5号电池': 'AA Battery',
    '稳压二极管': 'Zener Diode',
    'NPN 三极管': 'NPN Transistor',
    '2P 排针': '2P Header',
    '干簧管': 'Reed Switch',
    '点一下放到画布；选中后 Delete 删除，R 旋转 90°。': 'Click to place; Delete removes, R rotates 90°.',
    '杜邦线': 'Jumper Wires',
    '选颜色，点两个孔连一根；Delete 删除。': 'Pick a color, click two holes to wire; Delete removes.',
    '面包板实验台': 'Breadboard Lab',
    '点左侧放一块面包板 元件放到孔上会吸附': 'Click left to place a breadboard. Parts snap onto holes.',
    '面包板模式 · 未放置': 'Breadboard mode · Not placed',
    '选中面包板或元件后显示详情': 'Select a breadboard or part to see details',
    '面包板上还没有元件': 'No parts on the breadboard yet',
    '选择工程模板': 'Project Templates',
    '项目一 · 51 核心板': 'Project 1 · 51 Core Board',
    '最小系统 + USB 下载 + 按键、LED、排针；两层板': 'Minimal system + USB download + keys, LED, headers; 2-layer',
    '项目二 · USB 拓展坞': 'Project 2 · USB Hub',
    '上行 USB-C + Hub + 4 个下行口 + ESD + 供电；四层板': 'Upstream USB-C + Hub + 4 downstream ports + ESD + power; 4-layer',
    '放置元件': 'Place Parts',
    'DIP-40 · 主控': 'DIP-40 · MCU',
    'USB-C-16P · 接口': 'USB-C-16P · I/O',
    '晶振 12MHz': 'Crystal 12MHz',
    'HC49-SMD · 时钟': 'HC49-SMD · Clock',
    '电容 0.1μF': 'Cap 0.1μF',
    '0603 · 阻容': '0603 · Passives',
    '电解电容 10μF': 'Electrolytic 10μF',
    'CP-Elec · 阻容': 'CP-Elec · Passives',
    '电阻 10k': 'Resistor 10k',
    'LED 红色': 'Red LED',
    '0603-LED · 指示': '0603-LED · Indicator',
    '轻触按键': 'Tactile Switch',
    'SW-SMD · 接口': 'SW-SMD · I/O',
    'SOP-16 · 接口': 'SOP-16 · I/O',
    'QFN-24 · 接口': 'QFN-24 · I/O',
    'SOT-223 · 电源': 'SOT-223 · Power',
    'TVS 阵列': 'TVS Array',
    'SOT-23 · 电源': 'SOT-23 · Power',
    '排针 2×20': 'Header 2×20',
    'HDR-2x20 · 接口': 'HDR-2x20 · I/O',
    '网络表': 'Netlist',
    '0 网络': '0 nets',
    '原理图': 'Schematic',
    'PCB 布局布线': 'PCB Layout',
    '加网络标签': 'Add Net Label',
    '同步到 PCB': 'Sync to PCB',
    '就绪 · 选一个工程模板开始': 'Ready · Choose a template to start',
    '两层板 Top/Bottom': '2-layer Top/Bottom',
    'DRC 检查': 'DRC Check',
    '运行 DRC': 'Run DRC',
    '点「运行 DRC」，按检查表逐项检查': 'Click Run DRC to check each rule',
    '设计检查表': 'Design Checklist',
    '电源入口保护（保险丝 / TVS / ESD）': 'Power input protection (fuse / TVS / ESD)',
    '每个芯片电源脚 0.1 μF 去耦': '0.1 μF decoupling at each chip power pin',
    '晶振靠近 XTAL、走线短': 'Crystal close to XTAL, short traces',
    'TXD/RXD 交叉': 'TXD/RXD cross-connected',
    '网络标签无拼写错误': 'No typos in net labels',
    '板框闭合、留工艺边': 'Closed board outline with tooling rails',
    '线宽 ≥ 6 mil、电源线 ≥ 15 mil': 'Trace width ≥ 6 mil, power ≥ 15 mil',
    '丝印不压焊盘、字高 ≥ 0.8 mm': 'Silkscreen clear of pads, text height ≥ 0.8 mm',
    '生产文件': 'Production Files',
    'Gerber · 层齐全、单位正确、板框闭合': 'Gerber · complete layers, correct units, closed outline',
    '钻孔文件 · 孔径与数量匹配': 'Drill file · hole sizes and counts match',
    'BOM · 位号与 PCB 一致': 'BOM · designators match PCB',
    '坐标 CPL/Pick&Place · 旋转角与封装方向一致': 'CPL/Pick&Place · rotation matches footprint',
    '装配图 · 便于手焊与返修': 'Assembly drawing · easy to hand-solder and rework',
    'LED 限流电阻': 'LED Current-Limiting Resistor',
    '已知电源电压、LED 压降和目标电流，算限流电阻与功耗。': 'Given supply, LED drop, and target current, compute resistor and power.',
    '电源 VCC': 'Supply VCC',
    '目标电流 If': 'Target current If',
    '电阻色环 / 贴片读数': 'Resistor Color Code / SMD Code',
    '输入色环颜色或贴片数字，读出阻值。贴片 3 位 ±5%，4 位 ±1%。': 'Enter color bands or SMD digits to read resistance. SMD 3 digits ±5%, 4 digits ±1%.',
    '当前 ±5%': 'Current ±5%',
    '3 位：前两位有效，末位为倍率': '3 digits: first two significant, last is multiplier',
    '4 位：前三位有效，末位为倍率；R 表示小数点': '4 digits: first three significant, last is multiplier; R is decimal point',
    '例：103 = 10 × 10³ = 10 kΩ': 'e.g. 103 = 10 × 10³ = 10 kΩ',
    '贴片标注': 'SMD Code',
    '分压电路计算 / 设计': 'Voltage Divider Calc / Design',
    '两种用法：给定 R1/R2 算 Vout；或给定目标电压反推电阻，电流不超过上限。': 'Two modes: R1/R2 → Vout, or target voltage → resistors within current limit.',
    'Vout = Vin × R2/(R1+R2)　·　设计：R总 = Vin/Imax，R2 = R总 × Vout/Vin': 'Vout = Vin × R2/(R1+R2) · Design: Rtotal = Vin/Imax, R2 = Rtotal × Vout/Vin',
    '输入 Vin': 'Input Vin',
    '目标 Vout': 'Target Vout',
    '电流上限': 'Current limit',
    'RC 时间常数': 'RC Time Constant',
    '算 τ = RC，以及任意时刻电容充到多少。': 'Compute τ = RC and the capacitor voltage at any time.',
    '电阻 R': 'Resistor R',
    '电容 C': 'Capacitor C',
    '时刻 t': 'Time t',
    '三极管基极电阻': 'Transistor Base Resistor',
    'NPN 驱动负载，取 Ib > Ic/β 的 2–5 倍作为基极电流。': 'NPN driving a load: take 2–5× Ic/β as base current.',
    '驱动电压': 'Drive voltage',
    '集电极电流 Ic': 'Collector current Ic',
    '放大系数 β': 'Gain β',
    '裕量系数 k': 'Margin factor k',
    '功耗校验': 'Power Check',
    '算电阻实际功耗，判断是否超过额定功率的 50%–70%。': 'Compute actual resistor power and check against 50–70% of rating.',
    '电流 I': 'Current I',
    '额定功率': 'Rated power'
  };

  /* 正则规则：处理带动态数字/开关状态的文案 */
  var RULES = [
    [/^(\d+) 路使能$/, '$1 ports on'],
    [/^(\d+) 路运行$/, '$1 running'],
    [/^收 (\d+) B$/, 'RX $1 B'],
    [/^鸣响$/, 'Beeping'],
    [/^鸣响 (.+)$/, 'Beeping $1'],
    [/^复位 (\d+) · 转换 (\d+) · 读取 (\d+)$/, 'RST $1 · Conv $2 · Read $3'],
    [/^读取 (\d+) 次 · 最近 (.+)$/, 'Read $1 · last $2'],
    [/^行 (\d+)，列 (\d+)$/, 'Ln $1, Col $2'],
    [/^(\d+) 条语句$/, '$1 statements'],
    [/^(\d+) 讲$/, '$1 lessons'],
    [/^(\d+) \/ (\d+) 字节$/, '$1 / $2 bytes'],
    [/^(\d+) 位 · /, '$1-bit · '],
    [/^屏：(1602|12864)$/, 'LCD: $1'],
    [/^蜂鸣器 · 翻转 (\d+) 次$/, 'Buzzer · $1 toggles'],
    [/^(.+) · 翻转 (\d+) 次$/, '$1 · $2 toggles'],
    [/^(.+) · 停$/, '$1 · Stop'],
    [/^电位器 (\d+)%$/, 'Potentiometer $1%'],
    [/^数字(\d+)$/, 'Key $1'],
    [/^全程 (\d+) → (\d+) ms · 电平变化 (\d+) 条 · 通道 (\d+) · 本次运行已结束$/, 'Run $1 → $2 ms · $3 transitions · $4 channels · run finished'],
    [/^全程 (\d+) → (\d+) ms · 电平变化 (\d+) 条 · 通道 (\d+) · 记录中$/, 'Run $1 → $2 ms · $3 transitions · $4 channels · recording'],
    [/^P(\d)\.(\d) · 未启用$/, 'P$1.$2 · Disabled'],
    [/^P(\d)\.(\d) · 就绪$/, 'P$1.$2 · Ready'],
    [/^P(\d)\.(\d) · 未触摸$/, 'P$1.$2 · Idle'],
    [/^P(\d)\.(\d) · 已按下$/, 'P$1.$2 · Pressed'],
    [/^电源 (0x[0-9A-Fa-f]+)$/, 'Power $1'],
    [/^音量\+ (0x[0-9A-Fa-f]+)$/, 'Vol+ $1'],
    [/^音量- (0x[0-9A-Fa-f]+)$/, 'Vol- $1'],
    [/^静音 (0x[0-9A-Fa-f]+)$/, 'Mute $1'],
    [/^上一曲 (0x[0-9A-Fa-f]+)$/, 'Previous $1'],
    [/^下一曲 (0x[0-9A-Fa-f]+)$/, 'Next $1'],
    [/^(电阻|电容|二极管|三极管|电源|开关) · ([A-Z]\d+)$/, function (m, a, b) { return ({ '电阻': 'Resistor', '电容': 'Capacitor', '二极管': 'Diode', '三极管': 'Transistor', '电源': 'Source', '开关': 'Switch' })[a] + ' · ' + b; }],
    [/^上次：(.+) · ACK · 数据 (.+)$/, 'Last: $1 · ACK · data $2'],
    [/^上次：(.+) · ACK$/, 'Last: $1 · ACK'],
    [/^上次：(.+) · (STALL|TIMEOUT|ERROR) · (.+) 返回 (STALL|TIMEOUT|ERROR)$/, 'Last: $1 · $2 · $3 returned $4'],
    [/^上次：(.+) · (STALL|TIMEOUT|ERROR) · (.+)$/, 'Last: $1 · $2 · $3'],
    [/^厂商 OUT→IN · 写 (.+) \/ 读 (.+) · ACK$/, 'Vendor OUT→IN · wrote $1 / read $2 · ACK'],
    [/^厂商 (OUT|IN) 失败：(.+)$/, 'Vendor $1 failed: $2'],
    [/^控制请求被拒绝：(.+)$/, 'Control request rejected: $1'],
    [/^自定义：(.+) · ACK · 数据 (.+) · OUT (.+)$/, 'Custom: $1 · ACK · data $2 · OUT $3'],
    [/^自定义：(.+) · ACK · 数据 (.+)$/, 'Custom: $1 · ACK · data $2'],
    [/^自定义：(.+) · ACK · OUT (.+)$/, 'Custom: $1 · ACK · OUT $2'],
    [/^自定义：(.+) · ACK$/, 'Custom: $1 · ACK'],
    [/^自定义 SETUP：控制写请求需要 OUT 数据（wLength=(\d+)）$/, 'Custom SETUP: control write needs OUT data (wLength=$1)'],
    [/^挂起中断 (.+)$/, 'Pending interrupts $1'],
    [/^(端点：.*)$/, function (m) {
      var typeMap = { '批量': 'Bulk', '中断': 'Interrupt', '同步': 'Isochronous', '控制': 'Control', '周期': 'Interval', '字符串描述符': 'string descriptor', '字符串': 'string', '待发': 'Queued', '停止': 'Stopped' };
      return 'Endpoints: ' + m.replace(/^端点：/, '').replace(/字符串描述符|字符串|批量|中断|同步|控制|周期|待发|停止/g, function (w) { return typeMap[w] || w; });
    }],
    [/^端点：(.+)$/, 'Endpoints: $1'],
    [/^字符串：(.+)$/, 'String: $1'],
    [/^(制造商|产品名|序列号|语言) (.+)$/, function (m, a, rest) {
      var smap = { '制造商': 'Manufacturer', '产品名': 'Product', '序列号': 'Serial number', '语言': 'Language ID' };
      return smap[a] + ' ' + rest.replace(/制造商|产品名|序列号|语言/g, function (w) { return smap[w] || w; });
    }],
    [/^自动读取 (\d+) 条字符串 · ACK$/, 'Auto-read $1 strings · ACK'],
    [/^已枚举 · (\d+) 个端点就绪$/, 'Enumerated · $1 endpoint(s) ready'],
    [/^已枚举 · 端点未就绪$/, 'Enumerated · endpoints not ready'],
    [/^主机已枚举 · VID (0x[0-9A-Fa-f]+) · PID (0x[0-9A-Fa-f]+) · 地址 (0x[0-9A-Fa-f]+) · 设备就绪 · 读 (\d+) 次 · 写 (\d+) 次 · SIE 复位 (\d+) 次$/, 'Host enumerated · VID $1 · PID $2 · address $3 · device ready · reads $4 · writes $5 · SIE resets $6'],
    [/^(\d+) 条事务 · 已暂停$/, '$1 transactions · Paused'],
    [/^(\d+) 条事务$/, '$1 transactions'],
    [/^自定义：(.+) · (STALL|TIMEOUT|ERROR) · (.+) 返回 (STALL|TIMEOUT|ERROR)$/, 'Custom: $1 · $2 · $3 returned $4'],
    [/^自定义：(.+) 返回 STALL$/, 'Custom: $1 returned STALL'],
    [/^自定义：(.+) · STALL · (.+)$/, 'Custom: $1 · STALL · $2'],
    [/^上次：(.+)$/, 'Last: $1'],
    [/^自定义：(.+)$/, 'Custom: $1'],
    [/^显示 (\d+) \/ (\d+)$/, 'Showing $1 / $2'],
    [/^已复制 #(\d+) 详情$/, 'Copied detail #$1'],
    [/^已导出 (\d+) 条$/, 'Exported $1 transactions'],
    [/^(.+) · 抽头 (.+)$/, '$1 · tap $2'],
    [/^✓ (.+)，在 (.+) 以内$/, '✓ $1, within $2'],
    [/^电阻功率 (.+) · 建议额定 ≥ (.+)$/, 'Resistor power $1 · rated ≥ $2 recommended'],
    [/^当前 I = (.+) · R1 压降 (.+) · R2 压降 (.+)$/, 'Now I = $1 · R1 drop $2 · R2 drop $3'],
    [/^反推 (.+) → (.+)，I ≤ (.+)：R1 ≥ (.+)，R2 = (.+)$/, 'Design $1 → $2, I ≤ $3: R1 ≥ $4, R2 = $5'],
    [/^t = (.+) 时充到 (.+)（(.+)τ）$/, 'At t = $1: $2 charged ($3τ)'],
    [/^所需 Ib = (.+)（Ic\/β × k） · 电阻功耗 (.+)$/, 'Required Ib = $1 (Ic/β × k) · resistor power $2'],
    [/^占额定值 (.+) · ✓ 在 (.+) 安全线以下$/, '$1 of rating · ✓ below $2 safety line'],
    [/^Vout = Vin × R2\/\(R1\+R2\) · 设计：R总 = Vin\/Imax，R2 = R总 × Vout\/Vin$/, 'Vout = Vin × R2/(R1+R2) · Design: Rtotal = Vin/Imax, R2 = Rtotal × Vout/Vin'],
    [/^按当前 (\d+) 个源文件、最近的编译诊断和运行状态生成一份 Markdown 报告（现在还没运行过，报告里「运行观察」那一段会是空的）。继续？$/, 'Generate a Markdown report from the current $1 source file(s), latest build diagnostics and run state (not run yet, so Run observations will be empty). Continue?'],
    [/^按当前 (\d+) 个源文件、最近的编译诊断和运行状态生成一份 Markdown 报告。继续？$/, 'Generate a Markdown report from the current $1 source file(s), latest build diagnostics and run state. Continue?'],
    [/^新增 (\d+) · 删除 (\d+) · 修改 (\d+) · 未变 (\d+)$/, 'Added $1 · Removed $2 · Modified $3 · Unchanged $4'],
    [/^对比快照「(.+)」$/, 'Compare snapshot "$1"'],
    [/^会用快照「(.+)」替换当前工程，未保存的改动会丢失；恢复后可在本面板撤销。继续？$/, 'Restoring snapshot "$1" replaces the current project; unsaved changes will be lost. You can undo afterward in this panel. Continue?']
  ];

  var EXCLUDE = 'script,style,noscript,textarea,code,pre,.cm-editor,#hl,#code,' +
    '#lesson-items,#lesson-chapter,#lesson-goal,#lesson-points,#lesson-verdict,#lesson-code';

  var textOrig = new Map();
  var attrOrig = new Map();
  var applying = false;
  var inited = false;

  function norm(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }
  function translateCore(raw) {
    var core = norm(raw);
    if (!core) return null;
    if (Object.prototype.hasOwnProperty.call(EN, core)) return EN[core];
    for (var i = 0; i < RULES.length; i++) {
      if (RULES[i][0].test(core)) return core.replace(RULES[i][0], RULES[i][1]);
    }
    return null;
  }
  function translateTextNode(node) {
    if (!node || node.nodeType !== 3) return;
    var parent = node.parentElement;
    if (!parent) return;
    if (parent.closest && parent.closest(EXCLUDE)) return;
    if (parent.closest && parent.closest('[data-no-i18n]')) return;
    var raw = node.nodeValue;
    var en = translateCore(raw);
    if (en === null) return;
    var m = /^(\s*)([\s\S]*?)(\s*)$/.exec(raw);
    var out = m ? m[1] + en + m[3] : en;
    if (out === raw) return;
    textOrig.set(node, raw);
    node.nodeValue = out;
  }
  function translateAttr(el, attr) {
    if (!el || el.nodeType !== 1) return;
    if (el.closest && el.closest(EXCLUDE)) return;
    if (el.closest && el.closest('[data-no-i18n]')) return;
    var raw = el.getAttribute(attr);
    if (!raw) return;
    var en = translateCore(raw);
    if (en === null || en === raw) return;
    var map = attrOrig.get(el);
    if (!map) { map = {}; attrOrig.set(el, map); }
    map[attr] = raw;
    applying = true;
    el.setAttribute(attr, en);
    applying = false;
  }
  function translateElement(el) {
    if (!el || el.nodeType !== 1) return;
    if (el.closest && el.closest(EXCLUDE)) return;
    ['title', 'aria-label', 'placeholder'].forEach(function (a) {
      if (el.hasAttribute(a)) translateAttr(el, a);
    });
  }
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { translateTextNode(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 11) return;
    if (root.nodeType === 1) translateElement(root);
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, null);
    var n;
    while ((n = walker.nextNode())) {
      if (n.nodeType === 3) translateTextNode(n);
      else translateElement(n);
    }
  }
  function restoreAll() {
    applying = true;
    textOrig.forEach(function (orig, node) {
      try { node.nodeValue = orig; } catch (e) {}
    });
    attrOrig.forEach(function (map, el) {
      try { Object.keys(map).forEach(function (a) { el.setAttribute(a, map[a]); }); } catch (e) {}
    });
    textOrig.clear();
    attrOrig.clear();
    applying = false;
  }
  function syncButton() {
    var b = document.getElementById('btn-lang');
    if (!b) return;
    if (lang === 'en') {
      b.textContent = '中文';
      b.setAttribute('title', 'Switch to Chinese');
      b.setAttribute('aria-label', '中文：Switch to Chinese');
    } else {
      b.textContent = 'EN';
      b.setAttribute('title', '切换到英文界面');
      b.setAttribute('aria-label', 'EN：切换到英文界面');
    }
  }
  function applyLang(next) {
    lang = next === 'en' ? 'en' : 'zh';
    try { localStorage.setItem(KEY, lang); } catch (e) {}
    var html = document.documentElement;
    html.setAttribute('lang', lang === 'en' ? 'en' : 'zh-CN');
    applying = true;
    if (lang === 'en') walk(document.body);
    else restoreAll();
    applying = false;
    document.title = lang === 'en' ? 'MCU Virtual Lab' : 'MCU 虚拟实验台';
    syncButton();
    /* 通知内嵌的引脚板 / 电路页 iframe 同步语言 */
    try {
      ['hw-frame', 'lab-frame'].forEach(function (id) {
        var fr = document.getElementById(id);
        if (fr && fr.contentWindow) fr.contentWindow.postMessage({ type: 'c51:lang', lang: lang }, '*');
      });
    } catch (e) {}
  }
  function init() {
    if (inited) return;
    inited = true;
    var btn = document.getElementById('btn-lang');
    if (btn) {
      btn.addEventListener('click', function () { applyLang(lang === 'en' ? 'zh' : 'en'); });
    }
    window.addEventListener('message', function (ev) {
      var d = ev && ev.data;
      if (d && d.type === 'c51:lang' && (d.lang === 'en' || d.lang === 'zh')) applyLang(d.lang);
      /* 子页面脚本晚于切换完成加载时，收到 ready 再补发一次当前语言 */
      if (d && d.type === 'hw:ready' && window.top === window) {
        try {
          var srcWin = ev.source;
          if (srcWin) {
            ['hw-frame', 'lab-frame'].forEach(function (id) {
              var fr = document.getElementById(id);
              if (fr && fr.contentWindow === srcWin) srcWin.postMessage({ type: 'c51:lang', lang: lang }, '*');
            });
          }
        } catch (e) {}
      }
    });
    applyLang(lang);
    var mo = new MutationObserver(function (muts) {
      if (lang !== 'en' || applying) return;
      for (var i = 0; i < muts.length; i++) {
        var m = muts[i];
        if (m.type === 'characterData') translateTextNode(m.target);
        else if (m.type === 'attributes') translateAttr(m.target, m.attributeName);
        else if (m.type === 'childList') {
          for (var j = 0; j < m.addedNodes.length; j++) walk(m.addedNodes[j]);
        }
      }
    });
    mo.observe(document.body, {
      childList: true, subtree: true, characterData: true,
      attributes: true, attributeFilter: ['title', 'aria-label', 'placeholder']
    });
  }

  /* 读取元素内「翻译前」的中文文本：需要中文原文时可调用 */
  function originalText(el, sep) {
    if (!el) return '';
    var parts = [];
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    var n;
    while ((n = walker.nextNode())) {
      parts.push(textOrig.has(n) ? textOrig.get(n) : n.nodeValue);
    }
    return parts.join(sep === undefined ? '\n' : sep);
  }

  window.I18N = {
    init: init,
    lang: function () { return lang; },
    isEn: function () { return lang === 'en'; },
    setLang: applyLang,
    toggle: function () { applyLang(lang === 'en' ? 'zh' : 'en'); },
    t: function (zh, en) { return lang === 'en' ? en : zh; },
    translate: function (s) { return lang === 'en' ? (translateCore(s) || s) : s; },
    originalText: originalText,
    dict: EN
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();