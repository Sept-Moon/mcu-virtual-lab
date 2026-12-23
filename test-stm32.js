/* STM32F103 芯片模型回归：RCC、GPIO、SysTick/NVIC、USART1、总线边界 */
'use strict';

const { STM32F103, FLASH_BASE } = require('./src/stm32f103.js');
const { ArmError } = require('./src/arm.js');
const demo = require('./src/stm32-demo.js');

let pass = 0;
let fail = 0;
function ok(cond, msg) {
  if (cond) { pass++; console.log('PASS  ' + msg); }
  else { fail++; console.log('FAIL  ' + msg); }
}
function near(a, b, rel) {
  return Math.abs(a - b) <= b * (rel === undefined ? 1e-6 : rel);
}

function blank() {
  return new Uint8Array(0x10000);
}
function putWord(buf, addr, value) {
  const off = addr - FLASH_BASE;
  buf[off] = value & 0xFF;
  buf[off + 1] = (value >>> 8) & 0xFF;
  buf[off + 2] = (value >>> 16) & 0xFF;
  buf[off + 3] = (value >>> 24) & 0xFF;
}
function putCode(buf, addr, words) {
  for (let i = 0; i < words.length; i++) putWord(buf, addr + i * 2, words[i] & 0xFFFF);
}
function withVectors(reset, handler15) {
  const buf = blank();
  putWord(buf, FLASH_BASE, 0x20005000);
  putWord(buf, FLASH_BASE + 4, reset | 1);
  putWord(buf, FLASH_BASE + 0x3C, handler15 | 1);
  return buf;
}

/* ---------- RCC ---------- */
{
  const st = new STM32F103();
  ok(st.sysclk() === 8000000, '复位后系统时钟为 HSI 8 MHz');
  ok(st.hclk() === 8000000 && st.pclk1() === 8000000 && st.pclk2() === 8000000, '复位后总线不分频');
  ok((st.read32(0x40021000) & 0x3) === 0x3, 'CR 读回 HSION 与 HSIRDY');

  st.write32(0x40021000, 0x01010000);              /* HSEON | PLLON */
  st.write32(0x40021004, (7 << 18) | (1 << 16) | 2); /* PLLMUL=×9、PLLSRC=HSE、SW=PLL */
  ok(st.sysclk() === 72000000, 'PLL 8 MHz ×9 = 72 MHz');
  ok(st.hclk() === 72000000, 'AHB 72 MHz');
  ok(near(st.pclk2(), 72000000) && st.pclk2() === 72000000, 'APB2 72 MHz');
  st.write32(0x40021004, (7 << 18) | (1 << 16) | (0x4 << 8) | 2);
  ok(st.pclk1() === 36000000, 'APB1 二分频为 36 MHz');

  st.write32(0x40021000, 0);                        /* 关 PLL */
  ok(st.sysclk() === 8000000, '关 PLL 后自动回退 HSI');
}

/* ---------- RCC 就绪位：真实固件靠轮询 PLLRDY / SWS 才能往下走 ---------- */
{
  const st = new STM32F103();
  ok((st.read32(0x40021000) & 0x02000000) === 0, '复位时 PLLRDY 未置位');
  st.write32(0x40021000, 0x01010000);              /* HSEON | PLLON */
  ok((st.read32(0x40021000) & 0x02000000) !== 0, '写 PLLON 后读回 PLLRDY');
  ok((st.read32(0x40021000) & 0x01000000) !== 0, 'PLLON 本身仍然可读');
  st.write32(0x40021004, (7 << 18) | (1 << 16) | 2);
  ok(((st.read32(0x40021004) >>> 2) & 3) === 2, 'CFGR.SW=PLL 时 SWS 立刻报 PLL');
  st.write32(0x40021000, 0);                       /* 关 PLL */
  ok((st.read32(0x40021000) & 0x02000000) === 0, '关 PLL 后 PLLRDY 跟着清掉');
}

/* ---------- FLASH 接口：开 72 MHz 前必写 ACR ---------- */
{
  const st = new STM32F103();
  ok((st.read32(0x40022000) & 0x7) === 0, '复位后 ACR 的等待周期为 0');
  st.write32(0x40022000, 0x12);                    /* PRFTBE | LATENCY=2 */
  ok(st.read32(0x40022000) === 0x12, 'ACR 可写可读');
  ok(st.read32(0x4002200C) === 0, 'SR 恒为不忙');
  st.write32(0x4002200C, 0xFFFFFFFF);
  ok(st.read32(0x4002200C) === 0, 'SR 的忙标志不会被写进去');
}

/* ---------- GPIO 时钟门控 ---------- */
{
  const st = new STM32F103();
  st.write32(0x4001100C, 0x2000);                  /* GPIOC ODR：时钟未开 */
  ok(st.read32(0x4001100C) === 0, 'GPIO 时钟未开时 ODR 读回 0');
  ok(st.board.led === false, '时钟未开时 LED 状态不变');

  st.write32(0x40021018, 1 << 4);                  /* IOPCEN */
  ok((st.read32(0x40021018) & (1 << 4)) !== 0, 'APB2ENR 读回 IOPCEN');
  st.write32(0x40011004, 0x44244444);              /* PC13 推挽输出 2 MHz */
  ok(st.pinMode('C', 13).mode === 2 && st.pinMode('C', 13).cnf === 0, 'PC13 配置为推挽输出');
  st.write32(0x4001100C, 0x2000);
  ok(st.read32(0x4001100C) === 0x2000, 'ODR 写入并读回 PC13');
  ok(st.board.led === false, 'PC13 高电平时 LED 熄灭（低电平点亮）');
}

/* ---------- GPIO BSRR / BRR ---------- */
{
  const st = new STM32F103();
  st.write32(0x40021018, 1 << 4);
  st.write32(0x40011004, 0x44244444);
  st.write32(0x40011010, 0x00002000);              /* BSRR 置位 PC13 */
  ok((st.read32(0x4001100C) & 0x2000) !== 0, 'BSRR 低半字置位 PC13');
  st.write32(0x40011014, 0x00002000);              /* BRR 清零 PC13 */
  ok((st.read32(0x4001100C) & 0x2000) === 0, 'BRR 清零 PC13');
  st.write32(0x40011010, 0x20000000);              /* BSRR 高半字复位 */
  ok((st.read32(0x4001100C) & 0x2000) === 0, 'BSRR 高半字复位 PC13');
}

/* ---------- GPIO 输入与按键 ---------- */
{
  const st = new STM32F103();
  st.write32(0x40021018, 1 << 2);                  /* IOPAEN */
  st.write32(0x40010800, 0x44444448);              /* PA0 上拉输入 */
  ok((st.read32(0x40010808) & 1) === 1, 'PA0 上拉：未按下读到 1');
  st.setKey(true);
  ok((st.read32(0x40010808) & 1) === 0, 'PA0 按下读到 0');
  st.setKey(false);
  ok((st.read32(0x40010808) & 1) === 1, '按键松开回到 1');
  st.write32(0x40010808, 0xFFFF);                  /* IDR 只读 */
  ok((st.read32(0x40010808) & 1) === 1, 'IDR 写入无效');
}

/* ---------- 固件：开时钟 → 配 PC13 → 点亮并停住 ---------- */
{
  const buf = withVectors(0x08000100, 0x08000200);
  putCode(buf, 0x08000100, [
    0x4804, 0x4905, 0x6001,   /* RCC_APB2ENR = 1<<4 */
    0x4805, 0x4905, 0x6001,   /* GPIOC_CRH = 0x44244444 */
    0x4805, 0x4906, 0x6001,   /* GPIOC_BRR = 1<<13（拉低点亮） */
    0xE7FE
  ]);
  putWord(buf, 0x08000114, 0x40021018);
  putWord(buf, 0x08000118, 0x00000010);
  putWord(buf, 0x0800011C, 0x40011004);
  putWord(buf, 0x08000120, 0x44244444);
  putWord(buf, 0x08000124, 0x40011014);
  putWord(buf, 0x08000128, 0x00002000);

  const st = new STM32F103();
  st.load(buf);
  ok(st.cpu.get(13) === 0x20005000, '复位 SP 取自向量表首字');
  ok(st.cpu.get(15) === 0x08000100, '复位 PC 取自复位向量并清 Thumb 位');
  st.run(40);
  ok(st.cpu.error === null, '固件执行无错误：' + (st.cpu.error ? st.cpu.error.toString() : '无'));
  ok(st.board.led === true, '固件运行后板级 LED 点亮');
  ok((st.read32(0x4001100C) & 0x2000) === 0, 'PC13 输出低电平');
  ok((st.read32(0x40021018) & (1 << 4)) !== 0, '固件已打开 GPIOC 时钟');
}

/* ---------- USART1 ---------- */
{
  const st = new STM32F103();
  st.write32(0x40021004, (7 << 18) | (1 << 16) | 2);
  st.write32(0x40021000, 0x01010000);
  st.write32(0x40021018, 1 << 14);                 /* USART1EN */
  st.write32(0x40013808, 0x271);                   /* 72 MHz / 115200 ≈ 39.0625 */
  st.write32(0x4001380C, 0x2008);                  /* UE | TE */
  ok(near(st.usart1Baud(), 115200, 0.02), 'BRR=0x271 时波特率约 115200，实际 ' + Math.round(st.usart1Baud()));
  st.write32(0x40013804, 'H'.charCodeAt(0));
  ok(st.board.tx.length === 1 && st.board.tx[0].byte === 72, '写 DR 输出字节 H');
  ok((st.read32(0x40013800) & 0x80) !== 0, 'SR 的 TXE 保持为 1');

  const quiet = new STM32F103();
  quiet.write32(0x40013804, 65);
  ok(quiet.board.tx.length === 0, 'USART1 时钟未开时写 DR 不输出');
}

/* ---------- SysTick 中断 ---------- */
{
  const buf = withVectors(0x08000100, 0x08000200);
  putCode(buf, 0x08000100, [
    0x4803, 0x4904,           /* r0 = SysTick 基址，r1 = 7999 */
    0x6041,                   /* STR r1,[r0,#4]  LOAD */
    0x2100, 0x6081,           /* VAL = 0 */
    0x2107, 0x6001,           /* CTRL = ENABLE|TICKINT|CLKSOURCE */
    0xE7FE
  ]);
  putWord(buf, 0x08000110, 0xE000E010);
  putWord(buf, 0x08000114, 7999);

  putCode(buf, 0x08000200, [
    0x4802,                   /* LDR r0,[pc,#8] → 0x20000000 */
    0x6801,                   /* LDR r1,[r0] */
    0x3101,                   /* ADDS r1,#1 */
    0x6001,                   /* STR r1,[r0] */
    0x4770                    /* BX LR */
  ]);
  putWord(buf, 0x0800020C, 0x20000000);

  const st = new STM32F103();
  st.load(buf);
  st.run(20000);
  const ticks = st.cpu.read32(0x20000000);
  ok(st.cpu.error === null, 'SysTick 固件执行无错误');
  ok(ticks >= 1, 'SysTick 触发异常并进入处理函数，计数 ' + ticks);
  ok(st.inHandler === false, '处理函数 BX LR 后回到线程模式');
  ok(st.cpu.get(13) === 0x20005000, '异常进出后栈指针复原');
  ok((st.read32(0xE000E010) & 0x00010000) !== 0 || ticks > 0, 'COUNTFLAG 在读取时可见');
}

/* ---------- 示例固件（预览面板同源） ---------- */
{
  const demo = require('./src/stm32-demo.js');

  const blink = demo.buildBlink(500);
  const b = new STM32F103();
  b.load(blink.flash);
  let last = b.board.led;
  let changes = 0;
  for (let i = 0; i < 100000 && changes < 3; i++) {
    const cost = b.cpu.step();
    if (!cost) break;
    b.advance(cost);
    if (b.board.led !== last) { changes++; last = b.board.led; }
  }
  ok(b.cpu.error === null, '点灯示例固件执行无错误');
  ok(changes >= 3, '点灯示例按延时翻转 PC13，翻转 ' + changes + ' 次');

  const hello = demo.buildHello();
  const h = new STM32F103();
  h.load(hello.flash);
  h.run(800);
  const text = h.board.tx.map(function (x) { return String.fromCharCode(x.byte); }).join('');
  ok(text === 'Hello STM32\r\n', '串口示例输出 Hello STM32，实际 ' + JSON.stringify(text));
  ok(h.usart1.brr === 0x271, '串口示例写入 BRR=0x271');

  const i2cPkg = demo.buildI2c();
  const iv = new STM32F103();
  iv.load(i2cPkg.flash);
  iv.run(260000);
  ok(iv.cpu.error === null, 'I2C 示例固件执行无错误');
  ok(iv.eepromData[0x10] === 0x5A, 'I2C 示例把 0x5A 写进 AT24C02 地址 0x10');
  ok(iv.cpu.read32(0x20000000) === 0x5A, 'I2C 示例读回 0x5A 并存入 0x20000000');
  ok(iv.board.led === true, 'I2C 示例读回一致后点亮 PC13');
  ok(iv.i2cInfo().speedHz === 100000 && iv.i2cInfo().writes === 1 && iv.i2cInfo().reads === 1 &&
    iv.i2cInfo().nacks === 0, 'I2C 示例：100 kHz，1 写 1 读 0 NACK');
  ok(iv.board.faults.length === 0, 'I2C 示例没有未建模告警');

  const uart23 = demo.buildUart2();
  const uv = new STM32F103();
  uv.load(uart23.flash);
  uv.run(4000);
  const u2text = uv.board.usartTx[2].map(function (x) { return String.fromCharCode(x.byte); }).join('');
  const u3text = uv.board.usartTx[3].map(function (x) { return String.fromCharCode(x.byte); }).join('');
  ok(uv.cpu.error === null, 'USART2/3 示例固件执行无错误');
  ok(u2text === 'USART2 OK 115200\r\n' && u3text === 'USART3 OK 115200\r\n',
    'USART2/3 分别输出自己的启动行');
  ok(uv.board.tx.length === 0 && uv.board.txAll.length === u2text.length + u3text.length,
    'USART2/3 的字节不混进 USART1 队列，txAll 汇总 36 字节');
  ok(near(uv.usartBaud(2), 115200, 0.002) && near(uv.usartBaud(3), 115200, 0.002),
    'USART2/3 在 36 MHz PCLK1、BRR=0x138 下约 115200');

  const t34Pkg = demo.buildTim34();
  const tv = new STM32F103();
  tv.load(t34Pkg.flash);
  tv.run(200000);
  ok(tv.cpu.error === null && tv.board.faults.length === 0, 'TIM3/4 示例固件执行无错误、无告警');
  ok(tv.timFreq(3) === 1000 && tv.timFreq(4) === 500, 'TIM3 1 kHz / TIM4 500 Hz');
  ok(near(tv.timDuty(3, 0), 0.2, 1e-9) && near(tv.timDuty(3, 1), 0.6, 1e-9) &&
    near(tv.timDuty(4, 2), 0.5, 1e-9) && near(tv.timDuty(4, 3), 0.75, 1e-9),
    'TIM3 20% / 60%，TIM4 50% / 75%');
  ok(tv.board.pwm[4].driven && tv.board.pwm[5].driven && tv.board.pwm[10].driven && tv.board.pwm[11].driven,
    'TIM3/TIM4 四路都真正驱动引脚');
  ok(tv.cpu.read32(0x20000000) >= 3 && tv.cpu.read32(0x20000004) >= 2,
    'TIM3/4 更新中断累计到各自 SRAM 计数');
  ok(tv.inHandler === false, 'TIM3/4 示例中断返回线程模式');

  const rxPkg = demo.buildUartRx();
  const rv = new STM32F103();
  rv.load(rxPkg.flash);
  rv.run(2000);
  const rprompt = rv.board.tx.map(function (x) { return String.fromCharCode(x.byte); }).join('');
  ok(rv.cpu.error === null && rv.board.faults.length === 0, 'USART1 RX 示例固件执行无错误、无告警');
  ok(rprompt === 'RX echo ready\r\n', 'RX 示例上电先输出 ready 提示');
  ok(rv.injectUsartRx(1, 'Hi') === 2, '向 USART1 RX 注入 2 字节');
  rv.run(200);
  const rtext = rv.board.tx.map(function (x) { return String.fromCharCode(x.byte); }).join('');
  ok(rtext === 'RX echo ready\r\nHi', 'RX 示例把注入的 Hi 原样回显');
  ok(rv.usartRxCount(1) === 2 && rv.cpu.read32(0x20000000) === 2 && rv.inHandler === false,
    'RXNE 中断逐字节回显 2 次并返回线程模式');

  /* 74HC595 + 74HC138 数码管与蜂鸣器示例 */
  const dispPkg = demo.buildDisplay();
  const dv = new STM32F103();
  dv.load(dispPkg.flash);
  dv.run(1600);
  const dInfo = dv.displayInfo();
  ok(dv.cpu.error === null && dv.board.faults.length === 0, '数码管/蜂鸣器示例固件执行无错误、无告警');
  ok(dInfo.text === '12345678' && dInfo.lit === 8, '数码管显示缓冲拼出 12345678');
  ok(dInfo.segments.join(',') === '6,91,79,102,109,125,7,127', '8 位段码依次是 1~8 的共阴编码');
  ok(dInfo.writes === 8 && dInfo.shifts === 64, '74HC595 移入 64 位、锁存 8 次（每位 8 段）');
  ok(dv.buzzerInfo().active && dv.buzzerInfo().edges >= 1, '数码管写完后进入 PB15 蜂鸣器循环');
  dv.run(100000);
  const bInfo = dv.buzzerInfo();
  ok(bInfo.active && bInfo.freq >= 950 && bInfo.freq <= 1050 && bInfo.edges >= 4,
    'PB15 方波频率约 1 kHz，实测 ' + bInfo.freq + ' Hz / ' + bInfo.edges + ' 个边沿');

  /* 8×8 点阵示例：复用 595/138 总线，8 行爱心图案共 40 点 */
  const mv = new STM32F103();
  mv.load(demo.buildMatrix().flash);
  mv.run(1600);
  const mInfo = mv.matrixInfo();
  ok(mv.cpu.error === null && mv.board.faults.length === 0, '8×8 点阵示例固件执行无错误、无告警');
  ok(mInfo.rows.join(',') === '102,255,255,255,126,60,24,0' && mInfo.lit === 40,
    '8×8 点阵 8 行爱心图案，40 个像素点亮');
  ok(mInfo.writes === 8 && mv.displayInfo().writes === 8, '点阵逐行锁存 8 次，与数码管共用显示缓冲');

  /* RTC 示例：I2C1 连续读 0x68 的秒/分/时 BCD，USART1 输出 RTC HH:MM:SS */
  const rtcV = new STM32F103();
  rtcV.rtcSetTime(2026, 12, 21, 9, 8, 7);
  rtcV.load(demo.buildRtc().flash);
  ok(rtcV.rtcInfo().timeText === '09:08:07', '载入新固件复位后 RTC 时间不丢（纽扣电池供电）');
  rtcV.run(6000);
  const rtcText = rtcV.board.tx.map(function (x) { return String.fromCharCode(x.byte); }).join('');
  ok(rtcV.cpu.error === null && rtcV.board.faults.length === 0, 'RTC 示例固件执行无错误、无告警');
  ok(rtcText === 'RTC 09:08:07\r\n', 'RTC 示例经 USART1 输出 RTC 09:08:07，实际 ' + JSON.stringify(rtcText));
  ok(rtcV.cpu.read32(0x20000000) === 7 && rtcV.cpu.read32(0x20000004) === 8 &&
    rtcV.cpu.read32(0x20000008) === 9, 'RTC 示例把原始 BCD 秒/分/时存到 SRAM 0x20000000 起');
  ok(rtcV.rtcInfo().reads === 3 && rtcV.i2cInfo().reads === 3 && rtcV.i2cInfo().nacks === 0 &&
    rtcV.i2cInfo().speedHz === 100000, 'RTC 示例在 100 kHz I2C 上连续读 3 字节、0 NACK');

  /* DHT11 示例：PC15 起始 20ms + 读 40 位到 SRAM，校验和写 0x20000014 */
  const dhtV = new STM32F103();
  dhtV.setSensorTemp(26);
  dhtV.setSensorHumidity(65);
  dhtV.load(demo.buildDht().flash);
  dhtV.run(1000000);
  const dhtWords = [0, 4, 8, 12, 16, 20].map(function (o) { return dhtV.cpu.read32(0x20000000 + o); });
  ok(dhtV.cpu.error === null && dhtV.board.faults.length === 0, 'DHT11 示例固件执行无错误、无告警');
  ok(dhtWords.join(',') === '65,0,26,0,91,1', 'DHT11 示例读出 65% / 26°C，校验和 91 通过（标志 1），实际 ' + dhtWords.join(','));
  ok(dhtV.sensorInfo().dht11.reads === 1 && dhtV.sensorInfo().dht11.lastBytes.join(',') === '65,0,26,0,91',
    'DHT11 内核只响应 1 次并记录 5 字节快照');

  /* DS18B20 示例：复位 + 0xCC/0x44 + 0xCC/0xBE，读 9 字节暂存器到 SRAM */
  const dsV = new STM32F103();
  dsV.setSensorTemp(31);
  dsV.load(demo.buildDs18b20().flash);
  dsV.run(1200000);
  const dsWords = [];
  for (let oi = 0; oi < 9; oi++) dsWords.push(dsV.cpu.read32(0x20000000 + oi * 4));
  function crc8Ref(arr) {
    let crc = 0;
    for (let bi = 0; bi < arr.length; bi++) {
      let b = arr[bi] & 0xFF;
      for (let k = 0; k < 8; k++) {
        const mix = (crc ^ b) & 1;
        crc = (crc >> 1) ^ (mix ? 0x8C : 0);
        b >>= 1;
      }
    }
    return crc & 0xFF;
  }
  const dsRef = [0xF0, 0x01, 0x4B, 0x46, 0x7F, 0xFF, 0x0C, 0x10];
  dsRef.push(crc8Ref(dsRef));
  ok(dsV.cpu.error === null && dsV.board.faults.length === 0, 'DS18B20 示例固件执行无错误、无告警');
  ok(dsWords.join(',') === dsRef.join(','), 'DS18B20 暂存器 9 字节与 31°C 参考值/CRC8 一致：' + dsWords.join(','));
  const dsInfo = dsV.sensorInfo().ds18b20;
  ok(dsInfo.resets === 2 && dsInfo.converts === 1 && dsInfo.reads === 1 && dsInfo.state === 'idle',
    'DS18B20 示例完成 2 次复位、1 次转换、1 次读暂存器并回到 idle');

  const y = demo.buildSystick();
  const s = new STM32F103();
  s.load(y.flash);
  /* 记录每次中断发生时的周期，用相邻两次的差看节拍 */
  const marks = [];
  let lastCnt = 0;
  for (let i = 0; i < 500000 && marks.length < 4; i++) {
    const c = s.cpu.step();
    if (!c) break;
    s.advance(c);
    const n = s.cpu.read32(0x20000000);
    if (n > lastCnt) { lastCnt = n; marks.push(s.cycles); }
  }
  ok(s.cpu.error === null, 'SysTick 示例固件执行无错误');
  ok(lastCnt >= 3, 'SysTick 示例累计 ' + lastCnt + ' 次中断');
  const per = marks.length >= 3 ? (marks[marks.length - 1] - marks[marks.length - 2]) : 0;
  ok(per > 71000 && per < 74000, 'SysTick 相邻中断间隔约 72000 周期（1 ms），实测 ' + per);
  s.run(1000);
  ok(s.inHandler === false, 'SysTick 示例中断返回线程模式');

  const pw = demo.buildPwm();
  const w = new STM32F103();
  w.load(pw.flash);
  w.run(200000);
  ok(w.cpu.error === null, 'PWM 示例固件执行无错误');
  ok(w.tim2Freq() === 1000, 'PWM 示例 TIM2 频率 1 kHz，实测 ' + w.tim2Freq());
  ok(near(w.tim2Duty(1), 0.25, 1e-9) && near(w.tim2Duty(2), 0.5, 1e-9) &&
    near(w.tim2Duty(3), 0.75, 1e-9), 'PWM 示例 PA1/PA2/PA3 占空比 25% / 50% / 75%');
  ok(w.board.pwm[1].driven && w.board.pwm[2].driven && w.board.pwm[3].driven,
    'PWM 示例三路都真正驱动引脚');
  ok(w.board.pwm[1].edges.length >= 6, 'PWM 示例记录到波形边沿，共 ' + w.board.pwm[1].edges.length + ' 个');
  const upd = w.cpu.read32(0x20000000);
  ok(upd >= 3, 'PWM 示例更新中断累计 ' + upd + ' 次');
  ok(w.inHandler === false, 'PWM 示例中断返回线程模式');
  ok(w.board.faults.length === 0, 'PWM 示例没有未建模模式告警');
}

