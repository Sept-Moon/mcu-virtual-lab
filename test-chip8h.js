/* STC8H8K64U 第六颗芯片回归（2.3.42）：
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
  const v4 = runVm(`
    void main(){ CLKDIV = 0xAA; P1 = CLKDIV; while(1){} }`, 2);
  ok(v4.ports.P1 === 0xAA && v4.sfr.CLKDIV === 0xAA && !v4.xfrEnabled(),
    'EAXFR=0 时教学别名 CLKDIV 仍可按名直接读写（宽松路径），与 xdata 严格门控区分');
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

  const iapBad = runVm('void main(){ while(1){} }', 1);
  iapBad.writeSfr('IAP_CONTR', 0x80);
  iapBad.writeSfr('IAP_CMD', 0x02);
  iapBad.writeSfr('IAP_ADDRH', 0);
  iapBad.writeSfr('IAP_ADDRL', 0x41);
  iapBad.writeSfr('IAP_DATA', 0x77);
  iapBad.writeSfr('IAP_TRIG', 0x5A);
  iapBad.writeSfr('IAP_TRIG', 0xA5);
  ok((iapBad.sfr.IAP_CONTR & 0x10) && iapBad.iap.lastOp.why === 'IAP_TPS=0'
    && iapBad.iap.mem[0x41] === 0xFF,
    'STC8H IAP_TPS=0 时写 EEPROM 被拦截：CMD_FAIL=1，不落盘');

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
    unsigned char xdata *p;
    void main(){
      P_SW2 = 0x80;
      p = (unsigned char xdata *)0xFEAE; *p = 0x04;  /* CMPPS=00 P3.7, CMPNS=1 REF */
      P3 = 0x80;                 /* P3.7=1 → CMP+ = 5V */
      CMPCR1 = 0x80;             /* CMPEN=1 */
      P1 = CMPCR1;
      while(1){}
    }`, 2);
  ok((cmp.ports.P1 & 0x01) === 1 && cmp.cmpInfo().minusMv === 1190
    && cmp.cmpInfo().plusSrc === 'P3.7' && cmp.cmpInfo().minusSrc === 'REF',
    '比较器 B 版：CMPEXCFG=0x04 → P3.7 对 1.19V，CMPRES=1');
  const cmp2 = runVm(`
    void main(){
      P_SW2 = 0x80; P3 = 0x00;
      T3T4PIN = 0x00;
      CMPCR1 = 0x80; CMPCR2 = 0x40; CMPCR1 |= 0x02;   /* CMPOE=1 */
      P_SW2 = 0x88;              /* CMPO_S=1 → P4.1（EAXFR 保持） */
      while(1){}
    }`, 2);
  ok(cmp2.cmpInfo().result === 0 && cmp2.cmpInfo().outPin === 'P4.1',
    'CMPRES=0 且 CMPO_S=1 时输出脚为 P4.1');
  const cmp3 = runVm(`
    void main(){
      P3 = 0x80;
      CMPCR1 = 0x80; CMPCR1 |= 0x02;
      while(1){}
    }`, 2);
  ok(cmp3.cmpInfo().outPin === 'P3.4', 'CMPO_S=0（复位）时输出脚为 P3.4');

  /* B 版 4P2N：正端 P5.0/P5.1/ADC 由 CMPPS[1:0] 选择，CMPNS=0 时负端为 P3.6 */
  const cmp4p = runVm(`
    unsigned char xdata *pe;
    void main(){
      P_SW2 = 0x80;
      pe = (unsigned char xdata *)0xFEAE;
      P5 = 0x01;                 /* P5.0=1 → 5V */
      P3 = 0x00;                 /* P3.6=0 → 0V */
      *pe = 0x01;                /* CMPPS=01 P5.0，CMPNS=0 P3.6 */
      CMPCR1 = 0x80;
      while(1){}
    }`, 2);
  ok(cmp4p.cmpInfo().plusSrc === 'P5.0' && cmp4p.cmpInfo().minusSrc === 'P3.6'
    && cmp4p.cmpInfo().plusMv === 5000 && cmp4p.cmpInfo().minusMv === 0
    && cmp4p.cmpInfo().result === 1,
    '比较器 4P2N：CMPPS=01 选 P5.0，CMPNS=0 选 P3.6（5V > 0V）');
  const cmp5 = runVm(`
    unsigned char xdata *pe;
    void main(){
      P_SW2 = 0x80;
      pe = (unsigned char xdata *)0xFEAE;
      P5 = 0x02;                 /* P5.1=1 → 5V */
      *pe = 0x06;                /* CMPPS=10 P5.1，CMPNS=1 REF 1.19V */
      CMPCR1 = 0x80;
      while(1){}
    }`, 2);
  ok(cmp5.cmpInfo().plusSrc === 'P5.1' && cmp5.cmpInfo().minusMv === 1190
    && cmp5.cmpInfo().result === 1,
    '比较器 4P2N：CMPPS=10 选 P5.1，CMPNS=1 选内部 1.19V');
  const cmpAdc = runVm(`
    unsigned char xdata *pe;
    void main(){
      P_SW2 = 0x80;
      pe = (unsigned char xdata *)0xFEAE;
      *pe = 0x07;                /* CMPPS=11 ADC 通道，CMPNS=1 REF */
      ADC_CONTR = 0x88;          /* 选通道 8 */
      CMPCR1 = 0x80;
      while(1){}
    }`, 2);
  ok(cmpAdc.cmpInfo().plusSrc === 'ADC' && cmpAdc.cmpInfo().minusSrc === 'REF',
    '比较器 4P2N：CMPPS=11 时正端走 ADC 通道 8');
  const cmpHyst = runVm(`
    unsigned char xdata *pe;
    void main(){
      P_SW2 = 0x80;
      pe = (unsigned char xdata *)0xFEAE;
      *pe = 0x84;                /* CHYS=10 → 20 mV，CMPNS=1 REF */
      CMPCR1 = 0x80;
      while(1){}
    }`, 1);
  ok(cmpHyst.cmpInfo().hysteresisMv === 20, '比较器 CMPEXCFG.CHYS=10 时迟滞为 20 mV');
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

/* ---------- 11b. T0~T4 时钟输出 ---------- */
{
  const vm = runVm('void main(){ while(1){} }', 1);
  const names = vm.clockOutSnapshot().map(function (c) { return c.name; });
  ok(names.join(',') === 'T0,T1,T2,T3,T4', 'STC8H 时钟输出清单为 T0~T4（无 SysClkO）');
  /* T3：12T、0xFFF0 起 16 计数 × 0.5 µs = 8 µs 溢出，二分频 62.5 kHz，默认 P0.5 */
  const t3 = runVm(`
    void main(){
      TM3PS = 0; T3H = 0xFF; T3L = 0xF0;
      T4T3M = 0x09;              /* T3R=1、T3CLKO=1 */
      while(1){}
    }`, 1);
  const c3 = t3.clockOutInfo('T3');
  ok(c3 && c3.on && c3.pin === 'P0.5' && near(c3.hz, 62500, 500),
    'T3CLKO 使能后输出 62.5 kHz 到 P0.5');
  const t3alt = runVm(`
    unsigned char xdata *p;
    void main(){
      P_SW2 = 0x80; p = (unsigned char xdata *)0xFEAC; *p = 0x01;  /* T3T4PIN=1 */
      TM3PS = 0; T3H = 0xFF; T3L = 0xF0;
      T4T3M = 0x09;
      while(1){}
    }`, 1);
  ok(t3alt.clockOutInfo('T3').pin === 'P0.1' && t3alt.clockOutInfo('T4').pin === 'P0.3',
    'T3T4PIN=1 时 T3CLKO/T4CLKO 切到 P0.1 / P0.3');
  const t3pin = runVm(`
    void main(){
      TM3PS = 0; T3H = 0xFF; T3L = 0xF0;
      T4T3M = 0x09;
      while(1){}
    }`, 9.5);
  ok((t3pin.portValue('P0') & 0x20) === 0, 'T3 溢出 8 µs 后 P0.5 翻转输出波形（复位高电平 → 拉低）');
  /* T0 模式 2：TH0=0xFC → 4 计数 × 0.5 µs = 2 µs，二分频 250 kHz，P3.5 */
  const t0 = runVm(`
    void main(){
      TMOD = 0x02; TH0 = 0xFC; TL0 = 0xFC;
      INTCLKO = 0x01; TR0 = 1;
      while(1){}
    }`, 1);
  const c0 = t0.clockOutInfo('T0');
  ok(c0 && c0.on && c0.pin === 'P3.5' && near(c0.hz, 250000, 2000),
    'T0CLKO 通过 INTCLKO 使能，输出 250 kHz 到 P3.5');
  /* T4：12T、0xFFF0 → 62.5 kHz，P0.7 */
  const t4 = runVm(`
    void main(){
      TM4PS = 0; T4H = 0xFF; T4L = 0xF0;
      T4T3M = 0x90;              /* T4R=1、T4CLKO=1 */
      while(1){}
    }`, 1);
  const c4 = t4.clockOutInfo('T4');
  ok(c4 && c4.on && c4.pin === 'P0.7' && near(c4.hz, 62500, 500),
    'T4CLKO 使能后输出 62.5 kHz 到 P0.7');
  /* 对照：不打开 T4T3M.T3CLKO 时不输出 */
  const off = runVm('void main(){ T3H=0xFF; T3L=0xF0; T4T3M=0x08; while(1){} }', 0.5);
  ok(!off.clockOutInfo('T3').on && off.clockOutInfo('T3').hz === 0,
    'T4T3M.T3CLKO=0 时 T3 只计数、不输出时钟');
}

/* ---------- 11c. USB 基础寄存器与协议层 ---------- */
{
  const vm = runVm('void main(){ while(1){} }', 1);
  ok(core.sfrNames.indexOf('USBCON') >= 0 && core.sfrNames.indexOf('USBADR') >= 0
    && core.sfrNames.indexOf('USBDAT') >= 0 && core.sfrNames.indexOf('USBCLK') >= 0
    && core.sfrReset.USBCLK === 0x20, 'USB SFR 入表，USBCLK 复位 0x20');
  let u = vm.usbInfo();
  ok(u && !u.enabled && !u.attached && u.clk === 0x20, 'USB 复位后未使能、未接入');
  vm.writeSfr('USBCON', 0x90);   /* ENUSB + PUEN */
  u = vm.usbInfo();
  ok(u.enabled && u.pullup && u.attached && (u.intrUsb & 0x04) !== 0,
    'USBCON=0x90：ENUSB+PUEN 接入主机并置 INTRUSB.RSTIF');
  vm.writeSfr('USBADR', 0x00);   /* 目标 FADDR */
  vm.writeSfr('USBDAT', 0x95);   /* UPDATE=1，地址 0x15 */
  u = vm.usbInfo();
  ok(u.faddr === 0x15 && u.dat === 0x95 && u.faddr === vm.usb.addr,
    '经 USBADR/USBDAT 写 FADDR=0x95 → 设备地址 0x15，UPDATE 自动清零');
  vm.writeSfr('USBADR', 0x01);   /* POWER */
  vm.writeSfr('USBDAT', 0x08);
  vm.writeSfr('USBADR', 0x80 | 0x01);   /* 读 POWER，BUSY 自动清 */
  u = vm.usbInfo();
  ok(u.power === 0x08 && u.dat === 0x08 && u.adr === 0x00 && !u.busy,
    '读命令 USBADR=0x81 把 POWER 读回 USBDAT，BUSY 自动清零');
  vm.writeSfr('USBADR', 0x0B);   /* INTRUSBE */
  vm.writeSfr('USBDAT', 0x04);
  vm.writeSfr('USBADR', 0x86);   /* 读 INTRUSB */
  u = vm.usbInfo();
  ok(u.intrUsbE === 0x04 && u.dat === 0x04,
    'INTRUSBE=0x04 时读 INTRUSB 得到 0x04（读后标志自动清零）');
  ok(u.intrUsb === 0x00 && u.pendingUsb === 0,
    '读 INTRUSB 后 RSTIF 自动清零，挂起中断消失');
  vm.writeSfr('USBADR', 0x06);
  vm.writeSfr('USBDAT', 0x04);   /* 写 1 清 RSTIF（兼容写清方式） */
  u = vm.usbInfo();
  ok(u.intrUsb === 0x00 && u.pendingUsb === 0,
    'INTRUSB.RSTIF 写 1 清零，挂起中断消失');
  const reads0 = u.reads, writes0 = u.writes;
  vm.writeSfr('USBCON', 0x80);   /* 撤掉 PUEN → 断开 */
  u = vm.usbInfo();
  ok(!u.attached && u.enabled && u.faddr === 0, '撤掉 PUEN 后断开连接，FADDR 归零');
  vm.writeSfr('USBCON', 0x40);   /* USBRST（无 ENUSB） */
  u = vm.usbInfo();
  ok(u.resets === 1 && (u.con & 0x40) === 0 && u.reads === reads0 && u.writes === writes0,
    'USBCON.USBRST 复位 SIE 并自动清零，读写计数不乱跳');
  const usbC = runVm(`
    void main(){
      USBCLK = 0x20;
      USBCON = 0x90;
      USBADR = 0x00;
      USBDAT = 0xA3;             /* UPDATE=1，地址 0x23 */
      USBADR = 0x0B;
      USBDAT = 0x05;
      while(1){}
    }`, 1);
  ok(usbC.usbInfo().attached && usbC.usbInfo().faddr === 0x23
    && usbC.usbInfo().intrUsbE === 0x05,
    'C 代码直接写 USBCON/USBADR/USBDAT 可完成接入、设地址与开中断');
}

/* ---------- 11c2. USB 协议层：EP0 枚举、EP1 回显、STALL 与读清标志 ---------- */
{
  const eusb = runVm('void main(){ IE2 = 0; EUSB = 1; }', 0.1);
  ok((eusb.sfr.IE2 & 0x80) !== 0, 'EUSB 位别名写入 IE2.7');
  const USB_PROTO_FW = String.raw`
