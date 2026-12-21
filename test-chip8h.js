/* STC8H8K64U 第六颗芯片回归（2.3.39）：
   核表/复位、P0~P7 GPIO 与端口模式、EAXFR 门控、T3/T4 预分频与中断、
   UART3/4（T2/T3/T4 波特率与引脚切换）、SPI 四组引脚、硬件 I2C、
   15+1 路 ADC（1.19 V 基准）、高级 PWM（PWMA 互补 + PWMB）、看门狗、
   IAP/EEPROM、比较器、MDU16 乘除法/移位/规格化与导出。 */
const fs = require('fs');
const path = require('path');
function load(file) {
  const mod = { exports: {} };
  new Function('module', 'exports', 'window', 'self',
    fs.readFileSync(path.join(__dirname, 'src', file), 'utf8'))(mod, mod.exports, {}, {});
  return mod.exports;
}
const C51 = load('vm.js');
const EXPORT = load('toolchain-export.js');

const CHIP = 'stc8h8k64u';
let pass = 0, fail = 0;
function ok(cond, msg) {
  if (cond) { pass++; console.log('PASS  ' + msg); }
  else { fail++; console.log('FAIL  ' + msg); }
}
function near(a, b, eps) { return Math.abs(a - b) <= (eps == null ? 1e-6 : eps); }
function pumpTo(vm, ms) {
  let guard = 0;
  while (vm.vtime < ms && !vm.error && !vm.done && guard++ < 300000) vm.pump(1, 0.02);
}
function runVm(code, ms, hw) {
  const vm = new C51.VM(code, hw || {
    onPortWrite() {}, onBitWrite() {}, readPort(p, v) { return v; }, service() {}, syncAll() {}
  }, null, CHIP);
  pumpTo(vm, ms);
  return vm;
}

/* ---------- 1. 核表 ---------- */
const core = C51.cores[CHIP];
ok(!!core && core.name === 'STC8H8K64U', '核表里有 STC8H8K64U');
ok(C51.coreList.length === 6 && C51.resolveCore(CHIP).id === CHIP,
  '注册表共六颗芯片（五颗 8051 + STM32），能按 id 解析');
ok(core.clockHz === 24000000 && near(core.usPerCycle, 1 / 24), '主频 24 MHz、1T');
ok(core.flashBytes === 65536 && core.xramBytes === 8192 && core.iramBytes === 256,
  '64 KB Flash / 256 B IRAM / 8 KB XRAM');
ok(['P4', 'P5', 'P6', 'P7', 'T3H', 'T3L', 'T4H', 'T4L', 'T4T3M', 'S3CON', 'S3BUF',
  'S4CON', 'S4BUF', 'IAP_TPS', 'AUXINTIF', 'IE2', 'P_SW1', 'P_SW2'].every(n => core.sfrNames.indexOf(n) >= 0),
  'SFR 表有 P4~P7、T3/T4、S3/S4、IAP_TPS 等寄存器');
ok(['TM2PS', 'TM3PS', 'TM4PS', 'ADCTIM', 'ADCEXCFG', 'T3T4PIN'].every(n => core.sfrNames.indexOf(n) >= 0),
  'SFR 表收录 XFR 教学别名（TMxPS / ADCTIM / ADCEXCFG / T3T4PIN）');
ok(core.timers.T3 && core.timers.T4 && core.timerOrder.join(',') === 'T0,T1,T2,T3,T4',
  'T0~T4 共五个定时器');
ok(core.timers.T3.vec === 19 && core.timers.T4.vec === 20
  && core.timers.T3.tfBit === 0x02 && core.timers.T4.tfBit === 0x04
  && core.timers.T3.etReg === 'IE2' && core.timers.T3.etBit === 0x20 && core.timers.T4.etBit === 0x40,
  'T3/T4 向量 19/20，AUXINTIF bit1/2，IE2.ET3/ET4');
ok(core.timers.T2.psReg === 'TM2PS' && core.timers.T3.psReg === 'TM3PS'
  && core.timers.T4.psReg === 'TM4PS', 'T2/T3/T4 均带 8 位预分频寄存器');
ok(core.uart3 && core.uart3.vec === 17 && core.uart4.vec === 18
  && core.uart3.pins.join(',') === 'P0.0,P0.1' && core.uart3.altPins.join(',') === 'P5.0,P5.1'
  && core.uart4.altPins.join(',') === 'P5.2,P5.3',
  'UART3 向量 17、UART4 向量 18，默认 P0.0~P0.3，可切到 P5.0~P5.3');
ok(core.uart2.altPins.join(',') === 'P4.6,P4.7', 'UART2 备用引脚为 P4.6/P4.7（与 STC8A 不同）');
ok(core.spi.groups.length === 4 && core.spi.groups[0].ss === 'P5.4'
  && core.spi.groups[0].mosi === 'P1.3' && core.spi.groups[0].sclk === 'P1.5'
  && core.spi.groups[3].sclk === 'P3.2', 'SPI 四组引脚，默认 SS=P5.4，第四组 SCLK=P3.2');
ok(core.adc && core.adc.channels === 16 && core.adc.pins[2] === 'P5.4'
  && core.adc.pins[3] === 'P1.3' && core.adc.pins[15] === 'REF'
  && core.adc.internalRefMillivolt === 1190,
  'ADC 15+1 路：通道 2=P5.4、通道 3=P1.3，通道 15 为内部 1.19 V');
ok(core.pwmAdv && core.pwmAdv.vecA === 26 && core.pwmAdv.vecB === 27
  && core.pwmAdv.pinsA[1][0] === 'P5.4' && core.pwmAdv.pinsB.join(',') === 'P2.0,P2.1,P2.2,P2.3',
  '高级 PWM：PWMA 向量 26（PWM2P=P5.4），PWMB 向量 27（PWM5~8=P2.0~P2.3）');