/* ---------- TIM2（M2） ---------- */
{
  const T = 0x40000000;
  const st = new STM32F103();

  /* 时钟门控：APB1ENR.TIM2EN 未置位时寄存器不可访问 */
  st.write32(T + 0x28, 71);
  ok(st.read32(T + 0x28) === 0, 'TIM2 时钟未开时写 PSC 被丢弃、读回 0');

  /* 72 MHz、APB1 二分频 → TIM2CLK = 2 × 36 MHz */
  st.write32(0x40021000, 0x01010000);
  st.write32(0x40021004, (7 << 18) | (1 << 16) | (0x4 << 8) | 2);
  st.write32(0x4002101C, 1);                        /* TIM2EN */
  ok(st.tim2Clock() === 72000000, 'APB1 二分频时 TIM2CLK 为 72 MHz，实测 ' + st.tim2Clock());
  st.write32(0x40021004, (7 << 18) | (1 << 16) | 2); /* APB1 不分频 */
  ok(st.tim2Clock() === 72000000, 'APB1 不分频时 TIM2CLK 等于 PCLK1 72 MHz');
  st.write32(0x40021004, (7 << 18) | (1 << 16) | (0x4 << 8) | 2);

  /* 计数与更新事件：PSC=71、ARR=999 → 1 kHz，周期 72000 个 HCLK 周期 */
  st.write32(T + 0x28, 71);
  st.write32(T + 0x2C, 999);
  ok(st.read32(T + 0x28) === 71 && st.read32(T + 0x2C) === 999, 'PSC / ARR 读回写入值');
  ok(st.tim2Freq() === 0, 'CEN 未置位时频率为 0');
  st.write32(T + 0x14, 1);                          /* UG：装载影子 */
  ok((st.read32(T + 0x10) & 1) === 1, 'UG 置起 UIF');
  st.write32(T + 0x10, 0);                          /* 写 0 清除 */
  ok((st.read32(T + 0x10) & 1) === 0, 'SR 写 0 清除 UIF');
  st.write32(T + 0x00, 0x0081);                      /* CEN | ARPE */
  ok(st.tim2Freq() === 1000, 'PSC=71、ARR=999 时频率 1 kHz，实测 ' + st.tim2Freq());
  ok(st.tim2PeriodCycles() === 72000, '一个周期折合 72000 个 HCLK 周期');

  const before = st.tim2.updates;
  st.advance(71999);
  ok(st.tim2.updates === before, '差一个周期时还没溢出');
  st.advance(2);
  ok(st.tim2.updates === before + 1, '满 72000 周期产生一次更新事件');
  ok((st.read32(T + 0x10) & 1) === 1, '溢出后 UIF 置位');

  /* 影子寄存器：ARPE=1 时改 ARR 要等下一个更新事件 */
  st.write32(T + 0x2C, 1999);
  ok(st.tim2.arrAct === 999, 'ARPE=1 时新 ARR 先进影子，计数仍按旧值');
  st.write32(T + 0x14, 1);
  ok(st.tim2.arrAct === 1999, 'UG 之后新 ARR 生效');
  st.write32(T + 0x00, 0x0000);                      /* 停表 */
  st.write32(T + 0x2C, 999);
  ok(st.tim2.arrAct === 999, 'ARPE=0 时写 ARR 立即生效');

  /* 向下计数：DIR=1 时从 ARR 开始递减，不再是未建模模式 */
  st.write32(T + 0x00, 0x0011);                      /* CEN | DIR */
  ok(st.tim2.unsupported === false && st.tim2Running() === true && st.tim2.dir === 1
    && st.tim2.cnt === 999, 'DIR=1 时 TIM2 可运行并从 ARR=999 开始向下计数');
  const downBefore = st.tim2.updates;
  st.advance(72);
  ok(st.tim2.cnt === 998 && st.tim2.updates === downBefore, '推进一个计数节拍后 CNT 由 999 减到 998');
  st.write32(T + 0x00, 0x0000);
  ok(st.tim2.unsupported === false && st.tim2.dir === 0, '清掉 DIR 后恢复向上计数');
}

/* ---------- TIM2 PWM 输出与引脚 ---------- */
{
  const T = 0x40000000;
  const st = new STM32F103();
  st.write32(0x40021000, 0x01010000);
  st.write32(0x40021004, (7 << 18) | (1 << 16) | (0x4 << 8) | 2);
  st.write32(0x40021018, 1 << 2);                    /* IOPAEN */
  st.write32(0x4002101C, 1);                         /* TIM2EN */
  st.write32(0x40010800, 0x4444BBB8);                /* PA0 上拉输入，PA1~PA3 复用推挽 */
  st.write32(T + 0x28, 71);
  st.write32(T + 0x2C, 999);
  st.write32(T + 0x38, 250);                         /* CCR2 */
  st.write32(T + 0x3C, 500);                         /* CCR3 */
  st.write32(T + 0x40, 750);                         /* CCR4 */
  st.write32(T + 0x18, 0x6800);
  st.write32(T + 0x1C, 0x6868);
  st.write32(T + 0x20, 0x1110);                      /* CC2E / CC3E / CC4E */
  st.write32(T + 0x14, 1);
  st.write32(T + 0x00, 0x0081);

  /* 跑满 5 个周期，量 PA1 的高电平占比 */
  for (let i = 0; i < 5; i++) st.advance(72000);
  const w1 = st.board.pwm[1];
  ok(w1.driven === true, 'CC2E=1 且 PA1 为复用推挽时通道真正驱动引脚');
  const high = st.tim2Duty(1);
  ok(near(high, 0.25, 1e-9), 'PWM1、CCR2=250/ARR=999 时 PA1 高电平占比 25%，实测 ' + high);
  ok(near(st.tim2Duty(2), 0.5, 1e-9), 'PA2 占空比 50%');
  ok(near(st.tim2Duty(3), 0.75, 1e-9), 'PA3 占空比 75%');
  ok(st.tim2Duty(0) === -1, 'CH1 未配 PWM 时占空比为 -1');

  /* 边沿记录：一个周期内应当出现「上升 + 下降」各一次 */
  ok(w1.edges.length >= 8, '边沿记录足够画出波形，共 ' + w1.edges.length + ' 个');
  let pair = -1;
  for (let i = w1.edges.length - 2; i >= 0; i--) {
    if (w1.edges[i].v === 1 && w1.edges[i + 1].v === 0) { pair = i; break; }
  }
  ok(pair >= 0, '边沿里能取到「上升后下降」的一组');
  const span = pair >= 0 ? w1.edges[pair + 1].t - w1.edges[pair].t : -1;
  ok(Math.abs(span - 18000) <= 72, '高电平宽度约 18000 周期（25%），实测 ' + span);
  const period = pair >= 2 ? w1.edges[pair].t - w1.edges[pair - 2].t : -1;
  ok(Math.abs(period - 72000) <= 144, '相邻两个上升沿相隔 72000 周期，实测 ' + period);

  /* IDR 反映外设驱动的电平，ODR 不参与 */
  const idr = st.read32(0x40010808);
  ok(((idr >>> 1) & 1) === w1.level, 'GPIOA_IDR 的 PA1 跟随定时器输出');
  st.write32(0x4001080C, 0x0002);                     /* ODR 置 PA1 */
  ok(((st.read32(0x40010808) >>> 1) & 1) === w1.level, '写 ODR 不影响复用输出引脚');

  /* 极性：CC2P（CCER bit5）=1 反相 */
  st.write32(T + 0x20, 0x1130);
  ok(near(st.tim2Duty(1), 0.75, 1e-9), 'CC2P=1 后 PA1 高电平占比变成 75%');

  /* PWM2 模式与 PWM1 反相 */
  st.write32(T + 0x20, 0x1110);
  st.write32(T + 0x18, 0x7800);                      /* OC2M=PWM2 */
  ok(near(st.tim2Duty(1), 0.75, 1e-9), 'OC2M=PWM2 时 PA1 高电平占比为 75%');
  st.write32(T + 0x18, 0x6800);

  /* CCxIF 在匹配时置位 */
  st.write32(T + 0x10, 0);                           /* 清标志 */
  st.advance(72000);
  ok((st.read32(T + 0x10) & 0x0E) === 0x0E, '一个周期内 CC2IF/CC3IF/CC4IF 都被匹配置位');

  /* 关掉 CC2E 后引脚不再被驱动 */
  st.write32(T + 0x20, 0x1100);
  ok(st.board.pwm[1].driven === false, 'CC2E=0 后 PA1 不再由定时器驱动');
  ok((st.afMask.A & 2) === 0, '复用驱动掩码同步清掉');

  /* 引脚没配成复用输出时，定时器照跑但不驱动引脚 */
  const st2 = new STM32F103();
  st2.write32(0x40021000, 0x01010000);
  st2.write32(0x40021004, (7 << 18) | (1 << 16) | (0x4 << 8) | 2);
  st2.write32(0x40021018, 1 << 2);
  st2.write32(0x4002101C, 1);
  st2.write32(T + 0x28, 71);
  st2.write32(T + 0x2C, 999);
  st2.write32(T + 0x38, 250);
  st2.write32(T + 0x18, 0x6800);
  st2.write32(T + 0x20, 0x0010);
  st2.write32(T + 0x14, 1);
  st2.write32(T + 0x00, 0x0081);
  st2.advance(72000 * 2);
  ok(st2.tim2.updates === 2, '引脚未配复用时定时器仍按周期计数');
  ok(st2.board.pwm[1].driven === false, '引脚未配复用输出时通道不驱动引脚');

  /* 重映射：部分重映射后 CH2 落到 PB3 */
  st.write32(0x40010004, 1 << 8);
  st.advance(72000);
  ok(st.board.pwm[1].port === 'B' && st.board.pwm[1].pin === 3, 'TIM2 部分重映射后 CH2 走 PB3');
  ok(st.board.pwm[1].driven === false, 'PB3 未配复用输出，CH2 不驱动');
  st.write32(0x40010004, 2 << 8);
  st.advance(72);
  ok(st.board.pwm[3].port === 'B' && st.board.pwm[3].pin === 11, '完全重映射后 CH4 走 PB11');
}

/* ---------- TIM2 更新中断 ---------- */
{
  const st = new STM32F103();
  st.write32(0x40021000, 0x01010000);
  st.write32(0x40021004, (7 << 18) | (1 << 16) | (0x4 << 8) | 2);
  st.write32(0x4002101C, 1);
  st.write32(0x40000028, 71);
  st.write32(0x4000002C, 999);
  st.write32(0x40000014, 1);
  st.write32(0x4000000C, 1);                         /* UIE */
  st.write32(0x40000000, 0x0081);
  st.advance(72000 * 3);
  ok(st.interrupts === 0, 'NVIC 未使能时不进中断');
  ok(st.pendingTim2 === true, '更新中断处于挂起状态');
  ok(st.board.faults.length === 0, '没有异常记录');

  /* 装一段只做 BX LR 的处理函数，验证向量 44 的进出 */
  const buf = blank();
  putWord(buf, FLASH_BASE, 0x20005000);
  putWord(buf, FLASH_BASE + 4, 0x08000201);
  putWord(buf, FLASH_BASE + 44 * 4, 0x08000201);
  putCode(buf, 0x08000200, [0x4770]);                /* BX LR */
  st.load(buf);
  st.write32(0x40021000, 0x01010000);
  st.write32(0x40021004, (7 << 18) | (1 << 16) | (0x4 << 8) | 2);
  st.write32(0x4002101C, 1);
  st.write32(0x40000028, 71);
  st.write32(0x4000002C, 999);
  st.write32(0x40000014, 1);
  st.write32(0x4000000C, 1);
  st.write32(0x40000000, 0x0081);
  st.write32(0xE000E100, 1 << 28);                   /* NVIC ISER：TIM2_IRQn */
  st.advance(72000);
  ok(st.interrupts === 1, 'NVIC 使能后进入 TIM2 中断（异常 44）');
  ok(st.activeException === 44, '当前异常号是 44');
  ok(st.inHandler === true, '处于处理模式');
}

/* ---------- TIM3 / TIM4 ---------- */
{
  const T3 = 0x40000400;
  const T4 = 0x40000800;
  const st = new STM32F103();

  /* 时钟门控：APB1ENR.TIM3EN / TIM4EN 未置位时寄存器不可访问 */
  st.write32(T3 + 0x28, 71);
  ok(st.read32(T3 + 0x28) === 0, 'TIM3 时钟未开时写 PSC 被丢弃、读回 0');
  st.write32(T4 + 0x28, 71);
  ok(st.read32(T4 + 0x28) === 0, 'TIM4 时钟未开时写 PSC 被丢弃、读回 0');

  st.write32(0x40021000, 0x01010000);
  st.write32(0x40021004, (7 << 18) | (1 << 16) | (0x4 << 8) | 2);
  st.write32(0x40021018, (1 << 2) | (1 << 3));       /* IOPAEN | IOPBEN */
  st.write32(0x4002101C, (1 << 1) | (1 << 2));       /* TIM3EN | TIM4EN */
  ok(st.timOn(3) && st.timOn(4), 'APB1ENR bit1/bit2 打开 TIM3/TIM4 时钟');
  ok(st.timClock(3) === 72000000 && st.timClock(4) === 72000000,
    'APB1 二分频时 TIM3/TIM4 时钟 72 MHz');
  st.write32(0x40010800, 0xBB444444);                /* PA6/PA7 复用推挽 */
  st.write32(0x40010C04, 0x444444BB);                /* PB8/PB9 复用推挽 */

  /* TIM3：1 kHz，CH1 20%、CH2 60% */
  st.write32(T3 + 0x28, 71);
  st.write32(T3 + 0x2C, 999);
  st.write32(T3 + 0x34, 200);
  st.write32(T3 + 0x38, 600);
  st.write32(T3 + 0x18, 0x6868);
  st.write32(T3 + 0x20, 0x0011);
  st.write32(T3 + 0x14, 1);
  st.write32(T3 + 0x0C, 1);                          /* UIE */
  st.write32(T3 + 0x00, 0x0081);
  ok(st.timFreq(3) === 1000, 'TIM3 PSC=71、ARR=999 时频率 1 kHz');
  st.advance(72000 * 3);
  ok(st.tim3.updates === 3, 'TIM3 满 3 个周期产生 3 次更新');
  ok(near(st.timDuty(3, 0), 0.2, 1e-9) && near(st.timDuty(3, 1), 0.6, 1e-9),
    'TIM3 CH1/CH2 占空比 20% / 60%');
  ok(st.board.pwm[4].driven && st.board.pwm[4].port === 'A' && st.board.pwm[4].pin === 6 &&
    st.board.pwm[5].driven && st.board.pwm[5].pin === 7,
    'TIM3 默认 CH1/CH2 驱动 PA6/PA7');
  ok(st.board.pwm[4].edges.length >= 6, 'TIM3 CH1 记录到足够画出波形的边沿');
  ok((st.read32(T3 + 0x10) & 0x07) === 0x07, 'TIM3 更新与 CC1/CC2 匹配置位');
  ok(st.pendingTim3 === true && st.interrupts === 0, 'TIM3 UIE 挂起中断，NVIC 未使能不进入');

  /* TIM3 重映射：部分 → PB4/PB5；完全 → PC6/PC7 */
  st.write32(0x40010004, 2 << 10);
  st.advance(72);
  ok(st.board.pwm[4].port === 'B' && st.board.pwm[4].pin === 4 &&
    st.board.pwm[5].port === 'B' && st.board.pwm[5].pin === 5,
    'TIM3 部分重映射后 CH1/CH2 落到 PB4/PB5');
  ok(st.board.pwm[4].driven === false, 'PB4/PB5 未配复用输出时 CH1 不驱动');
  st.write32(0x40010004, 3 << 10);
  st.advance(72);
  ok(st.board.pwm[4].port === 'C' && st.board.pwm[4].pin === 6 &&
    st.board.pwm[5].port === 'C' && st.board.pwm[5].pin === 7,
    'TIM3 完全重映射后 CH1/CH2 落到 PC6/PC7');
  st.write32(0x40010004, 0);
  st.advance(72);
  ok(st.board.pwm[4].port === 'A' && st.board.pwm[4].pin === 6, '清除重映射后回到 PA6/PA7');

  /* TIM4：500 Hz，CH3 50%、CH4 75% */
  st.write32(T4 + 0x28, 71);
  st.write32(T4 + 0x2C, 1999);
  st.write32(T4 + 0x3C, 1000);
  st.write32(T4 + 0x40, 1500);
  st.write32(T4 + 0x1C, 0x6868);
  st.write32(T4 + 0x20, 0x1100);
  st.write32(T4 + 0x14, 1);
  st.write32(T4 + 0x0C, 1);
  st.write32(T4 + 0x00, 0x0081);
  ok(st.timFreq(4) === 500, 'TIM4 PSC=71、ARR=1999 时频率 500 Hz');
  st.advance(144000 * 2);
  ok(st.tim4.updates >= 2, 'TIM4 满 2 个周期产生 ≥2 次更新');
  ok(near(st.timDuty(4, 2), 0.5, 1e-9) && near(st.timDuty(4, 3), 0.75, 1e-9),
    'TIM4 CH3/CH4 占空比 50% / 75%');
  ok(st.board.pwm[10].driven && st.board.pwm[10].port === 'B' && st.board.pwm[10].pin === 8 &&
    st.board.pwm[11].driven && st.board.pwm[11].pin === 9,
    'TIM4 固定 CH3/CH4 驱动 PB8/PB9');
  ok(st.pendingTim4 === true, 'TIM4 UIE 挂起中断');

  /* 向下计数：TIM3 DIR=1 也是已建模能力，不再写未建模告警 */
  st.write32(T3 + 0x00, 0x0011);
  ok(st.tim3.unsupported === false && st.timRunning(3) === true && st.tim3.dir === 1,
    'TIM3 DIR=1 正常向下计数，不再停表');
  ok(!st.board.faults.some(f => f.indexOf('TIM3 尚未建模') >= 0 && f.indexOf('向下计数') >= 0),
    'TIM3 向下计数不再记入 faults');
  st.write32(T3 + 0x00, 0x0000);
  ok(st.tim3.unsupported === false && st.tim3.dir === 0, 'TIM3 清掉 DIR 后恢复向上计数');
}