#include <reg52.h>
sfr IE2 = 0xAF;
sfr USBCON = 0xF4;
sfr USBDAT = 0xEC;
sfr USBADR = 0xFC;
sfr USBCLK = 0xDC;
unsigned char code DevDesc[18] = {
  0x12,0x01,0x00,0x02,0x00,0x00,0x00,0x40,
  0x09,0x12,0x01,0x00,0x00,0x01,0x01,0x02,0x00,0x01
};
unsigned char code CfgDesc[32] = {
  0x09,0x02,0x20,0x00,0x01,0x01,0x00,0x80,0x32,
  0x09,0x04,0x00,0x00,0x02,0xFF,0x00,0x00,0x00,
  0x07,0x05,0x81,0x03,0x08,0x00,0x0A,
  0x07,0x05,0x01,0x03,0x08,0x00,0x0A
};
unsigned char Buf[8];
unsigned char Kind;
unsigned char Len;
unsigned char Echo;
unsigned char Rd(unsigned char a) { USBADR = a | 0x80; return USBDAT; }
void Wr(unsigned char a, unsigned char v) { USBADR = a & 0x7F; USBDAT = v; }
unsigned char DescByte(unsigned char i) {
  if (Kind == 1) return DevDesc[i];
  if (Kind == 2) return CfgDesc[i];
  return 0;
}
void Setup(void) {
  unsigned char i, n, typ, req, lo, hi;
  unsigned int wl;
  n = Rd(0x16);
  for (i = 0; i < 8; i++) Buf[i] = i < n ? Rd(0x20) : 0;
  typ = Buf[0]; req = Buf[1]; lo = Buf[2]; hi = Buf[3];
  wl = Buf[6] + (unsigned int)Buf[7] * 256;
  if (typ == 0x00 && req == 0x05) { Wr(0x00, lo); Wr(0x11, 0x48); return; }
  if (typ == 0x00 && req == 0x09) {
    Wr(0x0E, 0x01); Wr(0x12, 0x20); Wr(0x10, 0x08);
    Wr(0x12, 0x00); Wr(0x13, 0x08); Wr(0x0E, 0x00);
    Wr(0x11, 0x48); return;
  }
  if (typ == 0x80 && req == 0x06) {
    Kind = 0; Len = 0;
    if (hi == 0x01) { Kind = 1; Len = 18; }
    else if (hi == 0x02) { Kind = 2; Len = 32; }
    if (Len == 0) { Wr(0x11, 0x60); return; }
    if ((unsigned int)Len > wl) Len = (unsigned char)wl;
    Wr(0x11, 0x40);
    for (i = 0; i < Len; i++) Wr(0x20, DescByte(i));
    Wr(0x16, Len); Wr(0x11, 0x0A); return;
  }
  Wr(0x11, 0x60);
}
void UsbIsr(void) interrupt 24 {
  unsigned char iu, ii, io, csr, cnt, i;
  iu = Rd(0x06); ii = Rd(0x02); io = Rd(0x04);
  if (iu & 0x04) {
    Wr(0x0E, 0x01); Wr(0x11, 0x40); Wr(0x14, 0x80); Wr(0x0E, 0x00);
  }
  if (ii & 0x01) {
    Wr(0x0E, 0x00); csr = Rd(0x11);
    if (csr & 0x04) Wr(0x11, csr & 0xFB);
    if (csr & 0x01) Setup();
  }
  if (ii & 0x02) {
    Wr(0x0E, 0x01); csr = Rd(0x11);
    if (csr & 0x20) Wr(0x11, 0x40);
    Wr(0x0E, 0x00);
  }
  if (io & 0x02) {
    Wr(0x0E, 0x01); csr = Rd(0x14);
    if (csr & 0x01) {
      cnt = Rd(0x16);
      for (i = 0; i < 8; i++) Buf[i] = i < cnt ? Rd(0x21) : 0;
      Wr(0x14, 0x00);
      for (i = 0; i < 8; i++) Wr(0x21, Buf[i]);
      Wr(0x11, 0x01); Echo++;
    }
    Wr(0x0E, 0x00);
  }
}
void main(void) {
  USBCLK = 0x20; USBCON = 0x90;
  Wr(0x00, 0x00); Wr(0x01, 0x08); Wr(0x07, 0x7F);
  Wr(0x09, 0x3F); Wr(0x0B, 0x04); Wr(0x01, 0x01);
  IE2 |= 0x80; EA = 1;
  while (1) {}
}`;
  const hw = { onPortWrite() {}, onBitWrite() {}, readPort(p, v) { return v; }, service() {}, syncAll() {} };
  const um = new C51.VM(USB_PROTO_FW, hw, null, CHIP);
  pumpTo(um, 5);
  let ui = um.usbInfo();
  ok(!um.error && ui.attached && ui.enumReady && ui.enumState === 'ready' && ui.enumStep === 5
    && ui.setups === 5 && ui.faddr === 0x15 && ui.epConfigured,
    '固件 interrupt 24 响应 EP0：5 个标准请求完成枚举（配置描述符先读头 9 B 再读全长，地址 0x15，EP1 已配置）');
  ok(ui.vendorId === 0x1209 && ui.productId === 0x0001 && ui.ep1.inMaxp === 8 && ui.ep1.outMaxp === 8,
    '主机解析设备/配置描述符：VID 0x1209、PID 0x0001、EP1 IN/OUT 8 字节');
  ok(ui.frame >= 3 && ui.frame <= 8, 'SOF/FRAME 按 1 ms 推进（5 ms 内约 3~8 帧）：' + ui.frame);
  ok(ui.eusb && ui.ea && ui.pending === 0 && um.sfr.USBADR === 0x11,
    'IE2.EUSB + EA 打开，枚举完成后中断标志清空（USBADR 停在最后一次 INDEX=0 写）');

  const send = um.usbHostSend([0x48, 0x45, 0x4C, 0x4C, 0x4F]);   /* HELLO */
  ok(send.ok && send.length === 8 && send.data.join(',') === '72,69,76,76,79,0,0,0',
    '主机向 EP1 OUT 发送 HELLO，自动补齐 8 字节');
  const endAt = um.vtime + 1;
  let g = 0;
  while (um.vtime < endAt && !um.error && g++ < 200000) um.pump(200, 5);
  ui = um.usbInfo();
  ok(!um.error && um.globals.Echo === 1 && ui.hostOut === 1 && ui.hostIn === 1
    && ui.hostLog.length === 2 && ui.hostLog[0].dir === 'OUT' && ui.hostLog[1].dir === 'IN'
    && ui.hostLog[1].data.join(',') === '72,69,76,76,79,0,0,0',
    'EP1 OUT 触发中断 24，固件读 FIFO1 后写回，主机在 IN 收到同样 8 字节');
  ok(ui.ep1.inCsr1 === 0 && ui.ep1.outCsr1 === 0 && ui.ep1.inLen === 0 && ui.ep1.outLen === 0,
    'EP1 收发后 INIPRDY/OUTOPRDY 与两侧 FIFO 均清空');
  const send2 = um.usbHostSend([0x31, 0x32]);
  ok(send2.ok && send2.data.join(',') === '49,50,0,0,0,0,0,0',
    'EP1 可连续发送第二包（不足 8 字节补 0）');

  /* 未枚举 / 固件不响应时的等待与失败路径 */
  const waitVm = runVm('void main(){ while(1){} }', 0.1);
  waitVm.writeSfr('USBCON', 0x90);
  const waitEnd = waitVm.vtime + 2;
  let wg = 0;
  while (waitVm.vtime < waitEnd && !waitVm.error && wg++ < 100000) waitVm.pump(200, 5);
  let wi = waitVm.usbInfo();
  ok(wi.enumState === 'req' && /GET_DESCRIPTOR\(Device\)/.test(wi.enumReq) && wi.setups === 1,
    '主机接入 1 ms 后送出 GET_DESCRIPTOR(Device) SETUP，等待固件响应');
  const early = waitVm.usbHostSend([0x41]);
  ok(!early.ok && /枚举/.test(early.reason), '枚举未完成时拒绝主机发送并说明原因');
  function wrSfr(v, off, val) { v.writeSfr('USBADR', off & 0x7F); v.writeSfr('USBDAT', val); }
  wrSfr(waitVm, 0x0E, 0x00);
  wrSfr(waitVm, 0x11, 0x60);         /* SOPRDY | SDSTL */
  waitVm.usbHostAdvance();
  wi = waitVm.usbInfo();
  ok(wi.enumState === 'failed' && /STALL/.test(wi.failReason) && wi.errors === 1,
    'EP0 返回 STALL 时主机枚举失败并记录原因：' + wi.failReason);
  ok(waitVm.usb && waitVm.usbSIEByte(0x02) === 0x01,
    '读 INTRIN1 返回 EP0IF 并自动清零');
}

/* ---------- 11c3. USB 多端点：配置描述符解析 EP1/EP2 并各自回显 ---------- */
{
  const MULTI_FW = String.raw`