ok(!core.pca && !core.pwm && core.vecList.indexOf(7) < 0,
  'STC8H8K64U 无 PCA 与旧增强型 PWM，向量表不登记 PCA');
ok(core.cmp && core.cmp.refMillivolt === 1190 && core.cmp.outSwitchBit === 0x08
  && core.cmp.outPins.join(',') === 'P3.4,P4.1',
  '比较器内部基准 1.19 V，输出切换在 P_SW2 bit3（P3.4 / P4.1）');
ok(core.i2c && core.i2c.pinGroups && core.i2c.pinGroups[2].scl === 'P7.7'
  && core.i2c.pinGroups[2].sda === 'P7.6' && core.i2c.switchBit === undefined,
  'I2C 四组引脚由 P_SW2 bit5:4 选择，包含 P7.7/P7.6');
ok(core.xfrGate && core.xfrGate.reg === 'P_SW2' && core.xfrGate.bit === 0x80,
  'XFR 门控：P_SW2.EAXFR（bit7）');
ok(core.mdu16 && core.sfrReset.ADCTIM === 0x2A && core.sfrReset.P3M1 === 0xFC,
  'MDU16 描述块、ADCTIM 复位 0x2A、P3M1 复位 0xFC');
ok(core.exportable === true, 'STC8H 标记为可导出工程');

/* ---------- 2. 复位状态 ---------- */
{
  const vm = runVm('void main(){}', 1);
  ok(vm.sfr.AUXR === 0x01 && vm.sfr.SPCTL === 0x04 && vm.sfr.ADCTIM === 0x2A,
    'AUXR=0x01、SPCTL=0x04、ADCTIM=0x2A');
  ok(vm.sfr.P0M1 === 0xFF && vm.sfr.P3M1 === 0xFC && vm.sfr.P7M1 === 0xFF,
    '各端口上电高阻：PxM1=0xFF，P3.0/P3.1 除外（P3M1=0xFC）');
  ok(vm.ports.P0 === 0xFF && vm.ports.P3 === 0xFF && vm.sfr.P4 === 0xFF && vm.sfr.P7 === 0xFF,
    'P0~P7 复位为高');
  ok(vm.sfr.P_SW2 === 0 && !vm.xfrEnabled(), 'P_SW2 复位 0：EAXFR=0，扩展区默认关闭');
  ok(vm.pwmAdv && vm.mdu16 && vm.i2c && vm.cmp && vm.adc, '高级 PWM / MDU16 / I2C / CMP / ADC 状态已建立');
}

/* ---------- 3. GPIO：P4~P7 与端口模式 ---------- */
{
  let lastP6 = 0;
  const hw = {
    onPortWrite(p, old, nv) { if (p === 'P6') lastP6 = nv; },
    onBitWrite() {}, readPort(p, v) { return v; }, service() {}, syncAll() {}
  };
  const vm = runVm('sbit LED = P4^0;\n'
    + 'void main(){ P0=0x12; P1=0x34; P2=0x56; P3=0x78;'
    + ' P4=0x9B; P5=0xBC; P6=0xDE; P7=0xF0; LED=0; P7_7=0;'
    + ' P0M1=0x00; P0M0=0x0F; P_SW2 |= 0x80; P0PU=0xAA; while(1){} }', 20, hw);
  ok(!vm.error, 'GPIO 程序无运行错误：' + (vm.error && vm.error.message));
  ok(vm.ports.P0 === 0x12 && vm.ports.P1 === 0x34 && vm.ports.P2 === 0x56 && vm.ports.P3 === 0x78,
    'P0~P3 字节写入读出正确');
  ok(vm.sfr.P4 === 0x9A, 'P4=0x9B 后 sbit P4^0 清零得到 0x9A');
  ok(vm.sfr.P5 === 0xBC && lastP6 === 0xDE && vm.sfr.P7 === 0x70,
    'P5/P6(含回调)/P7 与 P7_7 位写正确');
  ok(vm.sfr.P0M1 === 0x00 && vm.sfr.P0M0 === 0x0F, 'PxM1/PxM0 端口模式寄存器可写');
  ok(vm.sfr.P0PU === 0xAA, 'EAXFR=1 后 XFR 中 P0PU 可写');
}

/* ---------- 4. EAXFR 门控 ---------- */
{
  const vm = runVm('void main(){ while(1){} }', 1);
  const code = `
    unsigned char xdata *p;
    void main(){
      p = (unsigned char xdata *)0xFE01;
      *p = 0x55;            /* EAXFR=0：CLKDIV 写不进去 */
      CLKDIV = 0xAA;        /* 直接按名写也不应绕过门控（走 SFR 名例外，只检查地址访问） */
      p = (unsigned char xdata *)0xFE01;
      P1 = *p;
      P_SW2 |= 0x80;        /* 打开 EAXFR */
      *p = 0x33;
      p = (unsigned char xdata *)0xFE01;
      P2 = *p;
      p = (unsigned char xdata *)0xFCF0;
      *p = 0x78;
      p = (unsigned char xdata *)0xFCF0;
      P3 = *p;
      while(1){}
    }`;
  const v2 = runVm(code, 3);
  ok(!v2.error, 'EAXFR 程序无错误：' + (v2.error && v2.error.message));
  ok(v2.ports.P1 === 0, 'EAXFR=0 时读 0xFE01 得到 0（XFR 未使能）');
  ok(v2.ports.P2 === 0x33, 'EAXFR=1 时 0xFE01(CLKDIV) 写入 0x33 并读回');
  ok(v2.ports.P3 === 0x78, 'EAXFR=1 时 MDU 区 0xFCF0 可写读');
  ok(v2.memory.xramOut >= 1, 'EAXFR=0 访问 XFR 记一次 XRAM 越界');
  // 写 0xFE01 门控失败时不能污染 XRAM 里的地址
  const v3 = runVm(`
    unsigned char xdata *p;
    void main(){ p = (unsigned char xdata *)0xFE01; *p = 0x55; while(1){} }`, 2);
  ok(v3.sfr.CLKDIV === 0 && !v3.xdata.has(0xFE01), '门控关闭时 XFR 写被丢弃，不落进 XRAM、不改寄存器');
}