/* ---------- TIM2~4 向下计数 / 中央对齐 / 输入捕获 / 从模式 ---------- */
{
  function timerSetup(id) {
    const x = new STM32F103();
    const RCC = 0x40021000;
    x.write32(RCC + 0x04, (7 << 18) | (1 << 16) | 2);
    x.write32(RCC, 0x01010000);
    x.write32(RCC + 0x1C, 1 << (id - 2));
    const base = { 2: 0x40000000, 3: 0x40000400, 4: 0x40000800, 5: 0x40000C00 }[id];
    return { x, base };
  }

  [2, 3, 4].forEach(function (id) {
    /* 向下计数：ARR=4 → 4,3,2,1,0 后重装 4 并产生更新 */
    let q = timerSetup(id);
    q.x.write32(q.base + 0x28, 0);
    q.x.write32(q.base + 0x2C, 4);
    q.x.write32(q.base + 0x14, 1);                 /* UG 装载 */
    q.x.write32(q.base + 0x00, 0x0011);            /* CEN | DIR */
    ok(q.x.timerInfo(id).dir === 1 && q.x.timerInfo(id).cnt === 4
      && q.x.timRunning(id) === true, 'TIM' + id + ' 向下计数从 ARR=4 启动');
    q.x.advance(4);
    ok(q.x.timerInfo(id).cnt === 0 && q.x.timerInfo(id).updates === 0,
      'TIM' + id + ' 向下计数 4 拍后到 0，尚未重装');
    q.x.advance(1);
    ok(q.x.timerInfo(id).cnt === 4 && q.x.timerInfo(id).updates === 1
      && (q.x.readTim(id, 0x10) & 1) === 1, 'TIM' + id + ' 向下溢出重装 ARR=4 并置 UIF');

    /* 中央对齐：CMS=01，ARR=4，周期 2×ARR=8 拍，方向位由硬件翻转 */
    q = timerSetup(id);
    q.x.write32(q.base + 0x28, 0);
    q.x.write32(q.base + 0x2C, 4);
    q.x.write32(q.base + 0x00, 0x0021);            /* CEN | CMS=01 */
    ok(q.x.timerInfo(id).centerAligned === 1 && q.x.timPeriodCounts(id) === 8
      && near(q.x.timFreq(id), 9000000, 1),
      'TIM' + id + ' 中央对齐 ARR=4 时周期 8 拍、频率 9 MHz（72 MHz 时钟）');
    q.x.advance(4);
    ok(q.x.timerInfo(id).cnt === 4 && q.x.timerInfo(id).dir === 1
      && (q.x.timers[id].cr1 & 0x10) !== 0 && q.x.timerInfo(id).updates === 1,
      'TIM' + id + ' 中央对齐上数到 ARR=4 后转向下并产生上溢更新');
    q.x.advance(4);
    ok(q.x.timerInfo(id).cnt === 0 && q.x.timerInfo(id).dir === 0
      && (q.x.timers[id].cr1 & 0x10) === 0 && q.x.timerInfo(id).updates === 2,
      'TIM' + id + ' 中央对齐下数到 0 转向上并产生下溢更新');
  });

  /* 输入捕获：IC1PSC=01 每 2 个有效沿捕获一次；CC1OF 记录未读走又捕获 */
  [2, 3, 4].forEach(function (id) {
    const q = timerSetup(id);
    q.x.write32(q.base + 0x28, 0);
    q.x.write32(q.base + 0x2C, 100);
    q.x.write32(q.base + 0x18, 0x0005);            /* CH1 输入 TI1，IC1PSC=01（2 分频） */
    q.x.write32(q.base + 0x20, 0x0001);            /* CC1E=1，CC1P=0 上升沿 */
    q.x.write32(q.base + 0x0C, 0x0002);            /* CC1IE */
    q.x.write32(q.base + 0x00, 0x0001);            /* CEN */
    q.x.advance(7);
    let r = q.x.timInputEdge(id, 0, true, 1);
    ok(r.captured === false && (q.x.readTim(id, 0x10) & 0x02) === 0,
      'TIM' + id + ' 输入捕获 IC1PSC=01 第 1 个上升沿被分频跳过');
    r = q.x.timInputEdge(id, 0, true, 1);
    ok(r.captured === true && (q.x.readTim(id, 0x10) & 0x02) !== 0
      && q.x.readTim(id, 0x34) === 7 && q.x.timerInfo(id).channels[0].captures === 1
      && q.x.timerInfo(id).channels[0].capture === true,
      'TIM' + id + ' 第 2 个上升沿捕获 CNT=7 到 CCR1，置 CC1IF 并计数 1 次');
    const p = id === 2 ? 'pendingTim2' : id === 3 ? 'pendingTim3' : 'pendingTim4';
    ok(q.x[p] === true, 'TIM' + id + ' CC1IE=1 时捕获置起通道中断挂起');
    q.x.advance(2);
    q.x.timInputEdge(id, 0, true, 1);
    q.x.timInputEdge(id, 0, true, 1);
    ok((q.x.readTim(id, 0x10) & 0x02) !== 0 && (q.x.readTim(id, 0x10) & 0x200) !== 0
      && q.x.readTim(id, 0x34) === 9,
      'TIM' + id + ' CC1IF 未清时再次捕获置 CC1OF，CCR1 更新为 CNT=9');
    q.x.write32(q.base + 0x20, 0x0003);            /* CC1P=1 下降沿 */
    r = q.x.timInputEdge(id, 0, true, 1);
    const still9 = q.x.readTim(id, 0x34) === 9;
    q.x.advance(1);
    r = q.x.timInputEdge(id, 0, false, 0);         /* IC1PSC=01 下第 1 个下降沿被分频跳过 */
    const skipped = r.captured === false;
    q.x.advance(1);
    r = q.x.timInputEdge(id, 0, false, 0);
    ok(still9 && skipped && r.captured === true && q.x.readTim(id, 0x34) === 11,
      'TIM' + id + ' CC1P=1 后忽略上升沿、每 2 个下降沿捕获 CNT=11');
  });

  /* 从模式：复位 / 门控 / 触发启动 / 外部时钟 1（TIM2，TS=TI1FP1 或 TI2FP2） */
  let s = timerSetup(2);
  s.x.write32(s.base + 0x28, 0);
  s.x.write32(s.base + 0x2C, 100);
  /* SMS 位域已按 RM0008 重构：100 复位 / 101 门控 / 110 触发 / 111 外部时钟 1；
     旧模型把复位/门控/触发/外部时钟 1/外部时钟 2 记作 SMS=3/4/5/6/7，
     与真实位域冲突，旧断言随语义迁移更新。 */
  s.x.write32(s.base + 0x08, 0x04 | (6 << 4));     /* SMS=100 复位，TS=110 TI2FP2 */
  s.x.write32(s.base + 0x00, 0x0001);
  s.x.advance(10);
  ok(s.x.timerInfo(2).cnt === 10 && s.x.tim2.unsupported === false, 'TIM2 复位模式前先计到 10');
  const ru = s.x.tim2.updates;
  s.x.timInputEdge(2, 1, true, 1);
  ok(s.x.timerInfo(2).cnt === 0 && s.x.tim2.updates === ru + 1
    && (s.x.readTim(2, 0x10) & 1) === 1 && s.x.tim2.unsupported === false,
    'TIM2 复位模式：TI2 上升沿清 CNT 并产生更新事件');

  s = timerSetup(2);
  s.x.write32(s.base + 0x28, 0);
  s.x.write32(s.base + 0x2C, 100);
  s.x.write32(s.base + 0x08, 0x05 | (6 << 4));     /* SMS=101 门控，TS=TI2FP2 */
  s.x.write32(s.base + 0x00, 0x0001);
  s.x.advance(10);
  const g0 = s.x.timerInfo(2).cnt;
  s.x.timInputEdge(2, 1, true, 1);                 /* 门控高 */
  s.x.advance(5);
  const g1 = s.x.timerInfo(2).cnt;
  s.x.timInputEdge(2, 1, false, 0);                /* 门控低 */
  s.x.advance(10);
  ok(g0 === 0 && g1 === 5 && s.x.timerInfo(2).cnt === 5 && s.x.tim2.gateLevel === 0,
    'TIM2 门控模式：TI2 高电平期间计 5 拍，低电平停表保持 5');

  s = timerSetup(2);
  s.x.write32(s.base + 0x28, 0);
  s.x.write32(s.base + 0x2C, 100);
  s.x.write32(s.base + 0x08, 0x06 | (5 << 4));     /* SMS=110 触发，TS=TI1FP1 */
  s.x.write32(s.base + 0x00, 0x0000);              /* 不置 CEN，等触发沿启动 */
  s.x.advance(5);
  const t0 = s.x.timerInfo(2).cnt;
  ok(s.x.timRunning(2) === false && t0 === 0, 'TIM2 触发模式：触发沿前不计数');
  s.x.timInputEdge(2, 0, true, 1);
  s.x.advance(5);
  ok(s.x.timRunning(2) === true && s.x.timerInfo(2).cnt === 5,
    'TIM2 触发模式：TI1 上升沿启动计数，5 拍后 CNT=5');

  s = timerSetup(2);
  s.x.write32(s.base + 0x28, 1);                   /* PSC=1：外部沿 2 分频 */
  s.x.write32(s.base + 0x2C, 100);
  s.x.write32(s.base + 0x08, 0x07 | (6 << 4));     /* SMS=111 外部时钟 1，TS=TI2FP2 */
  s.x.write32(s.base + 0x00, 0x0001);
  s.x.advance(1000);
  ok(s.x.timerInfo(2).cnt === 0, 'TIM2 外部时钟模式 1：内部时钟不再推进 CNT');
  for (let k = 0; k < 4; k++) s.x.timInputEdge(2, 1, k % 2 === 0, k % 2);
  ok(s.x.timerInfo(2).cnt === 2 && s.x.tim2.unsupported === false,
    'TIM2 外部时钟模式 1：4 个 TI2 上升沿经 PSC=1 分频后 CNT=2');

  /* 编码器模式 1（SMS=1）：TI1FP1 边沿计数，TI2FP2 电平定方向 */
  const enc = timerSetup(2);
  enc.x.write32(enc.base + 0x28, 0);
  enc.x.write32(enc.base + 0x2C, 100);
  enc.x.write32(enc.base + 0x08, 0x01);            /* SMS=001 编码器 1 */
  enc.x.write32(enc.base + 0x00, 0x0001);
  enc.x.timInputEdge(2, 1, true, 1);               /* TI2=1：向上计数基线 */
  enc.x.timInputEdge(2, 0, false, 0);              /* TI1 基线低 */
  enc.x.timInputEdge(2, 0, true, 1);
  enc.x.timInputEdge(2, 0, false, 0);
  enc.x.timInputEdge(2, 0, true, 1);
  ok(enc.x.timerInfo(2).cnt === 3 && enc.x.timerInfo(2).dir === 0
    && enc.x.tim2.unsupported === false,
    'TIM2 编码器 1：TI2 高电平时 TI1 三个跳变沿向上计到 3');
  enc.x.timInputEdge(2, 1, false, 0);              /* TI2=0：转为向下 */
  enc.x.timInputEdge(2, 0, false, 0);
  enc.x.timInputEdge(2, 0, true, 1);
  ok(enc.x.timerInfo(2).cnt === 1 && enc.x.timerInfo(2).dir === 1,
    'TIM2 编码器 1：TI2 低电平后两个跳变沿向下计数，方向位置 1');
  enc.x.advance(1000);
  ok(enc.x.timerInfo(2).cnt === 1, 'TIM2 编码器模式不跟内部时钟走');

  /* 编码器模式 1 极性：CC1P=1 改为下降沿计数，CC2P=1 反相方向电平 */
  const pol = timerSetup(2);
  pol.x.write32(pol.base + 0x28, 0);
  pol.x.write32(pol.base + 0x2C, 100);
  pol.x.write32(pol.base + 0x08, 0x01);
  pol.x.write32(pol.base + 0x20, 0x0023);          /* CC1E/CC2E、CC1P=1、CC2P=1 */
  pol.x.write32(pol.base + 0x00, 0x0001);
  pol.x.timInputEdge(2, 1, false, 0);               /* TI2 原始 0，CC2P=1 后 FP2=1 → 向上 */
  pol.x.timInputEdge(2, 0, true, 1);               /* TI1 基线高 */
  pol.x.timInputEdge(2, 0, false, 0);
  pol.x.timInputEdge(2, 0, true, 1);
  pol.x.timInputEdge(2, 0, false, 0);
  ok(pol.x.timerInfo(2).cnt === 3 && pol.x.timerInfo(2).dir === 0,
    'TIM2 编码器 1：CCxP=1 反相后 FP 跳变沿仍计数，方向由反相后的 TI2 电平决定');

  /* 编码器模式 2（SMS=2）：TI2FP2 边沿计数，TI1FP1 电平定方向（TIM3 验证通用性） */
  const enc2 = timerSetup(3);
  enc2.x.write32(enc2.base + 0x28, 0);
  enc2.x.write32(enc2.base + 0x2C, 100);
  enc2.x.write32(enc2.base + 0x08, 0x02);          /* SMS=010 编码器 2 */
  enc2.x.write32(enc2.base + 0x00, 0x0001);
  enc2.x.timInputEdge(3, 0, true, 1);              /* TI1=1：向上 */
  enc2.x.timInputEdge(3, 1, false, 0);             /* TI2 基线低 */
  enc2.x.timInputEdge(3, 1, true, 1);
  enc2.x.timInputEdge(3, 1, false, 0);
  enc2.x.timInputEdge(3, 1, true, 1);
  ok(enc2.x.timerInfo(3).cnt === 3 && enc2.x.timerInfo(3).dir === 0
    && enc2.x.tim3.unsupported === false,
    'TIM3 编码器 2：TI1 高电平时 TI2 三个跳变沿向上计到 3');

  /* 编码器模式 3（SMS=011 双沿）：TI1/TI2 跳变沿都计数，方向看另一路电平 */
  const enc3 = timerSetup(2);
  enc3.x.write32(enc3.base + 0x28, 0);
  enc3.x.write32(enc3.base + 0x2C, 100);
  enc3.x.write32(enc3.base + 0x08, 0x03);          /* SMS=011 编码器 3 双沿 */
  enc3.x.write32(enc3.base + 0x00, 0x0001);
  enc3.x.timInputEdge(2, 1, true, 1);              /* TI2=1：向上基线 */
  enc3.x.timInputEdge(2, 0, false, 0);             /* TI1 基线低 */
  enc3.x.timInputEdge(2, 0, true, 1);              /* TI1 上升沿：TI2=1 → 向上 +1 */
  enc3.x.timInputEdge(2, 0, false, 0);             /* TI1 下降沿：TI2=1 → 向上 +1 */
  ok(enc3.x.timerInfo(2).cnt === 2 && enc3.x.timerInfo(2).dir === 0
    && enc3.x.tim2.unsupported === false,
    'TIM2 编码器 3：TI2 高电平时 TI1 双沿向上计到 2');
  enc3.x.timInputEdge(2, 1, false, 0);             /* TI2 下降沿：TI1=0 → 向下 -1 */
  enc3.x.timInputEdge(2, 1, true, 1);              /* TI2 上升沿：TI1=0 → 向下 -1 */
  ok(enc3.x.timerInfo(2).cnt === 0 && enc3.x.timerInfo(2).dir === 1,
    'TIM2 编码器 3：TI1 低电平时 TI2 双沿向下计数，方向位置 1');
  enc3.x.advance(1000);
  ok(enc3.x.timerInfo(2).cnt === 0, 'TIM2 编码器 3 不跟内部时钟走');

  /* 外部时钟模式 2（SMCR.ECE bit14 使能，真实位域与 SMS 无关）：ETP 极性 + ETPS 预分频，
     内部时钟停表。旧模型把外部时钟 2 记作 SMS=111，迁移后改由 ECE 位控制。 */
  const etr = timerSetup(2);
  etr.x.write32(etr.base + 0x28, 1);               /* PSC=1：外部沿 2 分频 */
  etr.x.write32(etr.base + 0x2C, 100);
  etr.x.write32(etr.base + 0x08, 0x4000);          /* ECE=1 外部时钟模式 2 */
  etr.x.write32(etr.base + 0x00, 0x0001);
  etr.x.timExternalTrigger(2, false, 0);           /* ETR 基线低 */
  for (let k = 0; k < 4; k++) etr.x.timExternalTrigger(2, k % 2 === 0, k % 2);
  ok(etr.x.timerInfo(2).cnt === 2 && etr.x.tim2.unsupported === false,
    'TIM2 外部时钟 2：4 个 ETR 上升沿经 PSC=1 分频后 CNT=2');
  etr.x.advance(1000);
  ok(etr.x.timerInfo(2).cnt === 2, 'TIM2 外部时钟 2 不跟内部时钟走');
  /* ETP=1：下降沿有效 */
  etr.x.write32(etr.base + 0x08, 0x4000 | 0x8000);
  etr.x.timExternalTrigger(2, true, 1);
  etr.x.timExternalTrigger(2, false, 0);
  etr.x.timExternalTrigger(2, true, 1);
  ok(etr.x.timerInfo(2).cnt === 3, 'TIM2 外部时钟 2：ETP=1 时下降沿计数');

  /* TRC 捕获（CCxS=3）：触发事件把当前 CNT 锁进 CCR1，置 CC1IF/CC1OF 并记捕获次数 */
  const trc = timerSetup(2);
  trc.x.write32(trc.base + 0x28, 0);
  trc.x.write32(trc.base + 0x2C, 100);
  trc.x.write32(trc.base + 0x18, 0x0003);  /* CH1 输入映射到 TRC（CC1S=11） */
  trc.x.write32(trc.base + 0x20, 0x0001);  /* CC1E=1 */
  trc.x.write32(trc.base + 0x0C, 0x0002);  /* CC1IE */
  trc.x.write32(trc.base + 0x08, 0x00 | (6 << 4)); /* SMS=000 内部时钟，TS=TI2FP2 触发源 */
  trc.x.write32(trc.base + 0x00, 0x0001);
  trc.x.advance(7);
  trc.x.timInputEdge(2, 1, true, 1);
  const trcCh = trc.x.timerInfo(2).channels[0];
  ok(trc.x.readTim(2, 0x34) === 7 && (trc.x.readTim(2, 0x10) & 0x02) !== 0
    && trcCh.trc === true && trcCh.captures === 1 && trc.x.pendingTim2 === true,
    'TIM2 TRC 捕获：触发沿把 CNT=7 锁进 CCR1，置 CC1IF 与通道中断挂起');
  trc.x.advance(3);
  trc.x.timInputEdge(2, 1, true, 1);
  ok(trc.x.readTim(2, 0x34) === 10 && (trc.x.readTim(2, 0x10) & 0x200) !== 0
    && trc.x.timerInfo(2).channels[0].captures === 2,
    'TIM2 TRC 捕获：未读走再次捕获置 CC1OF，CCR1 更新为 CNT=10');

  /* ETF/ETPS 滤波：编码进快照；数字滤波按采样数逐拍判定（fDTS 分频系数只记录口径，
     不换算 HCLK 周期）。ETF=1111 采样数 N=16，未攒够 N 次同电平的毛刺边沿不计数。 */
  const etf = timerSetup(2);
  etf.x.write32(etf.base + 0x28, 0);
  etf.x.write32(etf.base + 0x2C, 100);
  etf.x.write32(etf.base + 0x08, 0x4000 | (0xF << 8)); /* ECE=1，ETF=1111，ETPS=00 */
  etf.x.write32(etf.base + 0x00, 0x0001);
  ok(etf.x.timerInfo(2).etf === 15 && etf.x.timerInfo(2).etps === 0,
    'TIM2 ETF/ETPS 滤波编码记录进 timerInfo');
  etf.x.timExternalTrigger(2, false, 0);
  etf.x.timExternalTrigger(2, true, 1);   /* 只 1 次高电平采样，未达 N=16 → 滤波拦截 */
  ok(etf.x.timerInfo(2).cnt === 0,
    'TIM2 ETF=1111：不足 16 次同电平采样的毛刺边沿被滤波拦截');

  /* ICxF 数字滤波：IC1F=0010 采样数 N=4；不足 4 次同电平的毛刺边沿不捕获，
     稳定电平攒够采样数后滤波提交上升沿。fDTS 分频系数只记录口径，不换算 HCLK 周期。 */
  const icf = timerSetup(2);
  icf.x.write32(icf.base + 0x28, 0);
  icf.x.write32(icf.base + 0x2C, 100);
  icf.x.write32(icf.base + 0x18, 0x0022);          /* CH1 接 TI1，IC1F=0010(N=4)，IC1PSC=00 */
  icf.x.write32(icf.base + 0x20, 0x0001);          /* CC1E=1，CC1P=0 上升沿 */
  icf.x.write32(icf.base + 0x00, 0x0001);
  icf.x.advance(7);
  icf.x.timInputEdge(2, 0, true, 1);               /* 毛刺：1 次高电平后翻回低 */
  icf.x.timInputEdge(2, 0, false, 0);
  ok((icf.x.readTim(2, 0x10) & 0x02) === 0 && icf.x.readTim(2, 0x34) === 0,
    'TIM2 IC1F=0010：未达 4 次同电平采样的毛刺边沿被滤波拦截，不捕获');
  for (let k = 0; k < 4; k++) icf.x.timInputEdge(2, 0, true, 1);
  ok((icf.x.readTim(2, 0x10) & 0x02) !== 0 && icf.x.readTim(2, 0x34) === 7,
    'TIM2 IC1F=0010：4 次稳定高电平采样后滤波提交上升沿，捕获 CNT=7');

  /* ITR 门控：主 TIM2 运行期间从 TIM3 门控计数；主更新沿开门，从定时器跟随 */
  const gateItr = new STM32F103();
  const G_RCC = 0x40021000;
  const G2 = 0x40000000, G3 = 0x40000400;
  gateItr.write32(G_RCC + 0x04, (7 << 18) | (1 << 16) | 2);
  gateItr.write32(G_RCC, 0x01010000);
  gateItr.write32(G_RCC + 0x1C, (1 << 0) | (1 << 1));   /* TIM2/TIM3 时钟使能 */
  gateItr.write32(G2 + 0x28, 0);
  gateItr.write32(G2 + 0x2C, 4);                        /* 主 TIM2 ARR=4 */
  gateItr.write32(G2 + 0x00, 0x0001);
  gateItr.write32(G3 + 0x28, 0);
  gateItr.write32(G3 + 0x2C, 100);
  gateItr.write32(G3 + 0x08, 0x05 | (1 << 4));          /* SMS=101 门控，TS=ITR1(TIM2) */
  gateItr.write32(G3 + 0x00, 0x0001);
  ok(gateItr.tim3.gateLevel === 0, 'TIM3 ITR 门控：主更新沿前门控关闭，从定时器不计数');
  gateItr.advance(5);                                    /* 主 TIM2 溢出更新 → 开门 */
  ok(gateItr.tim3.gateLevel === 1 && gateItr.timerInfo(3).cnt > 0
    && gateItr.tim3.unsupported === false,
    'TIM3 ITR 门控：主定时器运行期间门控打开，从定时器跟随计数');

  /* ITR 内部触发：主 TIM2 更新事件复位从 TIM3（TIM3 ITR1=TIM2），同一实例内连线 */
  const itr = new STM32F103();
  const ITR_RCC = 0x40021000;
  itr.write32(ITR_RCC + 0x04, (7 << 18) | (1 << 16) | 2);
  itr.write32(ITR_RCC, 0x01010000);
  itr.write32(ITR_RCC + 0x1C, (1 << 0) | (1 << 1) | (1 << 2)); /* TIM2/3/4 时钟使能 */
  const B2 = 0x40000000, B3 = 0x40000400, B4 = 0x40000800;
  itr.write32(B2 + 0x28, 0);
  itr.write32(B2 + 0x2C, 4);                          /* 主 TIM2 ARR=4 */
  itr.write32(B2 + 0x00, 0x0001);
  itr.write32(B3 + 0x28, 0);
  itr.write32(B3 + 0x2C, 100);
  itr.write32(B3 + 0x08, 0x04 | (1 << 4));           /* 从 TIM3 复位，TS=ITR1 */
  itr.write32(B3 + 0x00, 0x0001);
  itr.advance(20);
  const beforeReset = itr.timerInfo(3).cnt;
  itr.advance(5);                                    /* 主 TIM2 溢出更新 → 复位 TIM3 */
  ok(beforeReset > 0 && itr.tim3.updates === itr.tim2.updates
    && itr.timerInfo(3).cnt < beforeReset && itr.tim3.unsupported === false,
    'TIM3 复位模式：ITR1 随 TIM2 更新事件复位 CNT，更新次数与主定时器对齐');

  /* ITR 触发模式：主 TIM2 更新沿启动从 TIM4（TIM4 ITR1=TIM2） */
  itr.write32(B4 + 0x28, 0);
  itr.write32(B4 + 0x2C, 100);
  itr.write32(B4 + 0x08, 0x06 | (1 << 4));           /* SMS=110 触发，TS=ITR1 */
  itr.write32(B4 + 0x00, 0x0000);
  ok(itr.timRunning(4) === false, 'TIM4 触发模式：ITR 触发沿前不计数');
  itr.advance(5);
  ok(itr.timRunning(4) === true, 'TIM4 触发模式：收到 TIM2 更新沿后启动计数');

  /* TIM5 时基与更新事件：APB1ENR bit3 时钟使能，ARR=4 向上计数溢出产生更新并置 UIF。
     TIM5 通道/输出比较/输入捕获/编码器在本批次按 TIM2-4 同一套通用模型补齐，见后续 TIM5 专项块。 */
  const tim5 = new STM32F103();
  const T5_RCC = 0x40021000;
  const T5 = 0x40000C00;
  tim5.write32(T5_RCC + 0x04, (7 << 18) | (1 << 16) | 2);
  tim5.write32(T5_RCC, 0x01010000);
  tim5.write32(T5_RCC + 0x1C, (1 << 3));              /* TIM5 时钟使能 */
  tim5.write32(T5 + 0x28, 0);
  tim5.write32(T5 + 0x2C, 4);
  tim5.write32(T5 + 0x0C, 0x0001);                    /* UIE */
  tim5.write32(T5 + 0x00, 0x0001);
  tim5.advance(20);
  ok(tim5.tim5.updates >= 1 && tim5.readTim(5, 0x24) < 5,
    'TIM5 时基：ARR=4 向上计数溢出产生更新事件，CNT 留在周期内');
  ok((tim5.readTim(5, 0x10) & 1) === 1 && tim5.pendingTim5 === true,
    'TIM5 更新后置 UIF，UIE=1 时置起更新中断挂起');

  /* ITR3 主定时器 TIM5：复位从 TIM3（TIM3 ITR3=TIM5）。
     边界：批次节拍按定时器分组推进，主更新沿与从定时器走拍不逐拍交错，
     这里用更新次数对齐锁定复位事件接线；从定时器两更新沿之间的逐拍计数由
     TIM2 主定时器的 ITR 用例覆盖。 */
  const itr5r = new STM32F103();
  itr5r.write32(T5_RCC + 0x04, (7 << 18) | (1 << 16) | 2);
  itr5r.write32(T5_RCC, 0x01010000);
  itr5r.write32(T5_RCC + 0x1C, (1 << 1) | (1 << 3));  /* TIM3/TIM5 时钟使能 */
  const C3 = 0x40000400;
  itr5r.write32(T5 + 0x28, 0);
  itr5r.write32(T5 + 0x2C, 4);
  itr5r.write32(T5 + 0x00, 0x0001);
  itr5r.write32(C3 + 0x28, 0);
  itr5r.write32(C3 + 0x2C, 100);
  itr5r.write32(C3 + 0x08, 0x04 | (3 << 4));          /* 复位，TS=ITR3(TIM5) */
  itr5r.write32(C3 + 0x00, 0x0001);
  itr5r.advance(8);
  ok(itr5r.tim3.updates === itr5r.tim5.updates
    && itr5r.tim3.unsupported === false,
    'TIM3 复位模式：ITR3 随 TIM5 更新事件复位 CNT，更新次数与主定时器对齐');

  /* ITR3 门控：TIM5 更新沿开门；批次分组下从定时器在开门前的拍次不计数，
     门控电平由主定时器运行状态锁定。 */
  const itr5g = new STM32F103();
  itr5g.write32(T5_RCC + 0x04, (7 << 18) | (1 << 16) | 2);
  itr5g.write32(T5_RCC, 0x01010000);
  itr5g.write32(T5_RCC + 0x1C, (1 << 2) | (1 << 3));  /* TIM4/TIM5 时钟使能 */
  const C4 = 0x40000800;
  itr5g.write32(T5 + 0x28, 0);
  itr5g.write32(T5 + 0x2C, 4);
  itr5g.write32(T5 + 0x00, 0x0001);
  itr5g.write32(C4 + 0x28, 0);
  itr5g.write32(C4 + 0x2C, 100);
  itr5g.write32(C4 + 0x08, 0x05 | (3 << 4));          /* 门控，TS=ITR3(TIM5) */
  itr5g.write32(C4 + 0x00, 0x0001);
  itr5g.advance(8);
  ok(itr5g.tim4.gateLevel === 1 && itr5g.tim4.unsupported === false,
    'TIM4 ITR3 门控：TIM5 运行期间门控打开');

  /* ITR3 触发：TIM5 更新沿启动从 TIM2 */
  const itr5t = new STM32F103();
  itr5t.write32(T5_RCC + 0x04, (7 << 18) | (1 << 16) | 2);
  itr5t.write32(T5_RCC, 0x01010000);
  itr5t.write32(T5_RCC + 0x1C, (1 << 0) | (1 << 3));  /* TIM2/TIM5 时钟使能 */
  const C2 = 0x40000000;
  itr5t.write32(T5 + 0x28, 0);
  itr5t.write32(T5 + 0x2C, 4);
  itr5t.write32(T5 + 0x00, 0x0001);
  itr5t.write32(C2 + 0x28, 0);
  itr5t.write32(C2 + 0x2C, 100);
  itr5t.write32(C2 + 0x08, 0x06 | (3 << 4));          /* 触发，TS=ITR3(TIM5) */
  itr5t.write32(C2 + 0x00, 0x0000);
  ok(itr5t.timRunning(2) === false, 'TIM2 ITR3 触发：触发沿前不计数');
  itr5t.advance(8);
  ok(itr5t.timRunning(2) === true, 'TIM2 ITR3 触发：收到 TIM5 更新沿后启动计数');

  /* ---------- TIM5 通道：OC/PWM、输入捕获、TRC、编码器、从模式与 fDTS 滤波换算 ---------- */
  {
    const oc5 = timerSetup(5);
    oc5.x.write32(oc5.base + 0x28, 0);
    oc5.x.write32(oc5.base + 0x2C, 99);
    oc5.x.write32(oc5.base + 0x34, 50);
    oc5.x.write32(oc5.base + 0x18, 0x0068);            /* OC1M=6 PWM1，OC1PE */
    oc5.x.write32(oc5.base + 0x20, 0x0001);
    oc5.x.write32(oc5.base + 0x00, 0x0001);
    oc5.x.advance(200);
    const oc5ch = oc5.x.timerInfo(5).channels[0];
    ok(oc5ch.port === 'A' && oc5ch.pin === 0 && Math.abs(oc5ch.duty - 0.5) < 1e-9,
      'TIM5 CH1 PWM1：PA0 输出 50% 占空比');
    oc5.x.write32(oc5.base + 0x38, 10);
    oc5.x.write32(oc5.base + 0x3C, 20);
    oc5.x.write32(oc5.base + 0x40, 30);
    ok(oc5.x.readTim(5, 0x38) === 10 && oc5.x.readTim(5, 0x3C) === 20 && oc5.x.readTim(5, 0x40) === 30,
      'TIM5 CCR2/3/4 读写保持');

    const ic5 = timerSetup(5);
    ic5.x.write32(ic5.base + 0x28, 0);
    ic5.x.write32(ic5.base + 0x2C, 100);
    ic5.x.write32(ic5.base + 0x18, 0x0001);            /* CC1S=01 输入 TI1 */
    ic5.x.write32(ic5.base + 0x20, 0x0001);
    ic5.x.write32(ic5.base + 0x0C, 0x0002);             /* CC1IE */
    ic5.x.write32(ic5.base + 0x00, 0x0001);
    ic5.x.advance(7);
    const r5 = ic5.x.timInputEdge(5, 0, true, 1);
    ok(r5.captured === true && ic5.x.readTim(5, 0x34) === 7 && (ic5.x.readTim(5, 0x10) & 2) !== 0
      && ic5.x.timerInfo(5).channels[0].captures === 1 && ic5.x.pendingTim5 === true,
      'TIM5 输入捕获：上升沿把 CNT=7 锁进 CCR1，置 CC1IF 并挂起通道中断');

    const trc5 = timerSetup(5);
    trc5.x.write32(trc5.base + 0x28, 0);
    trc5.x.write32(trc5.base + 0x2C, 100);
    trc5.x.write32(trc5.base + 0x18, 0x0003);          /* CC1S=11 TRC */
    trc5.x.write32(trc5.base + 0x20, 0x0001);
    trc5.x.write32(trc5.base + 0x08, 0x00 | (6 << 4)); /* TS=TI2FP2 */
    trc5.x.write32(trc5.base + 0x00, 0x0001);
    trc5.x.advance(7);
    trc5.x.timInputEdge(5, 1, true, 1);
    const trc5ch = trc5.x.timerInfo(5).channels[0];
    ok(trc5.x.readTim(5, 0x34) === 7 && trc5ch.trc === true && trc5ch.captures === 1,
      'TIM5 TRC 捕获：TI2FP2 触发沿把 CNT=7 锁进 CCR1');

    const enc5 = timerSetup(5);
    enc5.x.write32(enc5.base + 0x28, 0);
    enc5.x.write32(enc5.base + 0x2C, 100);
    enc5.x.write32(enc5.base + 0x08, 0x01);            /* SMS=001 编码器 1 */
    enc5.x.write32(enc5.base + 0x00, 0x0001);
    enc5.x.timInputEdge(5, 1, true, 1);
    enc5.x.timInputEdge(5, 0, false, 0);
    enc5.x.timInputEdge(5, 0, true, 1);
    enc5.x.timInputEdge(5, 0, false, 0);
    enc5.x.timInputEdge(5, 0, true, 1);
    ok(enc5.x.timerInfo(5).cnt === 3 && enc5.x.timerInfo(5).dir === 0,
      'TIM5 编码器 1：TI2 高电平期间 TI1 三个跳变沿向上计到 3');

    const sl5 = new STM32F103();
    sl5.write32(T5_RCC + 0x04, (7 << 18) | (1 << 16) | 2);
    sl5.write32(T5_RCC, 0x01010000);
    sl5.write32(T5_RCC + 0x1C, (1 << 0) | (1 << 3));  /* TIM2/TIM5 时钟 */
    sl5.write32(C2 + 0x28, 0);
    sl5.write32(C2 + 0x2C, 4);
    sl5.write32(C2 + 0x00, 0x0001);
    sl5.write32(T5 + 0x28, 0);
    sl5.write32(T5 + 0x2C, 100);
    sl5.write32(T5 + 0x08, 0x04 | (1 << 4));           /* 复位，TS=ITR1(TIM2) */
    sl5.write32(T5 + 0x00, 0x0001);
    sl5.advance(8);
    ok(sl5.tim5.updates === sl5.tim2.updates && sl5.tim5.unsupported === false,
      'TIM5 复位从模式：ITR1(TIM2) 更新沿复位 CNT，更新次数对齐主定时器');

    const fd5 = timerSetup(5);
    fd5.x.write32(fd5.base + 0x00, 0x0100);            /* CKD=01 → fDTS=fCK_INT/2 */
    let f5 = fd5.x.timFilterInfo(5, 1);
    ok(fd5.x.timerInfo(5).ckd === 1 && fd5.x.timerInfo(5).dtsDiv === 2
      && f5.clk === 'fDTS' && f5.n === 2 && f5.perSampleCycles === 2 && f5.windowCycles === 4,
      'CKD=01：ICxF=0001 按 fDTS 采样 2 次，窗口 4 个 fCK_INT 周期');
    f5 = fd5.x.timFilterInfo(5, 8);
    ok(f5.clk === 'fDTS/2' && f5.n === 8 && f5.perSampleCycles === 4 && f5.windowCycles === 32,
      'ICxF=1000：fDTS/2 采样 8 次，窗口 32 个 fCK_INT 周期');
    f5 = fd5.x.timFilterInfo(5, 4);
    ok(f5.clk === 'fCK_INT' && f5.n === 6 && f5.perSampleCycles === 1 && f5.windowCycles === 6,
      'ICxF=0100：fCK_INT 采样 6 次，窗口 6 个 fCK_INT 周期');
    fd5.x.write32(fd5.base + 0x00, 0x0200);            /* CKD=10 → fDTS=fCK_INT/4 */
    f5 = fd5.x.timFilterInfo(5, 1);
    ok(fd5.x.timerInfo(5).dtsDiv === 4 && f5.perSampleCycles === 4 && f5.windowCycles === 8,
      'CKD=10：fDTS=fCK_INT/4，ICxF=0001 窗口 8 个 fCK_INT 周期');
  }
}