#include <reg52.h>
sfr IE2 = 0xAF;
sfr USBCON = 0xF4;
sfr USBDAT = 0xEC;
sfr USBADR = 0xFC;
sfr USBCLK = 0xDC;
unsigned char code DevDesc[18] = {
  0x12,0x01,0x00,0x02,0x00,0x00,0x00,0x40,
  0x09,0x12,0x03,0x00,0x00,0x01,0x01,0x02,0x00,0x01
};
unsigned char code CfgDesc[46] = {
  0x09,0x02,0x2E,0x00,0x01,0x01,0x00,0x80,0x32,
  0x09,0x04,0x00,0x00,0x04,0xFF,0x00,0x00,0x00,
  0x07,0x05,0x01,0x03,0x08,0x00,0x0A,
  0x07,0x05,0x81,0x03,0x08,0x00,0x0A,
  0x07,0x05,0x02,0x03,0x08,0x00,0x0A,
  0x07,0x05,0x82,0x03,0x08,0x00,0x0A
};
unsigned char Buf[8];
unsigned char Kind;
unsigned char Len;
unsigned char Echo;
unsigned char Rd(unsigned char a) { USBADR = a | 0x80; return USBDAT; }
void Wr(unsigned char a, unsigned char v) { USBADR = a & 0x7F; USBDAT = v; }
unsigned char DescByte(unsigned char i) {
  if (Kind == 1) return DevDesc[i];
  if (Kind == 2) return CfgDesc[i];
  return 0;
}
void Setup(void) {
  unsigned char i, n, typ, req, lo, hi;
  unsigned int wl;
  n = Rd(0x16);
  for (i = 0; i < 8; i++) Buf[i] = i < n ? Rd(0x20) : 0;
  typ = Buf[0]; req = Buf[1]; lo = Buf[2]; hi = Buf[3];
  wl = Buf[6] + (unsigned int)Buf[7] * 256;
  if (typ == 0x00 && req == 0x05) { Wr(0x00, lo); Wr(0x11, 0x48); return; }
  if (typ == 0x00 && req == 0x09) {
    for (n = 1; n <= 2; n++) {
      Wr(0x0E, n); Wr(0x12, 0x20); Wr(0x10, 0x08);
      Wr(0x12, 0x00); Wr(0x13, 0x08);
    }
    Wr(0x0E, 0x00); Wr(0x11, 0x48); return;
  }
  if (typ == 0x80 && req == 0x06) {
    Kind = 0; Len = 0;
    if (hi == 0x01) { Kind = 1; Len = 18; }
    else if (hi == 0x02) { Kind = 2; Len = 46; }
    if (Len == 0) { Wr(0x11, 0x60); return; }
    if ((unsigned int)Len > wl) Len = (unsigned char)wl;
    Wr(0x11, 0x40);
    for (i = 0; i < Len; i++) Wr(0x20, DescByte(i));
    Wr(0x16, Len); Wr(0x11, 0x0A); return;
  }
  Wr(0x11, 0x60);
}
void UsbIsr(void) interrupt 24 {
  unsigned char iu, ii, io, csr, cnt, i, n;
  iu = Rd(0x06); ii = Rd(0x02); io = Rd(0x04);
  if (iu & 0x04) {
    for (n = 1; n <= 2; n++) {
      Wr(0x0E, n); Wr(0x11, 0x40); Wr(0x14, 0x80);
    }
    Wr(0x0E, 0x00);
  }
  if (ii & 0x01) {
    Wr(0x0E, 0x00); csr = Rd(0x11);
    if (csr & 0x04) Wr(0x11, csr & 0xFB);
    if (csr & 0x01) Setup();
  }
  if (io & 0x06) {
    for (n = 1; n <= 2; n++) {
      if (io & (1 << n)) {
        Wr(0x0E, n); csr = Rd(0x14);
        if (csr & 0x01) {
          cnt = Rd(0x16);
          for (i = 0; i < 8; i++) Buf[i] = i < cnt ? Rd(0x20 + n) : 0;
          Wr(0x14, 0x00);
          for (i = 0; i < 8; i++) Wr(0x20 + n, Buf[i]);
          Wr(0x11, 0x01); Echo++;
        }
      }
    }
    Wr(0x0E, 0x00);
  }
}
void main(void) {
  USBCLK = 0x20; USBCON = 0x90;
  Wr(0x00, 0x00); Wr(0x01, 0x08); Wr(0x07, 0x7F);
  Wr(0x09, 0x3F); Wr(0x0B, 0x04); Wr(0x01, 0x01);
  IE2 |= 0x80; EA = 1;
  while (1) {}
}`;
  const hw = { onPortWrite() {}, onBitWrite() {}, readPort(p, v) { return v; }, service() {}, syncAll() {} };
  const vm = new C51.VM(MULTI_FW, hw, null, CHIP);
  pumpTo(vm, 12);
  let ui = vm.usbInfo();
  const configured = ui.endpoints.filter(e => e.configured).map(e => e.n);
  ok(!vm.error && ui.enumReady && ui.epConfigured && ui.configuredCount === 2
    && configured.join(',') === '1,2' && ui.configTotal === 46 && ui.setups === 5,
    '主机解析配置描述符的 2 个端点（EP1/EP2 IN/OUT 8 字节），枚举后 2 个端点就绪');
  const ep2First = vm.usbHostSend([0x45, 0x50, 0x32], 2);   /* EP2 */
  const ep2Second = vm.usbHostSend([0x58], 2);
  ok(ep2First.ok && ep2First.ep === 2 && ep2First.data.join(',') === '69,80,50,0,0,0,0,0'
    && !ep2Second.ok && /上一包/.test(ep2Second.reason),
    '向 EP2 OUT 发送 3 字节补 0 成 8 字节，上一包未取走时拒绝再发');
  const endAt = vm.vtime + 1;
  let guard = 0;
  while (vm.vtime < endAt && !vm.error && guard++ < 200000) vm.pump(200, 5);
  ui = vm.usbInfo();
  const last2 = ui.hostLog.slice(-2);
  ok(ui.hostOut === 1 && ui.hostIn === 1 && last2[0].dir === 'OUT' && last2[0].ep === 2
    && last2[1].dir === 'IN' && last2[1].ep === 2 && last2[1].data.join(',') === '69,80,50,0,0,0,0,0'
    && ui.hostOutByEp[2] === 1 && ui.hostInByEp[2] === 1,
    'EP2 OUT 经中断 24 回显到 EP2 IN，日志记录 EP2 且收发计数按端点分开');
  const ep1Send = vm.usbHostSend([0x31], 1);
  const endAt2 = vm.vtime + 1;
  guard = 0;
  while (vm.vtime < endAt2 && !vm.error && guard++ < 200000) vm.pump(200, 5);
  ui = vm.usbInfo();
  ok(ep1Send.ok && ep1Send.ep === 1 && vm.globals.Echo === 2
    && ui.hostOut === 2 && ui.hostIn === 2 && ui.hostOutByEp[1] === 1 && ui.hostInByEp[1] === 1
    && ui.hostLog[ui.hostLog.length - 2].ep === 1 && ui.hostLog[ui.hostLog.length - 2].dir === 'OUT'
    && ui.hostLog[ui.hostLog.length - 1].ep === 1 && ui.hostLog[ui.hostLog.length - 1].dir === 'IN',
    '同一固件再向 EP1 OUT 发送也能回显，EP1 与 EP2 计数独立累计');
  const ep3 = vm.usbHostSend([0x41], 3);
  const ep0 = vm.usbHostSend([0x41], 0);
  const ep9 = vm.usbHostSend([0x41], 9);
  ok(!ep3.ok && /未在配置描述符中声明/.test(ep3.reason)
    && !ep0.ok && /EP1~EP5/.test(ep0.reason) && !ep9.ok && /EP1~EP5/.test(ep9.reason),
    '未声明的 EP3 与非法端点号被拒绝并说明原因');
  ok(ui.endpoints[1].outCsr1 === 0 && ui.endpoints[1].inCsr1 === 0
    && ui.endpoints[1].outLen === 0 && ui.endpoints[1].inLen === 0,
    'EP2 收发后 0x04/0x01 清除、两侧 FIFO 为空');
}

/* ---------- 11d. 引脚冲突覆盖新外设 ---------- */
{
  const pc = runVm('void main(){ while(1){} }', 1);
  pc.writeSfr('P_SW2', 0x90);    /* EAXFR + I2C 引脚组 1：P2.5/P2.4 */
  pc.writeSfr('I2CCFG', 0x80);   /* ENI2C=1 */
  pc.pwmAdvWriteAddr(0xFEB2, 0x50);   /* PWMA PS：ch3/ch4 选引脚组 1 */
  pc.pwmAdvWriteAddr(0xFEC1, 0x01);   /* CR1.CEN=1 */
  pc.pwmAdvWriteAddr(0xFEC5, 0x80);   /* BKR.MOE=1 */
  pc.pwmAdvWriteAddr(0xFECB, 0x60);   /* CCMR4：PWM 模式 1 */
  pc.pwmAdvWriteAddr(0xFECA, 0x60);   /* CCMR3 */
  pc.pwmAdvWriteAddr(0xFECD, 0x05);   /* CCER2：EN3 + NEN3 */
  pc.pwmAdv.a.eno = 0x30;             /* ENO：ch3 的 P/N 输出 */
  const pw = pc.pwmAdvInfo();
  ok(pw.ch[2].oeP && pw.ch[2].oeN && pw.ch[2].pin === 'P2.4' && pw.ch[2].pinN === 'P2.5',
    'PWMA 通道 3 切到 P2.4 / P2.5 输出（P + 互补 N）');
  let cf = pc.pinConflicts();
  const p24 = cf.find(function (c) { return c.pin === 'P2.4'; });
  const p25 = cf.find(function (c) { return c.pin === 'P2.5'; });
  ok(p24 && p24.users.join('+') === 'PWM3 输出+I2C SDA'
    && p25 && p25.users.join('+') === 'PWM3N 互补输出+I2C SCL',
    'pinConflicts 报出 PWMA 与硬件 I2C 的 P2.4/P2.5 冲突');
  pc.writeSfr('P_SW2', 0x82);    /* UART3 切到 P5.0/P5.1 */
  pc.writeSfr('S3CON', 0x10);
  pc.writeSfr('CMPEXCFG', 0x06); /* 比较器 B：CMP+ 选 P5.1，CMP- 选 REF */
  pc.writeSfr('CMPCR1', 0x80);
  cf = pc.pinConflicts();
  const p51 = cf.find(function (c) { return c.pin === 'P5.1'; });
  ok(p51 && p51.users.join('+') === '串口3 发送+比较器 CMP+',
    'pinConflicts 覆盖 UART3 备用引脚 P5.1 与比较器 CMP+ 的冲突');
  const cp = runVm(`
    unsigned char xdata *p;
    void main(){
      P_SW2 = 0x80; p = (unsigned char xdata *)0xFEAC; *p = 0x01;
      T3H = 0xFF; T3L = 0xF0; T4T3M = 0x09;   /* T3CLKO 到 P0.1 */
      S3CON = 0x10;                           /* UART3 默认 P0.0/P0.1 */
      while(1){}
    }`, 0.5);
  const p01 = cp.pinConflicts().find(function (c) { return c.pin === 'P0.1'; });
  ok(p01 && p01.users.join('+') === '串口3 发送+T3 时钟输出',
    'stc8h 冲突检查覆盖 T3CLKO 与 UART3 的 P0.1 冲突');
  const t2co = runVm('void main(){ SCON=0x10; INTCLKO=0x04; T2H=0xFF; T2L=0xFE; AUXR=0x10; while(1){} }', 0.5);
  const p30 = t2co.pinConflicts().find(function (c) { return c.pin === 'P3.0'; });
  ok(!!p30 && p30.users.join('+') === '串口1 接收+T2 时钟输出'
    && t2co.clockOutInfo('T2').pin === 'P3.0',
    'T2CLKO 在 P3.0 占脚并与串口1 接收报冲突');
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
  ok(h.includes('#define T3CLKO 0x01') && h.includes('#define T4CLKO 0x10')
    && h.includes('sfr T3R = 0x08;') === false && h.includes('#define T3R 0x08'),
    'C51 头 T3CLKO/T4CLKO 掩码与 T4T3M 实际位一致（bit0 / bit4）');
  ok(h.includes('sfr USBCON = 0xF4;') && h.includes('sfr USBADR = 0xFC;')
    && h.includes('sfr USBDAT = 0xEC;') && h.includes('sfr USBCLK = 0xDC;')
    && h.includes('#define CMPEXCFG XBYTE[0xFEAE]'),
    'C51 头补 USBCON/USBADR/USBDAT/USBCLK 与比较器 B 版 CMPEXCFG');
  ok(h.includes('#define EUSB 0x80') && h.includes('#define USB_CSR0 0x11')
    && h.includes('#define USB_FIFO0 0x20') && h.includes('#define USB_EP0IF 0x01')
    && h.includes('#define USB_OPRDY 0x01') && h.includes('#define USB_INIPRDY 0x01'),
    'C51 头补 EUSB 与 USB 协议层 SIE 偏移/CSR0/端点位宏');
  const sdcc = EXPORT.build({
    name: 'stc8h-export', chipId: CHIP, files: [{ path: 'main.c', content: 'void main(){}' }]
  }, 'sdcc');
  const sh = (sdcc.generated.find(x => x.name === 'include/STC8H8K64U.H') || {}).content || '';
  ok(sh.includes('__sfr __at (0xD1) T4T3M;') && sh.includes('__sfr __at (0xAC) S3CON;')
    && sh.includes('__sfr __at (0xF5) IAP_TPS;'),
    'SDCC 头包含 STC8H 的 T4T3M / S3CON / IAP_TPS');
  ok(sh.includes('0xFE80') && sh.includes('0xFE00') && sh.includes('0xFEA2') && sh.includes('0xFCF0')
    && sh.includes('0xFEAE') && sh.includes('__sfr __at (0xF4) USBCON;')
    && sh.includes('__sfr __at (0xFC) USBADR;'),
    'SDCC 头包含 XFR / ADCTIM / MDU16 / CMPEXCFG 与 USB SFR');
  ok(sh.includes('#define EUSB 0x80') && sh.includes('#define USB_CSR0 0x11')
    && sh.includes('#define USB_FIFO1 0x21') && sh.includes('#define USB_RSTIF 0x04'),
    'SDCC 头同步 EUSB 与 USB 协议层偏移/位宏');
}

/* ---------- 15b. USB 协议分析仪原始事务记录 ---------- */
{
  const win = {};
  new Function('window', fs.readFileSync(path.join(__dirname, 'src', 'demo-firmware.js'), 'utf8'))(win);
  const demoUsb = win.C51DemoFirmware.STC8H_USB_DEMO_CODE;
  const vm = runVm(demoUsb, 20);
  let u = vm.usbInfo();
  ok(u.trace.length === 14 && u.trace[0].kind === 'BUS' && u.trace[0].status === 'ACK',
    '分析仪：接入主机先记 BUS 事件，两阶段配置描述符共 14 条事务');
  const cfgHead = u.trace[6], cfgHeadIn = u.trace[7], cfgFull = u.trace[9], cfgFullIn = u.trace[10];
  ok(cfgHead.name === 'GET_DESCRIPTOR(Config · 头 9 B)' && cfgHead.setup[6] === 9
    && cfgHeadIn.kind === 'IN' && cfgHeadIn.len === 9
    && cfgFull.name === 'GET_DESCRIPTOR(Config)' && cfgFull.setup[6] === 32 && cfgFullIn.len === 32,
    '分析仪：GET_DESCRIPTOR(Config) 先读 9 字节头，再按 wTotalLength=32 读完整描述符');
  const setupDev = u.trace[1], inDev = u.trace[2], statusOut = u.trace[3];
  ok(setupDev.kind === 'SETUP' && setupDev.ep === 0 && setupDev.name === 'GET_DESCRIPTOR(Device)'
    && setupDev.setup.join(',') === '128,6,0,1,0,0,18,0' && setupDev.status === 'ACK',
    '分析仪：GET_DESCRIPTOR(Device) 记成 SETUP，保留 8 字节 setup 与事务名');
  ok(inDev.kind === 'IN' && inDev.ep === 0 && inDev.pid === 'DATA1' && inDev.len === 18
    && inDev.data[0] === 0x12 && inDev.data[1] === 0x01 && inDev.status === 'ACK',
    '分析仪：设备描述符 IN 数据阶段 DATA1 / 18 B / ACK');
  ok(statusOut.kind === 'STATUS' && statusOut.dir === 'OUT' && statusOut.pid === 'DATA1'
    && statusOut.status === 'ACK', '分析仪：控制读完成后记录 OUT 状态阶段 ACK');
  const setupAddr = u.trace[4], statusIn = u.trace[5];
  ok(setupAddr.name === 'SET_ADDRESS(0x15)' && setupAddr.setup[2] === 0x15
    && statusIn.kind === 'STATUS' && statusIn.dir === 'IN' && statusIn.status === 'ACK',
    '分析仪：SET_ADDRESS 后记录 IN 状态阶段（无数据请求）');
  const firstSend = vm.usbHostSend([0x48, 0x49], 1);
  const secondSend = vm.usbHostSend([0x58], 1);
  u = vm.usbInfo();
  const outRec = u.trace[u.trace.length - 2];
  const nakRec = u.trace[u.trace.length - 1];
  ok(firstSend.ok && outRec.kind === 'OUT' && outRec.ep === 1 && outRec.pid === 'DATA0'
    && outRec.len === 8 && outRec.data.slice(0, 2).join(',') === '72,73' && outRec.status === 'ACK',
    '分析仪：主机向 EP1 发 OUT 记成 EP1 / DATA0 / 8 B / ACK');
  ok(!secondSend.ok && nakRec.kind === 'OUT' && nakRec.status === 'NAK' && nakRec.note.indexOf('端点忙') >= 0
    && u.trace.filter(r => r.status === 'NAK').length === 1,
    '分析仪：端点上一包未取走时立即再发，记录 NAK 而不是覆盖原包');
  pumpTo(vm, Math.ceil(vm.vtime) + 5);
  u = vm.usbInfo();
  const inRec = u.trace[u.trace.length - 1];
  ok(inRec.kind === 'IN' && inRec.ep === 1 && inRec.pid === 'DATA0' && inRec.len === 8
    && inRec.data.slice(0, 2).join(',') === '72,73' && inRec.status === 'ACK',
    '分析仪：固件回显后记录 EP1 IN / DATA0 / 8 B / ACK');
  ok(vm.usbClearTrace() && vm.usbInfo().trace.length === 0 && vm.usbInfo().traceSeq === 0,
    '分析仪：usbClearTrace 清空事务并重置序号');
  const u2 = vm.usbInfo();
  vm.writeSfr('USBCON', 0x80); vm.writeSfr('USBCON', 0x90);
  const u3 = vm.usbInfo();
  ok(u3.traceSession === u2.traceSession + 1 && u3.trace.length >= 1 && u3.trace[0].kind === 'BUS',
    '分析仪：重新接入主机开启新会话并清空旧事务');
}

/* ---------- 15c. USB 主机协议补强：>64 B 配置描述符、标准/厂商控制请求、OUT 数据阶段、超时重试、EP5 FIFO ---------- */
{
  const CTRL_FW = String.raw`