/* ---------- 5. 定时器 T3 / T4 ---------- */
{
  const code = `void main(){
    TM3PS = 0;
    T3H = 0xFF; T3L = 0xF0;    /* 24 MHz, 12T 默认: 1 计数 0.5us, 16 计数 8us */
    T4T3M = 0x08;              /* T3R=1, T3x12=0 */
    while(1){}
  }`;
  const vm = runVm(code, 0.5);
  ok(vm.timers.T3.on && vm.timers.T3.overflows > 10, 'T3 12T 下 0xFFF0 每 8us 溢出一次');
  const psCode = code.replace('TM3PS = 0;', 'TM3PS = 3;');
  const vps = runVm(psCode, 0.5);
  const ratio = vps.timers.T3.overflows / Math.max(1, vm.timers.T3.overflows);
  ok(ratio > 0.2 && ratio < 0.3, 'TM3PS=3 时溢出率约为 1/4（实测比 ' + ratio.toFixed(3) + '）');
  ok(near(vm.timerCountsPerUs('T3'), 24 / 12 / 1, 1e-9) && near(vps.timerCountsPerUs('T3'), 0.5, 1e-9),
    'timerCountsPerUs 计入 TM3PS 预分频（PS=3 时 24/12/4=0.5）');

  const irq3 = runVm(`
    void t3() interrupt 19 { P1 = 0x33; }
    void main(){
      TM3PS = 0; T3H = 0xFF; T3L = 0xF0; T4T3M = 0x08;
      IE2 = 0x20; EA = 1;
      while(1){}
    }`, 0.4);
  ok(irq3.ports.P1 === 0x33 && irq3.timers.T3.overflows > 5,
    'T3 中断向量 19：进入 ISR 并多次溢出');
  const irq4 = runVm(`
    void t4() interrupt 20 { P1 = 0x44; }
    void main(){
      TM4PS = 0; T4H = 0xFF; T4L = 0xF0; T4T3M = 0x80;
      IE2 = 0x40; EA = 1;
      while(1){}
    }`, 0.4);
  ok(irq4.ports.P1 === 0x44 && irq4.timers.T4.overflows > 5,
    'T4 中断向量 20：进入 ISR 并多次溢出');
  const flag3 = runVm('void main(){ T3H=0xFF; T3L=0xF0; T4T3M=0x08; while(1){} }', 0.2);
  const flag4 = runVm('void main(){ T4H=0xFF; T4L=0xF0; T4T3M=0x80; while(1){} }', 0.2);
  ok((flag3.sfr.AUXINTIF & 0x02) && (flag4.sfr.AUXINTIF & 0x04),
    '未开中断时溢出置 AUXINTIF.T3IF / T4IF');
  const um = runVm('void main(){ TM3PS=2; P1 = TM3PS; T4T3M = 0xFF; P2 = T4T3M; while(1){} }', 2);
  ok(um.ports.P1 === 2 && um.ports.P2 === 0xFF, 'TM3PS 与 T4T3M 可读写');
}
/* T3 外部计数：T4T3M.T3_C/T=1，默认 P0.4 下降沿 */
{
  const vm = runVm('void main(){ T4T3M = 0x0C; while(1){} }', 1);
  // T3_C/T bit2=0x04 + T3R bit3=0x08
  const p0 = vm.ports.P0;
  vm.writePort('P0', p0 & ~0x10);
  vm.writePort('P0', p0);
  vm.writePort('P0', p0 & ~0x10);
  ok(vm.timers.T3.extEdges === 2 && vm.timerCount('T3') >= 2, 'T3 外部计数：P0.4 两个下降沿计 2 次');
  const alt = runVm('void main(){ P_SW2 |= 0x80; T3T4PIN = 0x01; T4T3M = 0x0C; while(1){} }', 1);
  const pa = alt.ports.P0;
  alt.writePort('P0', pa & ~0x01);
  alt.writePort('P0', pa);
  alt.writePort('P0', pa & ~0x01);
  ok(alt.timers.T3.extEdges === 2, 'T3T4PIN=1 时 T3 外部计数脚切到 P0.0');
}
/* 运行中改预分频要先结算旧计数 */
{
  const vm = runVm('void main(){ TM2PS=0; T2H=0x80; T2L=0x00; AUXR=0x14; while(1){} }', 0.2);
}