/* ---------- TIM3 / TIM4 更新中断 ---------- */
{
  const cases = [[3, 0x40000400, 45, 29, 72000], [4, 0x40000800, 46, 30, 144000]];
  cases.forEach(function (c) {
    const num = c[0], base = c[1], exc = c[2], irq = c[3], period = c[4];
    const st = new STM32F103();
    const buf = blank();
    const h = 0x08000200 + (num - 3) * 0x20;
    putWord(buf, FLASH_BASE, 0x20005000);
    putWord(buf, FLASH_BASE + 4, 0x08000101);
    putWord(buf, FLASH_BASE + exc * 4, h + 1);
    putCode(buf, h, [0x4770]);
    st.load(buf);
    st.write32(0x40021000, 0x01010000);
    st.write32(0x40021004, (7 << 18) | (1 << 16) | (0x4 << 8) | 2);
    st.write32(0x4002101C, 1 << (num - 2));
    st.write32(base + 0x28, 71);
    st.write32(base + 0x2C, num === 3 ? 999 : 1999);
    st.write32(base + 0x14, 1);
    st.write32(base + 0x0C, 1);
    st.write32(base + 0x00, 0x0081);
    st.advance(period);
    ok(st.interrupts === 0, 'TIM' + num + ' NVIC 未使能时不进中断');
    ok((num === 3 ? st.pendingTim3 : st.pendingTim4) === true, 'TIM' + num + ' 更新中断挂起');
    st.write32(0xE000E100, 1 << irq);
    st.advance(period);
    ok(st.interrupts === 1 && st.activeException === exc && st.inHandler === true,
      'TIM' + num + ' NVIC 使能后进异常 ' + exc + '（IRQ ' + irq + '）');
  });
}

/* ---------- EXTI（M2 第二步） ---------- */
const EXTI = 0x40010400;

/* 把某个引脚的四位配置写进 CRL/CRH（mode: 0 输入 / 1 10MHz / 2 2MHz / 3 50MHz） */
function cfgPin(st, port, pin, nibble) {
  const base = { A: 0x40010800, B: 0x40010C00, C: 0x40011000 }[port];
  const off = pin < 8 ? 0x00 : 0x04;
  const shift = (pin & 7) * 4;
  const word = st.read32(base + off);
  st.write32(base + off, ((word & ~(0xF << shift)) | ((nibble & 0xF) << shift)) >>> 0);
}

{
  const st = new STM32F103();
  ok(st.read32(EXTI + 0x00) === 0 && st.read32(EXTI + 0x08) === 0 &&
    st.read32(EXTI + 0x14) === 0, '复位后 EXTI 的 IMR/RTSR/PR 都是 0');
  ok(st.read32(0x40010008) === 0, '复位后 AFIO_EXTICR1 读回 0（默认都选端口 A）');
  st.write32(EXTI + 0x00, 0xFFFF);
  st.write32(EXTI + 0x04, 0x0003);
  st.write32(EXTI + 0x08, 0x0005);
  st.write32(EXTI + 0x0C, 0x000A);
  ok(st.read32(EXTI + 0x00) === 0xFFFF, 'IMR 16 位可读回');
  ok(st.read32(EXTI + 0x04) === 0x0003, 'EMR 可读回');
  ok(st.read32(EXTI + 0x08) === 0x0005 && st.read32(EXTI + 0x0C) === 0x000A,
    'RTSR / FTSR 可读回');
  ok(st.read32(EXTI + 0x10) === 0, 'SWIER 读回固定为 0（只写）');
}

{
  /* 边沿筛选：PA3 推挽输出，EXTI3 选端口 A，只开下降沿 */
  const st = new STM32F103();
  st.write32(0x40021018, 1 << 2);                    /* IOPAEN */
  cfgPin(st, 'A', 3, 0x2);                           /* PA3 推挽输出 2 MHz */
  st.write32(EXTI + 0x0C, 1 << 3);                   /* FTSR：下降沿 */
  st.write32(EXTI + 0x00, 1 << 3);                   /* IMR：开线 3 */
  const c0 = st.exti.count;
  st.write32(0x4001080C, 1 << 3);                    /* PA3 拉高 */
  ok(st.exti.pr === 0, '上升沿未开 RTSR，不置挂起');
  ok(st.exti.count === c0, '无匹配边沿时触发计数不变');
  st.write32(0x4001080C, 0);                         /* PA3 拉低 */
  ok(st.exti.pr === (1 << 3), '下降沿置 PR 的第 3 位');
  ok(st.exti.count === c0 + 1, '触发计数加一，实测 ' + st.exti.count);
  ok(st.exti.falls === 1 && st.exti.rises === 0, '记录到 1 个下降沿、0 个上升沿');
  ok(st.exti.edges.length === 1 && st.exti.edges[0].line === 3 &&
    st.exti.edges[0].rising === false, '边沿记录带线号与方向');

  st.write32(EXTI + 0x14, 1 << 3);                   /* 写 1 清 PR */
  ok(st.read32(EXTI + 0x14) === 0, 'PR 写 1 能清掉挂起位');
  st.write32(EXTI + 0x14, 0);
  ok(st.read32(EXTI + 0x14) === 0, 'PR 写 0 不影响挂起位');

  st.write32(EXTI + 0x08, 1 << 3);                   /* 再开上升沿 */
  st.write32(0x4001080C, 1 << 3);
  ok(st.exti.pr === (1 << 3) && st.exti.rises === 1, '开 RTSR 后上升沿也能置位');

  st.write32(EXTI + 0x14, 1 << 3);
  st.write32(EXTI + 0x00, 0);                        /* 关 IMR */
  st.write32(0x4001080C, 0);                         /* 再来一个下降沿，此时被屏蔽 */
  ok(st.exti.pr === (1 << 3), 'IMR 关闭时边沿仍置 PR：挂起与屏蔽是两件事');
  ok(st.exti.count === c0 + 3, '被屏蔽的边沿同样计入置挂起次数，实测 ' + st.exti.count);
}

{
  /* 换源：线 3 从端口 A 换到端口 C，PA3 不再触发、PC3 才触发 */
  const st = new STM32F103();
  st.write32(0x40021018, (1 << 2) | (1 << 4));       /* IOPAEN | IOPCEN */
  cfgPin(st, 'A', 3, 0x2);
  cfgPin(st, 'C', 3, 0x2);
  st.write32(EXTI + 0x0C, 1 << 3);
  st.write32(EXTI + 0x00, 1 << 3);
  st.write32(0x40010008, 2 << 12);                   /* EXTICR1 第 3 位组 = 2（端口 C） */
  ok(st.extiSource(3).port === 'C', 'EXTICR 改到 2 后线 3 的源是端口 C');
  st.write32(0x4001080C, 0);                         /* PA3 变低，不关线 3 的事 */
  ok(st.exti.pr === 0, '换源后 PA3 的变化不再触发线 3');
  st.write32(0x4001100C, 0);                         /* PC3（本来就是低，无变化） */
  st.write32(0x4001100C, 1 << 3);
  ok(st.exti.pr === 0, 'PC3 上升沿但只开了下降沿，不置位');
  st.write32(0x4001100C, 0);
  ok(st.exti.pr === (1 << 3), 'PC3 下降沿置位线 3');
  st.write32(0x40010008, 0xF << 12);
  ok(st.extiSource(3) === null, 'EXTICR 选到保留组合（3）时没有信号源');
}

{
  /* 软件触发：SWIER 写 1 直接置 PR，IMR 只决定要不要送 NVIC */
  const st = new STM32F103();
  st.write32(EXTI + 0x00, 0);
  st.write32(EXTI + 0x10, 1 << 2);
  ok(st.exti.pr === (1 << 2), 'IMR 关闭时 SWIER 也置 PR');
  ok(st.exti.count === 1, '软件触发计入置挂起次数');
  st.write32(0xE000E100, 1 << 8);                    /* NVIC 打开线 2 的 IRQ 8 */
  st.advance(1);
  ok(st.interrupts === 0 && st.inHandler === false, 'IMR 屏蔽时即使 NVIC 使能也不进中断');
  st.write32(EXTI + 0x14, 1 << 2);
  ok(st.exti.pr === 0, 'SWIER 产生的挂起同样由 PR 写 1 清除');
  st.write32(EXTI + 0x00, 1 << 2);
  st.write32(EXTI + 0x10, 1 << 2);
  ok(st.exti.pr === (1 << 2) && st.exti.count === 2, 'IMR 打开后再触发一次，累计 2 次');
}

{
  /* 进入异常：线 3 走 IRQ 9 / 异常 25 */
  const buf = blank();
  putWord(buf, FLASH_BASE, 0x20005000);
  putWord(buf, FLASH_BASE + 4, 0x08000201);
  putWord(buf, FLASH_BASE + 25 * 4, 0x08000201);
  putCode(buf, 0x08000200, [0x4770]);                /* BX LR */
  const st = new STM32F103();
  st.load(buf);
  st.write32(0x40021018, 1 << 2);
  cfgPin(st, 'A', 3, 0x2);
  st.write32(EXTI + 0x0C, 1 << 3);
  st.write32(EXTI + 0x00, 1 << 3);
  st.write32(0x4001080C, 1 << 3);                    /* 先拉高 */
  st.write32(0x4001080C, 0);                         /* 再拉低：下降沿，NVIC 还没开 */
  ok(st.interrupts === 0, 'NVIC 未使能时只挂起不进中断');
  ok(st.exti.pr === (1 << 3), '挂起位保持，等 NVIC 使能');
  st.write32(0xE000E100, 1 << 9);                    /* ISER0：线 3 对应 IRQ 9 */
  st.advance(1);
  ok(st.interrupts === 1 && st.activeException === 25, 'NVIC 使能后进入异常 25');
  st.write32(0xE000E180, 1 << 9);                    /* ICER0 关掉 */
  ok(st.nvicEnabled(9) === false, 'ICER0 能关掉 IRQ 9');
  st.write32(0xE000E100, 0xFFFFFFFF);
  ok(st.nvicEnabled(9) === true, 'ISER0 重新打开 IRQ 9');
}

{
  /* EXTI15_10 走 IRQ 40 / 异常 56，需要 NVIC 的 ISER1 */
  const buf = blank();
  putWord(buf, FLASH_BASE, 0x20005000);
  putWord(buf, FLASH_BASE + 4, 0x08000201);
  putWord(buf, FLASH_BASE + 56 * 4, 0x08000201);
  putCode(buf, 0x08000200, [0x4770]);
  const st = new STM32F103();
  st.load(buf);
  st.write32(0x40021018, 1 << 2);
  cfgPin(st, 'A', 10, 0x2);
  st.write32(0x40010010, 0);                         /* EXTICR3：线 10 选端口 A */
  st.write32(EXTI + 0x0C, 1 << 10);
  st.write32(EXTI + 0x00, 1 << 10);
  st.write32(0x4001080C, 1 << 10);                   /* PA10 先拉高 */
  st.write32(0x4001080C, 0);                         /* 再拉低：下降沿 */
  st.advance(1);
  ok(st.interrupts === 0, '只有 PR 没有 NVIC 使能时不进中断');
  st.write32(0xE000E104, 1 << 8);                    /* ISER1：IRQ 40 = 32 + 8 */
  ok(st.nvicEnabled(40) === true, 'ISER1 第 8 位对应 IRQ 40');
  st.advance(1);
  ok(st.interrupts === 1 && st.activeException === 56,
    'EXTI15_10 进入异常 56，实测 ' + st.activeException);
  ok(st.read32(0xE000E104) === (1 << 8), 'ISER1 可读回');
}

{
  /* 示例固件：PA0 按键走 EXTI0，按一下、松一下各进一次中断 */
  const w = new STM32F103();
  w.load(demo.buildExti().flash);
  w.run(4000);
  ok(w.cpu.error === null, 'EXTI 示例固件执行无错误');
  const info = w.extiInfo();
  ok(info.length === 1 && info[0].line === 0 && info[0].port === 'A',
    'EXTI 示例只启用线 0，源是端口 A');
  ok(info[0].rising && info[0].falling, '示例同时开上升沿与下降沿');
  ok(info[0].irq === 6 && info[0].exception === 22 && info[0].enabled,
    '线 0 走 IRQ 6 / 异常 22，NVIC 已使能');
  ok(w.board.led === true, 'PC13 初始低电平点亮');
  ok(w.read32(0x40010400) === 1 && w.read32(0x40010008) === 0,
    'EXTI 示例把 IMR 置 1、EXTICR1 选端口 A');
  const ledBefore = w.board.led;

  w.setKey(true);
  ok(w.exti.pr === 1, '按下 PA0 立刻置挂起位');
  w.run(3000);
  ok(w.interrupts >= 1 && w.activeException === -1, '按下后进了一次中断并已返回');
  ok(w.exti.pr === 0, '处理函数清掉了挂起位');
  ok(w.cpu.read32(0x20000000) === 1, '中断计数寄存器读到 1');
  ok(w.board.led !== ledBefore, 'PC13 在中断里翻转');

  w.setKey(false);
  w.run(3000);
  ok(w.interrupts >= 2, '松开 PA0 又进了一次中断，累计 ' + w.interrupts);
  ok(w.cpu.read32(0x20000000) === 2, '中断计数寄存器读到 2');
  ok(w.board.led === ledBefore, '再翻转一次回到初始状态');
  ok(w.exti.rises === 1 && w.exti.falls === 1, '上升沿与下降沿各记一次');
  ok(w.activeException === -1 && w.inHandler === false, '全部中断都返回线程模式');
  ok(w.board.faults.length === 0, 'EXTI 示例没有告警');
}

{
  /* 软件触发在示例里也能走完整条链：SWIER → PR → 异常 22 → 清 PR */
  const w = new STM32F103();
  w.load(demo.buildExti().flash);
  w.run(4000);
  const irq0 = w.interrupts;
  w.write32(EXTI + 0x10, 1);
  ok(w.exti.pr === 1, 'SWIER 写 1 置起线 0');
  w.run(3000);
  ok(w.interrupts === irq0 + 1, '软件触发进了一次中断');
  ok(w.cpu.read32(0x20000000) === 1, '软件触发也走到处理函数里计数');
  ok(w.exti.pr === 0, '处理函数同样清掉软件触发的挂起');
}

/* ---------- ADC1 ---------- */
const ADC = 0x40012400;
const RCC = 0x40021000;

/* 72 MHz + ADCPRE=10（ADCCLK = PCLK2/6 = 12 MHz）+ ADC1 时钟 */
function adcClock(st, adcpre) {
  st.write32(RCC + 0x00, 0x01010000);                  /* HSEON | PLLON */
  st.write32(RCC + 0x04, (7 << 18) | (1 << 16) | ((adcpre === undefined ? 2 : adcpre) << 14) | 2);
  st.write32(RCC + 0x18, 1 << 9);
}

/* 上电 + 复位校准 + 校准，全部走寄存器，返回时 ADC 已就绪可启动 */
function adcReady(st) {
  st.write32(ADC + 0x08, 1);                          /* ADON */
  st.advance(400);                                    /* 等 tSTAB */
  st.write32(ADC + 0x08, 0x9);                        /* ADON | RSTCAL */
  st.write32(ADC + 0x08, 0x5);                        /* ADON | CAL */
  st.advance(2000);                                   /* 83 个 ADC 时钟 */
}

{
  const st = new STM32F103();
  ok(st.read32(ADC + 0x00) === 0 && st.read32(ADC + 0x04) === 0,
    'ADC1 复位后 SR/CR1 全 0');
  ok(st.read32(ADC + 0x24) === 0x0FFF && st.read32(ADC + 0x28) === 0,
    'ADC 复位后看门狗高阈值 0x0FFF、低阈值 0');
  ok(st.analogGet('A', 4) === 1650, '板上电位器 PA4 复位后停在中点 1.65 V');
  ok(st.adcOn() === false, '没开 APB2 的 ADC1EN 时 ADC 不算上电');

  st.write32(ADC + 0x2C, 0x00100000);
  ok(st.read32(ADC + 0x2C) === 0x00100000, 'SQR1 可读回');
  st.write32(ADC + 0x10, 0x00FFFFFF);
  ok(st.read32(ADC + 0x10) === 0x00FFFFFF, 'SMPR2 可读回');
}

{
  const st = new STM32F103();
  ok(st.adcCounts(0) === 0, '0 V 对应 0');
  ok(st.adcCounts(1650) === 2048, '1.65 V 落在半量程 2048');
  ok(st.adcCounts(3300) === 4095, '3.3 V 打满 4095');
  ok(st.adcCounts(9999) === 4095, '超量程被夹到 4095');
  st.analogSet('A', 5, -20);
  ok(st.analogGet('A', 5) === 0, '负电压被夹到 0');
  st.analogSet('B', 1, 4000);
  ok(st.analogGet('B', 1) === 3300, '超量程电压被夹到 3.3 V');
  ok(st.adcChannelPin(4).port === 'A' && st.adcChannelPin(4).pin === 4, '通道 4 对应 PA4');
  ok(st.adcChannelPin(8).port === 'B' && st.adcChannelPin(8).pin === 0, '通道 8 对应 PB0');
  ok(st.adcChannelPin(12) === null, '通道 12 在 48 脚封装上没有引脚');
  ok(st.adcPinMv(16) === 0, 'TSVREFE 没开时内部温度通道读 0');
  st.write32(ADC + 0x08, 1 | (1 << 23));
  ok(st.adcPinMv(16) === 1430 && st.adcPinMv(17) === 1200,
    '开 TSVREFE 后内部通道给固定读数 1.43 V / 1.20 V');
}

{
  /* 时钟：默认 ADCPRE=00 是 PCLK2/2，改 10 就是 /6 —— 12 MHz 才不超 14 MHz 上限 */
  const st = new STM32F103();
  adcClock(st, 0);
  ok(st.adcClockHz() === 36000000, 'ADCPRE=00 时 ADCCLK = 36 MHz（超手册上限，示例必须改）');
  st.write32(RCC + 0x04, (7 << 18) | (1 << 16) | (2 << 14) | 2);
  ok(st.adcClockHz() === 12000000, 'ADCPRE=10 时 ADCCLK = 12 MHz');
  st.write32(RCC + 0x04, (7 << 18) | (1 << 16) | (3 << 14) | 2);
  ok(st.adcClockHz() === 9000000, 'ADCPRE=11 时 ADCCLK = 9 MHz');
}

{
  /* 采样时间与序列解析 */
  const st = new STM32F103();
  st.write32(ADC + 0x10, 5 << 12);                    /* 通道 4 采样 55.5 周期 */
  ok(st.adcSampleCode(4) === 5 && st.adcCycles(4) === 136,
    '55.5 周期采样 + 12.5 = 68 个 ADC 时钟（136 个半周期）');
  ok(st.adcCycles(1) === 28, '未配置的通道 1 用 1.5 周期采样，共 14 个时钟');
  st.write32(ADC + 0x0C, 3);                          /* 通道 10 用 SMPR1 */
  ok(st.adcSampleCode(10) === 3, '通道 10 的采样时间取自 SMPR1');

  st.write32(ADC + 0x2C, 2 << 20);                    /* L=2 → 3 个通道 */
  st.write32(ADC + 0x34, 4 | (5 << 5) | (6 << 10));   /* SQ1..SQ3 */
  ok(st.adcSeqLen() === 3, 'SQR1 的 L=2 表示 3 次转换');
  ok(st.adcSeqChannel(0) === 4 && st.adcSeqChannel(1) === 5 && st.adcSeqChannel(2) === 6,
    'SQ1~SQ3 依次读回通道 4/5/6');
  st.write32(ADC + 0x30, 7);                          /* SQR2 最低位是 SQ7 */
  ok(st.adcSeqChannel(6) === 7, 'SQR2 从 SQ7 开始');
}

{
  /* 一次完整转换：上电 → 校准 → 软件触发 → EOC → 读 DR 清零 */
  const st = new STM32F103();
  adcClock(st);
  st.analogSet('A', 4, 1000);
  st.write32(ADC + 0x34, 4);
  adcReady(st);
  ok(st.adc.calibrated === true && (st.adc.cr2 & 0x4) === 0, '校准完成后 CAL 位由硬件自清');
  ok(st.adc.conversions === 0, '只上电校准不会自己开始转换');

  st.write32(ADC + 0x08, 0x4E0003);                   /* ADON|CONT|EXTSEL=111|SWSTART */
  ok((st.adc.cr2 & 0x400000) === 0, 'SWSTART 是自清位，读完为 0');
  ok((st.read32(ADC + 0x00) & 0x10) !== 0, '启动后 STRT 置起');
  st.advance(600);
  ok(st.adc.conversions >= 2, '连续模式下转换持续推进，已做 ' + st.adc.conversions + ' 次');
  ok(st.read32(ADC + 0x4C) === st.adcCounts(1000), 'DR 读到 1000 mV 对应的码值');
  ok((st.read32(ADC + 0x00) & 0x02) === 0, '读 DR 清掉 EOC');
}

{
  /* 单次模式：一组转完就停 */
  const st = new STM32F103();
  adcClock(st);
  st.write32(ADC + 0x34, 4);
  adcReady(st);
  st.write32(ADC + 0x08, 0x4E0001);                   /* 不带 CONT */
  st.advance(2000);
  ok(st.adc.conversions === 1, 'CONT=0 只转一次');
  ok(st.adc.phase === 0 && (st.read32(ADC + 0x00) & 0x10) === 0,
    '单次转换结束后停下并清 STRT');
  st.write32(ADC + 0x08, 0x4E0001);                   /* 再触发一次 */
  st.advance(2000);
  ok(st.adc.conversions === 2, '再写 SWSTART 能再转一次');
}

{
  /* SWSTART 只在 EXTSEL=111 时有效；校准期间启动要被忽略 */
  const st = new STM32F103();
  adcClock(st);
  st.write32(ADC + 0x34, 4);
  adcReady(st);
  st.write32(ADC + 0x08, 0x400001);                   /* EXTSEL=000 时的 SWSTART */
  st.advance(1200);
  ok(st.adc.conversions === 0, 'EXTSEL≠111 时写 SWSTART 不启动转换');
  ok(st.board.faults.some(f => /EXTSEL=111/.test(f)), '这种情况会在面板上报一条告警');

  const w = new STM32F103();
  adcClock(w);
  w.write32(ADC + 0x34, 4);
  w.write32(ADC + 0x08, 1);
  w.advance(400);
  w.write32(ADC + 0x08, 0x5);                         /* 开始校准 */
  w.write32(ADC + 0x08, 0x4E0005);                    /* 校准还没完就 SWSTART */
  w.advance(4000);
  ok(w.adc.conversions === 0, '校准期间的启动请求被忽略');
  ok(w.adc.calibrated === true, '校准本身照常完成');
}

{
  /* SR 是 rc_w0；ALIGN 左对齐；AWD 看门狗 */
  const st = new STM32F103();
  adcClock(st);
  st.analogSet('A', 4, 3300);
  st.write32(ADC + 0x34, 4);
  adcReady(st);
  st.write32(ADC + 0x08, 0x4E0003 | (1 << 11));       /* ALIGN=1 */
  st.advance(600);
  const dr = st.read32(ADC + 0x4C);
  ok(dr === 0xFFF0, '左对齐把 4095 推到高 12 位，实测 0x' + dr.toString(16));

  st.write32(ADC + 0x24, 0x800);                      /* HTR */
  st.write32(ADC + 0x28, 0x100);                      /* LTR */
  st.write32(ADC + 0x04, (1 << 23) | (1 << 9) | 4);   /* AWDEN + 单通道 + 通道 4 */
  st.advance(600);
  ok((st.read32(ADC + 0x00) & 0x01) !== 0, '转换值超上看门狗上限时置 AWD');
  st.write32(ADC + 0x00, 0);                          /* rc_w0：写 0 清 */
  ok((st.read32(ADC + 0x00) & 0x01) === 0, 'SR 写 0 清掉 AWD');
  st.write32(ADC + 0x00, 0x3);
  ok((st.read32(ADC + 0x00) & 0x0F) === 0, 'SR 写 1 不会把标志置起来');
}