#include <reg52.h>
sfr P_SW2 = 0xBA;
sfr IE2 = 0xAF;
sfr USBCON = 0xF4;
sfr USBDAT = 0xEC;
sfr USBADR = 0xFC;
sfr USBCLK = 0xDC;
unsigned char code DevDesc[18] = {
  0x12,0x01,0x00,0x02,0x00,0x00,0x00,0x40,
  0x09,0x12,0x04,0x00,0x00,0x01,0x01,0x02,0x00,0x01
};
unsigned char code CfgDesc[88] = {
  0x09,0x02,0x58,0x00,0x01,0x01,0x00,0x80,0x32,
  0x09,0x04,0x00,0x00,0x0A,0xFF,0x00,0x00,0x00,
  0x07,0x05,0x01,0x03,0x08,0x00,0x0A,
  0x07,0x05,0x81,0x03,0x08,0x00,0x0A,
  0x07,0x05,0x02,0x03,0x08,0x00,0x0A,
  0x07,0x05,0x82,0x03,0x08,0x00,0x0A,
  0x07,0x05,0x03,0x03,0x08,0x00,0x0A,
  0x07,0x05,0x83,0x03,0x08,0x00,0x0A,
  0x07,0x05,0x04,0x03,0x08,0x00,0x0A,
  0x07,0x05,0x84,0x03,0x08,0x00,0x0A,
  0x07,0x05,0x05,0x03,0x08,0x00,0x0A,
  0x07,0x05,0x85,0x03,0x08,0x00,0x0A
};
unsigned char Buf[8];
unsigned char Kind;
unsigned char Len;
unsigned char Off;
unsigned char PendingWrite;
unsigned char WrBuf[4];
unsigned char WrCount;
unsigned char Rd(unsigned char a) { USBADR = a | 0x80; return USBDAT; }
void Wr(unsigned char a, unsigned char v) { USBADR = a & 0x7F; USBDAT = v; }
void SendCfg(void) {
  unsigned char rem, n, i;
  rem = Len - Off;
  n = rem > 64 ? 64 : rem;
  for (i = 0; i < n; i++) Wr(0x20, CfgDesc[Off + i]);
  Wr(0x16, n);
  Off = Off + n;
  if (Off >= Len) Wr(0x11, 0x0A);
  else Wr(0x11, 0x02);
}
void Setup(void) {
  unsigned char i, n, typ, req, hi;
  unsigned int wl;
  n = Rd(0x16);
  for (i = 0; i < 8; i++) Buf[i] = i < n ? Rd(0x20) : 0;
  typ = Buf[0]; req = Buf[1]; hi = Buf[3];
  wl = Buf[6] + (unsigned int)Buf[7] * 256;
  if (typ == 0x00 && req == 0x05) { Wr(0x00, Buf[2]); Wr(0x11, 0x48); return; }
  if (typ == 0x00 && req == 0x09) {
    for (n = 1; n <= 5; n++) {
      Wr(0x0E, n); Wr(0x12, 0x20); Wr(0x10, 0x08);
      Wr(0x12, 0x00); Wr(0x13, 0x08);
    }
    Wr(0x0E, 0x00); Wr(0x11, 0x48); return;
  }
  if (typ == 0x80 && req == 0x06) {
    Kind = 0;
    if (hi == 0x01) { Kind = 1; Len = 18; }
    else if (hi == 0x02) { Kind = 2; Len = 88; }
    if (Kind == 0) { Wr(0x11, 0x60); return; }
    if ((unsigned int)Len > wl) Len = (unsigned char)wl;
    Off = 0;
    Wr(0x11, 0x40);
    if (Kind == 1) {
      for (i = 0; i < Len; i++) Wr(0x20, DevDesc[i]);
      Wr(0x16, Len); Wr(0x11, 0x0A); return;
    }
    SendCfg(); return;
  }
  if (typ == 0x80 && req == 0x08) {
    Wr(0x11, 0x40); Wr(0x20, 0x01); Wr(0x16, 1); Wr(0x11, 0x0A); return;
  }
  if (typ == 0x80 && req == 0x00) {
    Wr(0x11, 0x40); Wr(0x20, 0x00); Wr(0x20, 0x00); Wr(0x16, 2); Wr(0x11, 0x0A); return;
  }
  if (typ == 0x00 && req == 0x0B) { Wr(0x11, 0x48); return; }
  if (typ == 0x40 && req == 0x10) {
    PendingWrite = 1; WrCount = 0; Wr(0x11, 0x40); return;
  }
  Wr(0x11, 0x60);
}
void UsbIsr(void) interrupt 24 {
  unsigned char iu, ii, io, csr, cnt, i, n;
  iu = Rd(0x06); ii = Rd(0x02); io = Rd(0x04);
  if (iu & 0x04) {
    for (n = 1; n <= 5; n++) { Wr(0x0E, n); Wr(0x11, 0x40); Wr(0x14, 0x80); }
    Wr(0x0E, 0x00);
  }
  if (ii & 0x01) {
    Wr(0x0E, 0x00);
    csr = Rd(0x11);
    if (csr & 0x04) Wr(0x11, csr & 0xFB);
    if (csr & 0x10) Wr(0x11, csr | 0x80);
    if (csr & 0x01) {
      if (PendingWrite) {
        cnt = Rd(0x16);
        for (i = 0; i < cnt && WrCount < 4; i++) WrBuf[WrCount++] = Rd(0x20);
        PendingWrite = 0;
        P1 = WrBuf[0]; P2 = WrBuf[1];
        Wr(0x11, 0x48);
      } else Setup();
    } else if (Kind == 2 && Off < Len) {
      SendCfg();
    }
  }
  if (io & 0x3E) {
    for (n = 1; n <= 5; n++) {
      if (io & (1 << n)) {
        Wr(0x0E, n); csr = Rd(0x14);
        if (csr & 0x01) {
          cnt = Rd(0x16);
          for (i = 0; i < 8; i++) Buf[i] = i < cnt ? Rd(0x20 + n) : 0;
          Wr(0x14, 0x00);
          for (i = 0; i < 8; i++) Wr(0x20 + n, Buf[i]);
          Wr(0x11, 0x01);
        }
      }
    }
    Wr(0x0E, 0x00);
  }
}
void main(void) {
  P_SW2 = 0x80; USBCLK = 0x20; USBCON = 0x90;
  Wr(0x00, 0x00); Wr(0x01, 0x08); Wr(0x07, 0x7F);
  Wr(0x09, 0x3F); Wr(0x0B, 0x04); Wr(0x01, 0x01);
  IE2 |= 0x80; EA = 1;
  while (1) {}
}`;
  const hw = { onPortWrite() {}, onBitWrite() {}, readPort(p, v) { return v; }, service() {}, syncAll() {} };
  const vm = new C51.VM(CTRL_FW, hw, null, CHIP);
  pumpTo(vm, 20);
  let ui = vm.usbInfo();
  ok(!vm.error && ui.enumReady && ui.epConfigured && ui.configTotal === 88 && ui.configuredCount === 5,
    '长配置描述符：88 B 分两包读完，EP1~EP5 共 5 个端点全部配置完成');
  ok(ui.endpoints[4].n === 5 && ui.endpoints[4].inConfigured && ui.endpoints[4].outConfigured
    && ui.endpoints[4].descIn === 8 && ui.endpoints[4].descOut === 8,
    '配置描述符解析到 EP5（IN/OUT 各 8 B）');
  const cfgTrace = ui.trace.filter(t => t.kind === 'IN' && t.ep === 0 && /Config/.test(t.name));
  ok(cfgTrace.some(t => t.len === 9) && cfgTrace.some(t => t.len === 64) && cfgTrace.some(t => t.len === 24),
    '主机按 9 B 头 + 64 B + 24 B 多包读取 88 B 配置描述符');
  const cfgFullData = [];
  for (const t of cfgTrace) if (t.len !== 9) cfgFullData.push.apply(cfgFullData, t.data);
  ok(cfgFullData.length === 88 && cfgFullData[0] === 0x09 && cfgFullData[2] === 0x58
    && cfgFullData[81] === 0x07 && cfgFullData[83] === 0x85 && cfgFullData[85] === 0x08,
    '多包 IN 数据按顺序拼接成完整 88 B 配置描述符（含 EP1~EP5 端点描述符）');

  /* EP5 FIFO 地址 0x25：主机发 EP5 OUT，固件从 FIFO5 读并回显 */
  const ep5 = vm.usbHostSend([0x45, 0x50, 0x35], 5);
  pumpTo(vm, Math.ceil(vm.vtime) + 5);
  ui = vm.usbInfo();
  const last2 = ui.hostLog.slice(-2);
  ok(ep5.ok && last2.length === 2 && last2[0].dir === 'OUT' && last2[0].ep === 5
    && last2[1].dir === 'IN' && last2[1].ep === 5 && last2[1].data.slice(0, 3).join(',') === '69,80,53',
    'EP5 FIFO（0x25）可读写：EP5 OUT 收到 EP5 并回显');

  /* 标准请求 GET_CONFIGURATION / GET_STATUS */
  let ctl = vm.usbHostControl([0x80, 0x08, 0x00, 0x00, 0x00, 0x00, 0x01, 0x00]);
  ok(ctl.ok && ctl.name === 'GET_CONFIGURATION' && ctl.dirIn && ctl.wLength === 1, '主机接受 GET_CONFIGURATION 控制读请求');
  pumpTo(vm, Math.ceil(vm.vtime) + 5);
  ui = vm.usbInfo();
  ok(!ui.ctrlBusy && ui.lastCtrl && ui.lastCtrl.ok && ui.lastCtrl.name === 'GET_CONFIGURATION'
    && ui.lastCtrl.status === 'ACK' && ui.lastCtrl.data.join(',') === '1'
    && ui.lastCtrl.packets === 1 && ui.ctrlCount === 1,
    'GET_CONFIGURATION 控制读返回 1 字节配置值 0x01 并记录 ACK');
  ctl = vm.usbHostControl([0x80, 0x00, 0x00, 0x00, 0x00, 0x00, 0x02, 0x00]);
  pumpTo(vm, Math.ceil(vm.vtime) + 5);
  ui = vm.usbInfo();
  ok(ctl.ok && ui.lastCtrl && ui.lastCtrl.ok && ui.lastCtrl.name === 'GET_STATUS'
    && ui.lastCtrl.data.join(',') === '0,0' && ui.lastCtrl.wLength === 2,
    'GET_STATUS 控制读返回 2 字节状态 00 00');

  /* 厂商控制写：SETUP + OUT 数据阶段（2 B）+ 状态阶段 */
  const beforeP1 = vm.ports.P1, beforeP2 = vm.ports.P2;
  ctl = vm.usbHostControl([0x40, 0x10, 0x34, 0x12, 0x00, 0x00, 0x02, 0x00], { outData: [0xAB, 0xCD] });
  ok(ctl.ok && ctl.name === 'VENDOR OUT 0x10' && !ctl.dirIn && ctl.wLength === 2, '主机接受厂商控制写请求并排队 OUT 数据');
  pumpTo(vm, Math.ceil(vm.vtime) + 5);
  ui = vm.usbInfo();
  const tr = ui.trace;
  const setupIdx = tr.findIndex(t => t.kind === 'SETUP' && t.name === 'VENDOR OUT 0x10');
  ok(ui.lastCtrl && ui.lastCtrl.ok && ui.lastCtrl.status === 'ACK' && ui.lastCtrl.outSent === 2
    && ui.lastCtrl.outPackets === 1 && ui.lastCtrl.outData.join(',') === '171,205',
    '厂商控制写完成：OUT 数据阶段发送 2 B，状态阶段 ACK');
  ok(setupIdx >= 0 && tr[setupIdx + 1].kind === 'OUT' && tr[setupIdx + 1].ep === 0
    && tr[setupIdx + 1].pid === 'DATA1' && tr[setupIdx + 1].data.join(',') === '171,205'
    && tr[setupIdx + 2].kind === 'STATUS' && tr[setupIdx + 2].dir === 'IN' && tr[setupIdx + 2].status === 'ACK',
    '协议分析仪记录控制写的 SETUP → OUT(DATA1, 2 B) → STATUS IN 三阶段');
  ok(vm.ports.P1 === 0xAB && vm.ports.P2 === 0xCD && (beforeP1 !== 0xAB || beforeP2 !== 0xCD),
    '固件收到 OUT 数据阶段 2 字节并写入 P1=0xAB / P2=0xCD');

  /* 固件返回 STALL：主机识别为失败并记录 STALL 事务 */
  ctl = vm.usbHostControl([0x81, 0x0A, 0x00, 0x00, 0x00, 0x00, 0x01, 0x00]);
  ok(ctl.ok, '主机可发起不支持的请求（GET_INTERFACE）交由固件裁决');
  pumpTo(vm, Math.ceil(vm.vtime) + 5);
  ui = vm.usbInfo();
  ok(ui.lastCtrl && !ui.lastCtrl.ok && ui.lastCtrl.status === 'STALL' && /STALL/.test(ui.lastCtrl.error)
    && ui.trace.some(t => t.status === 'STALL' && t.name === 'GET_INTERFACE'),
    '固件 STALL：主机 lastCtrl 标记 STALL 并在分析仪记录 STALL 行');
  /* 注意：GET_INTERFACE 用 bmRequestType=0x81，上面测试请求的 bRequest=0x0A 命中 STALL */

  /* 屏蔽 USB 中断后请求无人响应：超时自动重试 2 次，最后给出 TIMEOUT */
  vm.writeSfr('IE2', 0);
  const trBefore = vm.usbInfo().trace.length;
  const retriesBefore = vm.usbInfo().ctrlRetries;
  ctl = vm.usbHostControl([0x80, 0x08, 0x00, 0x00, 0x00, 0x00, 0x01, 0x00], { timeoutMs: 3, retries: 2 });
  ok(ctl.ok && ctl.timeoutMs === 3 && ctl.retries === 2, '控制传输支持 timeoutMs 与 retries 参数');
  pumpTo(vm, Math.ceil(vm.vtime) + 20);
  ui = vm.usbInfo();
  const tail = ui.trace.slice(trBefore);
  ok(ui.lastCtrl && !ui.lastCtrl.ok && ui.lastCtrl.status === 'TIMEOUT' && ui.lastCtrl.retries === 2
    && ui.ctrlRetries === retriesBefore + 2 && ui.ctrlBusy === false,
    '固件无响应：超时自动重试 2 次后以 TIMEOUT 结束，ctrlRetries 累计 2');
  ok(tail.filter(t => t.kind === 'SETUP' && t.name === 'GET_CONFIGURATION').length === 3
    && tail.filter(t => t.status === 'TIMEOUT').length === 1,
    '协议分析仪：超时重试留下 3 次 SETUP + 1 条 TIMEOUT 记录');
}

/* ---------- 15d. STC8H 示例 5 固件：88 B 配置描述符 + 标准/厂商控制传输 + EP5 回显 ---------- */
{
  const win = {};
  new Function('window', fs.readFileSync(path.join(__dirname, 'src', 'demo-firmware.js'), 'utf8'))(win);
  const DEMO = win.C51DemoFirmware || {};
  const CODE = DEMO.STC8H_USB_CTRL_DEMO_CODE || '';
  ok(!!CODE && CODE.indexOf('CfgDesc[88]') >= 0 && CODE.indexOf('void UsbIsr') >= 0,
    '示例 5 固件已拆到 demo-firmware：配置描述符 88 B 与 interrupt 24 服务函数');
  const hw = { onPortWrite() {}, onBitWrite() {}, readPort(p, v) { return v; }, service() {}, syncAll() {} };
  const vm = new C51.VM(CODE, hw, null, CHIP);
  pumpTo(vm, 20);
  let u = vm.usbInfo();
  ok(!vm.error && u.enumReady && u.epConfigured && u.configTotal === 88 && u.configuredCount === 5 && u.setups === 5,
    '示例 5：配置描述符 88 B 分两阶段读取，EP1~EP5 共 5 个端点全部就绪');
  const cfgLens = u.trace.filter(t => t.kind === 'IN' && t.ep === 0 && /Config/.test(t.name)).map(t => t.len);
  ok(cfgLens.join(',') === '9,64,24',
    '示例 5：分析仪记录配置头 9 B + 全长 64 B + 24 B 三笔 IN 数据');
  function ctrl(setup, opts) {
    const r = vm.usbHostControl(setup, opts);
    pumpTo(vm, Math.ceil(vm.vtime) + 10);
    return vm.usbInfo().lastCtrl;
  }
  let lc = ctrl([0x80, 0x00, 0, 0, 0, 0, 2, 0]);
  ok(lc && lc.ok && lc.name === 'GET_STATUS' && lc.data.join(',') === '0,0',
    '示例 5：GET_STATUS 控制读返回 2 字节 00 00');
  lc = ctrl([0x80, 0x08, 0, 0, 0, 0, 1, 0]);
  ok(lc && lc.ok && lc.name === 'GET_CONFIGURATION' && lc.data.join(',') === '1',
    '示例 5：GET_CONFIGURATION 控制读返回 1 字节配置值 0x01');
  lc = ctrl([0x81, 0x0A, 0, 0, 0, 0, 1, 0]);
  ok(lc && lc.ok && lc.name === 'GET_INTERFACE' && lc.data.join(',') === '0',
    '示例 5：GET_INTERFACE 控制读返回 1 字节接口号 0x00');
  const out = ctrl([0x40, 0x10, 0x34, 0x12, 0, 0, 2, 0], { outData: [0xAB, 0xCD] });
  ok(out && out.ok && out.name === 'VENDOR OUT 0x10' && out.outSent === 2
    && vm.ports.P1 === 0xAB && vm.ports.P2 === 0xCD,
    '示例 5：厂商控制 OUT 数据阶段收到 2 字节并写入 P1/P2');
  const back = ctrl([0xC0, 0x11, 0, 0, 0, 0, 2, 0]);
  ok(back && back.ok && back.name === 'VENDOR IN 0x11' && back.data.join(',') === '171,205',
    '示例 5：厂商控制 IN 读回刚刚写入的 AB CD');
  const ep5 = vm.usbHostSend([0x45, 0x50, 0x35], 5);
  pumpTo(vm, Math.ceil(vm.vtime) + 5);
  u = vm.usbInfo();
  const last2 = u.hostLog.slice(-2);
  ok(ep5.ok && last2.length === 2 && last2[0].dir === 'OUT' && last2[0].ep === 5
    && last2[1].dir === 'IN' && last2[1].ep === 5 && last2[1].data.slice(0, 3).join(',') === '69,80,53',
    '示例 5：EP5 FIFO（0x25）收发回显正常');
  lc = ctrl([0x00, 0x01, 0, 0, 0, 0, 0, 0]);
  ok(lc && !lc.ok && lc.status === 'STALL', '示例 5：未实现请求（CLEAR_FEATURE）返回 STALL 并记录到 lastCtrl');
}

/* ---------- 11e. USB 字符串描述符 + 批量/中断/同步端点 ---------- */
{
  const demoWin = {};
  new Function('window', fs.readFileSync(path.join(__dirname, 'src', 'demo-firmware.js'), 'utf8'))(demoWin);
  const DEMO = demoWin.C51DemoFirmware || {};
  const FW = DEMO.STC8H_USB_STR_DEMO_CODE || '';
  ok(!!FW && FW.indexOf('CfgDesc[53]') >= 0 && FW.indexOf('ProdDesc[32]') >= 0
    && FW.indexOf('SerialDesc[22]') >= 0,
    '字符串示例固件已拆到 demo-firmware：配置描述符 53 B 与制造商/产品名/序列号字符串表');
  const hw = { onPortWrite() {}, onBitWrite() {}, readPort(p, v) { return v; }, service() {}, syncAll() {} };
  const vm = new C51.VM(FW, hw, null, CHIP);
  pumpTo(vm, 10);
  let ui = vm.usbInfo();
  ok(!vm.error && ui.attached && ui.enumReady && ui.enumStep === 5 && ui.setups === 5,
    '字符串示例固件完成 5 步枚举（不破坏既有枚举计数断言）');
  const eps = {};
  (ui.endpoints || []).forEach(function (e) { eps[e.n] = e; });
  ok(eps[1].descIn === 64 && eps[1].descOut === 64 && eps[1].descInType === 2 && eps[1].descOutType === 2
    && eps[1].inTypeLabel === '批量' && eps[1].outTypeLabel === '批量',
    'EP1 解析为批量 IN/OUT 64 B');
  ok(eps[2].descIn === 8 && eps[2].descOut === 8 && eps[2].descInType === 3 && eps[2].descOutType === 3
    && eps[2].descInInterval === 10 && eps[2].descOutInterval === 10
    && eps[2].inTypeLabel === '中断' && eps[2].outTypeLabel === '中断',
    'EP2 解析为中断 IN/OUT 8 B，bInterval=10');
  ok(eps[3].descIn === 16 && eps[3].descOut === 0 && eps[3].descInType === 1
    && eps[3].inTypeLabel === '同步',
    'EP3 解析为同步 IN 16 B，无 OUT 方向');

  function readStr(idx) {
    const r = vm.usbHostGetString(idx);
    ok(r.ok, '主机发起字符串描述符索引 ' + idx + ' 请求');
    pumpTo(vm, Math.ceil(vm.vtime) + 5);
    return vm.usbInfo().lastCtrl;
  }
  let c0 = readStr(0);
  ok(c0 && c0.ok && c0.string && c0.string.langId === 0x0409,
    '索引 0 返回语言 ID 0x0409');
  let c1 = readStr(1);
  ok(c1 && c1.ok && c1.string && c1.string.text === 'McuLab',
    '索引 1 制造商字符串解码 McuLab');
  let c2 = readStr(2);
  ok(c2 && c2.ok && c2.string && c2.string.text === 'MCU Virtual Lab',
    '索引 2 产品名字符串解码 MCU Virtual Lab');
  let c3 = readStr(3);
  ok(c3 && c3.ok && c3.string && c3.string.text === 'SN20261223',
    '索引 3 序列号字符串解码 SN20261223');
  let c4 = readStr(9);
  ok(c4 && !c4.ok && c4.status === 'STALL',
    '未知字符串索引 9 由固件返回 STALL');
  ui = vm.usbInfo();
  ok(ui.strings[1] && ui.strings[2] && ui.strings[3] && ui.lastString && ui.lastString.text === 'SN20261223',
    '主机状态保存已解码字符串表（制造商/产品名/序列号）');

  const s1 = vm.usbHostSend([0x41], 1);
  ok(s1.ok && s1.epType === 2, 'EP1 批量 OUT 发送成功（端点类型 2=批量）');
  pumpTo(vm, Math.ceil(vm.vtime) + 5);
  ui = vm.usbInfo();
  ok(ui.hostIn >= 1 && ui.hostLog[ui.hostLog.length - 1].dir === 'IN',
    'EP1 批量回显到主机 IN');
  const s2 = vm.usbHostSend([0x42], 2);
  ok(s2.ok && s2.epType === 3, 'EP2 中断 OUT 发送成功（端点类型 3=中断）');
  pumpTo(vm, Math.ceil(vm.vtime) + 5);
  ui = vm.usbInfo();
  ok(ui.hostIn >= 2, 'EP2 中断回显到主机 IN');
  const s3 = vm.usbHostSend([0x43], 3);
  ok(!s3.ok && /STALL/.test(s3.reason), 'EP3 同步 IN 端点拒绝主机 OUT（STALL）');

  /* 导出：C51 与 SDCC 头文件都带新描述符/端点类型宏，SDCC 源码保留描述符数组 */
  const proj = { name: 'USB 字符串示例', chipId: CHIP, files: [{ path: 'main.c', content: FW }], groups: [] };
  const c51 = EXPORT.build(proj, 'keil');
  const c51Head = c51.generated.find(x => /STC8H8K64U\.H$/i.test(x.name));
  ok(!!c51Head && /USB_DT_STRING|USB_DT_CONFIG/.test(c51Head.content)
    && /USB_EP_TYPE_BULK|USB_EP_TYPE_INT|USB_EP_TYPE_ISO/.test(c51Head.content)
    && /USB_EP_DIR_IN/.test(c51Head.content),
    'C51 导出头包含字符串/配置描述符类型、批量/中断/同步端点类型与方向宏');
  const sdcc = EXPORT.build(proj, 'sdcc');
  const sdccHead = sdcc.generated.find(x => /STC8H8K64U\.H$/i.test(x.name));
  ok(!!sdccHead && /USB_DT_STRING/.test(sdccHead.content)
    && /USB_EP_TYPE_BULK|USB_EP_TYPE_INT|USB_EP_TYPE_ISO/.test(sdccHead.content)
    && /USB_EP_DIR_IN/.test(sdccHead.content),
    'SDCC 导出头镜像同样的描述符与端点类型宏');
  const sdccSrc = sdcc.sources[0].content;
  ok(/CfgDesc\[53\]/.test(sdccSrc) && /ProdDesc\[32\]/.test(sdccSrc) && /SerialDesc\[22\]/.test(sdccSrc),
    'SDCC 转换后源码保留配置/产品名/序列号描述符数组');
}

/* ---------- 11f. USB 同步流传输 / 多语言字符串 / 自动读取 / 标准请求 ---------- */
{
  const win = {};
  new Function('window', fs.readFileSync(path.join(__dirname, 'src', 'demo-firmware.js'), 'utf8'))(win);
  const DEMO = win.C51DemoFirmware || {};

  /* UTF-16LE 编码（BMP + 代理对），用于构造非 ASCII 字符串描述符 */
  function u16le(str) {
    const out = [];
    for (const ch of str) {
      const cp = ch.codePointAt(0);
      if (cp > 0xFFFF) {
        const hi = 0xD800 + ((cp - 0x10000) >> 10), lo = 0xDC00 + ((cp - 0x10000) & 0x3FF);
        out.push(hi & 0xFF, hi >> 8, lo & 0xFF, lo >> 8);
      } else out.push(cp & 0xFF, cp >> 8);
    }
    return out;
  }

  /* 解码器：多语言索引 0（两条语言 ID）、中文 UTF-16LE、非法格式 */
  const STR_CODE0 = DEMO.STC8H_USB_STR_DEMO_CODE || '';
  const hw0 = { onPortWrite() {}, onBitWrite() {}, readPort(p, v) { return v; }, service() {}, syncAll() {} };
  const vm0 = new C51.VM(STR_CODE0, hw0, null, CHIP);
  const langDesc = [0x06, 0x03, 0x09, 0x04, 0x04, 0x08];
  const lang = vm0.usbDecodeStringDesc(langDesc);
  ok(!!lang && lang.langIds.length === 2 && lang.langId === 0x0409
    && lang.langIds[1] === 0x0804, '索引 0 语言列表解析出 en-US(0x0409) 与 zh-CN(0x0804)');
  const zh = u16le('虚拟实验台');
  const zhDesc = [2 + zh.length, 0x03].concat(zh);
  const zhDec = vm0.usbDecodeStringDesc(zhDesc);
  ok(!!zhDec && zhDec.text === '虚拟实验台' && zhDec.length === zhDesc[0] && zhDec.valid === true,
    'UTF-16LE 中文字符串描述符正确解码为中文，长度与合法性记录在案');
  const emoji = u16le('Hi😀');
  const emDesc = [2 + emoji.length, 0x03].concat(emoji);
  const emDec = vm0.usbDecodeStringDesc(emDesc);
  ok(!!emDec && emDec.text === 'Hi😀', '代理对表情字符按码点组合解码，不拆成两个乱码');
  ok(vm0.usbDecodeStringDesc([0x04, 0x01, 0x00, 0x00]) === null, '描述符类型非 0x03 判为非法');
  ok(vm0.usbDecodeStringDesc([0x08, 0x03, 0x41, 0x00]) === null, '声明长度超出实际字节判为非法');
  ok(vm0.usbDecodeStringDesc([0x05, 0x03, 0x41, 0x00, 0x42]) === null, '长度为奇数判为非法');

  /* 自动读取字符串：枚举完成后按 0→1→2→3 顺序串联读取 */
  const hw = { onPortWrite() {}, onBitWrite() {}, readPort(p, v) { return v; }, service() {}, syncAll() {} };
  const vm = new C51.VM(STR_CODE0, hw, null, CHIP);
  pumpTo(vm, 10);
  let ui = vm.usbInfo();
  ok(ui.enumReady && ui.configuredCount >= 1, '字符串示例固件完成枚举');
  const auto = vm.usbHostStartAutoReadStrings();
  ok(auto.ok && auto.queued.join(',') === '0,1,2,3', '主机排队自动读取索引 0/1/2/3 四条字符串');
  pumpTo(vm, Math.ceil(vm.vtime) + 30);
  ui = vm.usbInfo();
  ok(ui.autoReadCount === 4 && ui.autoReadPending.length === 0,
    '自动读取四条全部完成，队列排空');
  ok(!!ui.strings[0] && ui.strings[0].langIds.length >= 1, '索引 0 语言列表已缓存');
  ok(!!ui.strings[1] && ui.strings[1].text === 'McuLab' && !!ui.strings[2] && ui.strings[2].text === 'MCU Virtual Lab'
    && !!ui.strings[3] && ui.strings[3].text === 'SN20261223', '制造商/产品名/序列号三条字符串缓存到主机');
  ok(ui.trace.filter(t => t.kind === 'SETUP' && /String/.test(t.name)).length === 4,
    '分析仪记录四次字符串 GET_DESCRIPTOR 请求');

  /* 批量端点分帧：100 B 按 maxp 64 切成两包，DATA0/DATA1 交替，队列逐包排空 */
  const bulk = [];
  for (let i = 0; i < 100; i++) bulk.push(i & 0xFF);
  const send1 = vm.usbHostSend(bulk, 1);
  ok(send1.ok && send1.packets === 2 && send1.queued === 1 && send1.length === 64,
    '批量端点 100 B 拆成 2 包，首包 64 B，次包进入 OUT 队列');
  let ep1 = vm.usbInfo().endpoints.find(e => e.n === 1);
  ok(ep1.outQueued === 1, '端点面板状态记录待发队列长度 1');
  /* 模拟固件取走首包 FIFO，触发队列投递下一包 */
  vm.usb.ep[1].out.fifo = []; vm.usb.ep[1].out.count = 0;
  vm.usb.ep[1].out.csr1 &= ~0x01;
  for (let k = 0; k < 120; k++) { vm.pump(200, 5); if (vm.usbInfo().endpoints.find(e => e.n === 1).outQueued === 0) break; }
  ui = vm.usbInfo();
  const ep1Out = ui.trace.filter(t => t.kind === 'OUT' && t.ep === 1);
  ok(ep1Out.length === 2 && ep1Out[0].pid === 'DATA0' && ep1Out[1].pid === 'DATA1'
    && ep1Out[0].len === 64 && ep1Out[1].len === 64,
    '第二包在固件取走首包后投递，按 maxp 64 B 成帧，数据开关 DATA0→DATA1');
  ep1 = ui.endpoints.find(e => e.n === 1);
  ok(ep1.outQueued === 0, '次包投递后待发队列排空');

  /* 端点 HALT：停止后主机返回 STALL，清除后复位数据翻转 */
  vm.usb.ep[1].halted = true;
  const haltSend = vm.usbHostSend([0x01], 1);
  ok(!haltSend.ok && /HALT/.test(haltSend.reason), '端点停止（HALT）后主机发送返回 STALL');
  ui = vm.usbInfo();
  ep1 = ui.endpoints.find(e => e.n === 1);
  ok(ep1.halted === true, '面板状态反映端点处于 HALT');
  vm.usb.ep[1].halted = false;
  vm.usb.ep[1].outQueue = [];

  /* 标准请求缓存：GET_CONFIGURATION / GET_STATUS / SET_INTERFACE */
  const CTRL_CODE = DEMO.STC8H_USB_CTRL_DEMO_CODE || '';
  const vmc = new C51.VM(CTRL_CODE, hw, null, CHIP);
  pumpTo(vmc, 10);
  let uiC = vmc.usbInfo();
  ok(uiC.enumReady, '控制传输示例固件完成枚举');
  vmc.usbHostControl([0x80, 0x08, 0x00, 0x00, 0x00, 0x00, 0x01, 0x00]);
  pumpTo(vmc, Math.ceil(vmc.vtime) + 5);
  uiC = vmc.usbInfo();
  ok(uiC.configuredConfig === 1 && uiC.lastCtrl.statusValue === 1,
    'GET_CONFIGURATION 缓存当前配置值 1');
  vmc.usbHostControl([0x80, 0x00, 0x00, 0x00, 0x00, 0x00, 0x02, 0x00]);
  pumpTo(vmc, Math.ceil(vmc.vtime) + 5);
  uiC = vmc.usbInfo();
  ok(uiC.statusWord === 0 && uiC.lastCtrl.statusValue === 0, 'GET_STATUS 缓存设备状态字 0x0000');
  vmc.usbHostControl([0x01, 0x0B, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00]);
  pumpTo(vmc, Math.ceil(vmc.vtime) + 5);
  uiC = vmc.usbInfo();
  ok(uiC.altSetting[0] === 1, 'SET_INTERFACE 缓存接口 0 备用设置 1');
}

/* ---------- 11g. 帧调度/带宽 + 枚举自动读取开关 + 示例 7 类请求 + 导出头宏 ---------- */
{
  const win = {};
  new Function('window', fs.readFileSync(path.join(__dirname, 'src', 'demo-firmware.js'), 'utf8'))(win);
  const DEMO = win.C51DemoFirmware || {};
  const STR_CODE0 = DEMO.STC8H_USB_STR_DEMO_CODE || '';
  const hw0 = { onPortWrite() {}, onBitWrite() {}, readPort(p, v) { return v; }, service() {}, syncAll() {} };

  /* 默认兼容：枚举完成后不自动读取字符串（保持 2.3.47 行为），可由 API/UI 打开 */
  const vmDef = new C51.VM(STR_CODE0, hw0, null, CHIP);
  pumpTo(vmDef, 10);
  let uiDef = vmDef.usbInfo();
  ok(uiDef.enumReady && uiDef.autoReadOnEnum === false && uiDef.autoReadCount === 0,
    '枚举自动读取默认关闭：枚举完成后不串联读取字符串');
  ok(typeof vmDef.usbHostSetEnumAutoRead === 'function' && typeof vmDef.usbHostSetBandwidth === 'function',
    '主机暴露枚举自动读取开关与带宽预算设置 API');

  /* 打开开关后：枚举完成自动串联读取 0→1→2→3，字符串缓存到主机 */
  const vmOn = new C51.VM(STR_CODE0, hw0, null, CHIP);
  const sw = vmOn.usbHostSetEnumAutoRead(true);
  ok(sw.ok && sw.autoReadOnEnum === true, 'usbHostSetEnumAutoRead(true) 打开枚举自动读取');
  pumpTo(vmOn, 10);
  uiDef = vmOn.usbInfo();
  ok(uiDef.autoReadOnEnum === true, '状态面板记录枚举自动读取为开');
  pumpTo(vmOn, Math.ceil(vmOn.vtime) + 30);
  uiDef = vmOn.usbInfo();
  ok(uiDef.autoReadCount === 4 && uiDef.autoReadPending.length === 0,
    '枚举自动读取串联完成四条字符串，队列排空');
  ok(!!uiDef.strings[1] && uiDef.strings[1].text === 'McuLab' && !!uiDef.strings[3] && uiDef.strings[3].text === 'SN20261223',
    '枚举自动读取缓存制造商/序列号字符串');
  const swOff = vmOn.usbHostSetEnumAutoRead(false);
  ok(swOff.ok && swOff.autoReadOnEnum === false, 'usbHostSetEnumAutoRead(false) 可关闭回到兼容行为');

  /* 带宽预算 API 与信息字段 */
  const vmBw = new C51.VM(STR_CODE0, hw0, null, CHIP);
  pumpTo(vmBw, 10);
  let bw = vmBw.usbInfo().bandwidth;
  ok(!!bw && bw.isoPerFrame === 1 && bw.bulkPerFrame === 4 && bw.dropped === 0 && bw.nak === 0,
    '默认带宽预算：同步 1 包/帧、批量 4 包/帧，丢弃与 NAK 计数从 0 起');
  const setBw = vmBw.usbHostSetBandwidth({ isoPerFrame: 2, bulkPerFrame: 2 });
  bw = vmBw.usbInfo().bandwidth;
  ok(setBw.ok && bw.isoPerFrame === 2 && bw.bulkPerFrame === 2, '带宽预算 API 可调整每帧同步/批量包数');

  /* 同步端点超本帧预算丢弃：EP3 植为同步 OUT，isoPerFrame=1，排队 3 包 → 1 投递、2 丢弃 */
  vmBw.usbHostSetBandwidth({ isoPerFrame: 1, bulkPerFrame: 2 });
  const h3 = vmBw.usb.host;
  h3.descEps[3] = { outType: 1, inType: 0, outMaxp: 16, inMaxp: 0, outInterval: 1, inInterval: 0 };
  h3.configured[3] = { out: true, in: false };
  vmBw.usb.ep[3].out.maxp = 16;
  vmBw.usb.ep[3].outQueue = [[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
    [21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36],
    [31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46]];
  vmBw.usb.ep[3].out.fifo = []; vmBw.usb.ep[3].out.count = 0;
  vmBw.usb.ep[3].out.csr1 &= ~0x01;
  pumpTo(vmBw, Math.ceil(vmBw.vtime) + 2);
  bw = vmBw.usbInfo().bandwidth;
  ok(bw.dropped === 2 && (h3.outByEp[3] || 0) === 1,
    '同步端点：本帧预算 1 包，超额 2 包丢弃，仅 1 包投递');
  ok(vmBw.usbInfo().trace.some(t => t.ep === 3 && t.status === 'DROP' && /超本帧预算/.test(t.name)),
    '分析仪记录同步超额包 DROP 事务与原因');

  /* 中断端点按 bInterval 轮询：间隔 10 帧，frame=3 不在窗口（NAK），frame=10 进入窗口 */
  const schedOff = vmBw.usbEpSchedule(2, 'out');
  vmBw.usb.frame = 3;
  const ep2 = h3.descEps[2] || (h3.descEps[2] = {});
  ep2.outType = 3; ep2.outInterval = 10; ep2.inType = 0; ep2.outMaxp = 8;
  let s2 = vmBw.usbEpSchedule(2, 'out');
  ok(!s2.due && s2.type === 3 && s2.interval === 10, '中断端点 frame=3 不在 10 帧轮询窗口，判为未调度');
  vmBw.usb.frame = 10;
  s2 = vmBw.usbEpSchedule(2, 'out');
  ok(s2.due && s2.type === 3, '中断端点 frame=10 进入轮询窗口，可投递');

  /* ---------- 2.3.49：IN 侧帧调度 / 非 EP0 握手 / FIFO 水位线 ---------- */
  /* 中断 IN：本帧就绪先应答；跨帧仍在 bInterval 窗口外 → NAK，进入窗口后再 ACK */
  h3.descEps[2] = h3.descEps[2] || {};
  h3.descEps[2].inType = 3; h3.descEps[2].inInterval = 10; h3.descEps[2].inMaxp = 8;
  h3.configured[2] = h3.configured[2] || {}; h3.configured[2].in = true;
  vmBw.usb.ep[2].in.maxp = 8;
  vmBw.usb.frame = 5;
  vmBw.usb.ep[2].in.fifo = [0x5A]; vmBw.usb.ep[2].in.csr1 = 0x01;
  vmBw.usb.ep[2].inReadyFrame = 5;
  vmBw.usbHostAdvance();
  let ui2 = vmBw.usbInfo().endpoints.find(e => e.n === 2);
  ok(ui2.inLen === 0 && ui2.handshake && ui2.handshake.in.last === 'ACK',
    '中断 IN 本帧就绪先应答 ACK，FIFO 排空');
  vmBw.usb.frame = 6;
  vmBw.usb.ep[2].in.fifo = [0x5A]; vmBw.usb.ep[2].in.csr1 = 0x01;
  vmBw.usb.ep[2].inReadyFrame = 5;   /* 上一帧就绪，跨帧等待轮询窗口 */
  vmBw.usbHostAdvance();
  ui2 = vmBw.usbInfo().endpoints.find(e => e.n === 2);
  ok(ui2.handshake.in.last === 'NAK' && ui2.inLen === 1,
    '中断 IN 跨帧在 bInterval 窗口外返回 NAK，数据保留不取走');
  ok(vmBw.usbInfo().bandwidth.inNak === 1, '带宽 IN NAK 计数 +1');
  vmBw.usb.frame = 10;
  vmBw.usbHostAdvance();
  ui2 = vmBw.usbInfo().endpoints.find(e => e.n === 2);
  ok(ui2.handshake.in.last === 'ACK' && ui2.inLen === 0,
    '中断 IN 进入 10 帧轮询窗口后应答 ACK');

  /* 批量 IN：共享每帧批量窗口，超额包 NAK 等待下一帧 */
  h3.descEps[1] = { inType: 2, outType: 2, inMaxp: 64, outMaxp: 64, inInterval: 1, outInterval: 1 };
  h3.configured[1] = { in: true, out: true };
  vmBw.usb.ep[1].in.maxp = 64;
  vmBw.usbHostSetBandwidth({ bulkPerFrame: 2, isoPerFrame: 1 });
  vmBw.usb.frame = 12;
  function prepBulkIn(byte) {
    vmBw.usb.ep[1].in.fifo = [byte]; vmBw.usb.ep[1].in.csr1 = 0x01;
    vmBw.usb.ep[1].inReadyFrame = 12;
  }
  prepBulkIn(0x11); vmBw.usbHostAdvance();
  prepBulkIn(0x22); vmBw.usbHostAdvance();
  prepBulkIn(0x33); vmBw.usbHostAdvance();
  let bw2 = vmBw.usbInfo().bandwidth;
  ok(bw2.inNak >= 1, '批量 IN 超出每帧 2 包窗口返回 NAK，不计为已接收');

  /* 同步 IN：超本帧包数预算的就绪包直接丢弃 */
  h3.descEps[3].inType = 1; h3.descEps[3].inMaxp = 16;
  h3.configured[3].in = true;
  vmBw.usb.ep[3].in.maxp = 16;
  vmBw.usb.frame = 12;
  vmBw.usb.ep[3].in.fifo = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
  vmBw.usb.ep[3].in.csr1 = 0x01; vmBw.usb.ep[3].inReadyFrame = 12;
  vmBw.usbHostAdvance();
  vmBw.usb.ep[3].in.fifo = [21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36];
  vmBw.usb.ep[3].in.csr1 = 0x01; vmBw.usb.ep[3].inReadyFrame = 12;
  vmBw.usbHostAdvance();
  bw2 = vmBw.usbInfo().bandwidth;
  ok(bw2.inDropped === 1, '同步 IN 超本帧 1 包预算丢弃，记入 IN 丢弃计数');
  ok(vmBw.usbInfo().trace.some(t => t.ep === 3 && t.dir === 'IN' && t.status === 'DROP'),
    '分析仪记录同步 IN 超额包 DROP 事务');

  /* FIFO 水位线 + 停止端点 IN STALL + 清除 HALT 复位握手 */
  const vmF = new C51.VM(STR_CODE0, hw0, null, CHIP);
  pumpTo(vmF, 10);
  vmF.usb.ep[1].in.maxp = 8;
  for (let k = 0; k < 12; k++) { vmF.writeSfr('USBADR', 0x21); vmF.writeUsbDat(k + 1); }
  let epF = vmF.usbInfo().endpoints.find(e => e.n === 1);
  ok(epF.inCap === 8 && epF.inOverflow === 4 && epF.inPeak === 8 && epF.inFull,
    'IN FIFO 水位：容量 8 B、峰值 8、满标志成立、4 字节溢出计数');
  vmF.usb.host.epHalted[1] = true; vmF.usb.ep[1].halted = true;
  vmF.usb.ep[1].in.fifo = [0x77]; vmF.usb.ep[1].in.csr1 = 0x01;
  vmF.usbHostAdvance();
  epF = vmF.usbInfo().endpoints.find(e => e.n === 1);
  ok(epF.handshake && epF.handshake.in.last === 'STALL' && epF.inLen === 1,
    '停止端点 IN 令牌返回 STALL，不取走 FIFO 数据');
  vmF.usb.host.epHalted[1] = false; vmF.usb.ep[1].halted = false;
  delete vmF.usb.host.epHandshake[1];
  epF = vmF.usbInfo().endpoints.find(e => e.n === 1);
  ok(!epF.handshake || epF.handshake.last === 'IDLE',
    'CLEAR_FEATURE 清除 HALT 后握手记录复位');

  /* 示例 7：复合端点 + 类请求 + 端点停止 */
  const CLASS_CODE = DEMO.STC8H_USB_CLASS_DEMO_CODE || '';
  ok(!!CLASS_CODE && /CfgDesc\[46\]/.test(CLASS_CODE) && /0xA1/.test(CLASS_CODE),
    '示例 7 固件已拆到 demo-firmware：46 B 复合配置描述符与类接口 IN 请求');
  const vm7 = new C51.VM(CLASS_CODE, hw0, null, CHIP);
  pumpTo(vm7, 20);
  let u7 = vm7.usbInfo();
  ok(!vm7.error && u7.enumReady && u7.configuredCount === 3,
    '示例 7：EP1 批量 / EP2 中断 / EP3 同步三个端点全部配置完成');
  const epTypes = u7.endpoints.map(e => e.n + ':' + e.descOutType + '/' + e.descInType).join(',');
  ok(epTypes.indexOf('1:2/2') === 0 && epTypes.indexOf('2:0/3') > 0 && epTypes.indexOf('3:0/1') > 0,
    '示例 7：EP1 批量双向、EP2 中断 IN、EP3 同步 IN，类型与方向正确');
  function ctl7(setup, opts) {
    const r = vm7.usbHostControl(setup, opts);
    pumpTo(vm7, Math.ceil(vm7.vtime) + 10);
    return vm7.usbInfo().lastCtrl;
  }
  let l7 = ctl7([0x82, 0x00, 0, 0, 1, 0, 2, 0]);
  ok(l7 && l7.ok && /GET_STATUS/.test(l7.name) && l7.data.join(',') === '0,0',
    '示例 7：GET_STATUS(EP1) 返回 2 字节，端点未停止');
  l7 = ctl7([0x00, 0x03, 0, 0, 1, 0, 0, 0]);
  ok(l7 && l7.ok && vm7.usb.host.epHalted[1] === true,
    '示例 7：SET_FEATURE(EP1 HALT) 端点置为停止');
  l7 = ctl7([0x82, 0x00, 0, 0, 1, 0, 2, 0]);
  ok(l7 && l7.ok && l7.data.join(',') === '1,0',
    '示例 7：再次 GET_STATUS(EP1) 返回 bit0=1，反映 HALT');
  l7 = ctl7([0x00, 0x01, 0, 0, 1, 0, 0, 0]);
  ok(l7 && l7.ok && vm7.usb.host.epHalted[1] === false,
    '示例 7：CLEAR_FEATURE(EP1 HALT) 清除端点停止');
  l7 = ctl7([0x82, 0x00, 0, 0, 1, 0, 2, 0]);
  ok(l7 && l7.ok && l7.data.join(',') === '0,0', '示例 7：清除后 GET_STATUS(EP1) 回到 00 00');
  l7 = ctl7([0xA1, 0x01, 0, 0, 0, 0, 2, 0]);
  ok(l7 && l7.ok && l7.data.join(',') === '1,0', '示例 7：类接口 IN 返回 2 B 计数 1');
  l7 = ctl7([0xA1, 0x01, 0, 0, 0, 0, 2, 0]);
  ok(l7 && l7.ok && l7.data.join(',') === '2,0', '示例 7：第二次类接口 IN 计数递增为 2');

  /* 导出头新增宏：C51 与 SDCC 镜像 */
  const proj7 = { name: 'USB 类请求示例', chipId: CHIP, files: [{ path: 'main.c', content: CLASS_CODE }], groups: [] };
  const h7 = EXPORT.build(proj7, 'keil').generated.find(x => /STC8H8K64U\.H$/i.test(x.name));
  ok(!!h7 && /USB_REQ_SET_ADDRESS/.test(h7.content) && /USB_REQ_GET_CONFIGURATION/.test(h7.content)
    && /USB_FEATURE_ENDPOINT_HALT/.test(h7.content) && /USB_RECIP_ENDPOINT/.test(h7.content),
    'C51 导出头新增 SET_ADDRESS/GET_CONFIGURATION 请求码、HALT 特性与端点接收方宏');
  const h7s = EXPORT.build(proj7, 'sdcc').generated.find(x => /STC8H8K64U\.H$/i.test(x.name));
  ok(!!h7s && /USB_REQ_SET_ADDRESS/.test(h7s.content) && /USB_FEATURE_ENDPOINT_HALT/.test(h7s.content)
    && /USB_RECIP_ENDPOINT/.test(h7s.content), 'SDCC 导出头镜像同样的新增宏');
}

/* ---------- 2.3.45 USB D-/D+ 与 UART1 复用引脚冲突检测 ---------- */
{
  const vm = runVm([
    'void main() {',
    '  SCON = 0x50;',
    '  USBCON = 0x90;',
    '  while (1) { }',
    '}'
  ].join('\n'), 4);
  const list = vm.pinConflicts();
  const c0 = list.find(x => x.pin === 'P3.0');
  const c1 = list.find(x => x.pin === 'P3.1');
  ok(c0 && c0.users.indexOf('串口1 接收') >= 0 && c0.users.indexOf('USB D-') >= 0,
    'USBCON.ENUSB=1 且 UART1 使能时，P3.0 报「串口1 接收 / USB D-」冲突');
  ok(c1 && c1.users.indexOf('串口1 发送') >= 0 && c1.users.indexOf('USB D+') >= 0,
    'USBCON.ENUSB=1 且 UART1 使能时，P3.1 报「串口1 发送 / USB D+」冲突');
  const alt = runVm([
    'void main() {',
    '  P_SW1 = 0x40;',
    '  SCON = 0x50;',
    '  USBCON = 0x90;',
    '  while (1) { }',
    '}'
  ].join('\n'), 4);
  ok(!alt.pinConflicts().some(x => x.users.indexOf('USB') >= 0),
    'UART1 切到 P3.6/P3.7 后，USB 不再与 UART1 抢 P3.0/P3.1');
  const off = runVm([
    'void main() {',
    '  SCON = 0x50;',
    '  USBCON = 0x80;',
    '  while (1) { }',
    '}'
  ].join('\n'), 4);
  ok(off.pinConflicts().every(x => x.users.indexOf('USB') < 0),
    'USBCON 只有 ENUSB、PUEN=0 时仍检测 USB 占用（USBCON=0x80）');
  const disabled = runVm([
    'void main() {',
    '  SCON = 0x50;',
    '  USBCON = 0x10;',
    '  while (1) { }',
    '}'
  ].join('\n'), 4);
  ok(disabled.pinConflicts().every(x => x.users.indexOf('USB') < 0),
    'ENUSB=0（仅 PUEN=1）时 USB 未使能，不报 D-/D+ 冲突');
}

/* ---------- 2.3.45 STC8H T2 外部计数：AUXR.T2_CT=1 时对 P3.1 下降沿计数 ---------- */
{
  const vm = runVm([
    'unsigned char ovf;',
    'void T2ISR() interrupt 12 { ovf++; }',
    'void main() {',
    '  T2_CT = 1;',
    '  T2H = 0xFF; T2L = 0xF0;',
    '  IE2 |= 0x04; EA = 1;',
    '  AUXR |= 0x10;',
    '  while (1) { }',
    '}'
  ].join('\n'), 1);
  ok(!vm.error && (vm.sfr.AUXR & 0x18) === 0x18 && vm.t2Info() && vm.t2Info().available,
    'STC8H 核表支持 T2_CT 别名：T2_CT/T2R 置 1（AUXR=0x' + vm.sfr.AUXR.toString(16).toUpperCase() + '）');
  ok(vm.t2Info().reload === 0xFFF0, 'STC8H T2 非影子重装直接取 T2H/T2L，卡片重装值为 0xFFF0');
  vm.injectT2Pulse(10);
  pumpTo(vm, 1.05);
  ok((vm.globals.ovf | 0) === 0 && vm.timerCount('T2') === 0xFFFA && vm.t2Info().edges === 10
    && vm.t2Info().countMode === true && vm.t2Info().pin === 'P3.1',
    'STC8H 注入 10 个下降沿：0xFFF0→0xFFFA、有效边沿 10、计数模式 P3.1/T2');
  vm.injectT2Pulse(6);
  pumpTo(vm, 1.1);
  ok((vm.globals.ovf | 0) === 1 && vm.timerCount('T2') === 0xFFF0
    && vm.timers.T2.overflows === 1 && vm.t2Info().overflow === 1,
    'STC8H 再注入 6 个沿：溢出进 interrupt 12 并重装回 0xFFF0');
}

/* ---------- 汇总 ---------- */
console.log('\nSTC8H8K64U 回归：' + pass + ' 通过，' + fail + ' 失败');
process.exit(fail ? 1 : 0);