/* ---------- 6. UART3 / UART4 ---------- */
{
  const vm = runVm(`
    void main(){
      AUXR = 0x14;                 /* T2 1T + T2R */
      T2H = 0xFF; T2L = 0xE8;      /* 24 MHz 下 250000 bps */
      S3CON = 0x10;                /* 8 位 UART，REN=1，T2 做波特率 */
      S3BUF = 'A';
      while(1){}
    }`, 2);
  ok(vm.uart34Pins(3).join(',') === 'P0.0,P0.1', 'UART3 默认引脚 P0.0/P0.1');
  ok(near(vm.serial34Baud(3), 250000, 1), 'UART3 波特率 = T2 溢出率 /4（24MHz FFE8 → 250000）');
  ok(vm.serial3.indexOf('A') >= 0 && (vm.sfr.S3CON & 0x02) && vm.serial3LastFrame
    && vm.serial3LastFrame.byte === 0x41 && vm.serial3LastFrame.mode === 8,
    '写 S3BUF 发送一帧 A，发完置 S3TI=1 并记录 8 位帧');

  const alt = runVm(`
    void main(){
      P_SW2 = 0x0E;                /* S4_S=1, S3_S=1, 保留 */
      AUXR = 0x14; T2H = 0xFF; T2L = 0xE8;
      S3CON = 0x50;                /* S3ST3=1：T3 做波特率 */
      T4T3M = 0x02; T3H = 0xFF; T3L = 0xE8;   /* T3 1T */
      S4CON = 0x50;                /* S4ST4=1：T4 做波特率 */
      T4T3M = 0x22; T4H = 0xFF; T4L = 0xE8;   /* T3/T4 都 1T，启动 T3*/
      while(1){}
    }`, 2);
  ok(alt.uart34Pins(3).join(',') === 'P5.0,P5.1' && alt.uart34Pins(4).join(',') === 'P5.2,P5.3',
    'P_SW2.S3_S / S4_S 切到 P5.0~P5.3');
  ok(alt.uart34Timer(3) === 'T3' && alt.uart34Timer(4) === 'T4',
    'S3ST3=1 选 T3、S4ST4=1 选 T4 做波特率源');
  ok(near(alt.serial34Baud(3), 250000, 1) && near(alt.serial34Baud(4), 250000, 1),
    'UART3(T3)/UART4(T4) 波特率计算正确');
  ok(alt.uart34Info(3) && alt.uart34Info(4) && alt.uart34Info(3).pins[0] === 'P5.0',
    'uart34Info 返回引脚、波特率与收发状态');

  /* 接收与中断 */
  const rx = runVm(`
    void u3() interrupt 17 { P1 = S3BUF; S3CON &= 0xFE; }
    void main(){
      AUXR = 0x14; T2H = 0xFF; T2L = 0xE8;
      S3CON = 0x10; IE2 = 0x08; EA = 1;
      while(1){}
    }`, 1);
  rx.receive34(3, 0x5A, 0);
  pumpTo(rx, 5);
  ok(rx.ports.P1 === 0x5A && !(rx.sfr.S3CON & 0x01),
    'UART3 收到 0x5A：RI=1 触发向量 17，ISR 读 S3BUF 并清 RI');
  const rx4 = runVm(`
    void u4() interrupt 18 { P2 = S4BUF; S4CON &= 0xFE; }
    void main(){
      AUXR = 0x14; T2H = 0xFF; T2L = 0xE8;
      S4CON = 0x10; IE2 = 0x10; EA = 1;
      while(1){}
    }`, 1);
  rx4.receive34(4, 0xA5, 1);
  pumpTo(rx4, 5);
  ok(rx4.ports.P2 === 0xA5, 'UART4 收到 0xA5：向量 18 的 ISR 读取 S4BUF');

  /* 9 位帧 + 多机地址过滤 */
  const m9 = runVm(`
    void main(){
      AUXR = 0x14; T2H = 0xFF; T2L = 0xE8;
      S3CON = 0xB0;     /* S3SM0=1 9 位 + REN + SM2=1 */
      while(1){}
    }`, 1);
  m9.receive34(3, 0x11, 0);
  pumpTo(m9, 3);
  ok(!(m9.sfr.S3CON & 0x01), '9 位 + SM2=1 时第 9 位为 0 的非地址帧被丢弃');
  m9.receive34(3, 0x22, 1);
  pumpTo(m9, 6);
  ok((m9.sfr.S3CON & 0x01) && (m9.sfr.S3CON & 0x04) && m9.serial3RxByte === 0x22,
    '第 9 位为 1 的地址帧被接收，S3RB8=1、RI=1');
}

/* ---------- 7. SPI / I2C ---------- */
{
  const vm = runVm('void main(){ while(1){} }', 1);
  vm.writeSfr('P_SW1', 0x00);
  ok(vm.spiPins().ss === 'P5.4' && vm.spiPins().mosi === 'P1.3', 'P_SW1.SPI_S=00 → P5.4/P1.3/P1.4/P1.5');
  vm.writeSfr('P_SW1', 0x04);
  ok(vm.spiPins().ss === 'P2.2' && vm.spiPins().sclk === 'P2.5', 'SPI_S=01 → P2.2~P2.5');
  vm.writeSfr('P_SW1', 0x08);
  ok(vm.spiPins().mosi === 'P4.0' && vm.spiPins().sclk === 'P4.3', 'SPI_S=10 → P4.0/P4.1/P4.3');
  vm.writeSfr('P_SW1', 0x0C);
  ok(vm.spiPins().ss === 'P3.5' && vm.spiPins().sclk === 'P3.2', 'SPI_S=11 → P3.5/P3.4/P3.3/P3.2');
  const loopHw = {
    onPortWrite() {}, onBitWrite() {}, readPort(p, v) { return v; }, service() {}, syncAll() {},
    spiTransfer(tx) { return tx & 0xFF; }
  };
  const loop = runVm(`
    void main(){
      P_SW1 = 0x00;              /* 第 1 组 SS=P5.4 */
      SPCTL = 0xD0;              /* SPEN=1, SSIG=1, MSTR=1, CPOL=0, CPHA=0, /4 */
      SPDAT = 0xA5;
      while(SPIF == 0) {}
      P1 = SPDAT;
      while(1){}
    }`, 3, loopHw);
  ok(loop.spi.transfers === 1 && loop.ports.P1 === 0xA5 && loop.spiPins().ss === 'P5.4',
    'SPI 回环：6MHz 下 1 次交换读回 0xA5');
  ok(near(loop.spiClockHz(), 6000000, 1), 'SPCTL.SPR=00 时 SPI 时钟为 24MHz/4 = 6 MHz');
  const i2c = runVm(`
    void main(){
      I2CCFG = 0xC0;
      I2CMSCR = 0x81;
      I2CTXD = 0xA0; I2CMSCR = 0x82;
      I2CTXD = 0x10; I2CMSCR = 0x82;
      I2CTXD = 0x5A; I2CMSCR = 0x82;
      I2CMSCR = 0x86;
      I2CMSCR = 0x81;
      I2CTXD = 0xA0; I2CMSCR = 0x82;
      I2CTXD = 0x10; I2CMSCR = 0x82;
      I2CMSCR = 0x86;
      I2CMSCR = 0x81;
      I2CTXD = 0xA1; I2CMSCR = 0x82;
      I2CMSCR = 0x84;
      P1 = I2CRXD;
      I2CMSCR = 0x86;
      while(1){}
    }`, 3);
  ok(i2c.stc8Eeprom[0x10] === 0x5A && i2c.ports.P1 === 0x5A,
    '硬件 I2C 主机写/读 AT24C02 0x10 单元（0x5A）');
  const pins = runVm('void main(){ P_SW2 = 0x20; while(1){} }', 1);
  ok(pins.i2cInfo().pins.scl === 'P7.7' && pins.i2cInfo().pins.sda === 'P7.6',
    'P_SW2.I2C_S=10 时 I2C 引脚切到 P7.7/P7.6');
}