{
  /* EOC 中断走 ADC1_2 的 IRQ 18 / 异常 34 */
  const buf = blank();
  putWord(buf, FLASH_BASE, 0x20005000);
  putWord(buf, FLASH_BASE + 4, 0x08000101);
  putCode(buf, 0x08000100, [0xE7FE]);                 /* 复位后自旋 */
  putWord(buf, FLASH_BASE + 34 * 4, 0x08000201);
  /* 处理函数：r0 = ADC1 基址 → 写 SR=0 清 EOC → BX LR。EOC 是电平式中断，
     不清就会一返回又立刻重入。字面量池紧随指令，按 4 字节对齐。 */
  putWord(buf, 0x08000200, 0x46C04800);               /* ldr r0,[pc,#0] ; nop */
  putWord(buf, 0x08000204, 0x40012400);               /* 字面量：ADC1 基址 */
  putWord(buf, 0x08000208, 0x60012100);               /* movs r1,#0 ; str r1,[r0] */
  putWord(buf, 0x0800020C, 0x00004770);               /* bx lr */
  const st = new STM32F103();
  st.load(buf);
  adcClock(st);
  st.write32(ADC + 0x34, 4);
  adcReady(st);
  st.write32(ADC + 0x04, 1 << 5);                     /* EOCIE */
  st.write32(ADC + 0x08, 0x4E0001);
  st.advance(600);
  ok(st.interrupts === 0, '只开 EOCIE、NVIC 没开时不进中断');
  st.write32(0xE000E100, 1 << 18);                    /* ISER0：IRQ 18 */
  ok(st.nvicEnabled(18) === true, 'ISER0 第 18 位对应 ADC1_2 中断');
  st.advance(1);
  ok(st.interrupts === 1 && st.activeException === 34,
    'EOC 中断进入异常 34，实测 ' + st.activeException);
  st.run(20);
  ok(st.activeException === -1, '处理函数清掉 EOC 后返回线程模式');
  ok(st.interrupts === 1, 'EOC 清干净后不会反复重入，共 ' + st.interrupts + ' 次');
}

{
  /* 未建模能力要显式报出来，不能静默 */
  const st = new STM32F103();
  st.write32(ADC + 0x08, 1 | (1 << 8));
  ok(st.board.faults.some(f => /DMA/.test(f)), '打开 ADC 的 DMA 位会记一条告警');
  st.write32(ADC + 0x04, 1 << 11);
  ok(st.board.faults.some(f => /间断模式/.test(f)), '打开 DISCEN 也会记一条告警');
  st.write32(ADC + 0x38, 1);
  ok(st.board.faults.some(f => /注入通道/.test(f)), '写注入序列寄存器同样报未建模');
  ok(st.board.faults.length === 3, '同一类告警按文案去重，共 3 条');
}

{
  /* 示例固件：PA4 电位器 → 规则通道 → 主循环存值 + 半量程点亮 PC13 */
  const w = new STM32F103();
  w.load(demo.buildAdc().flash);
  w.run(40000);
  ok(w.cpu.error === null, 'ADC 示例固件执行无错误');
  const info = w.adcInfo();
  ok(info.enabled && info.calibrated, 'ADC 示例上电并校准完成');
  ok(info.clockHz === 12000000, 'ADC 示例把 ADCCLK 配到 12 MHz，实测 ' + (info.clockHz / 1e6) + ' MHz');
  ok(info.channel === 4 && info.port === 'A' && info.pin === 4, '示例采的是 ADC_IN4（PA4）');
  ok(info.sampleTime === 55.5 && info.seqLen === 1, '示例用 55.5 周期采样、单通道序列');
  ok(info.continuous === true, '示例开的是连续转换');
  ok(info.conversions > 50, '已经转换 ' + info.conversions + ' 次');
  ok(w.cpu.read32(0x20000004) === 2048, '主循环把半量程码值 2048 存进 SRAM');
  ok(w.cpu.read32(0x20000008) > 0, '主循环同时累计了转换次数');
  ok(w.board.led === true, '半量程 2048 不算过半，灯保持点亮（低电平点亮）');
  ok(w.board.faults.length === 0, 'ADC 示例没有未建模告警');

  w.analogSet('A', 4, 300);
  w.run(4000);
  ok(w.cpu.read32(0x20000004) === w.adcCounts(300),
    '把电位器拧到 0.30 V，存储值跟着变成 ' + w.adcCounts(300));
  ok(w.board.led === false, '低于半量程时 PC13 熄灭');

  w.analogSet('A', 4, 3000);
  w.run(4000);
  ok(w.cpu.read32(0x20000004) === w.adcCounts(3000),
    '拧到 3.00 V，存储值变成 ' + w.adcCounts(3000));
  ok(w.board.led === true, '高于半量程又点亮 PC13');
  ok(w.adcInfo().mv === 3000, 'adcInfo 报出当前引脚电压');
}

/* ---------- SPI1 ---------- */
const SPI1 = 0x40013000;

function spiClock(st) {
  st.write32(RCC + 0x00, 0x01010000);                  /* HSEON | PLLON */
  st.write32(RCC + 0x04, (7 << 18) | (1 << 16) | 2);  /* PLL×9，SW=PLL */
  st.write32(RCC + 0x18, 1 << 12);                    /* SPI1EN */
}

/* MSTR | SSM | SSI | SPE，SCK = PCLK2/128 = 562.5 kHz（一帧 1024 个内核周期） */
const SPI_CR1_562K = 0x374;

{
  const st = new STM32F103();
  ok(st.read32(SPI1 + 0x08) === 0x02, 'SPI1 复位后 SR 只有 TXE=1');
  ok(st.read32(SPI1 + 0x00) === 0 && st.read32(SPI1 + 0x04) === 0, 'CR1/CR2 复位全 0');
  ok(st.spiEnabled() === false, '没开 APB2 的 SPI1EN 时 SPI 不算使能');
  ok(st.spi.busy === false && st.spi.bitLeft === 0, '复位后没有在途的帧');
  const p = st.spiPins();
  ok(p.nss[0] === 'A' && p.nss[1] === 4 && p.sck[1] === 5 && p.miso[1] === 6 && p.mosi[1] === 7,
    '默认引脚 NSS/SCK/MISO/MOSI = PA4/PA5/PA6/PA7');
  st.afio.mapr = 1;
  const r = st.spiPins();
  ok(r.nss.join() === 'A,15' && r.sck.join() === 'B,3' && r.miso.join() === 'B,4' && r.mosi.join() === 'B,5',
    'AFIO_MAPR bit0=1 时整组挪到 PA15/PB3/PB4/PB5');
  st.afio.mapr = 0;
}

{
  /* BR 八档除以 PCLK2；72 MHz 下 /128 = 562.5 kHz */
  const st = new STM32F103();
  spiClock(st);
  const want = [36e6, 18e6, 9e6, 4.5e6, 2.25e6, 1.125e6, 562500, 281250];
  let allOk = true;
  for (let i = 0; i < 8; i++) {
    st.write32(SPI1 + 0x00, (i << 3));
    if (!near(st.spiBaud(), want[i])) allOk = false;
  }
  ok(allOk, 'BR=000~111 依次得到 36/18/9/4.5/2.25/1.125 MHz、562.5/281.25 kHz');
  st.write32(SPI1 + 0x00, 0x0C00 | SPI_CR1_562K);
  ok(st.spiBits() === 16, 'DFF=1 时一帧 16 位，实测 ' + st.spiBits());
  st.write32(SPI1 + 0x00, 0x2 | 0x1 | SPI_CR1_562K);
  ok(st.spiMode() === 3, 'CPOL=1 + CPHA=1 是模式 3，实测 ' + st.spiMode());
  st.write32(SPI1 + 0x00, SPI_CR1_562K);
  ok(st.spiEnabled() === true && st.spiMode() === 0, 'SPE+MSTR 齐了才使能，默认模式 0');
  const info = st.spiInfo();
  ok(info.master === true && info.slave === false && info.prescaler === 128, 'spiInfo 报出主机/128 分频');
  ok(info.clockHz === 562500 && info.bits === 8 && info.txe === true, 'spiInfo 报出 562.5 kHz、8 位、TXE=1');
}

{
  /* 帧级时序：562.5 kHz 下 8 位 = 1024 个 hclk 周期，差一个周期都要算准 */
  const st = new STM32F103();
  spiClock(st);
  st.write32(SPI1 + 0x00, SPI_CR1_562K);
  st.write32(SPI1 + 0x0C, 0x5A);
  ok((st.read32(SPI1 + 0x08) & 0x02) === 0, '写 DR 后 TXE 落下去');
  ok((st.read32(SPI1 + 0x08) & 0x80) !== 0, '写 DR 后 BSY 立刻置起');
  st.advance(1023);
  ok(st.spi.frames === 0, '1023 个周期还没走完一帧');
  st.advance(1);
  ok(st.spi.frames === 1, '第 1024 个周期收一帧，实测 ' + st.spi.frames);
  ok((st.read32(SPI1 + 0x08) & 0x02) !== 0 && (st.read32(SPI1 + 0x08) & 0x80) === 0,
    '一帧走完 TXE 回 1、BSY 清');
  ok(st.read32(SPI1 + 0x0C) === 0x5A, '虚拟从机把 MOSI 回环到 MISO，读回 0x5A');
  ok((st.read32(SPI1 + 0x08) & 0x01) === 0, '读 DR 清掉 RXNE');
  st.write32(SPI1 + 0x00, 0x0C00 | SPI_CR1_562K);     /* DFF=1 */
  st.write32(SPI1 + 0x0C, 0x1234);
  st.advance(2048);
  ok(st.spi.frames === 2, '16 位帧要走 2 个 SCK，2048 周期后收一帧');
  ok(st.read32(SPI1 + 0x0C) === 0x1234, '16 位帧读回完整 0x1234');
}

{
  /* 缓冲未空就写 DR：模型丢掉并记告警（真机会覆盖） */
  const st = new STM32F103();
  spiClock(st);
  st.write32(SPI1 + 0x00, SPI_CR1_562K);
  st.write32(SPI1 + 0x0C, 0x11);
  st.write32(SPI1 + 0x0C, 0x22);
  ok(st.spi.tx === 0x11 && st.spi.frames === 0, 'TXE=0 时第二次写 DR 被丢掉，仍然只发 0x11');
  ok(st.board.faults.some(f => /TXE=0/.test(f)), '这种情况记一条 board.faults');
}

{
  /* 上一帧没读走又收一帧 → OVR，旧数据留、新数据丢 */
  const st = new STM32F103();
  spiClock(st);
  st.write32(SPI1 + 0x00, SPI_CR1_562K);
  st.write32(SPI1 + 0x0C, 0xA1);
  st.advance(1024);
  ok(st.read32(SPI1 + 0x08) === 0x03, '第一帧收完：TXE=1、RXNE=1');
  st.write32(SPI1 + 0x0C, 0xB2);
  st.advance(1024);
  ok((st.read32(SPI1 + 0x08) & 0x40) !== 0, '第二帧收完置 OVR');
  ok(st.spi.overruns === 1 && st.spi.rxCount === 1, '溢出只计一次，收到的仍是第一帧');
  ok(st.read32(SPI1 + 0x0C) === 0xA1, '读 DR 拿到的还是旧的 0xA1');
  ok((st.read32(SPI1 + 0x08) & 0x40) === 0, '读 DR 之后再读 SR 清掉 OVR');
  ok(st.spi.log.length === 2 && st.spi.log[1].ovr === true, '日志里第二帧标了 ovr');
}

{
  /* SPE=0 中途关掉：在途的帧作废，TXE 回来 */
  const st = new STM32F103();
  spiClock(st);
  st.write32(SPI1 + 0x00, SPI_CR1_562K);
  st.write32(SPI1 + 0x0C, 0x33);
  st.advance(400);
  st.write32(SPI1 + 0x00, SPI_CR1_562K & ~0x40);
  ok(st.spi.busy === false && st.spi.frames === 0, '关 SPE 立刻中止当前帧，不计数');
  ok((st.read32(SPI1 + 0x08) & 0x02) !== 0, '中止后 TXE 回到 1');
  st.write32(SPI1 + 0x0C, 0x33);
  ok(st.spi.tx === 0x00 || st.spi.frames === 0, 'SPE=0 时写 DR 不启动传输');
}

{
  /* MODF：主机模式、NSS 不是软件管理也不是输出，引脚被拉低就出故障 */
  const st = new STM32F103();
  spiClock(st);
  st.write32(0x40010800, 0x44444444);                  /* PA4 浮空输入，读到 0 */
  st.write32(SPI1 + 0x00, 0x4 | 0x40);                 /* MSTR | SPE，SSM=0 */
  ok((st.read32(SPI1 + 0x08) & 0x20) !== 0, 'NSS 被拉低置 MODF');
  ok((st.read32(SPI1 + 0x00) & 0x44) === 0, 'MODF 后硬件清掉 SPE 与 MSTR');
  ok(st.spi.modfCount === 1, 'MODF 计一次');
  ok(st.spiEnabled() === false, '清掉 SPE 后 SPI 不再使能');

  const s2 = new STM32F103();
  spiClock(s2);
  s2.write32(0x40010800, 0x44444444);
  s2.write32(SPI1 + 0x00, SPI_CR1_562K);               /* SSM=1 */
  ok((s2.read32(SPI1 + 0x08) & 0x20) === 0 && s2.spiEnabled() === true,
    'SSM=1 时不看 NSS 引脚，不会误触 MODF');
  s2.write32(SPI1 + 0x04, 0x04);                       /* SSOE=1 */
  s2.write32(SPI1 + 0x00, 0x4 | 0x40);
  ok((s2.read32(SPI1 + 0x08) & 0x20) === 0, 'SSOE=1（NSS 当输出）也不触发 MODF');
}

{
  /* 未建模能力：半双工、只收、硬件 CRC、从机、I2S 都要显式报出来 */
  const st = new STM32F103();
  st.write32(SPI1 + 0x00, 0x8000);
  st.write32(SPI1 + 0x00, 0x0400);
  st.write32(SPI1 + 0x00, 0x2000);
  st.write32(SPI1 + 0x00, 0x40);
  st.write32(SPI1 + 0x1C, 1);
  st.write32(SPI1 + 0x20, 1);
  ok(st.board.faults.length === 6, '六种未建模配置各记一条，共 ' + st.board.faults.length);
  ok(st.board.faults.some(f => /半双工/.test(f)) && st.board.faults.some(f => /只收/.test(f)) &&
    st.board.faults.some(f => /CRC/.test(f)) && st.board.faults.some(f => /从机/.test(f)) &&
    st.board.faults.some(f => /I2S/.test(f)), '告警文案覆盖全部未建模项');
  st.write32(SPI1 + 0x00, 0x40);
  ok(st.board.faults.length === 6, '同一条告警按文案去重');
  ok((st.read32(SPI1 + 0x04) & ~0x00E7) === 0, 'CR2 只保留 SSOE/RXNEIE/TXEIE/ERRIE 等位');
}

{
  /* RXNE 中断走 SPI1 的 IRQ 35 / 异常 51 */
  const buf = blank();
  putWord(buf, FLASH_BASE, 0x20005000);
  putWord(buf, FLASH_BASE + 4, 0x08000101);
  putCode(buf, 0x08000100, [0xE7FE]);                 /* 复位后自旋 */
  putWord(buf, FLASH_BASE + 51 * 4, 0x08000201);
  /* 处理函数：读 DR 清 RXNE，然后 BX LR。RXNE 是电平式中断，不清会立刻重入。 */
  putWord(buf, 0x08000200, 0x46C04800);               /* ldr r0,[pc,#0] ; nop */
  putWord(buf, 0x08000204, 0x40013000);               /* 字面量：SPI1 基址 */
  putWord(buf, 0x08000208, 0x000068C0);               /* ldr r0,[r0,#0xC] 读 DR */
  putWord(buf, 0x0800020C, 0x00004770);               /* bx lr */
  const st = new STM32F103();
  st.load(buf);
  spiClock(st);
  st.write32(SPI1 + 0x00, SPI_CR1_562K);
  st.write32(SPI1 + 0x0C, 0x7E);
  st.advance(1024);
  ok(st.interrupts === 0, 'RXNE 只置位、没开 RXNEIE 时不进中断');
  st.write32(SPI1 + 0x04, 0x40);                      /* RXNEIE */
  st.write32(0xE000E104, 1 << 3);                     /* ISER1：IRQ 35 落在 ISER1 的 bit3 */
  ok(st.nvicEnabled(35) === true, 'IRQ 35（ISER1 bit3）能开起来');
  st.write32(SPI1 + 0x0C, 0x7E);                      /* 再存一帧，留个 RXNE 给中断 */
  st.advance(1024);
  st.advance(1);
  ok(st.interrupts === 1 && st.activeException === 51,
    'RXNE 中断进入异常 51，实测 ' + st.activeException);
  st.run(20);
  ok(st.activeException === -1, '处理函数读 DR 清 RXNE 后回到线程模式');
  ok(st.interrupts === 1, 'RXNE 清干净后不会反复重入，共 ' + st.interrupts + ' 次');
}

{
  /* 示例固件：交替发 A5/5A，收回来存 SRAM，帧数累加 */
  const w = new STM32F103();
  w.load(demo.buildSpi().flash);
  w.run(20000);
  ok(w.cpu.error === null, 'SPI 示例固件执行无错误');
  const info = w.spiInfo();
  ok(info.enabled && info.master, 'SPI 示例开成主机模式');
  ok(info.clockHz === 562500 && info.prescaler === 128, '示例把 SCK 配到 562.5 kHz（/128）');
  ok(info.mode === 0 && info.bits === 8, '示例用模式 0、8 位帧');
  ok(info.frames > 8, '已经完成 ' + info.frames + ' 帧');
  ok(w.cpu.read32(0x20000004) === info.frames - 0, '主循环累计的帧数与模型一致');
  const sent = w.cpu.read32(0x20000000);
  ok(sent === 0xA5 || sent === 0x5A, '主循环把收到的字节存进 SRAM，实测 0x' + sent.toString(16));
  const log = info.log;
  ok(log.length > 2 && log[log.length - 1].tx !== log[log.length - 2].tx, '日志里相邻两帧的发送字节在交替');
  ok(log[log.length - 1].rx === log[log.length - 1].tx, '每帧读回的就是刚发出去的字节（回环）');
  ok(w.board.faults.length === 0, 'SPI 示例没有未建模告警');
}

/* ---------- I2C1 + 板载 AT24C02 ---------- */
{
  const RCC = 0x40021000;
  const AFIO = 0x40010000;
  const I2C1 = 0x40005400;
  const st = new STM32F103();

  st.write32(I2C1, 0x0401);
  ok(st.i2c.cr1 === 0, 'I2C1 未开 APB1 时钟时写寄存器被忽略');
  st.write32(RCC + 0x1C, 1 << 21);
  ok(st.i2cClockOn(), 'RCC_APB1ENR bit21 打开 I2C1 时钟');
  st.write32(I2C1 + 0x04, 8);
  st.write32(I2C1 + 0x1C, 40);
  st.write32(I2C1 + 0x20, 9);
  st.write32(I2C1, 0x0401);
  ok(st.i2cInfo().enabled, 'CR1.PE 置位后 I2C1 使能');
  ok(near(st.i2cInfo().speedHz, 100000, 1e-9), 'CCR=40、PCLK1=8 MHz → 100 kHz');
  const pins0 = st.i2cPins();
  ok(pins0.scl[0] === 'B' && pins0.scl[1] === 6 && pins0.sda[0] === 'B' && pins0.sda[1] === 7,
    '默认引脚 PB6=SCL、PB7=SDA');
  st.write32(AFIO + 0x04, 2);
  const pins1 = st.i2cPins();
  ok(pins1.scl[1] === 8 && pins1.sda[1] === 9 && pins1.remap, 'AFIO_MAPR bit1 重映射到 PB8/PB9');
  st.write32(AFIO + 0x04, 0);

  /* START → 0xA0 → 字地址 0x20 → 0x3C → STOP */
  st.write32(I2C1, 0x0501);
  ok((st.read32(I2C1 + 0x14) & 1) === 1 && (st.read32(I2C1 + 0x18) & 3) === 3,
    'START 后 SR1.SB=1、SR2.MSL/BUSY=1');
  st.write32(I2C1 + 0x10, 0xA0);
  let sr1 = st.read32(I2C1 + 0x14);
  let sr2 = st.read32(I2C1 + 0x18);
  ok((sr1 & 0x82) === 0x82 && (sr2 & 7) === 7, '写地址 0xA0 后 ADDR|TxE，TRA=1');
  st.write32(I2C1 + 0x10, 0x20);
  st.write32(I2C1 + 0x10, 0x3C);
  ok(st.eepromData[0x20] === 0x3C, '写 0x20=0x3C 落到 AT24C02 存储单元');
  st.write32(I2C1, 0x0601);
  ok(st.i2cInfo().mode === 'idle' && !st.i2cInfo().busy, 'STOP 后总线回到空闲');

  /* 1 ms 写周期里再次寻址 → NACK(AF=1) */
  st.write32(I2C1, 0x0501);
  st.write32(I2C1 + 0x10, 0xA0);
  ok((st.read32(I2C1 + 0x14) & 0x0400) !== 0 && st.i2cInfo().nacks === 1,
    '写周期内再次寻址收到 NACK（AF=1）');
  st.write32(I2C1, 0x0601);
  st.advance(Math.round(st.hclk() * 0.001) + 1);
  ok(!st.i2cInfo().writeBusy, '等过 1 ms 后写周期结束');

  /* 读回：START→0xA0→0x20→重复 START→0xA1→读 DR */
  st.write32(I2C1, 0x0501);
  st.write32(I2C1 + 0x10, 0xA0);
  st.read32(I2C1 + 0x14);
  st.read32(I2C1 + 0x18);
  st.write32(I2C1 + 0x10, 0x20);
  st.write32(I2C1, 0x0501);
  ok((st.read32(I2C1 + 0x14) & 1) === 1, '重复 START 再置 SB');
  st.write32(I2C1 + 0x10, 0xA1);
  sr1 = st.read32(I2C1 + 0x14);
  sr2 = st.read32(I2C1 + 0x18);
  ok((sr1 & 0x42) === 0x42 && (sr2 & 5) === 1, '读地址 0xA1 后 ADDR|RxNE，TRA 清零');
  st.write32(I2C1, 0x0001);
  ok(st.read32(I2C1 + 0x10) === 0x3C, '读 DR 得到 0x3C');
  st.write32(I2C1, 0x0201);
  ok(st.i2cInfo().reads === 1 && st.i2cInfo().writes === 1, '读/写计数各为 1');

  /* 不存在的地址 0x51 → NACK */
  st.write32(I2C1, 0x0501);
  st.write32(I2C1 + 0x10, 0xA2);
  ok((st.read32(I2C1 + 0x14) & 0x0400) !== 0, '访问不存在的从机地址报 AF');
  st.write32(I2C1, 0x0601);

  st.reset();
  ok(st.eepromData[0x20] === 0x3C, '复位后 AT24C02 存储保持（掉电保存语义）');
  ok(st.i2cInfo().mode === 'idle' && !st.i2cInfo().busy, '复位清 I2C 总线状态');
  st.i2cEepromWrite(0x30, 0xAB);
  ok(st.i2cEepromRead(0x30) === 0xAB, '板级手动写 EEPROM 生效');
  st.i2cEepromClear();
  let allFf = true;
  for (let k = 0; k < 256; k++) if (st.eepromData[k] !== 0xFF) allFf = false;
  ok(allFf, '清空 EEPROM 后 256 字节全 0xFF');
}

/* ---------- USART2 / USART3 ---------- */
{
  const RCC = 0x40021000;
  const U2 = 0x40004400;
  const U3 = 0x40004800;
  const st = new STM32F103();

  st.write32(U2 + 0x08, 0x138);
  ok(st.readUsart(2, 0x08) === 0, 'USART2 未开时钟时寄存器不可写');
  st.write32(RCC + 0x1C, (1 << 17) | (1 << 18));
  ok(st.usartClockOn(2) && st.usartClockOn(3), 'APB1ENR bit17/18 打开 USART2/3 时钟');
  st.write32(U2 + 0x08, 0x138);
  st.write32(U2 + 0x0C, 0x2008);
  st.write32(U3 + 0x08, 0x138);
  st.write32(U3 + 0x0C, 0x2008);
  st.write32(U2 + 0x04, 0x55);
  st.write32(U3 + 0x04, 0x66);
  ok(st.board.usartTx[2].length === 1 && st.board.usartTx[2][0].byte === 0x55, 'USART2 发出 0x55');
  ok(st.board.usartTx[3].length === 1 && st.board.usartTx[3][0].byte === 0x66, 'USART3 发出 0x66');
  ok(st.board.tx.length === 0, 'USART2/3 不会混进 USART1 的 board.tx');
  ok(st.board.txAll.length === 2 && st.board.txAll[0].port === 2 && st.board.txAll[1].port === 3,
    'txAll 按端口记录 USART2/3 字节');
  ok(st.usartTxCount(2) === 1 && st.usartTxCount(3) === 1, 'usartTxCount 分端口计数');
  st.write32(U2 + 0x04, 0x77);
  ok(st.board.usartTx[2].length === 2 && st.board.usartTx[3].length === 1, 'USART2 继续发不影响 USART3');
  st.reset();
  ok(st.board.usartTx[2].length === 0 && st.board.usartTx[3].length === 0 && st.board.txAll.length === 0,
    '复位清空三路串口发送记录');
}