/* ---------- 8. ADC 15+1 / 1.19V ---------- */
{
  function adcHw(ch) {
    return {
      onPortWrite() {}, onBitWrite() {}, readPort(p, v) { return v; }, service() {}, syncAll() {},
      adcRead(c) { return c === ch ? 4095 : 0; }
    };
  }
  const vm = runVm(`
    void main(){
      ADC_CONTR = 0xC2; ADCCFG = 0;   /* POWER=1, START=1, 通道 2 */
      while(!(ADC_CONTR & 0x20)){}
      while(1){}
    }`, 2, adcHw(2));
  const raw = (vm.sfr.ADC_RES << 4) | (vm.sfr.ADC_RESL >> 4);   /* 默认左对齐：RES 高 8 位，RESL 高 4 位 */
  ok(vm.sfr.ADC_CONTR === 0xA2, 'ADC 通道 2 完成后 FLAG=1、通道号保持 2');
  const ref = runVm(`
    void main(){
      ADC_CONTR = 0xCF; ADCCFG = 0;   /* POWER=1, START=1, 通道 15（1.19V 基准） */
      while(!(ADC_CONTR & 0x20)){}
      while(1){}
    }`, 2, adcHw(-1));
  const rawRef = (ref.sfr.ADC_RES << 4) | (ref.sfr.ADC_RESL >> 4);
  const expect = Math.round(1190 * 4095 / 5000);
  ok(Math.abs(rawRef - expect) <= 1, '通道 15 内部 1.19 V 基准码值约 ' + expect + '（实测 ' + rawRef + '）');
  ok(rawRef !== Math.round(1344 * 4095 / 5000), 'STC8H 内部基准不是 STC8A 的 1.344 V');
  ok(core.adc.pins.indexOf('P5.4') === 2, 'ADC 通道 2 对应 P5.4');
}

/* ---------- 9. 高级 PWM：PWMA / PWMB ---------- */
{
  const pwmaInit = `
    unsigned char xdata *p;
    void main(){
      P_SW2 |= 0x80;
      p = (unsigned char xdata *)0xFEB1; *p = 0x03;   /* ENO1P + ENO1N */
      p = (unsigned char xdata *)0xFEB2; *p = 0x00;   /* PS=00 默认 P1.0/P1.1 */
      p = (unsigned char xdata *)0xFEC8; *p = 0x68;   /* CCMR1: PWM 模式 1 + 预装载 */
      p = (unsigned char xdata *)0xFECC; *p = 0x05;   /* CCER1: CC1E=1, CC1NE=1 */
      p = (unsigned char xdata *)0xFED2; *p = 0x00;   /* ARRH */
      p = (unsigned char xdata *)0xFED3; *p = 99;     /* ARRL: ARR=99, 周期 100 拍 */
      p = (unsigned char xdata *)0xFED5; *p = 0x00;   /* CCR1H */
      p = (unsigned char xdata *)0xFED6; *p = 25;     /* CCR1L: 25 */
      p = (unsigned char xdata *)0xFEDD; *p = 0x80;   /* BKR.MOE=1 */
      p = (unsigned char xdata *)0xFEC0; *p = 0x01;   /* CR1.CEN=1 */
      while(1){}
    }`;
  const vm = runVm(pwmaInit, 0.5);
  const info = vm.pwmAdvInfo();
  const ch1 = info.ch[0];
  ok(!vm.error, 'PWMA 程序无错误：' + (vm.error && vm.error.message));
  ok(info.enabled && near(info.a.freq, 240000, 1), 'PWMA 周期 = 24MHz/(1×100) = 240 kHz');
  ok(ch1.on && ch1.pin === 'P1.0' && ch1.pinN === 'P1.1', 'PWM1P/N 默认输出在 P1.0/P1.1');
  ok(near(ch1.duty, 25 / 99, 1e-4), 'PWM1 占空比 = CCR/ARR = 25/99（' + (ch1.duty * 100).toFixed(1) + '%）');
  ok(info.a.moe && info.a.wraps >= 20, 'MOE=1，计数在 0.5ms 内完成多轮更新');
  ok(!info.ch[1].on && !info.ch[4].on, '未配置的 PWM2/PWM5 通道不输出');
  ok((vm.pwmAdvReadAddr(0xFEC5) & 0x01) === 0x01, '更新事件置 PWMA_SR1.UIF');

  /* 门控：EAXFR=0 时 PWMA 寄存器不可访问 */
  const locked = runVm(`
    unsigned char xdata *p;
    void main(){ p=(unsigned char xdata *)0xFED3; *p=0x55; p=(unsigned char xdata *)0xFEC0; *p=0x01; while(1){} }`, 1);
  ok(!locked.pwmAdvInfo().enabled && locked.pwmAdvReadAddr(0xFED3) === 0 && locked.memory.xramOut >= 1,
    'EAXFR=0 时访问 0xFEC0 区被拦截，PWMA 不启动');

  /* 引脚组切换 PS=01 → P2.0/P2.1 */
  const alt = runVm(pwmaInit.replace('*p = 0x00;   /* PS=00', '*p = 0x01;   /* PS=01'), 0.5);
  ok(alt.pwmAdvInfo().ch[0].pin === 'P2.0' && alt.pwmAdvInfo().ch[0].pinN === 'P2.1',
    'PWMA_PS=01 时 PWM1 切到 P2.0/P2.1');

  /* 死区 / 刹车寄存器可写读 */
  const dt = runVm(`
    unsigned char xdata *p;
    void main(){ P_SW2|=0x80; p=(unsigned char xdata *)0xFEDE; *p=0x7F; p=(unsigned char xdata *)0xFEDD; *p=0x90;
      p=(unsigned char xdata *)0xFEDE; P1=*p; p=(unsigned char xdata *)0xFEDD; P2=*p; while(1){} }`, 1);
  ok(dt.ports.P1 === 0x7F && dt.ports.P2 === 0x90, 'PWMA_DTR 死区与 BKR 刹车寄存器可写读');

  /* PWMA 中断向量 26 */
  const irq = runVm(`
    unsigned char xdata *p;
    unsigned char xdata *sr;
    void pwma_isr() interrupt 26 { *sr = 0; P3 = 0x77; }
    void main(){
      P_SW2 |= 0x80;
      p=(unsigned char xdata *)0xFEC8; *p=0x68;
      p=(unsigned char xdata *)0xFECC; *p=0x01;
      p=(unsigned char xdata *)0xFED2; *p=0x00;
      p=(unsigned char xdata *)0xFED3; *p=99;
      p=(unsigned char xdata *)0xFED5; *p=0x00;
      p=(unsigned char xdata *)0xFED6; *p=50;
      p=(unsigned char xdata *)0xFEDD; *p=0x80;
      sr = (unsigned char xdata *)0xFEC5;
      p=(unsigned char xdata *)0xFEC4; *p=0x01;    /* IER.UIE=1 */
      p=(unsigned char xdata *)0xFEC0; *p=0x01;    /* CR1.CEN=1 */
      EA = 1;
      while(1){}
    }`, 0.8);
  ok(irq.ports.P3 === 0x77 && irq.pwmAdvInfo().a.irq >= 1,
    'PWMA 更新中断进入向量 26');
  const clr = runVm(pwmaInit, 0.5);
  const hadUif = (clr.pwmAdvReadAddr(0xFEC5) & 0x01) === 0x01;
  clr.pwmAdvWriteAddr(0xFEC0, 0x00);           /* 停 CR1.CEN，避免测试期间又置位 */
  clr.pwmAdvWriteAddr(0xFEC5, 0x00);
  ok(hadUif && clr.pwmAdvReadAddr(0xFEC5) === 0, 'PWMA_SR1 写 0 清掉 UIF 并读回 0');

  /* PWMB：PWM5~8，P2.0~P2.3 */
  const pwmb = runVm(`
    unsigned char xdata *p;
    void main(){
      P_SW2 |= 0x80;
      p=(unsigned char xdata *)0xFEB5; *p=0x01;    /* PWMB_ENO: ENO5 */
      p=(unsigned char xdata *)0xFEE8; *p=0x68;    /* CCMR1: PWM 模式 1 */
      p=(unsigned char xdata *)0xFEEC; *p=0x01;    /* CCER1: CC5E=1 */
      p=(unsigned char xdata *)0xFEF2; *p=0x00;
      p=(unsigned char xdata *)0xFEF3; *p=49;      /* ARR=49 → 480 kHz */
      p=(unsigned char xdata *)0xFEF5; *p=0x00;
      p=(unsigned char xdata *)0xFEF6; *p=20;      /* CCR5=20 → 40% */
      p=(unsigned char xdata *)0xFEFD; *p=0x80;    /* MOE */
      p=(unsigned char xdata *)0xFEE0; *p=0x01;    /* CEN */
      while(1){}
    }`, 0.5);
  const bi = pwmb.pwmAdvInfo();
  ok(bi.b.enabled && near(bi.b.freq, 480000, 1) && bi.ch[4].on && bi.ch[4].pin === 'P2.0'
    && near(bi.ch[4].duty, 20 / 49, 1e-4), 'PWMB 480 kHz、PWM5 在 P2.0、占空比 20/49');
  ok(bi.ch[5].on === false && bi.ch[7].on === false, 'PWMB 未使能的 PWM6~8 不输出');
}