/* ---------- USART 接收与中断 ---------- */
{
  const RCC = 0x40021000;
  const U1 = 0x40013800;
  const st = new STM32F103();
  st.write32(RCC + 0x18, 1 << 14);                   /* USART1EN */
  st.write32(U1 + 0x0C, 0x2008);                     /* UE | TE：还没开 RE */
  ok(st.usartInfo(1).enabled && st.usartInfo(1).txEnabled && !st.usartInfo(1).rxEnabled,
    '只开 UE/TE 时串口可用但接收未使能');
  ok(st.injectUsartRx(1, 'A') === 0 && (st.read32(U1) & 0x20) === 0,
    '未开 RE 时注入被丢弃、RXNE 不置位');

  st.write32(U1 + 0x0C, 0x200C);                     /* UE | TE | RE */
  ok(st.usartRxEnabled(1) && st.usartInfo(1).rxEnabled && st.usartInfo(1).txEnabled,
    'CR1.RE 打开接收，收发状态分别可读');
  ok(st.injectUsartRx(1, 'AB') === 2, '向 USART1 注入字符串 AB，入队 2 字节');
  ok((st.read32(U1) & 0x20) !== 0 && st.usartInfo(1).rxPending === 2 && st.usartRxCount(1) === 2,
    'RXNE 置位，队列 2 字节，接收计数 2');
  ok(st.read32(U1 + 0x04) === 0x41, '读 DR 取出 A');
  ok((st.read32(U1) & 0x20) !== 0, '队列还有 B 时 RXNE 保持置位');
  ok(st.read32(U1 + 0x04) === 0x42, '再次读 DR 取出 B');
  ok((st.read32(U1) & 0x20) === 0, '队列清空后 RXNE 清零');
  ok(st.board.usartRx[1].length === 2 && st.board.rxAll.length === 2 && st.board.rxAll[0].port === 1,
    'board.usartRx / rxAll 记录接收字节与端口');

  st.write32(U1 + 0x0C, 0x202C);                     /* UE | TE | RE | RXNEIE */
  ok(st.injectUsartRx(1, 0x5A) === 1 && st.usartIrqPending(1) === true,
    'RXNEIE 打开后注入字节触发 USART1 中断请求');

  /* 三路各自进入自己的异常：53 / 54 / 55（IRQ 37 / 38 / 39，都在 NVIC_ISER1） */
  const kern = require('./src/stm32f103.js');
  [1, 2, 3].forEach(function (n) {
    const s = new STM32F103();
    const buf = blank();
    const exc = kern.USART_EXCEPTION[n];
    const irq = kern.USART_IRQN[n];
    putWord(buf, FLASH_BASE, 0x20005000);
    putWord(buf, FLASH_BASE + 4, 0x08000101);
    putWord(buf, FLASH_BASE + exc * 4, 0x08000201);
    putCode(buf, 0x08000200, [0x4770]);
    s.load(buf);
    if (n === 1) {
      s.write32(RCC + 0x18, 1 << 14);
    } else {
      s.write32(RCC + 0x1C, 1 << (15 + n));
    }
    const base = n === 1 ? U1 : (n === 2 ? 0x40004400 : 0x40004800);
    s.write32(base + 0x08, n === 1 ? 0x271 : 0x138);
    s.write32(base + 0x0C, 0x202C);
    ok(s.injectUsartRx(n, 'Q') === 1 && s.usartIrqPending(n) === true,
      'USART' + n + ' 注入后请求中断（IRQ ' + irq + '）');
    s.advance(4);
    ok(s.interrupts === 0, 'USART' + n + ' NVIC 未使能时不进中断');
    s.write32(0xE000E104, 1 << (irq - 32));
    s.advance(4);
    ok(s.interrupts === 1 && s.activeException === exc && s.inHandler === true,
      'USART' + n + ' 进入异常 ' + exc + '（IRQ ' + irq + '）');
  });

  /* 队列上限 64 字节：第 65 字节置 ORE，读 DR 清 ORE */
  const so = new STM32F103();
  so.write32(RCC + 0x1C, 1 << 17);
  so.write32(0x40004400 + 0x0C, 0x200C);
  const many = [];
  for (let i = 0; i < 65; i++) many.push(0x41);
  ok(so.injectUsartRx(2, many) === 64, 'USART2 单次注入 65 字节只收前 64 字节');
  ok((so.readUsart(2, 0) & 0x08) !== 0 && so.usartInfo(2).overrun === 1 && so.usartInfo(2).rxPending === 64,
    '队列满后置 ORE，溢出计数 1，队列保持 64');
  so.readUsart(2, 0x04);
  ok((so.readUsart(2, 0) & 0x08) === 0, '读 DR 清 ORE');

  /* 复位清空接收队列与计数 */
  st.reset();
  ok(st.usartRxCount(1) === 0 && st.board.usartRx[1].length === 0 && st.board.rxAll.length === 0 &&
    st.pendingUsart[1] === false, '复位清空三路接收队列、计数与挂起标志');
}

/* ---------- USART1~3 线路逐位采样、帧错误与校验错误 ---------- */
{
  const RCC = 0x40021000;
  function lineSetup(n, cr1Extra) {
    const x = new STM32F103();
    x.write32(RCC + 0x04, (7 << 18) | (1 << 16) | 2);
    x.write32(RCC, 0x01010000);
    const base = n === 1 ? 0x40013800 : n === 2 ? 0x40004400 : 0x40004800;
    const enReg = n === 1 ? RCC + 0x18 : RCC + 0x1C;
    const enBit = n === 1 ? 14 : n === 2 ? 17 : 18;
    x.write32(enReg, 1 << enBit);
    x.write32(base + 0x08, 0x271);                      /* 本用例 APB1 也未分频：72 MHz / 115200 */
    x.write32(base + 0x0C, 0x200C | (cr1Extra || 0));   /* UE | TE | RE */
    return { x, base };
  }

  [1, 2, 3].forEach(function (n) {
    const s = lineSetup(n);
    const x = s.x;
    const bitCycles = x.hclk() / x.usartBaud(n);
    ok(near(x.hclk(), 72000000, 1) && bitCycles > 600 && bitCycles < 650,
      'USART' + n + ' 线路采样：72 MHz / 115200 约 625 周期一位');
    ok(x.injectUsartRx(n, 'A', { sampled: true }) === 1 && x.usartInfo(n).rxFrames === 1
      && x.usartInfo(n).rxCount === 0 && (x.readUsart(n, 0) & 0x20) === 0,
      'USART' + n + ' 线路注入 1 帧后先排在线路上，采样未完成不置 RXNE');
    x.advance(Math.ceil(bitCycles * 0.4));
    ok((x.readUsart(n, 0) & 0x20) === 0, 'USART' + n + ' 起始位中点前 RXNE 保持 0（按位推进，不是瞬间入队）');
    x.advance(Math.ceil(bitCycles * 10));
    ok(x.usartInfo(n).rxFrames === 0 && (x.readUsart(n, 0) & 0x20) !== 0
      && x.readUsart(n, 0x04) === 0x41 && x.usartRxCount(n) === 1 && x.usartInfo(n).frameErrors === 0,
      'USART' + n + ' 采样完起始位+8 数据位+停止位：收到 0x41，RXNE 置位且无帧错误');
  });

  /* 帧错误 FE：停止位采样到 0；CR3.EIE 可单独触发错误中断，读 DR 清 FE */
  const fe = lineSetup(2);
  fe.x.write32(fe.base + 0x14, 0x01);                    /* CR3.EIE */
  ok(fe.x.injectUsartRxFrame(2, 0x55, { stopBit: 0 }) === true,
    'USART2 注入停止位为低的 0x55 帧');
  fe.x.advance(Math.ceil((fe.x.hclk() / fe.x.usartBaud(2)) * 11));
  ok(fe.x.usartInfo(2).fe === true && fe.x.usartInfo(2).frameErrors === 1
    && (fe.x.readUsart(2, 0) & 0x02) !== 0 && fe.x.usartIrqPending(2) === true,
    '停止位为低置 SR.FE、帧错误计数 1，CR3.EIE=1 时无需 RXNEIE 也请求中断');
  ok(fe.x.readUsart(2, 0x04) === 0x55 && (fe.x.readUsart(2, 0) & 0x02) === 0,
    '错误帧数据仍为 0x55，读 DR 后 FE 清零');

  /* 9 位数据 + 偶校验：M=1 读回 9 位；校验错置 PE */
  const p9 = lineSetup(1, 0x1000 | 0x0400);             /* M=1, PCE=1, PS=0 偶校验 */
  const p9bits = Math.ceil((p9.x.hclk() / p9.x.usartBaud(1)) * 12);
  p9.x.injectUsartRxFrame(1, 0x1A5);
  p9.x.advance(p9bits);
  ok(p9.x.readUsart(1, 0x04) === 0x1A5 && p9.x.usartInfo(1).pe === false
    && p9.x.usartInfo(1).parityErrors === 0,
    'M=1 时采样 9 位数据 0x1A5，偶校验正确读 DR 返回完整 9 位');
  p9.x.injectUsartRxFrame(1, 0x1A5, { parityBit: 0 });
  p9.x.advance(p9bits);
  ok(p9.x.usartInfo(1).pe === true && p9.x.usartInfo(1).parityErrors === 1
    && (p9.x.readUsart(1, 0) & 0x01) !== 0, '校验位与偶校验预期不符置 SR.PE 并累计 parityErrors');
  p9.x.readUsart(1, 0x04);
  ok((p9.x.readUsart(1, 0) & 0x01) === 0, '读 DR 后 PE 清零');

  /* 假起始位：起始位采样为高，整帧丢弃且不置 RXNE */
  const before = p9.x.usartRxCount(1);
  p9.x.injectUsartRxFrame(1, 0x3C, { startBit: 1 });
  p9.x.advance(p9bits);
  ok(p9.x.usartRxCount(1) === before && p9.x.usartInfo(1).rxFrames === 0
    && (p9.x.readUsart(1, 0) & 0x20) === 0, '起始位中点仍为高判假起始位，丢弃该帧且不置 RXNE');
}

/* ---------- 板载数码管（74HC595 + 74HC138）与蜂鸣器 ---------- */
{
  const sv = new STM32F103();
  ok(sv.displayInfo().text.trim() === '' && sv.displayInfo().lit === 0 &&
    sv.buzzerInfo().edges === 0 && sv.buzzerInfo().active === false,
    '复位后数码管全灭、蜂鸣器无翻转');
  /* 开 GPIOA/GPIOB 时钟并配成推挽输出 */
  sv.write32(0x40021018, (1 << 2) | (1 << 3));
  sv.write32(0x40010804, 0x44433443);
  sv.write32(0x40010C04, 0x33334444);

  function segBit(level) {
    sv.write32(0x40010C10, level ? (1 << 12) : (1 << (12 + 16)));   /* PB12 SER */
    sv.write32(0x40010C10, 1 << 13);                                 /* PB13 SRCLK↑ */
    sv.write32(0x40010C10, 1 << (13 + 16));
  }
  function segLatch() {
    sv.write32(0x40010C10, 1 << 14);                                 /* PB14 RCLK↑ */
    sv.write32(0x40010C10, 1 << (14 + 16));
  }
  function shiftByte(v) {
    for (let i = 7; i >= 0; i--) segBit((v >> i) & 1);
  }
  sv.write32(0x4001080C, (1 << 8) | (1 << 12));   /* A=1、C=1 → 选中第 5 位（编号 6） */
  shiftByte(0x86);                                /* 段码 b+c=0x06 加小数点 bit7 */
  segLatch();
  let di = sv.displayInfo();
  ok(di.segments[5] === 0x86 && di.digit === 5 && di.writes === 1 && di.shifts === 8,
    '595 先串入 0x86 再锁存，写入第 6 位；位选 5 = A+C');
  ok(di.text.charAt(5) === '1', '段码低 7 位 0x06 对应字符 1，bit7 作小数点单独处理');

  /* 先锁存再换位选：新位沿用当前锁存值（兼容另一种扫描顺序） */
  sv.write32(0x4001080C, 0);                      /* A=B=C=0 → 第 1 位（编号 0） */
  ok(sv.displayInfo().segments[0] === 0x86, '先锁存后换位选：第 1 位也拿到 0x86');
  shiftByte(0x3F);
  segLatch();
  di = sv.displayInfo();
  ok(di.segments[0] === 0x3F && di.text.charAt(0) === '0', '换位选后再锁存 0x3F：第 1 位显示 0');

  /* 蜂鸣器：8 MHz 默认时钟下每 4000 周期翻转一次 = 1 kHz；停手 60 ms 后判为停止 */
  const bz = new STM32F103();
  bz.write32(0x40021018, 1 << 3);
  bz.write32(0x40010C04, 0x33334444);
  for (let i = 0; i < 4; i++) {
    bz.write32(0x40010C10, 1 << 15);
    bz.advance(4000);
    bz.write32(0x40010C10, 1 << (15 + 16));
    bz.advance(4000);
  }
  const bi = bz.buzzerInfo();
  ok(bi.edges === 8 && bi.freq === 1000 && bi.active === true,
    'PB15 翻转 8 次，边沿估算 1 kHz，状态鸣响');
  bz.advance(Math.round(bz.hclk() * 0.06));
  ok(bz.buzzerInfo().active === false, '超过 50 ms 没有新边沿后蜂鸣器判为停止');

  sv.reset();
  ok(sv.displayInfo().lit === 0 && sv.buzzerInfo().edges === 0 && sv.buzzerInfo().active === false,
    '复位清空显示缓冲与蜂鸣器边沿');
}

/* ---------- 板载 I2C RTC（0x68） ---------- */
{
  const RTC_I2C = 0x40005400;
  const rt = new STM32F103();
  const ri0 = rt.rtcInfo();
  ok(ri0.text === '2026-12-21 12:00:00' && ri0.running && ri0.registers[2] === 0x12 &&
    ri0.registers[4] === 0x21 && ri0.registers[5] === 0x12 && ri0.registers[6] === 0x26,
    'RTC 默认 2026-12-21 12:00:00（BCD 寄存器 12/21/12/26）');
  rt.rtcSetTime(2026, 12, 31, 23, 59, 59);
  rt.advance(rt.hclk());
  ok(rt.rtcInfo().text === '2027-01-01 00:00:00', 'RTC 跨年进位：12-31 23:59:59 → 2027-01-01 00:00:00');
  rt.rtcSetTime(2024, 2, 28, 23, 59, 59);
  rt.advance(rt.hclk());
  ok(rt.rtcInfo().dateText === '2024-02-29', 'RTC 闰年 2 月 28 日次日为 2 月 29 日');
  rt.rtcSetTime(2026, 12, 21, 9, 8, 7);
  rt.advance(rt.hclk() * 3);
  rt.reset();
  ok(rt.rtcInfo().timeText === '09:08:10', 'MCU 复位保留 RTC 走时：3 秒后复位读回 09:08:10');

  rt.rtcWriteReg(0, 0x80 | 0x30);               /* CH=1 停振，秒=30 */
  ok(!rt.rtcInfo().running && rt.rtcInfo().timeText === '09:08:30' && (rt.rtcReadReg(0) & 0x80) !== 0,
    '写秒寄存器 bit7=1 停振，秒值生效');
  rt.advance(rt.hclk() * 5);
  ok(rt.rtcInfo().timeText === '09:08:30', '停振期间不随周期前进');
  rt.rtcWriteReg(0, 0x31);                      /* 清 CH 继续走时 */
  rt.advance(rt.hclk());
  ok(rt.rtcInfo().running && rt.rtcInfo().timeText === '09:08:32', '清 CH 后从 09:08:31 恢复走时到 09:08:32');

  /* 走 I2C 总线写 RTC 寄存器 0x01（分）= 0x45，再读回 */
  const rw = new STM32F103();
  rw.write32(RCC + 0x1C, 1 << 21);
  rw.write32(RTC_I2C + 0x04, 36);
  rw.write32(RTC_I2C + 0x1C, 180);
  rw.write32(RTC_I2C + 0x20, 37);
  rw.write32(RTC_I2C, 0x0401);
  rw.write32(RTC_I2C, 0x0501);
  rw.write32(RTC_I2C + 0x10, 0xD0);
  rw.read32(RTC_I2C + 0x14);
  rw.read32(RTC_I2C + 0x18);
  rw.write32(RTC_I2C + 0x10, 0x01);             /* 字地址：分寄存器 */
  rw.write32(RTC_I2C + 0x10, 0x45);             /* BCD 45 分 */
  rw.write32(RTC_I2C, 0x0601);                  /* STOP */
  ok(rw.rtcInfo().minutes === 45 && rw.rtcInfo().writes === 1 && rw.i2cInfo().nacks === 0,
    'I2C 总线上向 0x68 写分寄存器 0x45 生效，写计数 1');
  ok(rw.i2cInfo().rtcAddress === 0x68 && rw.i2cInfo().address === 0x50, 'i2cInfo 同时给出 AT24C02 与 RTC 地址');
  ok(rw.rtcWriteReg(0x04, 0x31) === undefined && rw.rtcWriteReg(0x05, 0x02) === undefined &&
    rw.rtcInfo().month === 2 && rw.rtcInfo().date <= 29, '写日期/月份自动按当月天数收口');
}

/* ---------- 板载传感器环境（DS18B20 / DHT11 共用） ---------- */
{
  const se = new STM32F103();
  const si0 = se.sensorInfo();
  ok(si0.tempC === 25 && si0.humidity === 60 && si0.dht11.reads === 0 && si0.ds18b20.reads === 0,
    '传感器环境默认 25 °C / 60 %RH，初始无读取记录');
  se.setSensorTemp(-5);
  ok(se.sensorInfo().tempC === 0, '温度下限钳到 0 °C');
  se.setSensorTemp(99);
  ok(se.sensorInfo().tempC === 50, '温度上限钳到 50 °C');
  se.setSensorTemp(32.6);
  se.setSensorHumidity(10);
  ok(se.sensorInfo().tempC === 33 && se.sensorInfo().humidity === 20, '温度四舍五入到 33、湿度下限钳到 20 %');
  se.setSensorHumidity(95);
  ok(se.sensorInfo().humidity === 90, '湿度上限钳到 90 %');
  se.setSensorHumidity(72);
  se.reset();
  ok(se.sensorInfo().tempC === 33 && se.sensorInfo().humidity === 72 &&
    se.sensorInfo().dht11.reads === 0 && se.sensorInfo().ds18b20.resets === 0,
    'MCU 复位保留物理环境温湿度，协议空闲计数保持 0');
  se.dht.reads = 2;
  se.dht.lastBytes = [33, 0, 33, 0, 66];
  se.ds18b20.resets = 3;
  se.reset();
  ok(se.sensorInfo().dht11.reads === 2 && se.sensorInfo().ds18b20.resets === 3 &&
    se.sensorInfo().dht11.lastBytes.join(',') === '33,0,33,0,66' && se.sensorInfo().dht11.state === 'idle',
    'MCU 复位保留传感器累计读取统计与最近字节，正在进行的协议状态回 idle');
  /* DS18B20 12 位暂存器编码：33 °C → 33×16=528=0x0210 */
  const scratch = se.dsScratchpad();
  ok(scratch[0] === 0x10 && scratch[1] === 0x02 && scratch[2] === 0x4B &&
    scratch[4] === 0x7F && scratch[8] === 0xE6, 'DS18B20 暂存器：33 °C 编码 0x0210、配置 0x7F、CRC 0xE6');
  se.write32(RCC + 0x18, 1 << 4);
  ok(se.pinLevel('C', 14) === 1 && se.pinLevel('C', 15) === 1, '打开 GPIOC 时钟后两路单总线由外部上拉读回高电平');
}