/* ---------- 10. 看门狗 / IAP / 比较器 ---------- */
{
  const vm = runVm('void main(){ while(1){} }', 1);
  ok(vm.wdtLimitUs() === 32768, '24MHz 下 WDT PS=000 溢出时间 32.768 ms');
  vm.writeSfr('WDT_CONTR', 0x21);
  ok(vm.wdtLimitUs() === 65536, 'PS=001 时溢出时间 65.536 ms');
  const wd = runVm('void main(){ while(1){} }', 1);
  wd.writeSfr('WDT_CONTR', 0x20);
  pumpTo(wd, 50);
  ok(wd.done && wd.resetBy === 'watchdog' && wd.wdt.resets === 1, '不喂狗 32.768 ms 后看门狗复位');

  const iap = runVm('void main(){ while(1){} }', 1);
  iap.writeSfr('IAP_TPS', 24);
  iap.writeSfr('IAP_CONTR', 0x80);
  iap.writeSfr('IAP_CMD', 0x02);
  iap.writeSfr('IAP_ADDRH', 0);
  iap.writeSfr('IAP_ADDRL', 0x40);
  iap.writeSfr('IAP_DATA', 0x3C);
  iap.writeSfr('IAP_TRIG', 0x5A);
  iap.writeSfr('IAP_TRIG', 0xA5);
  ok(iap.iap.mem[0x40] === 0x3C && iap.sfr.IAP_TPS === 24, 'IAP_TPS=24 后可写 EEPROM 0x40=0x3C');
  iap.writeSfr('IAP_CMD', 0x01);
  iap.writeSfr('IAP_TRIG', 0x5A);
  iap.writeSfr('IAP_TRIG', 0xA5);
  ok(iap.sfr.IAP_DATA === 0x3C, 'EEPROM 读回 0x3C');

  const cmp = runVm(`
    void main(){
      P3 = 0x80;                 /* P3.7=1 → CMP+ = 5V */
      CMPCR1 = 0x80;             /* CMPEN=1，CMP- 选内部 1.19V（NIS=0） */
      P1 = CMPCR1;
      while(1){}
    }`, 2);
  ok((cmp.ports.P1 & 0x01) === 1 && cmp.cmpInfo().minusMv === 1190,
    '比较器：P3.7=1 > 1.19V ⇒ CMPRES=1，内部基准 1190 mV');
  const cmp2 = runVm(`
    void main(){
      P3 = 0x00;                 /* P3.7=0 */
      CMPCR1 = 0x80; CMPCR2 = 0x40; CMPCR1 |= 0x02;   /* CMPOE=1 */
      P_SW2 = 0x08;              /* CMPO_S=1 → P4.1 */
      while(1){}
    }`, 2);
  ok(cmp2.cmpInfo().result === 0 && cmp2.cmpInfo().outPin === 'P4.1',
    'CMPRES=0 且 CMPO_S=1 时输出脚为 P4.1');
  const cmp3 = runVm(`
    void main(){
      P3 = 0x80;
      CMPCR1 = 0x80; CMPCR1 |= 0x0A;   /* CMPOE + PIS? 0x0A = PIS|CMPOE */
      while(1){}
    }`, 2);
  ok(cmp3.cmpInfo().outPin === 'P3.4', 'CMPO_S=0（复位）时输出脚为 P3.4');
}

/* ---------- 11. MDU16 ---------- */
{
  function mdVm(body) {
    return `
      unsigned char xdata *p;
      unsigned char rd(unsigned int a){ p = (unsigned char xdata *)a; return *p; }
      void wr(unsigned int a, unsigned char v){ p = (unsigned char xdata *)a; *p = v; }
      void main(){
        P_SW2 |= 0x80;
        ${body}
        while(1){}
      }`;
  }
  /* 寄存器顺序（与手册一致）：MD3=FCF0 最高字节，MD0=FCF3 最低字节；
     MD5=FCF4 高字节，MD4=FCF5 低字节。 */
  const mul = runVm(mdVm(`
        wr(0xFCF0,0x00); wr(0xFCF1,0x00); wr(0xFCF2,0x12); wr(0xFCF3,0x34);  /* MD3..MD0 = 0x00001234 */
        wr(0xFCF4,0x56); wr(0xFCF5,0x78);                                      /* MD5:MD4 = 0x5678 */
        wr(0xFCF6,0x80); wr(0xFCF7,0x01);                                      /* ARCON=16×16, ENOP */
        P0 = rd(0xFCF3); P1 = rd(0xFCF2); P2 = rd(0xFCF1); P3 = rd(0xFCF0);
        P4 = rd(0xFCF7);
      `), 3);
  const prod = ((mul.ports.P3 << 24) | (mul.ports.P2 << 16) | (mul.ports.P1 << 8) | mul.ports.P0) >>> 0;
  ok(prod === (0x1234 * 0x5678), 'MDU16 16×16 乘法：0x1234×0x5678 = 0x' + prod.toString(16).toUpperCase());
  ok((mul.sfr.P4 & 0x05) === 0x05 && mul.mdu16Info().ops === 1,
    'OPCON 记录完成标志（0x05），ops=1');
  const div32 = runVm(mdVm(`
        wr(0xFCF0,0x00); wr(0xFCF1,0x01); wr(0xFCF2,0x23); wr(0xFCF3,0x45);  /* 0x00012345 = 74565 */
        wr(0xFCF4,0x00); wr(0xFCF5,0x64);                                      /* 100 */
        wr(0xFCF6,0xC0); wr(0xFCF7,0x01);                                      /* 32÷16 */
        P0 = rd(0xFCF3); P1 = rd(0xFCF2); P2 = rd(0xFCF1); P3 = rd(0xFCF0);
        P4 = rd(0xFCF5); P5 = rd(0xFCF4);
      `), 3);
  ok(div32.ports.P0 === 0xE9 && div32.ports.P1 === 0x02 && div32.ports.P2 === 0x00 && div32.ports.P3 === 0x00,
    'MDU16 32÷16 商 745 = 0x02E9');
  ok(div32.sfr.P4 === 0x41 && div32.sfr.P5 === 0x00, 'MDU16 32÷16 余数 65 = 0x41');
  const div16 = runVm(mdVm(`
        wr(0xFCF0,0x00); wr(0xFCF1,0x00); wr(0xFCF2,0x03); wr(0xFCF3,0xE8);  /* 1000 */
        wr(0xFCF4,0x00); wr(0xFCF5,0x07);
        wr(0xFCF6,0xA0); wr(0xFCF7,0x01);                                      /* 16÷16 */
        P0 = rd(0xFCF3); P1 = rd(0xFCF2); P2 = rd(0xFCF1); P3 = rd(0xFCF0);
      `), 3);
  ok(div16.ports.P0 === 142 && div16.ports.P1 === 0 && div16.ports.P2 === 6 && div16.ports.P3 === 0,
    'MDU16 16÷16：1000÷7 商 142 余 6');
  const shr = runVm(mdVm(`
        wr(0xFCF0,0x80); wr(0xFCF1,0x00); wr(0xFCF2,0x00); wr(0xFCF3,0x10);  /* 0x80000010 */
        wr(0xFCF6,0x21); wr(0xFCF7,0x01);                                      /* 右移 1 位 */
        P0 = rd(0xFCF3); P1 = rd(0xFCF2); P2 = rd(0xFCF1); P3 = rd(0xFCF0);
      `), 3);
  ok(shr.ports.P3 === 0x40 && shr.ports.P0 === 0x08 && shr.ports.P2 === 0x00,
    'MDU16 右移：0x80000010 >> 1 = 0x40000008');
  const shl = runVm(mdVm(`
        wr(0xFCF0,0x80); wr(0xFCF1,0x00); wr(0xFCF2,0x00); wr(0xFCF3,0x01);  /* 0x80000001 */
        wr(0xFCF6,0x42); wr(0xFCF7,0x01);                                      /* 左移 2 位 */
        P0 = rd(0xFCF3); P1 = rd(0xFCF2); P2 = rd(0xFCF1); P3 = rd(0xFCF0);
      `), 3);
  ok(shl.ports.P0 === 0x04 && shl.ports.P3 === 0x00 && shl.ports.P2 === 0x00,
    'MDU16 左移：0x80000001 << 2 = 0x00000004');
  const norm = runVm(mdVm(`
        wr(0xFCF0,0x00); wr(0xFCF1,0x00); wr(0xFCF2,0x10); wr(0xFCF3,0x00);  /* 0x00001000 */
        wr(0xFCF6,0x60); wr(0xFCF7,0x01);                                      /* 规格化 */
        P0 = rd(0xFCF3); P1 = rd(0xFCF2); P2 = rd(0xFCF1); P3 = rd(0xFCF0);
      `), 3);
  ok(norm.ports.P0 === 0 && norm.ports.P1 === 0 && norm.ports.P2 === 0 && norm.ports.P3 === 0x80,
    'MDU16 规格化：0x00001000 左移 19 位到 0x80000000');
  ok(norm.mdu16Info().last && norm.mdu16Info().last.mode === 'norm' && norm.mdu16Info().last.shift === 19,
    'mdu16Info 记录规格化移位次数 19');
}

/* ---------- 12. 导出 ---------- */
{
  const prof = EXPORT.chipProfile(CHIP);
  ok(prof && prof.id === CHIP && prof.exportable !== false, 'chipProfile 能认出 STC8H8K64U');
  const keil = EXPORT.build({
    name: 'stc8h-export', chipId: CHIP, files: [{ path: 'main.c', content: 'void main(){}' }]
  }, 'keil');
  const names = keil.generated.map(x => x.name);
  ok(names.indexOf('include/STC8H8K64U.H') >= 0, 'C51 包生成 include/STC8H8K64U.H');
  const h = (keil.generated.find(x => x.name === 'include/STC8H8K64U.H') || {}).content || '';
  ok(h.includes('sfr T4T3M = 0xD1;') && h.includes('sfr T3H = 0xD4;') && h.includes('sfr T4H = 0xD2;')
    && h.includes('sfr S3CON = 0xAC;') && h.includes('sfr S4CON = 0x84;'),
    'C51 头包含 T3/T4 与 S3/S4 的 SFR 定义');
  ok(h.includes('#define I2CCFG XBYTE[0xFE80]') && h.includes('XBYTE[0xFE00]')
    && h.includes('XBYTE[0xFEA2]') && h.includes('XBYTE[0xFCF0]'),
    'C51 头把 XFR/MDU16 地址写成 XBYTE 宏');
  ok(h.includes('#define ET3 0x20') && h.includes('#define ET4 0x40')
    && h.includes('#define ES3 0x08') && h.includes('#define ES4 0x10'),
    'C51 头包含 IE2 的 ET3/ET4/ES3/ES4 位宏');
  const sdcc = EXPORT.build({
    name: 'stc8h-export', chipId: CHIP, files: [{ path: 'main.c', content: 'void main(){}' }]
  }, 'sdcc');
  const sh = (sdcc.generated.find(x => x.name === 'include/STC8H8K64U.H') || {}).content || '';
  ok(sh.includes('__sfr __at (0xD1) T4T3M;') && sh.includes('__sfr __at (0xAC) S3CON;')
    && sh.includes('__sfr __at (0xF5) IAP_TPS;'),
    'SDCC 头包含 STC8H 的 T4T3M / S3CON / IAP_TPS');
  ok(sh.includes('0xFE80') && sh.includes('0xFE00') && sh.includes('0xFEA2') && sh.includes('0xFCF0'),
    'SDCC 头包含 XFR / ADCTIM / MDU16 的绝对地址宏');
}

/* ---------- 汇总 ---------- */
console.log('\nSTC8H8K64U 回归：' + pass + ' 通过，' + fail + ' 失败');
process.exit(fail ? 1 : 0);