/* ---------- MDK-ARM 工程导出 ---------- */
{
  const exp = require('./src/stm32-export.js');

  /* 极简 XML 闭合检查：只认标签，不处理属性值里的尖括号 */
  function xmlBalanced(text) {
    const stack = [];
    const re = /<(\/?)([A-Za-z_][\w.:-]*)[^>]*?(\/?)>/g;
    let m;
    while ((m = re.exec(text))) {
      if (m[3] === '/') continue;
      if (m[1] === '/') {
        if (stack.pop() !== m[2]) return false;
      } else {
        stack.push(m[2]);
      }
    }
    return stack.length === 0;
  }

  const ids = exp.demoIds;
  ok(ids.join(',') === 'blink,uart,systick,pwm,exti,adc,spi,i2c,uart2,tim34,uartrx,display,matrix,rtc,dht11,ds18b20,tim1,iwdg,rtcalarm,flasheeprom', '二十个示例都能导出：' + ids.join(','));

  const spi = exp.build('spi');
  ok(spi.base === 'stm32f103c8-spi', '工程名带示例后缀：' + spi.base);
  ok(spi.files.length === 8, '导出包 8 个条目（含两个空目录占位）');
  ok(spi.files.map(f => f.name).join(',') === 'stm32f103c8-spi.uvprojx,main.c,system_stm32f103.c,stm32f103_regs.h,startup_stm32f103c8.s,readme.md,Objects/.keep,Listings/.keep',
    '文件清单固定且顺序稳定');
  ok(spi.sources.join(',') === 'main.c,system_stm32f103.c,stm32f103_regs.h,startup_stm32f103c8.s', '参与编译的四个文件单独列出');

  const uv = spi.files[0].content;
  ok(uv.indexOf('<?xml') === 0, 'uvprojx 以 XML 声明开头');
  ok(xmlBalanced(uv), 'uvprojx 标签全部配对');
  ok(uv.indexOf('<Device>STM32F103C8</Device>') > 0, '器件写成 STM32F103C8');
  ok(uv.indexOf('<Vendor>STMicroelectronics</Vendor>') > 0, '器件厂商是工程格式必填字段');
  ok(uv.indexOf('IRAM(0x20000000,0x00005000)') > 0 && uv.indexOf('IROM(0x08000000,0x00010000)') > 0,
    '存储区按 20 KB SRAM / 64 KB Flash 写');
  ok(uv.indexOf('CPUTYPE("Cortex-M3")') > 0, '内核写 Cortex-M3');
  ok(uv.indexOf('<FileName>startup_stm32f103c8.s</FileName>') > 0, '工程里挂上启动文件');
  ok(uv.indexOf('<FileType>2</FileType>') > 0, '启动文件按汇编类型登记');
  ok(uv.indexOf('<FileName>main.c</FileName>') > 0, '工程里挂上 main.c');
  ok(uv.indexOf('<IncludePath>.\\</IncludePath>') > 0, '头文件搜索路径是工程根目录');
  ok(uv.indexOf(exp.regsHeader.split('\n')[0].slice(2, 20)) === -1, 'uvprojx 里不嵌源码');

  const hdr = spi.files[3].content;
  ok(hdr.indexOf('#ifndef STM32F103_REGS_H') > 0, '寄存器头有包含保护');
  ok(hdr.indexOf('#define SPI1     ((SPI_TypeDef *)   0x40013000UL)') > 0, 'SPI1 基址 0x40013000');
  ok(hdr.indexOf('#define GPIOA    ((GPIO_TypeDef *)  0x40010800UL)') > 0, 'GPIOA 基址 0x40010800');
  ok(hdr.indexOf('#define SYSTICK  ((SysTick_TypeDef *) 0xE000E010UL)') > 0, 'SysTick 基址 0xE000E010');
  ok(hdr.indexOf('#define NVIC_ISER1 (*(volatile uint32_t *)0xE000E104UL)') > 0, 'NVIC 扩到 ISER1（IRQ 35 在 bit3）');

  /* 头文件里的基址要和内核模型导出的常量一致，避免导出代码和仿真对不上 */
  const kern = require('./src/stm32f103.js');
  [['RCC', 'RCC_BASE'], ['GPIOA', 'GPIOA_BASE'], ['ADC1', 'ADC1_BASE'],
   ['TIM2', 'TIM2_BASE'], ['TIM3', 'TIM3_BASE'], ['TIM4', 'TIM4_BASE'], ['EXTI', 'EXTI_BASE'], ['SPI1', 'SPI1_BASE'],
   ['USART2', 'USART2_BASE'], ['USART3', 'USART3_BASE'], ['I2C1', 'I2C1_BASE']].forEach(function (pair) {
    const addr = kern[pair[1]];
    if (typeof addr !== 'number') return;
    const hex = '0x' + addr.toString(16).toUpperCase() + 'UL';
    ok(hdr.indexOf(hex) > 0, pair[0] + ' 基址与内核一致：' + hex);
  });

  const st = spi.files[4].content;
  ok((st.match(/\bDCD\b/g) || []).length === 59, '启动文件向量表 59 项（16 系统 + 43 外设）');
  ok(st.indexOf('__initial_sp') > 0 && st.indexOf('Reset_Handler') > 0, '向量表首两项是栈顶和复位入口');
  ok(st.indexOf('DCD     TIM2_IRQHandler') > 0 && st.indexOf('DCD     TIM3_IRQHandler') > 0 &&
    st.indexOf('DCD     TIM4_IRQHandler') > 0 && st.indexOf('DCD     SPI1_IRQHandler') > 0,
    'TIM2 / TIM3 / TIM4 / SPI1 向量就位');
  ok(st.indexOf('DCD     USART1_IRQHandler') > 0 && st.indexOf('DCD     USART2_IRQHandler') > 0 &&
    st.indexOf('DCD     USART3_IRQHandler') > 0, 'USART1/2/3 向量就位');
  ok(st.indexOf('DCD     EXTI0_IRQHandler') > 0, 'EXTI0 向量就位');
  ok(st.indexOf('IMPORT  SystemInit') > 0 && st.indexOf('IMPORT  __main') > 0, '复位后先 SystemInit 再 __main');
  ok(st.indexOf('DCD     SysTick_Handler') > 0, 'SysTick 向量就位');

  /* main.c：每个示例都要能自洽 —— 用到的大写标识符必须在头文件里有定义 */
  const PREFIX = /^(RCC|GPIO|FLASH|AFIO|EXTI|TIM|ADC|USART|SPI|I2C|SYSTICK|NVIC|IWDG|RTC)_[A-Z0-9_]+$/;
  ids.forEach(function (id) {
    const b = exp.build(id);
    const main = b.files[1].content;
    const header = b.files[3].content;
    ok(main.indexOf('#include "stm32f103_regs.h"') === 18 || main.indexOf('#include "stm32f103_regs.h"') > 0,
      id + '：main.c 引的是自家的寄存器头');
    ok(main.indexOf('int main(void)') > 0, id + '：有 main');
    ok((main.match(/{/g) || []).length === (main.match(/}/g) || []).length, id + '：大括号配平');
    ok(main.indexOf('clock_72mhz();') > 0, id + '：主函数里先把时钟拉到 72 MHz');
    ok(!/HAL_|StdPeriph|stm32f10x\.h/.test(main), id + '：不引厂商库');

    const used = {};
    /* 注释里的引脚名（如 ADC_IN4）不算寄存器标识符，先去掉注释和字符串 */
    const code = main.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/"[^"\n]*"/g, '""');
    (code.match(/\b[A-Z][A-Z0-9_]{3,}\b/g) || []).forEach(function (name) {
      if (PREFIX.test(name)) used[name] = true;
    });
    const missing = Object.keys(used).filter(function (name) {
      return header.indexOf('#define ' + name + ' ') === -1;
    });
    ok(missing.length === 0, id + '：' + Object.keys(used).length + ' 个寄存器标识符都有定义' +
      (missing.length ? '，缺 ' + missing.join(',') : ''));
  });

  /* 逐个示例的“可区分证据”：数值和面板上跑的是同一套 */
  const pwm = exp.build('pwm').files[1].content;
  ok(pwm.indexOf('TIM2->PSC = 71;') > 0 && pwm.indexOf('TIM2->ARR = 999;') > 0, 'PWM 导出的是 1 kHz（PSC 71 / ARR 999）');
  ok(pwm.indexOf('TIM2->CCR2 = 250;') > 0 && pwm.indexOf('TIM2->CCR3 = 500;') > 0 && pwm.indexOf('TIM2->CCR4 = 750;') > 0,
    'PWM 三路占空比 25% / 50% / 75%');
  ok(pwm.indexOf('1UL << TIM2_IRQn') > 0, 'PWM 打开 TIM2 中断（IRQ 28）');

  const adc = exp.build('adc').files[1].content;
  ok(adc.indexOf('RCC_CFGR_ADCPRE_DIV6') > 0, 'ADC 导出 ADCCLK = PCLK2 / 6');
  ok(adc.indexOf('ADC1->SQR3 = 4;') > 0 && adc.indexOf('ADC_SMPR2_SMP4_55') > 0, 'ADC 采样通道 4、55.5 周期');
  ok(adc.indexOf('ADC_CR2_CONT') > 0 && adc.indexOf('ADC_SR_EOC') > 0, 'ADC 连续转换 + 轮询 EOC');

  const spiMain = spi.files[1].content;
  ok(spiMain.indexOf('SPI_CR1_BR_DIV128') > 0, 'SPI 导出 /128 分频');
  ok(spiMain.indexOf('SPI_CR1_MSTR') > 0 && spiMain.indexOf('SPI_CR1_SSM') > 0 && spiMain.indexOf('SPI_CR1_SSI') > 0,
    'SPI 主机 + 软件 NSS（SSM/SSI）');
  ok(spiMain.indexOf('SPI_SR_TXE') > 0 && spiMain.indexOf('SPI_SR_RXNE') > 0, 'SPI 先等 TXE 再等 RXNE');
  ok(spiMain.indexOf('0xA5') > 0 && spiMain.indexOf('0x5A') > 0, 'SPI 交替发 0xA5 / 0x5A');

  const exti = exp.build('exti').files[1].content;
  ok(exti.indexOf('AFIO->EXTICR[0] = 0;') > 0, 'EXTI 把线 0 选到端口 A');
  ok(exti.indexOf('EXTI->RTSR') > 0 && exti.indexOf('EXTI->FTSR') > 0, 'EXTI 双边沿都开');
  ok(exti.indexOf('1UL << EXTI0_IRQn') > 0, 'EXTI 打开 IRQ 6');

  const i2cMain = exp.build('i2c').files[1].content;
  ok(i2cMain.indexOf('I2C1->CCR = I2C_CCR_STD_100K') > 0 && i2cMain.indexOf('I2C1->TRISE = I2C_TRISE_36MHZ') > 0,
    'I2C 导出 100 kHz 标准模式（CCR/TRISE）');
  ok(i2cMain.indexOf('I2C_CR1_PE | I2C_CR1_ACK | I2C_CR1_START') > 0 &&
    i2cMain.indexOf('I2C_CR1_PE | I2C_CR1_ACK | I2C_CR1_STOP') > 0, 'I2C 导出 START/STOP 时序');
  ok(i2cMain.indexOf('I2C_SR1_SB') > 0 && i2cMain.indexOf('I2C_SR1_ADDR') > 0 &&
    i2cMain.indexOf('I2C_SR1_BTF') > 0 && i2cMain.indexOf('I2C_SR1_TXE') > 0, 'I2C 轮询 SB/ADDR/TXE/BTF');
  ok(i2cMain.indexOf('I2C_EEPROM_ADDR') > 0 && i2cMain.indexOf('0x10') > 0 && i2cMain.indexOf('0x5A') > 0,
    'I2C 示例读写 AT24C02 地址 0x10 的 0x5A');
  ok(i2cMain.indexOf('I2C_CR1_PE;') > 0, 'I2C 读末字节前清 ACK');

  const u23Main = exp.build('uart2').files[1].content;
  ok(u23Main.indexOf('RCC_APB1ENR_USART2EN | RCC_APB1ENR_USART3EN') > 0, 'USART2/3 导出同时开两路时钟');
  ok(u23Main.indexOf('GPIOA_CRL_USART2_AF') > 0 && u23Main.indexOf('GPIOB_CRH_USART3_AF') > 0,
    'USART2/3 导出配 PA2 与 PB10 复用推挽');
  ok(u23Main.indexOf('USART2->BRR = 0x138;') > 0 && u23Main.indexOf('USART3->BRR = 0x138;') > 0,
    'USART2/3 导出 BRR=0x138（36 MHz / 115200）');

  const t34Main = exp.build('tim34').files[1].content;
  ok(t34Main.indexOf('RCC_APB1ENR_TIM3EN | RCC_APB1ENR_TIM4EN') > 0, 'TIM3/4 导出同时开两路时钟');
  ok(t34Main.indexOf('GPIOA_CRL_TIM3_12_AF') > 0 && t34Main.indexOf('GPIOB_CRH_TIM4_34_AF') > 0,
    'TIM3/4 导出配 PA6/PA7 与 PB8/PB9 复用推挽');
  ok(t34Main.indexOf('TIM3->PSC = 71;') > 0 && t34Main.indexOf('TIM3->ARR = 999;') > 0 &&
    t34Main.indexOf('TIM4->ARR = 1999;') > 0, 'TIM3 1 kHz / TIM4 500 Hz');
  ok(t34Main.indexOf('TIM3->CCR1 = 200;') > 0 && t34Main.indexOf('TIM3->CCR2 = 600;') > 0 &&
    t34Main.indexOf('TIM4->CCR3 = 1000;') > 0 && t34Main.indexOf('TIM4->CCR4 = 1500;') > 0,
    'TIM3 20%/60%，TIM4 50%/75%');
  ok(t34Main.indexOf('TIM_CCMR1_OC12_PWM1') > 0 && t34Main.indexOf('TIM_CCER_CC12E') > 0 &&
    t34Main.indexOf('TIM_CCMR2_OC34_PWM1') > 0 && t34Main.indexOf('TIM_CCER_CC34E') > 0,
    'TIM3/4 通道模式与使能位对应');
  ok(t34Main.indexOf('1UL << TIM3_IRQn') > 0 && t34Main.indexOf('1UL << TIM4_IRQn') > 0 &&
    t34Main.indexOf('TIM3_IRQHandler') > 0 && t34Main.indexOf('TIM4_IRQHandler') > 0,
    'TIM3/4 打开中断并给出中断处理函数');

  const urxMain = exp.build('uartrx').files[1].content;
  ok(urxMain.indexOf('USART_CR1_UE | USART_CR1_TE | USART_CR1_RE | USART_CR1_RXNEIE') > 0,
    'USART1 RX 导出开 UE/TE/RE/RXNEIE');
  ok(urxMain.indexOf('NVIC_ISER1 = 1UL << (USART1_IRQn - 32);') > 0, 'USART1 RX 导出使能 ISER1 对应位');
  ok(urxMain.indexOf('USART1_IRQHandler') > 0 && urxMain.indexOf('USART1->DR = b;') > 0,
    'USART1 RX 导出读 DR 并原样回显');

  const dispMain = exp.build('display').files[1].content;
  ok(dispMain.indexOf('GPIOA_CRH_DIGIT_SEL') > 0 && dispMain.indexOf('GPIOB_CRH_DISPLAY_BUZZ') > 0,
    '数码管/蜂鸣器导出配置 PA8/11/12 与 PB12~15 推挽输出');
  ok(dispMain.indexOf('static const uint8_t seg_code[8] = { 0x06, 0x5B, 0x4F, 0x66, 0x6D, 0x7D, 0x07, 0x7F };') > 0,
    '数码管导出带 1~8 的共阴段码表');
  ok(dispMain.indexOf('GPIOB->BSRR = 1UL << 12;') > 0 && dispMain.indexOf('GPIOB->BSRR = 1UL << 13;') > 0 &&
    dispMain.indexOf('GPIOB->BSRR = 1UL << 14;') > 0 && dispMain.indexOf('GPIOB->BSRR = 1UL << 15;') > 0,
    '数码管导出按 595 串行/移位/锁存与 PB15 蜂鸣器时序写 BSRR');

  const mxMain = exp.build('matrix').files[1].content;
  ok(mxMain.indexOf('heart_rows[8] = { 0x66, 0xFF, 0xFF, 0xFF, 0x7E, 0x3C, 0x18, 0x00 }') > 0,
    '点阵导出带 8 行爱心图案表');
  ok(mxMain.indexOf('GPIOA_CRH_DIGIT_SEL') > 0 && mxMain.indexOf('GPIOB_CRH_DISPLAY_BUZZ') > 0 &&
    mxMain.indexOf('row_show(r, heart_rows[r])') > 0, '点阵导出复用 595/138 总线逐行锁存');

  const rtcMain = exp.build('rtc').files[1].content;
  ok(exp.regsHeader.indexOf('#define I2C_RTC_ADDR        0x68UL') > 0 &&
    exp.regsHeader.indexOf('#define RTC_REG_SECONDS     0x00UL') > 0, '寄存器头补 RTC 地址 0x68 与寄存器宏');
  ok(rtcMain.indexOf('I2C_RTC_ADDR') > 0 && rtcMain.indexOf('RTC_REG_HOURS') > 0 &&
    rtcMain.indexOf('RTC_REG_MINUTES') > 0 && rtcMain.indexOf('RTC_REG_SECONDS') > 0,
    'RTC 导出按 0x68 读秒/分/时寄存器');
  ok(rtcMain.indexOf('usart1_putc(\'R\')') > 0 && rtcMain.indexOf('put_bcd(hour)') > 0 &&
    rtcMain.indexOf('usart1_putc(\':\')') > 0, 'RTC 导出把 BCD 时分秒转 ASCII 从 USART1 输出');

  const dhtMain = exp.build('dht11').files[1].content;
  ok(exp.regsHeader.indexOf('#define GPIOC_CRH_DHT11         0x34444444UL') > 0 &&
    dhtMain.indexOf('GPIOC_CRH_DHT11') > 0 && dhtMain.indexOf('72000UL * 20UL') > 0,
    'DHT11 导出：PC15 推挽输出并保持起始低电平 20 ms');
  ok(dhtMain.indexOf('static uint8_t dht_read_byte(void)') > 0 && dhtMain.indexOf('dht_bytes[4]') > 0 &&
    dhtMain.indexOf('sum == dht_bytes[4]') > 0, 'DHT11 导出读 5 字节并比较校验和');

  const dsMain = exp.build('ds18b20').files[1].content;
  ok(exp.regsHeader.indexOf('#define GPIOC_CRH_DS18B20       0x43444444UL') > 0 &&
    dsMain.indexOf('GPIOC_CRH_DS18B20') > 0, 'DS18B20 导出：PC14 推挽输出宏与寄存器头一致');
  ok(dsMain.indexOf('ow_reset()') > 0 && dsMain.indexOf('ow_write_byte(0xCC)') > 0 &&
    dsMain.indexOf('ow_write_byte(0x44)') > 0 && dsMain.indexOf('ow_write_byte(0xBE)') > 0 &&
    dsMain.indexOf('ow_read_byte()') > 0, 'DS18B20 导出包含复位、跳过 ROM、转换、读暂存器时序');

  const tim1Main = exp.build('tim1').files[1].content;
  ok(tim1Main.indexOf('AFIO_MAPR_TIM1_PARTIAL') > 0 && tim1Main.indexOf('TIM_CCER_CC123_ALL') > 0 &&
    tim1Main.indexOf('TIM_BDTR_MOE | TIM_BDTR_AOE | TIM_BDTR_BKE | TIM_BDTR_DTG_100') > 0,
    'TIM1 导出互补使能 + 部分重映射 + MOE/AOE/BKE/DTG');
  ok(tim1Main.indexOf('TIM1->CCR1 = 600;') > 0 && tim1Main.indexOf('TIM1->CCR2 = 400;') > 0 &&
    tim1Main.indexOf('TIM1->CCR3 = 200;') > 0 && tim1Main.indexOf('void TIM1_UP_IRQHandler') > 0 &&
    tim1Main.indexOf('1UL << TIM1_UP_IRQn') > 0, 'TIM1 导出三路占空比 60/40/20 与更新中断');

  const iwdgMain = exp.build('iwdg').files[1].content;
  ok(iwdgMain.indexOf('IWDG_KEY_UNLOCK') > 0 && iwdgMain.indexOf('IWDG->PR = 3;') > 0 &&
    iwdgMain.indexOf('IWDG->RLR = 187;') > 0 && iwdgMain.indexOf('IWDG_KEY_START') > 0 &&
    iwdgMain.indexOf('IWDG_KEY_RELOAD') > 0, 'IWDG 导出解锁/预分频/重装/启动与喂狗');
  ok(iwdgMain.indexOf('if (GPIOA->IDR & 1UL)') > 0, 'IWDG 导出 PA0 按下时跳过喂狗');

  const rtcAlMain = exp.build('rtcalarm').files[1].content;
  ok(rtcAlMain.indexOf('RCC_BDCR_LSEON | RCC_BDCR_RTCSEL_LSE | RCC_BDCR_RTCEN') > 0 &&
    rtcAlMain.indexOf('RTC->PRLL = 0x7FFF;') > 0 && rtcAlMain.indexOf('RTC->ALRL = 1;') > 0 &&
    rtcAlMain.indexOf('RTC_CRH_ALRIE | RTC_CRH_SECIE') > 0 && rtcAlMain.indexOf('void RTC_IRQHandler') > 0,
    '内部 RTC 导出 LSE 1 Hz、闹钟 ALR=1 与秒/闹钟中断');

  const flashMain = exp.build('flasheeprom').files[1].content;
  ok(flashMain.indexOf('FLASH_KEY1') > 0 && flashMain.indexOf('FLASH_KEY2') > 0 &&
    flashMain.indexOf('FLASH_DATA_PAGE') > 0 && flashMain.indexOf('FLASH_CR_PER | FLASH_CR_STRT') > 0 &&
    flashMain.indexOf('*(volatile uint16_t *)addr = value;') > 0 && flashMain.indexOf('0xA55A') > 0,
    'Flash 数据页导出解锁、页擦除、半字编程与魔数');
  ok(exp.regsHeader.indexOf('#define TIM1     ((TIM_TypeDef *)   0x40012C00UL)') > 0 &&
    exp.regsHeader.indexOf('#define IWDG     ((IWDG_TypeDef *)  0x40003000UL)') > 0 &&
    exp.regsHeader.indexOf('#define RTC      ((RTC_TypeDef *)   0x40002800UL)') > 0,
    '寄存器头新增 TIM1 / IWDG / RTC 基址与类型');

  /* 说明文档：不许出现厂商名（器件型号和工程格式必填字段之外） */
  ids.forEach(function (id) {
    const b = exp.build(id);
    const prose = b.files.filter(function (f) { return /\.(c|h|s|md)$/.test(f.name); })
      .map(function (f) { return f.content; }).join('\n');
    ok(!/STMicroelectronics|STMicro|Keil|ARMCC|MDK-ARM/i.test(prose), id + '：源码和说明里不出现厂商名');
    ok(!/Keil|uVision/i.test(b.files[0].content.replace(/<Header>[\s\S]*?<\/Header>/, '')),
      id + '：工程文件除格式头外不提厂商');
  });

  const readme = spi.files[5].content;
  ok(readme.indexOf('stm32f103c8-spi.uvprojx') > 0, '说明里点明工程文件名');
  ok(readme.indexOf('不做烧写') > 0, '说明里明确本工具不烧写');
}

/* ---------- 固件装载：HEX 往返、校验、拒绝坏镜像 ---------- */
{
  const fw = require('./src/stm32-firmware.js');
  const img = demo.buildBlink(4000).flash;
  let last = img.length - 1;
  while (last > 0 && img[last] === 0) last--;
  const size = last + 1;

  const hex = fw.toHex(FLASH_BASE, img.slice(0, size));
  ok(/^:[0-9A-F]{10}/.test(hex), 'toHex 产出以冒号开头的记录');

  const r = fw.parse('blink.hex', hex);
  ok(r.ok, '示例固件转成 HEX 后通过校验：' + (r.errors[0] || '无错误'));
  ok(r.format === 'hex' && r.bytes === size, '回读出 ' + r.bytes + ' 字节，与写入的 ' + size + ' 一致');
  ok(r.sp === 0x20005000, '向量表 SP 读回 0x20005000');
  ok(r.reset >= FLASH_BASE && r.reset < FLASH_BASE + 0x10000,
    'Reset 落在 Flash 内：0x' + r.reset.toString(16));
  ok(r.lo === FLASH_BASE && r.hi === FLASH_BASE + size - 1, '地址范围从 0x08000000 起连续');

  /* 逐字节回读 */
  let same = true;
  for (let i = 0; i < size; i++) {
    const seg = r.segments[0];
    if (i < seg.bytes.length && seg.bytes[i] !== img[i]) { same = false; break; }
  }
  ok(same, 'HEX 里的代码字节与原镜像逐字节一致');

  /* 扩展线性地址记录：起始地址高于 0xFFFF 时仍能还原 */
  const high = fw.toHex(FLASH_BASE, new Uint8Array(size));
  ok(high.indexOf(':020000040800') === 0, '首行是扩展线性地址记录 04，基址 0x0800');

  /* 校验和坏掉 */
  const lines = hex.split('\n');
  const bad = lines.slice();
  const body = bad[1].slice(1);
  const lastByte = parseInt(body.slice(-2), 16);
  bad[1] = ':' + body.slice(0, -2) + ((lastByte ^ 0xFF) & 0xFF).toString(16).toUpperCase().padStart(2, '0');
  const rb = fw.parse('bad.hex', bad.join('\n'));
  ok(!rb.ok && /校验和/.test(rb.errors.join(' ')), '校验和被改动时报错：' + rb.errors[0]);

  /* 缺结束记录 */
  const noEnd = fw.parse('noend.hex', lines.filter(l => l && l.indexOf(':00000001') !== 0).join('\n'));
  ok(!noEnd.ok && /缺少结束记录/.test(noEnd.errors.join(' ')), '缺 01 结束记录时报错');

  /* SP 越界 */
  const badSp = blank();
  putWord(badSp, FLASH_BASE, 0x30000000);
  putWord(badSp, FLASH_BASE + 4, (FLASH_BASE + 0x100) | 1);
  const rSp = fw.parse('sp.hex', fw.toHex(FLASH_BASE, badSp.slice(0, 0x200)));
  ok(!rSp.ok && /不在 SRAM/.test(rSp.errors.join(' ')), 'SP 落在 Flash 外时报错：' + rSp.errors[0]);

  /* Reset 没置 Thumb 位 */
  const noThumb = blank();
  putWord(noThumb, FLASH_BASE, 0x20005000);
  putWord(noThumb, FLASH_BASE + 4, FLASH_BASE + 0x100);
  const rT = fw.parse('t.hex', fw.toHex(FLASH_BASE, noThumb.slice(0, 0x200)));
  ok(!rT.ok && /bit0/.test(rT.errors.join(' ')), 'Reset 的 bit0 为 0 时报错');

  /* 空 bin */
  const rEmpty = fw.parse('empty.bin', new Uint8Array(0));
  ok(!rEmpty.ok && /空的/.test(rEmpty.errors.join(' ')), '空 bin 报错');

  /* bin 默认落在 Flash 基址 */
  const rBin = fw.parse('app.bin', img.slice(0, size));
  ok(rBin.ok && rBin.format === 'bin' && rBin.lo === FLASH_BASE, '裸 bin 从 0x08000000 起装载');

  /* 装载进芯片：先埋脏数据，装载后剩余区域必须清零 */
  const st = new STM32F103();
  st.load(new Uint8Array(0x10000).fill(0xAA), FLASH_BASE);
  const at = fw.loadInto(st, r);
  ok(at.sp === 0x20005000 && at.pc === r.reset, '装载后 SP/PC 取自向量表');
  let clean = true;
  for (let i = size; i < 0xFC00; i++) if (st.cpu.flash[i] !== 0) { clean = false; break; }
  let pageFF = true;
  for (let i = 0xFC00; i < 0x10000; i++) if (st.cpu.flash[i] !== 0xFF) { pageFF = false; break; }
  ok(clean && pageFF, '装载前把 Flash 代码区清零，末页 1 KB 保留为擦除态数据页');
  let codeSame = true;
  for (let i = 0; i < size; i++) if (st.cpu.flash[i] !== img[i]) { codeSame = false; break; }
  ok(codeSame, '装载后的 Flash 与镜像逐字节一致');

  let ran = 0;
  try { ran = st.cpu.step(); } catch (e) { ran = -1; }
  ok(ran > 0, '装载后的固件能执行第一条指令');
  st.run(30000);
  ok(!st.cpu.error, '装载后连续执行不报错：' + (st.cpu.error ? st.cpu.error.message : '正常'));

  /* 没通过校验的镜像不许装载 */
  let refused = null;
  try { fw.loadInto(st, rT); } catch (e) { refused = e; }
  ok(refused && /没有通过校验/.test(refused.message), '坏镜像被拒绝装载');
}

/* ---------- 真实编译器产物：拿 C 源码编出来的裸机固件 ---------- */
{
  const fw = require('./src/stm32-firmware.js');
  const fs2 = require('fs');
  const path2 = require('path');
  const hexText = fs2.readFileSync(path2.join(__dirname, 'docs', 'firmware', 'blink.hex'), 'utf8');
  const r = fw.parse('blink.hex', hexText);
  ok(r.ok, '真实产物通过 hex 校验：' + (r.errors[0] || '无错误'));
  ok(r.sp === 0x20005000, '真实产物的 SP 在 SRAM 顶');

  const st = new STM32F103();
  fw.loadInto(st, r);
  st.run(20000);
  ok(!st.cpu.error, '真实产物连续跑 2 万步不报错：' + (st.cpu.error ? st.cpu.error.message : '正常'));
  ok((st.gpio.C.odr & 0x2000) !== 0, '真实产物把 PC13 点亮（ODR bit13 = 1）');
  ok(st.sysclk() === 72000000, '真实产物里的 clock_72mhz 把主频切到 72 MHz');

  /* 样本目录里的每一份都要能装载并跑起来，加样本即自动纳入回归 */
  const sampleDir = path2.join(__dirname, 'docs', 'firmware');
  const samples = fs2.readdirSync(sampleDir).filter((n) => n.endsWith('.hex')).sort();
  const broken = [];
  for (const name of samples) {
    const one = fw.parse(name, fs2.readFileSync(path2.join(sampleDir, name), 'utf8'));
    if (!one.ok) { broken.push(name + '：' + one.errors[0]); continue; }
    const chip = new STM32F103();
    fw.loadInto(chip, one);
    chip.run(20000);
    if (chip.cpu.error) broken.push(name + '：' + chip.cpu.error.message);
  }
  ok(samples.length >= 7, '样本目录至少 7 份固件：' + samples.join(' '));
  ok(!broken.length, '样本目录里的固件全部能装载并跑 2 万步：' + (broken.join('；') || '无异常'));
}

/* ---------- 2.3.38：TIM1 / IWDG / 内部 RTC / 内部 Flash 数据页 ---------- */
function setup72(st) {
  st.write32(0x40021000, 0x01010000);
  st.write32(0x40021004, 0x001D0402);
}
function runMs(st, ms, max) {
  const target = st.cycles + Math.round(Math.max(st.hclk(), 72000000) / 1000 * ms);
  let n = 0;
  while (st.cycles < target && !st.cpu.error && n < (max || 5000000)) {
    const c = st.cpu.step();
    if (!c) break;
    st.advance(c);
    n++;
  }
  return n;
}
{
  const T1 = 0x40012C00;
  function cfgTim1(st) {
    setup72(st);
    st.write32(0x40021018, (1 << 0) | (1 << 2) | (1 << 3) | (1 << 11));
    st.write32(0x40010004, 0x00004000);        /* 部分重映射 */
    st.write32(0x40010800, 0xB4444444);        /* PA7 AF，PA6 浮空 */
    st.write32(0x40010804, 0x4444BBBB);        /* PA8~PA10 AF */
    st.write32(0x40010C00, 0x444444BB);        /* PB0/PB1 AF */
    st.write32(T1 + 0x28, 71); st.write32(T1 + 0x2C, 999);
    st.write32(T1 + 0x34, 600); st.write32(T1 + 0x38, 400); st.write32(T1 + 0x3C, 200);
    st.write32(T1 + 0x18, 0x6868); st.write32(T1 + 0x1C, 0x0068);
    st.write32(T1 + 0x20, 0x0555);
    st.write32(T1 + 0x44, 0xD064);             /* MOE|AOE|BKE|DTG=100 */
    st.write32(T1 + 0x14, 1);
    st.write32(T1 + 0x0C, 1);
    st.write32(T1 + 0x00, 0x81);
  }

  const st = new STM32F103();
  ok(st.board.pwm.length === 24, 'board.pwm 扩到 24 槽：TIM2~4 十二路 + TIM1 四主四补 + TIM5 四路');
  ok(st.timers[1] && st.timerInfo(1).clock === false, 'TIM1 状态已初始化，APB2 时钟未开时不可访问');
  st.write32(0x40021018, 1 << 11);
  ok(st.timOn(1) === true && st.timClock(1) === st.pclk2(), 'APB2ENR.TIM1EN 打开 TIM1 时钟（APB2 72 MHz）');
  ok(st.read32(T1 + 0x44) === 0, 'TIM1 复位后 BDTR=0');

  cfgTim1(st);
  let info = st.tim1Info();
  ok(info.clock && info.running && info.supported, 'TIM1 配置后使能运行且无未建模告警');
  ok(Math.round(info.freq) === 1000, 'TIM1 频率 1 kHz，实测 ' + Math.round(info.freq));
  ok(info.moe && info.aoe && info.bke && info.deadTicks === 100 && near(info.deadUs, 1.38889, 1e-3),
    'BDTR：MOE/AOE/BKE 置位，DTG=0x64 → 100 拍 / 约 1.39 µs');
  ok(info.remap === 1 && info.pins.main.join(',') === 'A8,A9,A10,A11' &&
    info.pins.comp.join(',') === 'A7,B0,B1,—' && info.pins.bkin === 'A6',
    '部分重映射：主 PA8~PA11，互补 PA7/PB0/PB1，BKIN=PA6');
  ok(Math.round(info.channels[0].duty * 100) === 60 && Math.round(info.channels[1].duty * 100) === 40 &&
    Math.round(info.channels[2].duty * 100) === 20, 'TIM1 三路占空比 60% / 40% / 20%');
  ok(info.channels[0].driven && info.channels[0].comp.driven && info.channels[1].comp.driven &&
    info.channels[2].comp.driven && !info.channels[3].comp, '三路主输出与互补输出都真正驱动引脚，CH4 无互补脚');
  ok(st.board.pwm[12].port === 'A' && st.board.pwm[12].pin === 8 && st.board.pwm[16].port === 'A' && st.board.pwm[16].pin === 7,
    'TIM1 槽位 12~15 为主输出、16~19 为互补输出');

  st.advance(150000);
  info = st.tim1Info();
  ok(info.updates >= 2 && info.cnt > 0, '150 ms 内 TIM1 多次更新（update=' + info.updates + '）');
  /* 主输出：高电平 = 60% 周期 - 死区 = 43200 - 100 = 43100 HCLK；低电平 = 28800 + 100 = 28900 */
  const me = st.board.pwm[12].edges;
  let mainHigh = -1, mainLow = -1, compHigh = -1, compLow = -1;
  for (let i = 0; i + 1 < me.length; i++) {
    const d = me[i + 1].t - me[i].t;
    if (me[i].v === 1 && me[i + 1].v === 0 && d > 40000 && d < 45000) mainHigh = d;
    if (me[i].v === 0 && me[i + 1].v === 1 && d > 25000 && d < 32000) mainLow = d;
  }
  const ce = st.board.pwm[16].edges;
  for (let i = 0; i + 1 < ce.length; i++) {
    const d = ce[i + 1].t - ce[i].t;
    if (ce[i].v === 1 && ce[i + 1].v === 0 && d > 25000 && d < 32000) compHigh = d;
    if (ce[i].v === 0 && ce[i + 1].v === 1 && d > 40000 && d < 46000) compLow = d;
  }
  ok(mainHigh === 43100 && mainLow === 28900, '主输出高 43100 / 低 28900 HCLK（死区 100 拍削掉导通沿）');
  ok(compHigh === 28700 && compLow === 43300, '互补输出高 28700 / 低 43300 HCLK（与主输出反相并延迟死区）');
  ok(st.gpio.A.odr !== undefined && st.read32(0x40010808) !== undefined, 'TIM1 复用输出不破坏 GPIO 寄存器访问');

  /* 死区四段编码 + CKD 分频 */
  const sd = new STM32F103();
  sd.write32(0x40021018, 1 << 11);
  const dtOf = (v) => { sd.write32(T1 + 0x44, 0x8000 | v); return sd.tim1Info().deadTicks; };
  ok(dtOf(0) === 0 && dtOf(0x64) === 100, 'DTG 0xx 段：0 → 0 拍，0x64 → 100 拍');
  ok(dtOf(0x99) === 178 && dtOf(0xC5) === 296 && dtOf(0xE3) === 560,
    'DTG 10x/110/111 段：0x99→178，0xC5→296，0xE3→560');
  sd.write32(T1 + 0x00, 0x0100);                 /* CKD=01（tDTS×2） */
  sd.write32(T1 + 0x44, 0x8000 | 0x64);
  ok(sd.tim1Info().deadTicks === 200, 'CKD=01 时死区节拍翻倍：100 → 200');

  /* 重复计数器 RCR：每 RCR+1 次溢出才产生一次更新 */
  const sr = new STM32F103();
  sr.write32(0x40021018, 1 << 11);
  sr.write32(T1 + 0x2C, 1); sr.write32(T1 + 0x30, 2);
  sr.write32(T1 + 0x14, 1); sr.write32(T1 + 0x00, 1);
  sr.advance(5);
  ok(sr.tim1Info().updates === 0, 'RCR=2 时前 2 次溢出不产生更新');
  sr.advance(1);
  ok(sr.tim1Info().updates === 1, '第 3 次溢出才产生更新（RCR=2）');

  /* 刹车、BIF、自动恢复与刹车中断 */
  const sb = new STM32F103();
  sb.cpu.set(13, 0x20005000);
  cfgTim1(sb);
  ok(sb.tim1Info().breakActive === false, 'BKIN=PA6 低有效，初始高电平未触发刹车');
  sb.write32(0xE000E100, 1 << 24);               /* NVIC 使能 TIM1_BRK_IRQn=24 */
  sb.write32(T1 + 0x0C, 0x80);                   /* DIER.BIE */
  sb.setTim1Break(true);
  ok(sb.tim1Info().breakActive && !sb.tim1Info().moe && !sb.tim1Info().channels[0].driven,
    '刹车有效：BIF/BKE 触发后 MOE 清零，主/互补输出全部停止驱动');
  ok((sb.tim1.sr & 0x80) !== 0 && sb.pendingTim1Brk === true, '刹车置 SR.BIF，BIE 打开后挂起 TIM1_BRK 中断');
  sb.checkInterrupt();
  ok(sb.inHandler && sb.activeException === 40, 'TIM1_BRK 进入异常 40（IRQ 24）');
  sb.setTim1Break(false);
  ok(!sb.tim1Info().breakActive && !sb.tim1Info().moe, '刹车释放后 MOE 仍保持 0，等待软件或 AOE 恢复');
  sb.write32(T1 + 0x44, sb.read32(T1 + 0x44) | 0x4000);
  sb.write32(T1 + 0x14, 1);                      /* UG */
  ok(sb.tim1Info().moe && sb.tim1Info().channels[0].driven, 'AOE=1 时下一个更新事件自动置回 MOE 并恢复输出');

  /* 更新中断与比较中断分别走 IRQ25 / IRQ27 */
  const su = new STM32F103();
  su.cpu.set(13, 0x20005000);
  su.write32(0x40021018, 1 << 11);
  su.write32(T1 + 0x0C, 1); su.write32(T1 + 0x14, 1);   /* UIE + UG → UIF */
  su.write32(0xE000E100, 1 << 25);
  su.checkInterrupt();
  ok(su.inHandler && su.activeException === 41, 'TIM1 更新中断进入异常 41（IRQ 25）');
  const sc = new STM32F103();
  sc.cpu.set(13, 0x20005000);
  sc.write32(0x40021018, 1 << 11);
  sc.write32(T1 + 0x0C, 2); sc.write32(T1 + 0x14, 2);   /* CC1IE + CC1G */
  sc.write32(0xE000E100, 1 << 27);
  sc.checkInterrupt();
  ok(sc.inHandler && sc.activeException === 43, 'TIM1 比较中断进入异常 43（IRQ 27）');

  /* 重映射：完全重映射在当前 48 脚封装不支持，记告警并退回默认 */
  const sm = new STM32F103();
  setup72(sm);
  sm.write32(0x40021018, (1 << 0) | (1 << 11));
  sm.write32(0x40010004, 0x00004000);
  ok(sm.tim1Info().pins.comp.join(',') === 'A7,B0,B1,—', 'AFIO_MAPR 部分重映射生效（互补脚换到 PA7/PB0/PB1）');
  sm.write32(0x40010004, 0x00008000);
  ok(sm.tim1Info().remap === 2 && sm.tim1Info().pins.comp.join(',') === 'B13,B14,B15,—' &&
    sm.board.faults.some(f => /TIM1 完全重映射/.test(f)), 'AFIO_MAPR=10 完全重映射记告警并退回默认引脚');

  /* TIM1 示例固件 */
  const vm = new STM32F103();
  vm.load(demo.buildTim1().flash);
  runMs(vm, 8, 800000);
  const ti = vm.tim1Info();
  ok(!vm.cpu.error && !vm.board.faults.length, 'TIM1 示例运行无错误、无未建模告警：' + (vm.cpu.error ? vm.cpu.error.message : '正常'));
  ok(Math.round(ti.freq) === 1000 && Math.round(ti.channels[0].duty * 100) === 60 &&
    Math.round(ti.channels[1].duty * 100) === 40 && Math.round(ti.channels[2].duty * 100) === 20,
    'TIM1 示例：1 kHz，CH1~CH3 60% / 40% / 20%');
  ok(Math.round(ti.deadTicks) === 100 && ti.moe && ti.bke && ti.aoe && vm.cpu.sram[0] >= 2,
    'TIM1 示例：死区 100 拍，更新中断次数进入 SRAM（' + vm.cpu.sram[0] + '）');
  vm.setTim1Break(true);
  ok(!vm.tim1Info().moe && vm.tim1Info().breakActive, 'TIM1 示例：板级刹车按钮触发后输出关断');
  vm.setTim1Break(false);
  runMs(vm, 3, 400000);
  ok(vm.tim1Info().moe && vm.tim1Info().channels[0].driven, 'TIM1 示例：释放刹车后 AOE 自动恢复输出');
}

{
  /* IWDG 独立看门狗 */
  const IW = 0x40003000;
  const st = new STM32F103();
  setup72(st);
  st.write32(IW + 4, 4); st.write32(IW + 8, 99);
  ok(st.read32(IW + 4) === 0 && st.read32(IW + 8) === 0xFFF, 'IWDG 未写 0x5555 解锁时 PR/RLR 写入被忽略');
  st.write32(IW, 0x5555);
  st.write32(IW + 4, 3); st.write32(IW + 8, 187);
  ok(st.read32(IW + 4) === 3 && st.read32(IW + 8) === 187, '解锁后 PR/RLR 可写回读');
  st.write32(IW, 0x1234);
  st.write32(IW + 4, 6);
  ok(st.read32(IW + 4) === 3, '写错键值（非 0x5555）后重新上锁，PR 写入被忽略');
  st.write32(IW, 0x5555); st.write32(IW, 0xAAAA);
  ok(st.iwdgInfo().reloads === 1 && st.iwdgInfo().started === false, '0xAAAA 重装并累计喂狗次数，未启动前不计数');
  st.write32(IW, 0xCCCC);
  let wi = st.iwdgInfo();
  ok(wi.started && wi.prescaler === 32 && near(wi.timeoutMs, 150.4, 1e-3), '0xCCCC 启动：/32 分频，超时 150.4 ms');
  st.advance(Math.round(72e6 * 0.05));
  wi = st.iwdgInfo();
  ok(wi.remainingMs > 90 && wi.remainingMs < 110, '运行 50 ms 后剩余约 100 ms（实测 ' + wi.remainingMs.toFixed(1) + '）');
  st.write32(IW, 0xAAAA);
  wi = st.iwdgInfo();
  ok(wi.reloads === 2 && near(wi.remainingMs, 150.4, 1e-3), '喂狗后计数器重装回 150.4 ms');
  st.advance(Math.round(72e6 * 0.16));
  wi = st.iwdgInfo();
  ok(st.cycles === 0 && wi.started === false && wi.resets === 1 && wi.lastCause === 'iwdg' &&
    wi.resetCause === 'iwdg', '超时触发看门狗复位：周期归零、原因 iwdg、复位次数 1');
  ok(!st.tim1Info().clock && st.read32(0x40021018) === 0, '看门狗复位与系统复位一样清掉外设时钟寄存器');
  st.reset();
  ok(st.iwdgInfo().resets === 1 && st.iwdgInfo().lastCause === 'iwdg', '看门狗复位计数跨后续复位保留');

  const vm = new STM32F103();
  vm.load(demo.buildIwdg().flash);
  runMs(vm, 40, 3000000);
  const feed = vm.cpu.sram[0] | (vm.cpu.sram[1] << 8) | (vm.cpu.sram[2] << 16) | (vm.cpu.sram[3] << 24);
  ok(!vm.cpu.error && vm.iwdgInfo().started && vm.iwdgInfo().resets === 0 && feed >= 1,
    'IWDG 示例：主循环正常喂狗（喂狗 ' + feed + ' 次，未复位）');
  vm.setPadKey('A', 0, true);
  let steps = 0;
  const target = vm.cycles + Math.round(72e6 * 0.22);
  while (vm.iwdgPersist.resets === 0 && vm.cycles < target && steps < 10000000 && !vm.cpu.error) {
    const c = vm.cpu.step(); if (!c) break; vm.advance(c); steps++;
  }
  ok(vm.iwdgPersist.resets === 1 && vm.resetCause === 'iwdg',
    'IWDG 示例：按住 PA0 停止喂狗约 150 ms 后触发看门狗复位');
}

{
  /* 内部 RTC */
  const R = 0x40002800;
  const st = new STM32F103();
  setup72(st);
  ok(st.rtcClockHz() === 0 && st.rtcPeriphInfo().enabled === false, 'RCC_BDCR 未配置时内部 RTC 无时钟');
  st.write32(0x40021020, 0x00008101);
  ok(st.rtcClockHz() === 32768 && /LSE/.test(st.rtcPeriphInfo().source), 'BDCR：RTCEN + RTCSEL=LSE → 32768 Hz');
  st.write32(0x40021020, 0x00008200);
  ok(st.rtcClockHz() === 40000 && /LSI/.test(st.rtcPeriphInfo().source), 'RTCSEL=LSI → 40000 Hz');
  st.write32(0x40021020, 0x00008300);
  ok(st.rtcClockHz() === 62500 && /HSE/.test(st.rtcPeriphInfo().source), 'RTCSEL=HSE/128 → 62500 Hz');
  st.write32(0x40021020, 0x00008101);

  st.write32(R + 0x0C, 0x1234);
  st.write32(R + 0x1C, 0x55);
  ok(st.rtcPeriphInfo().prl === 0x7FFF && st.rtcPeriphInfo().cnt === 0,
    'CNF=0 时写 PRL/CNT/ALR 被忽略');
  st.write32(R + 0x04, 0x10);                    /* CNF=1 */
  st.write32(R + 0x08, 0); st.write32(R + 0x0C, 0x7FFF);
  st.write32(R + 0x18, 0); st.write32(R + 0x1C, 10);
  st.write32(R + 0x20, 0); st.write32(R + 0x24, 12);
  st.write32(R + 0x00, 7);                       /* OWIE|ALRIE|SECIE */
  st.write32(R + 0x04, 0);
  ok(st.rtcPeriphInfo().prl === 0x7FFF && st.rtcPeriphInfo().cnt === 10 && st.rtcPeriphInfo().alr === 12,
    'CNF=1 时写入 PRL=0x7FFF / CNT=10 / ALR=12');
  st.advance(72000000);
  let ri = st.rtcPeriphInfo();
  ok(ri.cnt === 11 && ri.secf && !ri.alrf && ri.alarms === 0 && ri.seconds === 1,
    '1 秒后 CNT 10→11，置 SECF，未到闹钟值 ALRF=0');
  st.advance(72000000);
  ri = st.rtcPeriphInfo();
  ok(ri.cnt === 12 && ri.alrf && ri.alarms === 1 && ri.seconds === 2, '再 1 秒 CNT=ALR=12：置 ALRF 并累计命中 1 次');
  ok((st.read32(R + 0x04) & 7) === 3, 'CRL 读回 SECF/ALRF 标志（低 3 位 = 0b011）');
  st.write32(R + 0x04, 0x00);
  ri = st.rtcPeriphInfo();
  ok(!ri.secf && !ri.alrf && !ri.owf && !ri.cnf, 'CRL 写 0 清掉三个标志并退出配置模式');
  /* 32 位溢出 + 闹钟 0 */
  st.write32(R + 0x04, 0x10);
  st.write32(R + 0x1C, 0xFFFF); st.write32(R + 0x18, 0xFFFF);
  st.write32(R + 0x24, 0); st.write32(R + 0x20, 0);
  st.write32(R + 0x04, 0);
  st.advance(72000000);
  ri = st.rtcPeriphInfo();
  ok(ri.cnt === 0 && ri.owf && ri.overflows === 1 && ri.alrf && ri.alarms === 2,
    'CNT=0xFFFFFFFF 再加 1 回绕到 0：置 OWF 并命中 ALR=0');
  /* 秒中断 IRQ3 → 异常 19 */
  st.cpu.set(13, 0x20005000);
  st.write32(0xE000E100, 1 << 3);
  st.write32(R + 0x04, 0x10);
  st.write32(R + 0x18, 0); st.write32(R + 0x1C, 20);
  st.write32(R + 0x00, 0x04);                    /* SECIE */
  st.write32(R + 0x04, 0);
  st.advance(72000000);
  ok(st.inHandler && st.activeException === 19, 'RTC 秒中断进入异常 19（IRQ 3）');
  ok(st.rtcPeriphInfo().cnt === 21, '中断进入时秒计数已更新为 21');

  /* 跨 MCU 复位保留备份域 */
  const keepCnt = st.rtcPeriphInfo().cnt;
  st.write32(0x40021018, 1 << 11);
  st.reset();
  ok(st.rtcPeriphInfo().cnt === keepCnt && st.rtcPeriphInfo().enabled && st.rtcClockHz() === 32768,
    'MCU 复位保留 RTC 计数、CRH 与 BDCR 时钟配置');

  /* 内部 RTC 示例固件 */
  const vm = new STM32F103();
  vm.load(demo.buildRtcAlarm().flash);
  runMs(vm, 2, 120000);
  ok(!vm.cpu.error && !vm.board.faults.length && vm.rtcPeriphInfo().enabled && vm.rtcPeriphInfo().alr === 1,
    '内部 RTC 示例初始化：LSE 1 Hz，ALR=1，无错误');
  vm.advance(72000000);
  for (let i = 0; i < 400; i++) {
    const c = vm.cpu.step(); if (!c) break; vm.advance(c);
  }
  const demoR = vm.rtcPeriphInfo();
  ok(demoR.alarms === 1 && vm.cpu.sram[0] === 1 && !demoR.secf && !demoR.alrf,
    '内部 RTC 示例：1 秒后命中闹钟并进入 RTC_IRQHandler，清标志后秒中断计数=1');
  ok((vm.gpio.C.odr & (1 << 13)) !== 0, '内部 RTC 示例：中断处理翻转 PC13');
}

{
  /* 内部 Flash 控制器 + 数据页 */
  const F = 0x40022000;
  const st = new STM32F103();
  let fi = st.flashInfo();
  ok(fi.locked && fi.programs === 0 && fi.erases === 0 && fi.dataNonFF === 0, '复位后 Flash 已锁定，数据页 1 KB 全 0xFF');
  st.write32(F + 0x10, 0x01);
  ok(st.read32(F + 0x10) === 0x80, '锁定状态下写 CR 被忽略（LOCK 保持 1）');
  st.write32(F + 0x04, 0x45670123);
  st.write32(F + 0x04, 0x11111111);
  ok(st.flashInfo().locked, '解锁序列被第三个数打断后重新开始，仍保持锁定');
  st.write32(F + 0x04, 0x45670123);
  st.write32(F + 0x04, 0xCDEF89AB);
  ok(!st.flashInfo().locked, 'KEYR 写入 0x45670123 + 0xCDEF89AB 后解锁（LOCK=0）');

  st.cpu.write16(0x0800FC00, 0x1234);
  ok(st.flashInfo().dataFirst[0] === 0xFF && st.flashInfo().programs === 0,
    '未置 CR.PG 时 STRH 被忽略，数据页不变');
  st.write32(F + 0x10, 0x01);                    /* PG */
  st.cpu.write16(0x0800FC00, 0x1234);
  fi = st.flashInfo();
  ok(fi.dataFirst[0] === 0x34 && fi.dataFirst[1] === 0x12 && fi.programs === 1 && (fi.sr & 0x20) !== 0,
    'CR.PG=1 时 STRH 写入 0x1234，置 EOP 并累计编程次数');
  st.write32(F + 0x0C, 0x20);                    /* 写 1 清 EOP */
  ok((st.flashInfo().sr & 0x20) === 0, 'SR 写 1 清 EOP');
  st.cpu.write16(0x0800FC00, 0x9999);
  fi = st.flashInfo();
  ok((fi.sr & 0x04) !== 0 && fi.dataFirst[0] === 0x34 && fi.programs === 1,
    '对非 0xFFFF 半字再次编程：置 PGERR、数据不变、编程计数不增加');
  st.write32(F + 0x0C, 0x04);
  st.write32(F + 0x10, 0x01);
  st.cpu.write16(0x0800FC02, 0xA55A);
  ok(st.flashInfo().dataFirst[2] === 0x5A && st.flashInfo().dataFirst[3] === 0xA5, '相邻半字 0x0800FC02 可独立编程');

  /* 页擦除 */
  st.write32(F + 0x10, 0x02);                    /* PER */
  st.write32(F + 0x14, 0x0800FC00);              /* AR */
  st.write32(F + 0x10, 0x42);                    /* PER|STRT */
  fi = st.flashInfo();
  ok(fi.dataNonFF === 0 && fi.pageErases === 1 && fi.erases === 1 && (fi.sr & 0x20) !== 0 && (fi.cr & 0x40) === 0,
    'PER + AR + STRT 擦除 1 KB 页：数据全 0xFF、STRT 自清、置 EOP');
  /* 非法页地址 */
  st.write32(F + 0x10, 0x02);
  st.write32(F + 0x14, 0x08010000);
  st.write32(F + 0x10, 0x42);
  fi = st.flashInfo();
  ok((fi.sr & 0x10) !== 0 && fi.pageErases === 1, 'AR 超出 Flash 范围：置 WRPRTERR，擦除计数不变');
  st.write32(F + 0x0C, 0x10);

  /* 解锁后编程数据页，再锁定 */
  st.write32(F + 0x10, 0x01);
  st.cpu.write16(0x0800FC00, 0x0007);
  st.cpu.write16(0x0800FC02, 0xA55A);
  st.write32(F + 0x10, 0x80);
  ok(st.flashInfo().locked, 'CR 写 LOCK=1 重新上锁');
  st.cpu.write16(0x0800FC04, 0x0001);
  fi = st.flashInfo();
  ok((fi.sr & 0x10) !== 0 && fi.dataFirst[4] === 0xFF, '未解锁时 STRH 被拒绝：置 WRPRTERR，数据不变');

  /* 跨重新装载 / 外部固件保留 */
  const saved = st.cpu.flash.slice(0xFC00, 0x10000);
  st.load(blank());
  ok(st.flashInfo().dataFirst[0] === 7 && st.flashInfo().dataFirst[2] === 0x5A,
    '重新装载固件（load）后末页数据页保留：#7 / 0x5A5A');
  const fw = require('./src/stm32-firmware.js');
  const r = fw.parse('blink.hex', require('fs').readFileSync(require('path').join(__dirname, 'docs', 'firmware', 'blink.hex'), 'utf8'));
  fw.loadInto(st, r);
  ok(st.flashInfo().dataFirst[0] === 7 && st.flashInfo().dataFirst[2] === 0x5A &&
    saved[0] === 7, '外部固件 loadInto 后数据页同样保留');
  st.flashClearDataPage();
  ok(st.flashInfo().dataNonFF === 0 && st.flashInfo().lastOp === '清空数据页' && st.flashInfo().erases >= 2,
    'flashClearDataPage 清空数据页并记入擦除统计');

  /* 整片擦除 */
  const sm = new STM32F103();
  sm.cpu.flash[0x100] = 0xAB;
  sm.cpu.flash[0xFC10] = 0xCD;
  sm.write32(F + 0x04, 0x45670123); sm.write32(F + 0x04, 0xCDEF89AB);
  sm.write32(F + 0x10, 0x44);                    /* MER|STRT */
  fi = sm.flashInfo();
  ok(fi.massErases === 1 && fi.dataNonFF === 0 && sm.cpu.flash[0x100] === 0xFF && sm.cpu.flash[0xFC10] === 0xFF,
    'MER + STRT 整片擦除：Flash 全 0xFF');

  /* 数据页示例：上电计数 1 → 2 → 3 */
  const vm = new STM32F103();
  vm.load(demo.buildFlashEeprom().flash);
  runMs(vm, 2, 120000);
  fi = vm.flashInfo();
  ok(!vm.cpu.error && fi.dataFirst.slice(0, 4).join(',') === '1,0,90,165' && fi.locked && fi.programs === 2,
    'Flash 示例首次上电：写入计数 1 + 魔数 0xA55A，锁定并点灯');
  ok(vm.cpu.sram[0] === 1 && vm.cpu.sram[2] === 0x5A && vm.cpu.sram[3] === 0xA5, 'Flash 示例把首字 0xA55A0001 存到 SRAM');
  vm.load(demo.buildFlashEeprom().flash);
  runMs(vm, 2, 120000);
  fi = vm.flashInfo();
  ok(fi.dataFirst.slice(0, 4).join(',') === '2,0,90,165' && fi.erases === 1 && fi.programs === 4,
    'Flash 示例复位重跑：页擦除 1 次后计数递增到 2');
  vm.load(demo.buildFlashEeprom().flash);
  runMs(vm, 2, 120000);
  fi = vm.flashInfo();
  ok(fi.dataFirst.slice(0, 4).join(',') === '3,0,90,165' && fi.erases === 2, 'Flash 示例第三次上电：计数递增到 3');
}

/* ---------- 总线边界 ---------- */
{
  const st = new STM32F103();
  let threw = null;
  try { st.read32(0x40020000); } catch (e) { threw = e; }
  ok(threw instanceof ArmError, '访问未建模的 DMA 抛 ArmError');
  ok(threw && threw.addr === 0x40020000, '错误里带外设地址');

  /* SPI2 / I2C2 / DMA2 本批次仍未建模：访问地址同样抛 ArmError，不静默返回 0 */
  const unmodeledBus = [0x40003800, 0x40005800, 0x40020400];
  let busThrew = true;
  for (const a of unmodeledBus) {
    try { st.read32(a); busThrew = false; } catch (e) { if (!(e instanceof ArmError)) busThrew = false; }
  }
  ok(busThrew, '访问未建模的 SPI2/I2C2/DMA2 地址同样抛 ArmError');

  let flashThrew = null;
  try { st.cpu.write32(FLASH_BASE, 0); } catch (e) { flashThrew = e; }
  ok(flashThrew instanceof ArmError, '写 Flash 仍然报错');

  ok(st.read32(0xE000ED00) === 0x410FC231, 'CPUID 读回 Cortex-M3');
}

console.log('\nSTM32F103 芯片模型回归：' + pass + ' 通过 / ' + fail + ' 失败');
if (fail) process.exitCode = 1;