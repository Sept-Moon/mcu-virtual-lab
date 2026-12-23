/* ==========================================================================
 * STM32F103C8T6 芯片模型（预览版 M1）
 *
 * 依赖 src/arm.js 的 ThumbCore，通过 periph 接口接收外设访问。
 * 已建模：RCC 时钟树、GPIOA/B/C、SysTick、NVIC 最小异常、USART1/2/3 收发（RX 注入 + RXNE 中断）、TIM2/3/4/5（计数/PWM/更新与比较中断、输入捕获、TRC 捕获、编码器 1/2/3 双沿/外部时钟/ITR 复位/门控/触发从模式）、ICxF/ETF 数字滤波采样（CKD→fDTS 分频与 fSAMPLING 换算口径）、EXTI 外部中断、ADC1（规则通道）、SPI1（主机帧级收发）、I2C1 主机 + 板载 AT24C02。
 * 未建模：CAN、USB、DMA、ADC 注入通道、SPI2、I2C2、SPI 从机/半双工/CRC/I2S、I2C 从机/SMBus/10 位地址、位带、低功耗。
 * 未建模的外设地址一律抛 ArmError，不静默返回 0。
 * ========================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./arm.js'));
  else root.STM32F103 = factory(root.ARM);
})(typeof self !== 'undefined' ? self : this, function (ARM) {
  'use strict';

  var FLASH_BASE = 0x08000000;
  var SRAM_BASE = 0x20000000;
  var RCC_BASE = 0x40021000;
  var AFIO_BASE = 0x40010000;
  var EXTI_BASE = 0x40010400;
  var GPIO_BASE = { A: 0x40010800, B: 0x40010C00, C: 0x40011000 };
  var USART1_BASE = 0x40013800;
  var USART2_BASE = 0x40004400;
  var USART3_BASE = 0x40004800;
  var USART_INFO = {
    1: { name: 'USART1', tx: ['A', 9], rx: ['A', 10], apb: 2, enBit: 14 },
    2: { name: 'USART2', tx: ['A', 2], rx: ['A', 3], apb: 1, enBit: 17 },
    3: { name: 'USART3', tx: ['B', 10], rx: ['B', 11], apb: 1, enBit: 18 }
  };
  var I2C1_BASE = 0x40005400;
  var I2C1_EV_IRQN = 31;
  var I2C1_ER_IRQN = 32;
  var I2C_EEPROM_ADDR = 0x50;
  var I2C_RTC_ADDR = 0x68;
  var RTC_DEFAULT_TIME = [2026, 12, 21, 12, 0, 0];
  var RTC_EPOCH_MS = Date.UTC(2000, 0, 1);
  function rtcToSec(y, mo, d, h, mi, s) {
    return Math.round((Date.UTC(y, mo - 1, d, h, mi, s) - RTC_EPOCH_MS) / 1000);
  }
  function rtcParts(sec) {
    var dt = new Date(RTC_EPOCH_MS + sec * 1000);
    return {
      year: dt.getUTCFullYear(), month: dt.getUTCMonth() + 1, date: dt.getUTCDate(),
      hours: dt.getUTCHours(), minutes: dt.getUTCMinutes(), seconds: dt.getUTCSeconds(),
      weekday: dt.getUTCDay() || 7
    };
  }
  function rtcToBcd(n) { return ((Math.floor(n / 10) << 4) | (n % 10)) & 0xFF; }
  function rtcFromBcd(v) { return Math.floor((v & 0xF0) / 16) * 10 + (v & 0x0F); }
  function rtcDaysInMonth(y, mo) { return new Date(Date.UTC(y, mo, 0)).getUTCDate(); }
  var DS18B20_PIN = ['C', 14];
  var DHT11_PIN = ['C', 15];
  function owCrc8(bytes) {
    var crc = 0;
    for (var i = 0; i < bytes.length; i++) {
      var b = bytes[i] & 0xFF;
      for (var k = 0; k < 8; k++) {
        var mix = (crc ^ b) & 1;
        crc = (crc >> 1) ^ (mix ? 0x8C : 0);
        b >>= 1;
      }
    }
    return crc & 0xFF;
  }
  var TIM1_BASE = 0x40012C00;
  var TIM2_BASE = 0x40000000;
  var TIM3_BASE = 0x40000400;
  var TIM4_BASE = 0x40000800;
  var TIM5_BASE = 0x40000C00;
  var IWDG_BASE = 0x40003000;
  var RTC_BASE = 0x40002800;
  var ADC1_BASE = 0x40012400;
  var FLASH_R_BASE = 0x40022000;
  var SYSTICK_BASE = 0xE000E010;
  var NVIC_BASE = 0xE000E100;
  var SCB_BASE = 0xE000ED00;

  var TIM1_IRQN = 25;          /* TIM1_UP：NVIC ISER bit25 */
  var TIM1_EXCEPTION = 41;     /* 异常号 = IRQn + 16 */
  var TIM1_BRK_IRQN = 24;
  var TIM1_BRK_EXCEPTION = 40;
  var TIM1_CC_IRQN = 27;
  var TIM1_CC_EXCEPTION = 43;
  var RTC_IRQN = 3;            /* RTC 全局中断：异常 19 */
  var RTC_EXCEPTION = 19;
  var IWDG_LSI_HZ = 40000;     /* 标称 40 kHz LSI，用于独立看门狗超时换算 */
  var FLASH_PAGE_SIZE = 1024;  /* STM32F103C8 中容量：1 KB 一页 */
  var FLASH_EEPROM_BASE = 0x0800FC00;  /* 末页保留作掉电保存数据页 */
  var TIM1_REMAP_PINS = [
    {
      main: [['A', 8], ['A', 9], ['A', 10], ['A', 11]],
      comp: [['B', 13], ['B', 14], ['B', 15], null],
      bkin: ['B', 12]
    },
    {
      main: [['A', 8], ['A', 9], ['A', 10], ['A', 11]],
      comp: [['A', 7], ['B', 0], ['B', 1], null],
      bkin: ['A', 6]
    }
  ];
  var IWDG_PR_DIV = [4, 8, 16, 32, 64, 128, 256];
  var RTC_CLK_HZ = { 1: 32768, 2: 40000, 3: 62500 };   /* LSE / LSI / HSE÷128 */

  var TIM2_IRQN = 28;          /* NVIC ISER 第 28 位 */
  var TIM2_EXCEPTION = 44;     /* 异常号 = IRQn + 16 */
  var TIM3_IRQN = 29;
  var TIM3_EXCEPTION = 45;
  var TIM4_IRQN = 30;
  var TIM4_EXCEPTION = 46;
  var TIM5_IRQN = 50;
  var TIM5_EXCEPTION = 66;
  /* 三路 USART 的全局中断：IRQ 37/38/39 → 异常 53/54/55 */
  var USART_IRQN = { 1: 37, 2: 38, 3: 39 };
  var USART_EXCEPTION = { 1: 53, 2: 54, 3: 55 };
  /* APB1ENR 里的定时器时钟使能位：TIM2/TIM3/TIM4/TIM5 分别是 bit0/1/2/3 */
  var TIM_EN_BIT = { 2: 0, 3: 1, 4: 2, 5: 3 };
  /* ITR0..ITR3 内部触发源（主定时器号）：TIM5 作为 ITR3 主定时器，
     同时可作为从定时器接入 ITR0..ITR2。 */
  var TIM_ITR_MAP = {
    2: [1, 3, 4, 5],
    3: [1, 2, 4, 5],
    4: [1, 2, 3, 5],
    5: [1, 2, 3, 4]
  };
  /* ICxF/ETF 滤波编码 → 采样时钟源 + 采样数 N（RM0008 表 149/150）。
     时钟源编码：0=fCK_INT，1=fDTS，2=fDTS/2，3=fDTS/4；
     0000 无滤波。fDTS 由 CR1.CKD[1:0] 分频 fCK_INT 得到（00=1/01=2/10=4）。
     边界：本模型输入事件按「事件」喂入而非按 fCK_INT 逐拍采样，滤波仍按
     「连续 N 次同电平才更新滤波电平」的逐采样模型实现；换算出的采样周期
     （fCK_INT 周期）只作为口径记录与面板/测试读数，不逐拍驱动滤波状态机。 */
  var TIM_FILTER_CLK = ['fCK_INT', 'fDTS', 'fDTS/2', 'fDTS/4'];
  var TIM_FILTER_DESC = [
    { clk: 0, n: 0 },    /* 0000 无滤波 */
    { clk: 1, n: 2 },    /* 0001 fDTS, 2 次 */
    { clk: 1, n: 4 },    /* 0010 fDTS, 4 次 */
    { clk: 1, n: 8 },    /* 0011 fDTS, 8 次 */
    { clk: 0, n: 6 },    /* 0100 fCK_INT, 6 次 */
    { clk: 0, n: 8 },    /* 0101 fCK_INT, 8 次 */
    { clk: 0, n: 6 },    /* 0110 fCK_INT, 6 次 */
    { clk: 0, n: 8 },    /* 0111 fCK_INT, 8 次 */
    { clk: 2, n: 8 },    /* 1000 fDTS/2, 8 次 */
    { clk: 2, n: 8 },    /* 1001 fDTS/2, 8 次 */
    { clk: 3, n: 8 },    /* 1010 fDTS/4, 8 次 */
    { clk: 3, n: 8 },    /* 1011 fDTS/4, 8 次 */
    { clk: 2, n: 12 },   /* 1100 fDTS/2, 12 次 */
    { clk: 2, n: 16 },   /* 1101 fDTS/2, 16 次 */
    { clk: 3, n: 12 },   /* 1110 fDTS/4, 12 次 */
    { clk: 3, n: 16 }    /* 1111 fDTS/4, 16 次 */
  ];

  /* ADC1_2 共用一根中断线，异常 34 */
  var ADC_IRQN = 18;
  var ADC_EXCEPTION = 34;
  /* ADC 时钟 = PCLK2 / ADCPRE，ADCPRE 两位在 RCC_CFGR 的 15:14 */
  var ADCPRE = [2, 4, 6, 8];
  /* 采样时间编码 000~111，单位 ADC 时钟周期；采样 + 12.5 就是一次转换 */
  var ADC_SMP_CYCLES = [1.5, 7.5, 13.5, 28.5, 41.5, 55.5, 71.5, 239.5];
  /* 通道 → 引脚：0~7 是 PA0~PA7，8/9 是 PB0/PB1；10~15 在 48 脚封装上没引出 */
  var ADC_CH_PIN = [
    ['A', 0], ['A', 1], ['A', 2], ['A', 3], ['A', 4], ['A', 5], ['A', 6], ['A', 7],
    ['B', 0], ['B', 1]
  ];
  var VREF_MV = 3300;
  /* 内部通道：16 温度传感器（25 °C 典型 1.43 V）、17 内部参考（1.20 V），都要 TSVREFE */
  var ADC_INTERNAL_MV = { 16: 1430, 17: 1200 };
  /* SPI1：APB2 上的主机。默认 NSS/SCK/MISO/MOSI = PA4~PA7，重映射后到 PA15/PB3/PB4/PB5 */
  var SPI1_BASE = 0x40013000;
  var SPI_IRQN = 35;
  var SPI_EXCEPTION = 51;      /* 异常号 = IRQn + 16 */
  /* BR[2:0] → SCK = PCLK2 / 2 / 4 / 8 / 16 / 32 / 64 / 128 / 256 */
  var SPI_BR_DIV = [2, 4, 8, 16, 32, 64, 128, 256];
  var SPI1_PINS = [
    { nss: ['A', 4], sck: ['A', 5], miso: ['A', 6], mosi: ['A', 7] },
    { nss: ['A', 15], sck: ['B', 3], miso: ['B', 4], mosi: ['B', 5] }
  ];
  /* EXTI 线 → [IRQn, 异常号]：0~4 各占一根，5~9 共用 23，10~15 共用 40 */
  var EXTI_IRQ = [
    [6, 22], [7, 23], [8, 24], [9, 25], [10, 26],
    [23, 39], [23, 39], [23, 39], [23, 39], [23, 39],
    [40, 56], [40, 56], [40, 56], [40, 56], [40, 56], [40, 56]
  ];
  /* TIM2_REMAP（AFIO_MAPR bit9:8）：00 不重映射 / 01 部分 / 10 完全 / 11 保留 */
  var TIM2_REMAP_PINS = [
    [['A', 0], ['A', 1], ['A', 2], ['A', 3]],
    [['A', 15], ['B', 3], ['A', 2], ['A', 3]],
    [['A', 15], ['B', 3], ['B', 10], ['B', 11]]
  ];
  /* TIM3_REMAP（AFIO_MAPR bit11:10）：00 不重映射 / 01 保留 / 10 部分 / 11 完全 */
  var TIM3_REMAP_PINS = [
    [['A', 6], ['A', 7], ['B', 0], ['B', 1]],
    [['A', 6], ['A', 7], ['B', 0], ['B', 1]],
    [['B', 4], ['B', 5], ['B', 0], ['B', 1]],
    [['C', 6], ['C', 7], ['C', 8], ['C', 9]]
  ];
  /* TIM4 固定引脚：PB6/PB7/PB8/PB9，没有重映射 */
  var TIM4_PINS = [['B', 6], ['B', 7], ['B', 8], ['B', 9]];
  /* TIM5 固定引脚：PA0/PA1/PA2/PA3，没有重映射 */
  var TIM5_PINS = [['A', 0], ['A', 1], ['A', 2], ['A', 3]];

  var APB2_BIT = { A: 2, B: 3, C: 4 };
  var HSE_HZ = 8000000;
  var HSI_HZ = 8000000;

  /* 板载显示与发声器件的固定接线（板面丝印见 src/arm-geom.json 与 index.template.html）：
     74HC595：SER=PB12、SRCLK=PB13、RCLK=PB14；74HC138 位选：A=PA8、B=PA11、C=PA12；
     无源蜂鸣器：PB15（高电平驱动，MCU 翻转频率决定音调）。 */
  var SEG595_PINS = {
    ser: ['B', 12], srclk: ['B', 13], rclk: ['B', 14],
    a: ['A', 8], b: ['A', 11], c: ['A', 12]
  };
  var BUZZER_PIN = ['B', 15];
  /* 共阴数码管段码：bit0~6 = a~g，bit7 = dp */
  var SEG_CHARS = {
    '0': 0x3F, '1': 0x06, '2': 0x5B, '3': 0x4F, '4': 0x66,
    '5': 0x6D, '6': 0x7D, '7': 0x07, '8': 0x7F, '9': 0x6F,
    'A': 0x77, 'b': 0x7C, 'C': 0x39, 'd': 0x5E, 'E': 0x79, 'F': 0x71,
    'H': 0x76, 'L': 0x38, 'P': 0x73, 'U': 0x3E, '-': 0x40, ' ': 0x00
  };

  function inRange(addr, base, size) {
    return addr >= base && addr < base + size;
  }

  var HPRE = [1, 1, 1, 1, 1, 1, 1, 1, 2, 4, 8, 16, 64, 128, 256, 512];
  var PPRE = [1, 1, 1, 1, 2, 4, 8, 16];
  var PLLMUL = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 16];

  function STM32F103(options) {
    var o = options || {};
    this.ledPort = o.ledPort || 'C';
    this.ledPin = o.ledPin === undefined ? 13 : o.ledPin;
    this.ledActiveLow = o.ledActiveLow !== false;
    /* 板级按键：一组 4×4 矩阵（行/列各 4 脚）加若干独立按键，一律「按下接地」。
       行列表由板卡层给出，内核只按表算电平，不写死某一块板。 */
    this.keyRows = o.keyRows || [['B', 0], ['B', 1], ['B', 2], ['B', 3]];
    this.keyCols = o.keyCols || [['B', 4], ['B', 5], ['B', 6], ['B', 7]];
    this.padKeys = o.padKeys || [['A', 0], ['B', 8], ['B', 9], ['B', 10]];
    this.keyPort = o.keyPort || this.padKeys[0][0];
    this.keyPin = o.keyPin === undefined ? this.padKeys[0][1] : o.keyPin;
    this.segPins = o.segPins || SEG595_PINS;
    this.buzzerPin = o.buzzerPin || BUZZER_PIN;

    var self = this;
    this.cpu = new ARM.ThumbCore({
      flashSize: 0x10000,
      sramSize: 0x5000,
      periph: this,
      onExceptionReturn: function (value) { self.leaveException(value); }
    });
    /* 末页 1 KB 是内部 Flash 模拟 EEPROM 的保留数据页，初始为擦除态 0xFF */
    this.cpu.flash.fill(0xFF, FLASH_EEPROM_BASE - FLASH_BASE, 0x10000);

    this.board = {
      led: false,
      key: false,
      /* 独立按键：'A0' → true 表示按下；矩阵键：matrix[行][列] */
      keys: {},
      matrix: [],
      tx: [],
      usartTx: { 1: [], 2: [], 3: [] },
      usartRx: { 1: [], 2: [], 3: [] },
      txAll: [],
      rxAll: [],
      faults: [],
      pwm: []
    };
    this.board.tx = this.board.usartTx[1];
    for (var mr = 0; mr < this.keyRows.length; mr++) {
      var mline = [];
      for (var mc = 0; mc < this.keyCols.length; mc++) mline.push(false);
      this.board.matrix.push(mline);
    }

    this.reset();
  }

  /* ---------- 复位 ---------- */

  STM32F103.prototype.reset = function () {
    /* 备份域：RTC 与 RCC_BDCR 由 VBAT/备份域供电，系统复位不清 */
    if (!this.rtcPeriph) {
      this.rtcPeriph = {
        crh: 0, prl: 0x7FFF, alr: 0, cnt: 0, sub: 0,
        secf: false, alrf: false, owf: false, cnf: false,
        seconds: 0, alarms: 0, overflows: 0
      };
    }
    var prevBdcr = this.rcc ? (this.rcc.bdcr || 0) : 0;
    this.resetCause = this._pendingResetCause || 'power-on';
    this._pendingResetCause = null;
    if (!this.iwdgPersist) this.iwdgPersist = { resets: 0, reloads: 0, lastCause: this.resetCause };
    this.iwdg = {
      started: false, pr: 0, rlr: 0x0FFF, prescaler: 4, reload: 0x1000,
      count: 0x1000, acc: 0, unlocked: false, kr: 0
    };
    this.pendingTim1 = false;
    this.pendingTim1Brk = false;
    this.pendingTim1CC = false;
    this.pendingRtc = false;
    /* 板载 RTC 由纽扣电池供电：MCU 复位不清时间，只把走时基准对齐到新的 cycles=0 */
    if (this.rtc) {
      if (!this.rtc.halted) {
        var rtcHz = this.hclk();
        if (rtcHz > 0 && this.cycles > this.rtc.baseCycles) {
          var rtcEl = Math.floor((this.cycles - this.rtc.baseCycles) / rtcHz);
          if (rtcEl > 0) {
            this.rtc.baseSec += rtcEl;
            this.rtc.baseCycles += rtcEl * rtcHz;
          }
        }
      }
      this.rtc.baseCycles = 0;
    } else {
      this.rtc = {
        baseSec: rtcToSec(RTC_DEFAULT_TIME[0], RTC_DEFAULT_TIME[1], RTC_DEFAULT_TIME[2],
          RTC_DEFAULT_TIME[3], RTC_DEFAULT_TIME[4], RTC_DEFAULT_TIME[5]),
        baseCycles: 0, halted: false, weekday: 1, reads: 0, writes: 0, control: 0
      };
      this.rtc.weekday = rtcParts(this.rtc.baseSec).weekday;
    }
    this.rcc = {
      cr: 0x00000083,      /* HSION=1、HSITRIM=16、HSIRDY=1 */
      cfgr: 0x00000000,
      apb2enr: 0x00000000,
      apb1enr: 0x00000000,
      bdcr: prevBdcr,
      csr: 0x0C000000
    };
    this.gpio = {};
    for (var p in GPIO_BASE) {
      if (!Object.prototype.hasOwnProperty.call(GPIO_BASE, p)) continue;
      this.gpio[p] = { crl: 0x44444444, crh: 0x44444444, odr: 0, lckr: 0 };
    }
    this.usarts = {};
    for (var un = 1; un <= 3; un++) {
      this.usarts[un] = {
        sr: 0x000000C0, dr: 0, brr: 0, cr1: 0, cr2: 0, cr3: 0,
        rxQueue: [], overrun: 0, rxTotal: 0,
        rxFrames: [], rxNextFree: 0, frameErrors: 0, parityErrors: 0
      };
    }
    this.usart1 = this.usarts[1];
    this.pendingUsart = { 1: false, 2: false, 3: false };
    /* 板载 AT24C02 的 256 字节 EEPROM：掉电保留，复位只清总线状态 */
    if (!this.eepromData) {
      this.eepromData = new Uint8Array(256);
      for (var ee = 0; ee < 256; ee++) this.eepromData[ee] = 0xFF;
    }
    this.i2c = {
      cr1: 0, cr2: 0, oar1: 0, oar2: 0, dr: 0, sr1: 0, sr2: 0, ccr: 0, trise: 2, fltr: 0,
      mode: 'idle', active: false, slave: null, txNext: 'word', wordAddr: 0, addrPending: false, sr1AddrSeen: false,
      writeUntil: 0, writes: 0, reads: 0, nacks: 0, events: 0, log: [], lastOp: null
    };
    /* FLASH 接口：只模拟 ACR 的预取与等待周期，SR 恒为「不忙」。
       真实固件开 72 MHz 前都会写 LATENCY_2，不认这个寄存器就跑不下去。 */
    if (!this.flashStats) {
      this.flashStats = { programs: 0, erases: 0, pageErases: 0, massErases: 0, lastOp: '擦除态' };
    }
    this.flashIf = { acr: 0x00000030, keyr: 0, sr: 0, cr: 0x00000080, ar: 0, unlockStep: 0 };
    this.systick = { ctrl: 0x00000004, load: 0, val: 0, countflag: false };
    this.afio = { mapr: 0, exticr: [0, 0, 0, 0] };
    /* EXTI：IMR/EMR/RTSR/FTSR/PR 各 16 位；last 是上一次采样到的引脚电平 */
    this.exti = {
      imr: 0, emr: 0, rtsr: 0, ftsr: 0, pr: 0,
      last: [], count: 0, rises: 0, falls: 0, edges: []
    };
    /* 复用输出引脚：由外设（目前只有 TIM2）驱动的掩码与电平 */
    this.afMask = { A: 0, B: 0, C: 0 };
    this.afLevel = { A: 0, B: 0, C: 0 };
    /* 引脚上的模拟电压（mV）：ADC 读这里，与 GPIO 的数字模式无关。
       板上 PA4 接电位器，默认停在中点 1.65 V。 */
    this.analog = {};
    for (var ap in GPIO_BASE) {
      if (!Object.prototype.hasOwnProperty.call(GPIO_BASE, ap)) continue;
      this.analog[ap] = [];
      for (var an = 0; an < 16; an++) this.analog[ap].push(0);
    }
    this.analog.A[4] = 1650;
    /* ADC1：SR/CR1/CR2/SMPR/SQR/DR；时序按 ADC 半时钟累计，remain 也是半周期单位 */
    this.adc = {
      sr: 0, cr1: 0, cr2: 0, smpr1: 0, smpr2: 0,
      sqr1: 0, sqr2: 0, sqr3: 0, htr: 0x0FFF, ltr: 0, dr: 0,
      acc: 0, phase: 0, remain: 0,     /* phase：0 空闲 / 1 上电稳定 / 2 校准 / 3 转换 */
      seqPos: 0, seqLen: 1, calibrated: false,
      conversions: 0, eocCount: 0, awdCount: 0, ticks: 0
    };
    /* SPI1：CR1/CR2/SR/DR；复位时 TX 缓冲是空的（SR.TXE=1）。
       busy 表示一帧正在移位（BSY），bitLeft 是还剩几个 SCK 位。 */
    this.spi = {
      cr1: 0, cr2: 0, sr: 0x02, dr: 0, crcpr: 0,
      tx: 0, rx: 0, busy: false, bitLeft: 0, acc: 0, ovrPend: false,
      frames: 0, txCount: 0, rxCount: 0, overruns: 0, modfCount: 0,
      log: []
    };
    /* TIM1（高级定时器）与 TIM2/TIM3/TIM4 共用同一套寄存器模型；
       TIM1 额外带 BDTR、RCR、互补通道与死区/刹车状态。 */
    this.timers = {};
    for (var tid = 1; tid <= 5; tid++) {
      this.timers[tid] = {
        id: tid,
        cr1: 0, cr2: 0, smcr: 0, dier: 0, sr: 0, ccmr1: 0, ccmr2: 0, ccer: 0,
        cnt: 0, psc: 0, arr: 0xFFFF, ccr: [0, 0, 0, 0],
        /* 影子寄存器：PSC 总是下个更新生效；ARR 看 ARPE；CCR 看 OCxPE */
        pscAct: 0, arrAct: 0xFFFF, ccrAct: [0, 0, 0, 0],
        pscCnt: 0, updates: 0, level: [0, 0, 0, 0],
        /* CCMR / CCER 的派生缓存，逐拍计数时直接读数组 */
        ccs: [0, 0, 0, 0], ocm: [0, 0, 0, 0], ope: [false, false, false, false],
        pol: [0, 0, 0, 0], cce: [0, 0, 0, 0],
        /* TIM1 高级控制：互补使能/极性、重复计数、BDTR、死区与刹车 */
        ccne: [0, 0, 0, 0], ccnp: [0, 0, 0, 0],
        compLevel: [0, 0, 0, 0], ref: [false, false, false, false],
        pendingMain: [-1, -1, -1, -1], pendingComp: [-1, -1, -1, -1],
        rcr: 0, rep: 0, bdtr: 0, timTicks: 0, bkinLevel: 1,
        /* 计数方向/中央对齐、输入捕获与从模式状态 */
        dir: 0, icPsc: [0, 0, 0, 0], icCnt: [0, 0, 0, 0], captureCount: [0, 0, 0, 0],
        icF: [0, 0, 0, 0],
        /* ETF/ETPS 编码与外部时钟 2 使能（SMCR.ECE bit14）；滤波按采样数逐拍判定 */
        etf: 0, etps: 0, extClk2: false,
        /* 编码器/ETR 通道经极性处理后的最近电平与 ETR 预分频计数 */
        fpLevel: [null, null, null, null], etLevel: null, etrDivCnt: 0,
        /* 数字滤波状态：每通道/ETR 的已提交滤波电平（复位默认低）、候选电平与连续采样计数 */
        fltLevel: [0, 0, 0, 0], fltCand: [null, null, null, null],
        fltCnt: [0, 0, 0, 0],
        etFltLevel: 0, etFltCand: null, etFltCnt: 0,
        slaveMode: 0, triggerSel: 0, gateLevel: 0, slaveRun: false,
        unsupported: false
      };
    }
    this.tim1 = this.timers[1];
    this.tim2 = this.timers[2];
    this.tim3 = this.timers[3];
    this.tim4 = this.timers[4];
    this.tim5 = this.timers[5];
    this.timerFraction = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    this.pendingTim2 = false;
    this.pendingTim3 = false;
    this.pendingTim4 = false;
    this.pendingTim5 = false;
    /* 8 位七段数码管：74HC595 串入并出（段码锁存）+ 74HC138 三位位选。
       显示缓冲保存每一位最近锁存到的段码，MCU 逐位扫描时肉眼看到的是整屏。 */
    this.display = {
      shift: 0, latch: 0, digit: 0, seg: new Uint8Array(8),
      ser: 0, clk: 0, rclk: 0, shifts: 0, latches: 0, digitChanges: 0
    };
    /* 无源蜂鸣器：只记 PB15 的翻转边沿与最近 12 个边沿时刻，用来估算音调与判断是否仍在鸣响 */
    this.buzzer = { level: 0, edges: 0, lastEdge: null, recent: [] };
    this.tickTime = null;
    /* board.pwm 索引：TIM2 CH1~4 = 0~3，TIM3 CH1~4 = 4~7，TIM4 CH1~4 = 8~11 */
    this.board.pwm = [];
    for (tid = 2; tid <= 4; tid++) {
      var tp = tid === 2 ? TIM2_REMAP_PINS[0] : (tid === 3 ? TIM3_REMAP_PINS[0] : TIM4_PINS);
      for (var ch = 0; ch < 4; ch++) {
        this.board.pwm.push({
          timer: tid, ch: ch + 1, comp: false, port: tp[ch][0], pin: tp[ch][1],
          level: 0, driven: false, base: 0, edges: []
        });
      }
    }
    /* 索引 12~15 = TIM1 CH1~CH4 主输出，16~19 = CH1N~CH4N 互补输出（索引 19 无引脚） */
    for (ch = 0; ch < 4; ch++) {
      var t1m = TIM1_REMAP_PINS[0].main[ch];
      this.board.pwm.push({
        timer: 1, ch: ch + 1, comp: false, port: t1m[0], pin: t1m[1],
        level: 0, driven: false, base: 0, edges: []
      });
    }
    for (ch = 0; ch < 4; ch++) {
      var t1c = TIM1_REMAP_PINS[0].comp[ch];
      this.board.pwm.push({
        timer: 1, ch: ch + 1, comp: true, port: t1c ? t1c[0] : '-', pin: t1c ? t1c[1] : 0,
        level: 0, driven: false, base: 0, edges: []
      });
    }
    /* 索引 20~23 = TIM5 CH1~CH4（固定 PA0~PA3） */
    for (ch = 0; ch < 4; ch++) {
      this.board.pwm.push({
        timer: 5, ch: ch + 1, comp: false, port: TIM5_PINS[ch][0], pin: TIM5_PINS[ch][1],
        level: 0, driven: false, base: 0, edges: []
      });
    }
    /* 板载传感器：环境温湿度由界面滑杆/测试设置，累计读取统计由板级分析器记录；
       MCU 复位保留环境与累计统计，只清空正在进行的单总线协议状态。 */
    if (!this.env) this.env = { tempC: 25, humidity: 60 };
    var prevDht = this.dht;
    var prevDs = this.ds18b20;
    this.dht = {
      hostLow: false, lowStart: null, state: 'idle',
      spans: [], end: 0,
      reads: prevDht ? prevDht.reads : 0,
      lastBytes: prevDht ? prevDht.lastBytes.slice() : []
    };
    this.ds18b20 = {
      hostLow: false, fall: 0, state: 'idle',
      presenceStart: 0, presenceUntil: 0, readLowUntil: 0,
      bitBuf: 0, bitCount: 0, readBit: 0,
      scratch: prevDs ? prevDs.scratch.slice() : [],
      resets: prevDs ? prevDs.resets : 0,
      converts: prevDs ? prevDs.converts : 0,
      reads: prevDs ? prevDs.reads : 0
    };
    this.nvic = { iser: 0, iser1: 0, ispr: 0, ispr1: 0, ipr: {} };
    this.vtor = FLASH_BASE;
    this.pendingSysTick = false;
    this.interrupts = 0;
    this.inHandler = false;
    this.activeException = -1;
    this.systickFraction = 0;
    this.cycles = 0;
    this.board.led = false;
    this.board.tx.length = 0;
    this.board.usartTx[2].length = 0;
    this.board.usartTx[3].length = 0;
    this.board.usartRx[1].length = 0;
    this.board.usartRx[2].length = 0;
    this.board.usartRx[3].length = 0;
    this.board.txAll.length = 0;
    this.board.rxAll.length = 0;
    this.board.faults.length = 0;
    this.cpu.reset();
  };

  STM32F103.prototype.load = function (bytes, addr) {
    /* 末页数据区模拟 EEPROM：重新装载固件/复位时保留，实现掉电保存 */
    var saved = this.cpu && this.cpu.flash
      ? this.cpu.flash.slice(FLASH_EEPROM_BASE - FLASH_BASE, 0x10000) : null;
    this.cpu.loadImage(bytes, addr === undefined ? FLASH_BASE : addr);
    if (saved) this.cpu.flash.set(saved, FLASH_EEPROM_BASE - FLASH_BASE);
    this.reset();
  };

  STM32F103.prototype.read32 = function (addr) {
    addr = addr >>> 0;
    if (inRange(addr, GPIO_BASE.A, 0x400) || inRange(addr, GPIO_BASE.B, 0x400) ||
      inRange(addr, GPIO_BASE.C, 0x400)) {
      var port = inRange(addr, GPIO_BASE.A, 0x400) ? 'A' :
        inRange(addr, GPIO_BASE.B, 0x400) ? 'B' : 'C';
      return this.readGpio(port, addr - GPIO_BASE[port]);
    }
    if (inRange(addr, RCC_BASE, 0x400)) return this.readRcc(addr - RCC_BASE);
    if (inRange(addr, USART1_BASE, 0x400)) return this.readUsart(1, addr - USART1_BASE);
    if (inRange(addr, USART2_BASE, 0x400)) return this.readUsart(2, addr - USART2_BASE);
    if (inRange(addr, USART3_BASE, 0x400)) return this.readUsart(3, addr - USART3_BASE);
    if (inRange(addr, TIM1_BASE, 0x400)) return this.readTim(1, addr - TIM1_BASE);
    if (inRange(addr, TIM2_BASE, 0x400)) return this.readTim(2, addr - TIM2_BASE);
    if (inRange(addr, TIM3_BASE, 0x400)) return this.readTim(3, addr - TIM3_BASE);
    if (inRange(addr, TIM4_BASE, 0x400)) return this.readTim(4, addr - TIM4_BASE);
    if (inRange(addr, TIM5_BASE, 0x400)) return this.readTim(5, addr - TIM5_BASE);
    if (inRange(addr, IWDG_BASE, 0x400)) return this.readIwdg(addr - IWDG_BASE);
    if (inRange(addr, RTC_BASE, 0x400)) return this.readRtcPeriph(addr - RTC_BASE);
    if (inRange(addr, AFIO_BASE, 0x400)) return this.readAfio(addr - AFIO_BASE);
    if (inRange(addr, EXTI_BASE, 0x400)) return this.readExti(addr - EXTI_BASE);
    if (inRange(addr, ADC1_BASE, 0x400)) return this.readAdc(addr - ADC1_BASE);
    if (inRange(addr, SPI1_BASE, 0x400)) return this.readSpi(addr - SPI1_BASE);
    if (inRange(addr, I2C1_BASE, 0x400)) return this.readI2c(addr - I2C1_BASE);
    if (inRange(addr, SYSTICK_BASE, 0x10)) return this.readSystick(addr - SYSTICK_BASE);
    if (inRange(addr, NVIC_BASE, 0x300)) return this.readNvic(addr - NVIC_BASE);
    if (inRange(addr, SCB_BASE, 0x100)) return this.readScb(addr - SCB_BASE);
    if (inRange(addr, FLASH_R_BASE, 0x400)) return this.readFlashIf(addr - FLASH_R_BASE);
    throw new ARM.ArmError('访问未建模外设（当前支持 RCC/AFIO/EXTI/GPIO/SysTick/NVIC/USART1-3/TIM1-5/IWDG/RTC/ADC1/SPI1/I2C1/FLASH）', addr);
  };

  STM32F103.prototype.write32 = function (addr, value) {
    addr = addr >>> 0;
    value = value >>> 0;
    if (inRange(addr, GPIO_BASE.A, 0x400) || inRange(addr, GPIO_BASE.B, 0x400) ||
      inRange(addr, GPIO_BASE.C, 0x400)) {
      var port = inRange(addr, GPIO_BASE.A, 0x400) ? 'A' :
        inRange(addr, GPIO_BASE.B, 0x400) ? 'B' : 'C';
      return this.writeGpio(port, addr - GPIO_BASE[port], value);
    }
    if (inRange(addr, RCC_BASE, 0x400)) return this.writeRcc(addr - RCC_BASE, value);
    if (inRange(addr, USART1_BASE, 0x400)) return this.writeUsart(1, addr - USART1_BASE, value);
    if (inRange(addr, USART2_BASE, 0x400)) return this.writeUsart(2, addr - USART2_BASE, value);
    if (inRange(addr, USART3_BASE, 0x400)) return this.writeUsart(3, addr - USART3_BASE, value);
    if (inRange(addr, TIM1_BASE, 0x400)) return this.writeTim(1, addr - TIM1_BASE, value);
    if (inRange(addr, TIM2_BASE, 0x400)) return this.writeTim(2, addr - TIM2_BASE, value);
    if (inRange(addr, TIM3_BASE, 0x400)) return this.writeTim(3, addr - TIM3_BASE, value);
    if (inRange(addr, TIM4_BASE, 0x400)) return this.writeTim(4, addr - TIM4_BASE, value);
    if (inRange(addr, TIM5_BASE, 0x400)) return this.writeTim(5, addr - TIM5_BASE, value);
    if (inRange(addr, IWDG_BASE, 0x400)) return this.writeIwdg(addr - IWDG_BASE, value);
    if (inRange(addr, RTC_BASE, 0x400)) return this.writeRtcPeriph(addr - RTC_BASE, value);
    if (inRange(addr, AFIO_BASE, 0x400)) return this.writeAfio(addr - AFIO_BASE, value);
    if (inRange(addr, EXTI_BASE, 0x400)) return this.writeExti(addr - EXTI_BASE, value);
    if (inRange(addr, ADC1_BASE, 0x400)) return this.writeAdc(addr - ADC1_BASE, value);
    if (inRange(addr, SPI1_BASE, 0x400)) return this.writeSpi(addr - SPI1_BASE, value);
    if (inRange(addr, I2C1_BASE, 0x400)) return this.writeI2c(addr - I2C1_BASE, value);
    if (inRange(addr, SYSTICK_BASE, 0x10)) return this.writeSystick(addr - SYSTICK_BASE, value);
    if (inRange(addr, NVIC_BASE, 0x300)) return this.writeNvic(addr - NVIC_BASE, value);
    if (inRange(addr, SCB_BASE, 0x100)) return this.writeScb(addr - SCB_BASE, value);
    if (inRange(addr, FLASH_R_BASE, 0x400)) return this.writeFlashIf(addr - FLASH_R_BASE, value);
    throw new ARM.ArmError('访问未建模外设（当前支持 RCC/AFIO/EXTI/GPIO/SysTick/NVIC/USART1-3/TIM1-5/IWDG/RTC/ADC1/SPI1/I2C1/FLASH）', addr);
  };

  /* ---------- 内部 Flash 接口（擦写 + 末页掉电保存数据区） ----------
     参考手册 FLASH：
       KEYR 0x04：先 0x45670123 再 0xCDEF89AB 解锁（CR.LOCK=1 时忽略控制寄存器写入）
       SR  0x0C：BSY(0)/PGERR(2)/WRPRTERR(4)/EOP(5)，写 1 清除错误/EOP
       CR  0x10：PG(0)/PER(1)/MER(2)/STRT(6)/LOCK(7)；页大小 1 KB，写半字
       AR  0x14：页擦除地址
     末页 0x0800FC00~0x0800FFFF 保留作 EEPROM 数据页：跨越 MCU 复位和重新装载固件保留。 */

  STM32F103.prototype.readFlashIf = function (off) {
    switch (off) {
      case 0x00: return this.flashIf.acr >>> 0;
      case 0x04: return this.flashIf.keyr >>> 0;
      case 0x0C: return this.flashIf.sr >>> 0;
      case 0x10: return this.flashIf.cr >>> 0;
      case 0x14: return this.flashIf.ar >>> 0;
      case 0x1C: return 0x03FF03FF;
      case 0x20: return 0;
      default: return 0;
    }
  };

  STM32F103.prototype.writeFlashIf = function (off, value) {
    var f = this.flashIf;
    value = value >>> 0;
    switch (off) {
      case 0x00: f.acr = value & 0x3F; return;
      case 0x04:
        f.keyr = value >>> 0;
        if (f.cr & 0x80) {
          if (value === 0x45670123) f.unlockStep = 1;
          else if (f.unlockStep === 1 && value === 0xCDEF89AB) {
            f.cr &= ~0x80;
            f.unlockStep = 2;
          } else f.unlockStep = 0;
        }
        return;
      case 0x0C:
        /* SR 的 EOP/PGERR/WRPRTERR 写 1 清零 */
        f.sr &= ~(value & 0x34);
        return;
      case 0x10: {
        if (f.cr & 0x80) return;                 /* 锁定状态忽略 CR 写入 */
        if (value & 0x80) { f.cr = 0x00000080; f.unlockStep = 0; return; }
        var cr = value & 0x1677;                 /* 保留 PG/PER/MER/STRT/LOCK/OPTWRE/ERRIE/EOPIE 等位 */
        if ((cr & 0x40) && (cr & 0x06)) {        /* STRT + PER/MER 启动擦除 */
          if (cr & 0x04) {                       /* MER 整片擦除 */
            this.cpu.flash.fill(0xFF);
            this.flashStats.erases++;
            this.flashStats.massErases++;
            this.flashStats.lastOp = '整片擦除';
            f.sr |= 0x20;
          } else {                               /* PER 1 KB 页擦除 */
            var start = (f.ar & 0xFFFFFFFC) >>> 0;
            var pageBase = start - (start % FLASH_PAGE_SIZE);
            if (pageBase < FLASH_BASE || pageBase >= FLASH_BASE + 0x10000) {
              f.sr |= 0x10;                      /* 地址非法：WRPRTERR */
            } else {
              var po = pageBase - FLASH_BASE;
              var end = Math.min(po + FLASH_PAGE_SIZE, this.cpu.flash.length);
              this.cpu.flash.fill(0xFF, po, end);
              this.flashStats.erases++;
              this.flashStats.pageErases++;
              this.flashStats.lastOp = '页擦除 0x' + pageBase.toString(16).toUpperCase();
              f.sr |= 0x20;
            }
          }
          cr &= ~0x40;                           /* STRT 完成后自动清零 */
        }
        f.cr = cr;
        return;
      }
      case 0x14: f.ar = value >>> 0; return;
      default: return;
    }
  };

  /* CPU 执行 STRH 到 Flash 地址时进入这里；只有解锁 + PG=1 + 目标为 0xFFFF 才写入 */
  STM32F103.prototype.writeFlashHalfword = function (addr, value) {
    var f = this.flashIf;
    addr = addr >>> 0;
    value = value & 0xFFFF;
    if (!f) return;
    if (f.cr & 0x80) { f.sr |= 0x10; return; }          /* 未解锁：WRPRTERR */
    if (!(f.cr & 0x01)) return;                          /* 未置 PG：忽略 */
    if (addr < FLASH_BASE || addr >= FLASH_BASE + 0x10000 || (addr & 1)) {
      f.sr |= 0x10;
      return;
    }
    var off = addr - FLASH_BASE;
    var old = this.cpu.flash[off] | (this.cpu.flash[off + 1] << 8);
    if (old !== 0xFFFF) {
      f.sr |= 0x04;                                      /* PGERR：目标不是擦除态 */
      f.sr &= ~0x20;
      return;
    }
    this.cpu.flash[off] = value & 0xFF;
    this.cpu.flash[off + 1] = (value >>> 8) & 0xFF;
    f.sr |= 0x20;                                        /* EOP */
    this.flashStats.programs++;
    this.flashStats.lastOp = '编程 0x' + addr.toString(16).toUpperCase()
      + ' = 0x' + ('0000' + value.toString(16).toUpperCase()).slice(-4);
  };

  STM32F103.prototype.flashClearDataPage = function () {
    var po = FLASH_EEPROM_BASE - FLASH_BASE;
    this.cpu.flash.fill(0xFF, po, po + FLASH_PAGE_SIZE);
    this.flashStats.erases++;
    this.flashStats.pageErases++;
    this.flashStats.lastOp = '清空数据页';
  };

  STM32F103.prototype.flashInfo = function () {
    var f = this.flashIf || {};
    var po = FLASH_EEPROM_BASE - FLASH_BASE;
    var first = [];
    var nonFF = 0;
    for (var i = 0; i < FLASH_PAGE_SIZE; i++) {
      var b = this.cpu.flash[po + i];
      if (b !== 0xFF) nonFF++;
      if (i < 16) first.push(b);
    }
    return {
      locked: !!(f.cr & 0x80),
      acr: f.acr || 0,
      sr: f.sr || 0,
      cr: f.cr || 0,
      ar: f.ar || 0,
      programs: this.flashStats.programs,
      erases: this.flashStats.erases,
      pageErases: this.flashStats.pageErases,
      massErases: this.flashStats.massErases,
      lastOp: this.flashStats.lastOp,
      dataBase: FLASH_EEPROM_BASE,
      dataFirst: first,
      dataNonFF: nonFF
    };
  };

  /* ---------- IWDG 独立看门狗（0x40003000，LSI 40 kHz） ---------- */
  STM32F103.prototype.readIwdg = function (off) {
    var i = this.iwdg;
    switch (off) {
      case 0x00: return 0;                       /* KR 只写 */
      case 0x04: return i.pr & 7;
      case 0x08: return i.rlr & 0xFFF;
      case 0x0C: return 0;                       /* PVU/RVU/WVU 同步位恒可写 */
      default: return 0;
    }
  };

  STM32F103.prototype.writeIwdg = function (off, value) {
    var i = this.iwdg;
    value = value & 0xFFFF;
    switch (off) {
      case 0x00:
        i.kr = value;
        if (value === 0x5555) {
          i.unlocked = true;
        } else if (value === 0xAAAA) {
          i.count = i.reload;
          i.acc = 0;
          this.iwdgPersist.reloads++;
        } else if (value === 0xCCCC) {
          if (!i.started) {
            i.started = true;
            i.count = i.reload;
            i.acc = 0;
          }
        } else {
          i.unlocked = false;
        }
        return;
      case 0x04:
        if (i.unlocked) {
          i.pr = value & 7;
          i.prescaler = IWDG_PR_DIV[i.pr];
        }
        return;
      case 0x08:
        if (i.unlocked) {
          i.rlr = value & 0xFFF;
          i.reload = i.rlr + 1;
          if (!i.started) i.count = i.reload;
        }
        return;
      default:
        return;
    }
  };

  STM32F103.prototype.iwdgFeed = function () { this.writeIwdg(0x00, 0xAAAA); };

  /* 返回 true 表示本次喂狗前已超时并触发看门狗复位 */
  STM32F103.prototype.tickIwdg = function (cycles) {
    var i = this.iwdg;
    if (!i || !i.started) return false;
    var hz = this.hclk();
    if (!(hz > 0)) return false;
    i.acc += cycles * IWDG_LSI_HZ / hz;
    var steps = Math.floor(i.acc / i.prescaler);
    if (steps <= 0) return false;
    i.acc -= steps * i.prescaler;
    if (steps >= i.count) {
      this.iwdgPersist.resets++;
      this.iwdgPersist.lastCause = 'iwdg';
      this._pendingResetCause = 'iwdg';
      this.reset();
      return true;
    }
    i.count -= steps;
    return false;
  };

  STM32F103.prototype.iwdgInfo = function () {
    var i = this.iwdg || {};
    var timeoutMs = (i.reload || 1) * (i.prescaler || 4) / IWDG_LSI_HZ * 1000;
    var remainMs = i.started ? (i.count || 0) * (i.prescaler || 4) / IWDG_LSI_HZ * 1000 : timeoutMs;
    return {
      started: !!i.started,
      pr: i.pr || 0,
      prescaler: i.prescaler || 4,
      rlr: i.rlr == null ? 0xFFF : i.rlr,
      reload: i.reload || 0x1000,
      count: i.count == null ? 0 : i.count,
      timeoutMs: timeoutMs,
      remainingMs: remainMs,
      reloads: this.iwdgPersist.reloads || 0,
      resets: this.iwdgPersist.resets || 0,
      lastCause: this.iwdgPersist.lastCause || 'power-on',
      resetCause: this.resetCause || 'power-on'
    };
  };

  /* ---------- 内部 RTC（0x40002800，32 位秒计数 + 20 位预分频 + 闹钟） ----------
     RCC_BDCR.RTCEN/RTCSEL 选时钟（LSE 32768 / LSI 40000 / HSE÷128 62500）；
     CRL.CNF=1 时写 PRL/CNT/ALR；CRL 的 SECF/ALRF/OWF 写 0 清除（写 1 保持），
     SECIE/ALRIE/OWIE 在 CRH；三路共用 RTC 中断 IRQ 3（异常 19）。 */
  STM32F103.prototype.rtcClockHz = function () {
    var b = this.rcc.bdcr || 0;
    if (!(b & 0x8000)) return 0;
    return RTC_CLK_HZ[(b >>> 8) & 3] || 0;
  };

  STM32F103.prototype.readRtcPeriph = function (off) {
    var r = this.rtcPeriph;
    var div = Math.max(0, ((r.prl & 0xFFFFF) + 1) - Math.floor(r.sub || 0));
    switch (off) {
      case 0x00: return r.crh & 7;
      case 0x04:
        return ((r.secf ? 1 : 0) | (r.alrf ? 2 : 0) | (r.owf ? 4 : 0) |
          (1 << 3) | (r.cnf ? 0x10 : 0) | 0x20) >>> 0;
      case 0x08: return (r.prl >>> 16) & 0xF;
      case 0x0C: return r.prl & 0xFFFF;
      case 0x10: return (div >>> 16) & 0xF;
      case 0x14: return div & 0xFFFF;
      case 0x18: return (r.cnt >>> 16) & 0xFFFF;
      case 0x1C: return r.cnt & 0xFFFF;
      case 0x20: return (r.alr >>> 16) & 0xFFFF;
      case 0x24: return r.alr & 0xFFFF;
      default: return 0;
    }
  };

  STM32F103.prototype.writeRtcPeriph = function (off, value) {
    var r = this.rtcPeriph;
    value = value & 0xFFFF;
    switch (off) {
      case 0x00: r.crh = value & 7; return;
      case 0x04:
        r.secf = !!(r.secf && (value & 1));
        r.alrf = !!(r.alrf && (value & 2));
        r.owf = !!(r.owf && (value & 4));
        r.cnf = !!(value & 0x10);
        return;
      case 0x08:
        if (r.cnf) { r.prl = (((value & 0xF) << 16) | (r.prl & 0xFFFF)) & 0xFFFFF; r.sub = 0; }
        return;
      case 0x0C:
        if (r.cnf) { r.prl = ((r.prl & 0xF0000) | value) & 0xFFFFF; r.sub = 0; }
        return;
      case 0x18:
        if (r.cnf) r.cnt = ((((value & 0xFFFF) << 16) | (r.cnt & 0xFFFF)) >>> 0);
        return;
      case 0x1C:
        if (r.cnf) { r.cnt = (((r.cnt & 0xFFFF0000) | value) >>> 0); r.sub = 0; }
        return;
      case 0x20:
        if (r.cnf) r.alr = ((((value & 0xFFFF) << 16) | (r.alr & 0xFFFF)) >>> 0);
        return;
      case 0x24:
        if (r.cnf) r.alr = (((r.alr & 0xFFFF0000) | value) >>> 0);
        return;
      default: return;
    }
  };

  STM32F103.prototype.tickRtcPeriph = function (cycles) {
    var r = this.rtcPeriph;
    var hz = this.hclk(), clk = this.rtcClockHz();
    if (!(clk > 0) || !(hz > 0)) return;
    r.acc = (r.acc || 0) + cycles * clk / hz;
    var div = (r.prl & 0xFFFFF) + 1;
    if (r.acc < div) return;
    var ticks = Math.floor(r.acc / div);
    r.acc -= ticks * div;
    /* 一次推进很多周期时不能让秒计数循环跑天文数字，限制在合理范围后直接推进 */
    if (ticks > 100000) ticks = 100000;
    while (ticks > 0) {
      r.cnt = (r.cnt + 1) >>> 0;
      r.seconds++;
      r.secf = true;
      if (r.cnt === (r.alr >>> 0)) { r.alrf = true; r.alarms++; }
      if (r.cnt === 0) { r.owf = true; r.overflows++; }
      ticks--;
    }
  };

  STM32F103.prototype.rtcIrqPending = function () {
    var r = this.rtcPeriph;
    if (!r) return false;
    var c = r.crh || 0;
    return !!(((c & 1) && r.owf) || ((c & 2) && r.alrf) || ((c & 4) && r.secf));
  };

  STM32F103.prototype.rtcPeriphInfo = function () {
    var r = this.rtcPeriph;
    var sel = (this.rcc.bdcr >>> 8) & 3;
    var clk = this.rtcClockHz();
    return {
      enabled: clk > 0,
      source: sel === 1 ? 'LSE 32.768 kHz' : (sel === 2 ? 'LSI 40 kHz' : (sel === 3 ? 'HSE÷128 62.5 kHz' : '未选时钟')),
      clockHz: clk,
      cnt: r.cnt >>> 0,
      alr: r.alr >>> 0,
      prl: r.prl & 0xFFFFF,
      crh: r.crh & 7,
      secf: !!r.secf,
      alrf: !!r.alrf,
      owf: !!r.owf,
      cnf: !!r.cnf,
      seconds: r.seconds || 0,
      alarms: r.alarms || 0,
      overflows: r.overflows || 0,
      irq: this.rtcIrqPending()
    };
  };

  STM32F103.prototype.read8 = function (addr) {
    var word = this.read32(addr & 0xFFFFFFFC);
    return (word >>> ((addr & 3) * 8)) & 0xFF;
  };

  STM32F103.prototype.write8 = function (addr, value) {
    var base = addr & 0xFFFFFFFC;
    var shift = (addr & 3) * 8;
    var word = this.read32(base);
    word = (word & ~(0xFF << shift)) | ((value & 0xFF) << shift);
    this.write32(base, word >>> 0);
  };

  STM32F103.prototype.read16 = function (addr) {
    var word = this.read32(addr & 0xFFFFFFFC);
    return (addr & 2) ? (word >>> 16) & 0xFFFF : word & 0xFFFF;
  };

  STM32F103.prototype.write16 = function (addr, value) {
    var base = addr & 0xFFFFFFFC;
    var word = this.read32(base);
    word = (addr & 2) ? ((word & 0xFFFF) | ((value & 0xFFFF) << 16)) :
      ((word & 0xFFFF0000) | (value & 0xFFFF));
    this.write32(base, word >>> 0);
  };

  /* ---------- RCC ---------- */

  STM32F103.prototype.hseReady = function () { return true; };
  STM32F103.prototype.pllReady = function () {
    return (this.rcc.cr & 0x01000000) !== 0;
  };

  STM32F103.prototype.sysclk = function () {
    var sw = this.rcc.cfgr & 3;
    if (sw === 1) return this.hseReady() ? HSE_HZ : HSI_HZ;
    if (sw === 2) {
      if (!this.pllReady()) return HSI_HZ;
      var mul = PLLMUL[(this.rcc.cfgr >>> 18) & 0xF];
      var src = (this.rcc.cfgr & 0x00010000) ? HSE_HZ : HSI_HZ / 2;
      return src * mul;
    }
    return HSI_HZ;
  };

  STM32F103.prototype.hclk = function () {
    return this.sysclk() / HPRE[(this.rcc.cfgr >>> 4) & 0xF];
  };

  STM32F103.prototype.pclk1 = function () {
    return this.hclk() / PPRE[(this.rcc.cfgr >>> 8) & 7];
  };

  STM32F103.prototype.pclk2 = function () {
    return this.hclk() / PPRE[(this.rcc.cfgr >>> 11) & 7];
  };

  STM32F103.prototype.readRcc = function (off) {
    switch (off) {
      case 0x00:
        /* cr 里只存命令位（HSION/HSIRDY/HSEON/PLLON），就绪位在读的时候合成，
           免得把 PLLRDY 写回 cr 又把 PLLON 的判定搅乱。 */
        return ((this.rcc.cr & 0x0101FFFF) |
          (this.pllReady() ? 0x02000000 : 0) |
          (this.hseReady() ? 0x00020000 : 0) | 0x00000083) >>> 0;
      case 0x04: {
        var sw = this.rcc.cfgr & 3;
        var sws = (sw === 2 && this.pllReady()) ? 2 : (sw === 1 && this.hseReady() ? 1 : 0);
        return ((this.rcc.cfgr & 0x3FFFFFF3) | (sws << 2)) >>> 0;
      }
      case 0x08: return 0;                    /* CIR */
      case 0x18: return this.rcc.apb2enr >>> 0;
      case 0x1C: return this.rcc.apb1enr >>> 0;
      case 0x20: return this.rcc.bdcr >>> 0;
      case 0x24: return this.rcc.csr >>> 0;
      default: return 0;
    }
  };

  STM32F103.prototype.writeRcc = function (off, value) {
    switch (off) {
      case 0x00:
        this.rcc.cr = (value & 0x01010000) | 0x00000083;
        return;
      case 0x04:
        this.rcc.cfgr = value & 0x3FFFFFF3;
        return;
      case 0x18:
        this.rcc.apb2enr = value & 0x007FFFFF;
        /* 开关 GPIO 时钟会让引脚电平口径变化，只校准基准、不报边沿 */
        this.extiSample(true);
        return;
      case 0x1C:
        this.rcc.apb1enr = value & 0x1FFFFFFF;
        return;
      case 0x20:
        this.rcc.bdcr = value & 0x00018300;
        return;
      case 0x24:
        this.rcc.csr = value & 0x01FF0000;
        return;
      default:
        return;
    }
  };

  STM32F103.prototype.gpioClockOn = function (port) {
    return (this.rcc.apb2enr & (1 << APB2_BIT[port])) !== 0;
  };

  /* ---------- GPIO ---------- */

  STM32F103.prototype.pinMode = function (port, pin) {
    var g = this.gpio[port];
    var word = pin < 8 ? g.crl : g.crh;
    var shift = (pin & 7) * 4;
    return {
      mode: (word >>> shift) & 3,
      cnf: (word >>> (shift + 2)) & 3
    };
  };

  /* 引脚「本来」的电平：输出脚看 ODR / 复用，输入脚只看上下拉。
     按键短接是在这之上再算的，见 pinLevel。 */
  STM32F103.prototype.driveLevel = function (port, pin) {
    var g = this.gpio[port];
    if (!g || !this.gpioClockOn(port)) return 0;
    var m = this.pinMode(port, pin);
    if (m.mode === 0) {
      if (m.cnf === 2) return 1;                 /* 上拉 */
      return 0;                                  /* 下拉 / 浮空 */
    }
    if (this.afMask[port] & (1 << pin)) return (this.afLevel[port] & (1 << pin)) ? 1 : 0;
    return (g.odr & (1 << pin)) ? 1 : 0;
  };

  /* 矩阵键：按下的键把行脚与列脚短接，哪一侧被拉低另一侧就读 0（真板就这样扫描） */
  STM32F103.prototype.keypadIndex = function (port, pin) {
    var i;
    for (i = 0; i < this.keyRows.length; i++) {
      if (this.keyRows[i][0] === port && this.keyRows[i][1] === pin) return ['row', i];
    }
    for (i = 0; i < this.keyCols.length; i++) {
      if (this.keyCols[i][0] === port && this.keyCols[i][1] === pin) return ['col', i];
    }
    return null;
  };

  /* 单引脚的有效电平：与 IDR 同一口径，EXTI 采样也走这里 */
  STM32F103.prototype.pinLevel = function (port, pin) {
    if (!this.gpio[port] || !this.gpioClockOn(port)) return 0;
    /* PC14=DS18B20 DQ、PC15=DHT11 DATA：外部上拉，读回时要叠加传感器拉低 */
    if (port === 'C' && (pin === 14 || pin === 15)) {
      this.tickSensors();
      var sensorLow = pin === 15 ? this.dhtBusLow(this.cycles) : this.dsBusLow(this.cycles);
      if (sensorLow) return 0;
      return this.sensorHostLow(port, pin) ? 0 : 1;
    }
    /* 独立按键按下就是把这一脚接地 */
    if (this.board.keys[port + pin]) return 0;
    var level = this.driveLevel(port, pin);
    var at = this.keypadIndex(port, pin);
    if (!at) return level;
    var i, mate;
    if (at[0] === 'row') {
      for (i = 0; i < this.keyCols.length; i++) {
        if (!this.board.matrix[at[1]][i]) continue;
        mate = this.keyCols[i];
        if (this.gpioClockOn(mate[0]) && this.driveLevel(mate[0], mate[1]) === 0) return 0;
      }
    } else {
      for (i = 0; i < this.keyRows.length; i++) {
        if (!this.board.matrix[i][at[1]]) continue;
        mate = this.keyRows[i];
        if (this.gpioClockOn(mate[0]) && this.driveLevel(mate[0], mate[1]) === 0) return 0;
      }
    }
    return level;
  };

  STM32F103.prototype.readGpio = function (port, off) {
    var g = this.gpio[port];
    if (!this.gpioClockOn(port)) return 0;
    switch (off) {
      case 0x00: return g.crl >>> 0;
      case 0x04: return g.crh >>> 0;
      case 0x08: {
        var idr = 0;
        for (var pin = 0; pin < 16; pin++) {
          if (this.pinLevel(port, pin)) idr |= 1 << pin;
        }
        return idr >>> 0;
      }
      case 0x0C: return g.odr >>> 0;
      case 0x10: return 0;
      case 0x14: return 0;
      case 0x18: return g.lckr >>> 0;
      default: return 0;
    }
  };

  STM32F103.prototype.writeGpio = function (port, off, value) {
    var g = this.gpio[port];
    if (!this.gpioClockOn(port)) return;
    switch (off) {
      case 0x00: g.crl = value >>> 0; break;
      case 0x04: g.crh = value >>> 0; break;
      case 0x0C: g.odr = value & 0xFFFF; break;
      case 0x10:
        g.odr = (g.odr | (value & 0xFFFF)) & ~((value >>> 16) & 0xFFFF);
        break;
      case 0x14:
        g.odr = g.odr & ~(value & 0xFFFF);
        break;
      case 0x18: g.lckr = value >>> 0; break;
      default: break;
    }
    g.odr &= 0xFFFF;
    this.sampleTimInputs(port);
    this.updateLed();
    this.tickBoard();
    this.tickSensors();
    this.extiSample();
  };

  STM32F103.prototype.updateLed = function () {
    var g = this.gpio[this.ledPort];
    var m = this.pinMode(this.ledPort, this.ledPin);
    if (!g || !this.gpioClockOn(this.ledPort) || m.mode === 0) {
      this.board.led = false;
      return;
    }
    var bit = 1 << this.ledPin;
    var high = (this.afMask[this.ledPort] & bit)
      ? (this.afLevel[this.ledPort] & bit) !== 0
      : (g.odr & bit) !== 0;
    this.board.led = this.ledActiveLow ? !high : high;
  };

  /* 采样板载显示与蜂鸣器引脚。GPIO 写入和每个指令周期都会调用；
     只在电平真的变化时推进状态，所以重复调用没有副作用。 */
  STM32F103.prototype.tickBoard = function () {
    var d = this.display;
    if (!d) return;
    var w = this.segPins;
    var ser = this.driveLevel(w.ser[0], w.ser[1]);
    var clk = this.driveLevel(w.srclk[0], w.srclk[1]);
    var rclk = this.driveLevel(w.rclk[0], w.rclk[1]);
    var digit = (this.driveLevel(w.a[0], w.a[1]) ? 1 : 0) |
      (this.driveLevel(w.b[0], w.b[1]) ? 2 : 0) |
      (this.driveLevel(w.c[0], w.c[1]) ? 4 : 0);
    /* 74HC595 在 SRCLK 上升沿移入一位（先移高位），RCLK 上升沿把移位寄存器锁进输出 */
    if (clk && !d.clk) {
      d.shift = ((d.shift << 1) | ser) & 0xFF;
      d.shifts++;
    }
    if (rclk && !d.rclk) {
      d.latch = d.shift;
      d.seg[digit] = d.latch;
      d.latches++;
    }
    /* 位选切换时先把当前锁存值记到新位：兼容「先送段码再选位」和「先选位再送段码」两种顺序 */
    if (digit !== d.digit) {
      d.digit = digit;
      d.seg[digit] = d.latch;
      d.digitChanges++;
    }
    d.ser = ser; d.clk = clk; d.rclk = rclk;

    var b = this.buzzer;
    var lvl = this.driveLevel(this.buzzerPin[0], this.buzzerPin[1]);
    if (lvl !== b.level) {
      b.level = lvl;
      b.edges++;
      b.recent.push(this.cycles);
      if (b.recent.length > 12) b.recent.shift();
      b.lastEdge = this.cycles;
    }
  };

  STM32F103.prototype.displayInfo = function () {
    var d = this.display;
    var segments = [];
    var chars = [];
    var lit = 0;
    var i, k;
    for (i = 0; i < d.seg.length; i++) {
      segments.push(d.seg[i]);
      var s = d.seg[i] & 0x7F;
      var ch = ' ';
      for (k in SEG_CHARS) {
        if (Object.prototype.hasOwnProperty.call(SEG_CHARS, k) && SEG_CHARS[k] === s) { ch = k; break; }
      }
      if (s !== 0 && ch === ' ') ch = '?';
      chars.push(ch);
      if (d.seg[i] !== 0) lit++;
    }
    return {
      segments: segments,
      text: chars.join(''),
      lit: lit,
      writes: d.latches,
      shifts: d.shifts,
      digit: d.digit
    };
  };

  STM32F103.prototype.buzzerInfo = function () {
    var b = this.buzzer;
    var hz = this.hclk();
    var active = false;
    var freq = 0;
    if (b.edges > 0 && b.lastEdge !== null && hz > 0 && this.cycles - b.lastEdge <= hz * 0.05) {
      active = true;
    }
    if (b.recent.length >= 2) {
      var first = b.recent[0];
      var last = b.recent[b.recent.length - 1];
      if (last > first && hz > 0) freq = (b.recent.length - 1) * hz / (2 * (last - first));
    }
    return { active: active, freq: Math.round(freq), edges: b.edges, level: b.level };
  };

  /* 单总线传感器引脚：外部上拉，MCU 输出低=P 拉低，输出高/输入=释放；
     释放后总线电平由传感器是否拉低决定。 */
  STM32F103.prototype.sensorHostLow = function (port, pin) {
    var g = this.gpio[port];
    if (!g || !this.gpioClockOn(port)) return false;
    var m = this.pinMode(port, pin);
    if (m.mode === 0) return false;
    return (g.odr & (1 << pin)) === 0;
  };

  STM32F103.prototype.usTicks = function (us) {
    return Math.max(1, Math.round(this.hclk() * us / 1000000));
  };

  STM32F103.prototype.dhtBusLow = function (now) {
    var d = this.dht;
    if (d.state !== 'responding') return false;
    for (var i = 0; i < d.spans.length; i++) {
      if (now >= d.spans[i][0] && now < d.spans[i][1]) return true;
    }
    return false;
  };

  STM32F103.prototype.dhtStartResponse = function (releaseCycles) {
    var d = this.dht;
    var h = Math.max(20, Math.min(90, Math.round(this.env.humidity)));
    var t = Math.max(0, Math.min(50, Math.round(this.env.tempC)));
    var bytes = [h, 0, t, 0, 0];
    bytes[4] = (bytes[0] + bytes[1] + bytes[2] + bytes[3]) & 0xFF;
    var u = function (n) { return Math.max(1, Math.round(this.hclk() * n / 1000000)); }.bind(this);
    var t0 = releaseCycles + u(30);
    var spans = [[t0, t0 + u(80)]];
    var cur = t0 + u(160);                     /* 响应低 80us + 高 80us */
    for (var bi = 0; bi < bytes.length; bi++) {
      for (var bit = 7; bit >= 0; bit--) {     /* DHT11 每字节高位先发 */
        var v = (bytes[bi] >> bit) & 1;
        spans.push([cur, cur + u(50)]);
        cur += u(50) + (v ? u(70) : u(26));
      }
    }
    d.state = 'responding';
    d.spans = spans;
    d.end = cur;
    d.lastBytes = bytes;
    d.reads++;
  };

  STM32F103.prototype.dsBusLow = function (now) {
    var s = this.ds18b20;
    if (s.state === 'presence' && now >= s.presenceStart && now < s.presenceUntil) return true;
    if (s.readLowUntil && now < s.readLowUntil) return true;
    return false;
  };

  STM32F103.prototype.dsScratchpad = function () {
    var t = Math.round(this.env.tempC * 16) & 0xFFFF;   /* 12 位分辨率，0.0625 °C/LSB */
    var arr = [t & 0xFF, (t >> 8) & 0xFF, 0x4B, 0x46, 0x7F, 0xFF, 0x0C, 0x10];
    arr.push(owCrc8(arr));
    return arr;
  };

  STM32F103.prototype.tickSensors = function () {
    var now = this.cycles;
    /* ---------- DHT11（PC15） ---------- */
    var d = this.dht;
    if (d.state === 'responding' && now >= d.end) {
      d.state = 'idle';
      d.spans = [];
    }
    var dLow = this.sensorHostLow(DHT11_PIN[0], DHT11_PIN[1]);
    if (dLow !== d.hostLow) {
      if (dLow) {
        if (d.state === 'idle') d.lowStart = now;
      } else {
        if (d.state === 'idle' && d.lowStart !== null) {
          var held = now - d.lowStart;
          if (held >= this.usTicks(15000)) this.dhtStartResponse(now);
        }
        d.lowStart = null;
      }
      d.hostLow = dLow;
    }
    /* ---------- DS18B20（PC14，1-Wire） ---------- */
    var s = this.ds18b20;
    if (s.readLowUntil && now >= s.readLowUntil) s.readLowUntil = 0;
    if (s.state === 'presence' && now >= s.presenceUntil) {
      s.state = 'romCmd';
      s.bitBuf = 0;
      s.bitCount = 0;
    }
    var sLow = this.sensorHostLow(DS18B20_PIN[0], DS18B20_PIN[1]);
    if (sLow !== s.hostLow) {
      if (sLow) {
        s.hostLow = true;
        s.fall = now;
        if (s.state === 'read') {
          var bidx = s.readBit >> 3;
          var pos = s.readBit & 7;
          if (bidx < s.scratch.length) {
            var bitv = (s.scratch[bidx] >> pos) & 1;   /* 暂存器 LSB 先发 */
            s.readLowUntil = bitv ? 0 : (now + this.usTicks(30));
          }
          s.readBit++;
          if (s.readBit >= 72) {
            s.state = 'idle';
            s.reads++;
          }
        }
      } else {
        s.hostLow = false;
        var dur = now - s.fall;
        if (dur >= this.usTicks(200)) {                /* 复位脉冲 ≥ 200us（标准 480us） */
          s.state = 'presence';
          s.presenceStart = now + this.usTicks(30);
          s.presenceUntil = now + this.usTicks(150);
          s.readLowUntil = 0;
          s.bitBuf = 0;
          s.bitCount = 0;
          s.readBit = 0;
          s.resets++;
        } else if (s.state === 'romCmd' || s.state === 'funcCmd') {
          var wbit = dur < this.usTicks(30) ? 1 : 0;   /* 短低=写 1，长低=写 0 */
          if (wbit) s.bitBuf |= 1 << s.bitCount;
          s.bitCount++;
          if (s.bitCount === 8) {
            var cmd = s.bitBuf & 0xFF;
            if (s.state === 'romCmd') {
              if (cmd === 0xCC) {
                s.state = 'funcCmd';
                s.bitBuf = 0;
                s.bitCount = 0;
              } else {
                s.state = 'idle';
              }
            } else if (cmd === 0x44) {
              s.converts++;
              s.state = 'idle';
            } else if (cmd === 0xBE) {
              s.scratch = this.dsScratchpad();
              s.readBit = 0;
              s.state = 'read';
            } else {
              s.state = 'idle';
            }
          }
        }
      }
    }
  };

  STM32F103.prototype.setSensorTemp = function (c) {
    this.env.tempC = Math.max(0, Math.min(50, Math.round(c)));
  };

  STM32F103.prototype.setSensorHumidity = function (h) {
    this.env.humidity = Math.max(20, Math.min(90, Math.round(h)));
  };

  STM32F103.prototype.sensorInfo = function () {
    var d = this.dht, s = this.ds18b20;
    return {
      tempC: this.env.tempC,
      humidity: this.env.humidity,
      dht11: {
        state: d.state, reads: d.reads, active: d.state === 'responding',
        lastBytes: d.lastBytes.slice()
      },
      ds18b20: {
        state: s.state, resets: s.resets, converts: s.converts, reads: s.reads,
        scratch: s.scratch.slice()
      }
    };
  };

  /* 8×8 点阵与 8 位数码管共用 74HC595 锁存缓冲：8 行对应 segments[0..7]，每行 bit7→bit0 为左→右列 */
  STM32F103.prototype.matrixInfo = function () {
    var d = this.display;
    var rows = [];
    var lit = 0;
    for (var r = 0; r < 8; r++) {
      rows.push(d.seg[r]);
      for (var c = 0; c < 8; c++) if (d.seg[r] & (1 << c)) lit++;
    }
    return { rows: rows, lit: lit, writes: d.latches };
  };

  /* 复用推挽输出：MODE≠00 且 CNF=10 */
  STM32F103.prototype.isAfOutput = function (port, pin) {
    var m = this.pinMode(port, pin);
    return m.mode !== 0 && m.cnf === 2;
  };

  /* ---------- AFIO ---------- */

  STM32F103.prototype.readAfio = function (off) {
    if (off === 0x04) return this.afio.mapr >>> 0;
    if (off >= 0x08 && off <= 0x14 && (off & 3) === 0) {
      return this.afio.exticr[(off - 0x08) >>> 2] >>> 0;
    }
    return 0;
  };

  STM32F103.prototype.writeAfio = function (off, value) {
    if (off === 0x04) {
      this.afio.mapr = value & 0x0000FFFF;
      if (((value >>> 14) & 3) > 1) {
        var fm = 'TIM1 完全重映射需要 PE 口，48 脚 STM32F103C8 不引出，按默认映射处理';
        if (this.board.faults.indexOf(fm) < 0) this.board.faults.push(fm);
      }
      this.timDrive(1);
      this.timDrive(2);
      this.timDrive(3);
      return;
    }
    if (off >= 0x08 && off <= 0x14 && (off & 3) === 0) {
      this.afio.exticr[(off - 0x08) >>> 2] = value & 0xFFFF;
      /* 换源后 EXTI 的输入电平可能就变了，按新源重新采样 */
      this.extiSample();
    }
  };

  /* ---------- EXTI（M2 第二步） ----------
     语义对齐手册：IMR/EMR/RTSR/FTSR 位 0~15 有效；PR 写 1 清；
     SWIER 写 1 相当于软件产生一次请求。EEP 类事件（EMR）只置事件不置中断。 */

  STM32F103.prototype.readExti = function (off) {
    var ex = this.exti;
    switch (off) {
      case 0x00: return ex.imr >>> 0;
      case 0x04: return ex.emr >>> 0;
      case 0x08: return ex.rtsr >>> 0;
      case 0x0C: return ex.ftsr >>> 0;
      case 0x10: return 0;                       /* SWIER 只写不读 */
      case 0x14: return ex.pr >>> 0;
      default: return 0;
    }
  };

  STM32F103.prototype.writeExti = function (off, value) {
    var ex = this.exti;
    value = value & 0xFFFF;
    switch (off) {
      case 0x00: ex.imr = value; break;
      case 0x04: ex.emr = value; break;
      case 0x08: ex.rtsr = value; break;
      case 0x0C: ex.ftsr = value; break;
      case 0x10:
        ex.pr |= value;
        ex.count += popCount(value);
        break;
      case 0x14: ex.pr &= ~value; break;
      default: break;
    }
  };

  function popCount(v) {
    var n = 0;
    while (v) { v &= v - 1; n++; }
    return n;
  }

  /* EXTI 线的信号源：EXTICR 每 4 位选端口，线号就是引脚号 */
  STM32F103.prototype.extiSource = function (line) {
    var nibble = (this.afio.exticr[line >>> 2] >>> ((line & 3) * 4)) & 0xF;
    if (nibble > 2) return null;               /* 3 起保留 */
    return { port: 'ABC'.charAt(nibble), pin: line };
  };

  /* 采样 16 条线；出现符合条件的边沿就置 PR。last 为空时只记基准，不报边沿。 */
  STM32F103.prototype.extiSample = function (silent) {
    var ex = this.exti;
    for (var line = 0; line < 16; line++) {
      var src = this.extiSource(line);
      var level = src ? this.pinLevel(src.port, src.pin) : 0;
      var prev = ex.last[line];
      if (prev === undefined) { ex.last[line] = level; continue; }
      if (level === prev) continue;
      ex.last[line] = level;
      if (silent) continue;
      var rising = level === 1;
      /* PR 只由边沿置位；IMR 决定要不要送 NVIC（手册里挂起与屏蔽是两件事） */
      if (rising ? !(ex.rtsr & (1 << line)) : !(ex.ftsr & (1 << line))) continue;
      ex.pr |= 1 << line;
      ex.count++;
      if (rising) ex.rises++; else ex.falls++;
      ex.edges.push({ line: line, rising: rising, cycles: this.cycles });
      if (ex.edges.length > 64) ex.edges.shift();
    }
  };

  /* 界面「软件触发」：等价于往 SWIER 写 1，只置 PR，能不能进中断仍看 IMR/NVIC */
  STM32F103.prototype.extiTrigger = function (line) {
    if (!(this.exti.imr & (1 << line))) return false;
    this.writeExti(0x10, 1 << line);
    return true;
  };

  /* 给界面用的只读快照：哪几条线被启用、上/下沿、走哪根引脚、进哪个异常 */
  STM32F103.prototype.extiInfo = function () {
    var ex = this.exti;
    var out = [];
    for (var line = 0; line < 16; line++) {
      if (!(ex.imr & (1 << line))) continue;
      var src = this.extiSource(line);
      out.push({
        line: line,
        port: src ? src.port : null,
        pin: line,
        rising: !!(ex.rtsr & (1 << line)),
        falling: !!(ex.ftsr & (1 << line)),
        irq: EXTI_IRQ[line][0],
        exception: EXTI_IRQ[line][1],
        pending: !!(ex.pr & (1 << line)),
        enabled: this.nvicEnabled(EXTI_IRQ[line][0])
      });
    }
    return out;
  };

  /* ---------- ADC1（M2 第三步） ----------
     语义对齐 RM0008：CR2.ADON 上电、CAL/RSTCAL 校准、EXTSEL=111 时 SWSTART 才有效、
     SR 的 EOC/AWD 是 rc_w0（写 0 清、读 DR 也清 EOC）、ALIGN 决定左对齐。
     每通道采样时间取 SMPRx，转换耗时 = 采样 + 12.5 个 ADC 时钟。
     未建模：注入通道、DMA、间断模式、扫描+DMA —— 写入时记 board.faults，不静默。 */

  STM32F103.prototype.adcClockHz = function () {
    return this.pclk2() / ADCPRE[(this.rcc.cfgr >>> 14) & 3];
  };

  STM32F103.prototype.adcOn = function () {
    return (this.rcc.apb2enr & (1 << 9)) !== 0 && (this.adc.cr2 & 1) !== 0;
  };

  /* 采样时间：通道 0~9 在 SMPR2，10~17 在 SMPR1，每个通道 3 位 */
  STM32F103.prototype.adcSampleCode = function (ch) {
    var word = ch < 10 ? this.adc.smpr2 : this.adc.smpr1;
    var shift = (ch % 10) * 3;
    return (word >>> shift) & 7;
  };

  /* 一次转换的时长，单位「半个 ADC 时钟」（采样时间都带 .5，用半周期正好整除） */
  STM32F103.prototype.adcCycles = function (ch) {
    return Math.round((ADC_SMP_CYCLES[this.adcSampleCode(ch)] + 12.5) * 2);
  };

  STM32F103.prototype.adcSeqLen = function () {
    return ((this.adc.sqr1 >>> 20) & 0xF) + 1;
  };

  /* 第 i 个（从 0 起）规则通道：SQ1~SQ6 在 SQR3，SQ7~SQ12 在 SQR2，SQ13~SQ16 在 SQR1 */
  STM32F103.prototype.adcSeqChannel = function (i) {
    var word, shift;
    if (i < 6) { word = this.adc.sqr3; shift = i * 5; }
    else if (i < 12) { word = this.adc.sqr2; shift = (i - 6) * 5; }
    else { word = this.adc.sqr1; shift = (i - 12) * 5; }
    return (word >>> shift) & 0x1F;
  };

  STM32F103.prototype.adcChannelPin = function (ch) {
    if (ch < 0 || ch >= ADC_CH_PIN.length) return null;
    return { port: ADC_CH_PIN[ch][0], pin: ADC_CH_PIN[ch][1] };
  };

  /* 引脚上现在有多少毫伏；内部通道要 TSVREFE 才通 */
  STM32F103.prototype.adcPinMv = function (ch) {
    if (ch <= 9) {
      var p = ADC_CH_PIN[ch];
      return this.analog[p[0]][p[1]];
    }
    if (ADC_INTERNAL_MV[ch] !== undefined) {
      return (this.adc.cr2 & 0x00800000) ? ADC_INTERNAL_MV[ch] : 0;
    }
    return 0;
  };

  /* 电压 → 12 位码：VREF+ 取 3.3 V，满量程 4095 */
  STM32F103.prototype.adcCounts = function (mv) {
    var n = Math.round(mv * 4095 / VREF_MV);
    return n < 0 ? 0 : (n > 4095 ? 4095 : n);
  };

  STM32F103.prototype.adcRaw = function (ch) {
    return this.adcCounts(this.adcPinMv(ch));
  };

  STM32F103.prototype.analogSet = function (port, pin, mv) {
    var arr = this.analog[port];
    if (!arr || pin < 0 || pin > 15) return;
    arr[pin] = Math.max(0, Math.min(VREF_MV, Math.round(mv)));
  };

  STM32F103.prototype.analogGet = function (port, pin) {
    var arr = this.analog[port];
    return arr && pin >= 0 && pin <= 15 ? arr[pin] : 0;
  };

  STM32F103.prototype.adcFault = function (msg) {
    if (this.board.faults.indexOf(msg) < 0) this.board.faults.push(msg);
  };

  STM32F103.prototype.adcStart = function () {
    var a = this.adc;
    if (!this.adcOn()) return;
    if (a.phase === 1 || a.phase === 2) return;  /* 上电稳定/校准期间忽略启动请求 */
    a.seqLen = this.adcSeqLen();
    a.seqPos = 0;
    a.remain = this.adcCycles(this.adcSeqChannel(0));
    a.phase = 3;
    a.sr |= 0x10;                                 /* STRT：规则组开始转换 */
  };

  STM32F103.prototype.adcWatchdog = function (ch, raw) {
    var a = this.adc;
    if (!(a.cr1 & 0x00800000)) return;            /* AWDEN */
    if (!(a.cr1 & 0x00000200) && ch !== (a.cr1 & 0x1F)) return;  /* 单通道模式要通道对上 */
    if (raw < (a.ltr & 0xFFF) || raw > (a.htr & 0xFFF)) {
      a.sr |= 0x01;
      a.awdCount++;
    }
  };

  /* 一次转换落地：写 DR、置 EOC、按 CONT/扫描决定下一步 */
  STM32F103.prototype.adcConvert = function () {
    var a = this.adc;
    var ch = this.adcSeqChannel(a.seqPos);
    var raw = this.adcRaw(ch);
    a.dr = (a.cr2 & 0x800) ? ((raw << 4) & 0xFFFF) : raw;   /* ALIGN=1 左对齐 */
    a.sr |= 0x02;
    a.conversions++;
    a.eocCount++;
    this.adcWatchdog(ch, raw);
    a.seqPos++;
    if (a.seqPos >= a.seqLen) {
      a.seqPos = 0;
      if (!(a.cr2 & 0x2)) {                       /* 单次：这一组结束就停 */
        a.phase = 0;
        a.sr &= ~0x10;
        return;
      }
    }
    a.remain = this.adcCycles(this.adcSeqChannel(a.seqPos));
  };

  /* 半个 ADC 时钟走一步：上电稳定 → 校准 → 采样/转换 */
  STM32F103.prototype.adcHalfStep = function () {
    var a = this.adc;
    a.ticks++;
    if (a.phase === 1) {
      if (--a.remain <= 0) a.phase = 0;           /* tSTAB 结束 */
      return;
    }
    if (a.phase === 2) {
      if (--a.remain <= 0) {
        a.cr2 &= ~0x4;                            /* CAL 由硬件自清 */
        a.calibrated = true;
        a.phase = 0;
      }
      return;
    }
    if (a.phase !== 3) return;
    if (--a.remain > 0) return;
    this.adcConvert();
  };

  STM32F103.prototype.readAdc = function (off) {
    var a = this.adc;
    switch (off) {
      case 0x00: return a.sr >>> 0;
      case 0x04: return a.cr1 >>> 0;
      case 0x08: return a.cr2 >>> 0;
      case 0x0C: return a.smpr1 >>> 0;
      case 0x10: return a.smpr2 >>> 0;
      case 0x24: return a.htr >>> 0;
      case 0x28: return a.ltr >>> 0;
      case 0x2C: return a.sqr1 >>> 0;
      case 0x30: return a.sqr2 >>> 0;
      case 0x34: return a.sqr3 >>> 0;
      case 0x4C:
        a.sr &= ~0x02;                            /* 读 DR 清 EOC */
        return a.dr >>> 0;
      default: return 0;
    }
  };

  STM32F103.prototype.writeAdc = function (off, value) {
    var a = this.adc;
    value = value >>> 0;
    switch (off) {
      case 0x00:
        a.sr = (a.sr & value) & 0x1F;             /* rc_w0：写 0 清、写 1 保持 */
        return;
      case 0x04:
        a.cr1 = value & 0x00C00B3F;
        if (a.cr1 & 0x00000800) this.adcFault('ADC 间断模式未建模（DISCEN）');
        if (a.cr1 & 0x00000400) this.adcFault('ADC 自动注入未建模（JAUTO）');
        return;
      case 0x08: {
        var wasOn = a.cr2 & 1;
        a.cr2 = (a.cr2 & ~0x00DE090F) | (value & 0x00DE090F);
        if (value & 0x8) a.calibrated = false;    /* RSTCAL */
        if (value & 0x4) {                        /* CAL：83 个 ADC 时钟后自清 */
          a.cr2 &= ~0x8;
          a.phase = 2;
          a.remain = 166;
        }
        if ((value & 0x1) && !wasOn) {            /* ADON 0→1：上电 + tSTAB */
          if (!(a.cr2 & 0x2)) a.phase = 1;
          a.remain = 24;
        } else if (!(value & 0x1)) {
          a.phase = 0;                            /* 关 ADC 会把进行中的转换停掉 */
          a.sr &= ~0x10;
        } else if (!a.phase && ((a.cr2 >>> 17) & 7) === 7) {
          this.adcStart();                        /* EXTSEL=111 时再写一次 ADON 也能启动 */
        }
        if (value & 0x00800000) this.adcFault('ADC 内部通道 TSVREFE 只给固定读数');
        if (value & 0x100) this.adcFault('ADC + DMA 未建模（只有 DR，没有循环搬运）');
        if (value & 0x400000) {                   /* SWSTART */
          a.cr2 &= ~0x400000;
          if (((a.cr2 >>> 17) & 7) === 7) this.adcStart();
          else this.adcFault('ADC 软件触发要求 EXTSEL=111');
        }
        if ((a.cr2 & 0x100000) && ((a.cr2 >>> 17) & 7) !== 7) {
          this.adcFault('ADC 外部触发源未建模（只有 EXTSEL=111 软件触发）');
        }
        return;
      }
      case 0x0C: a.smpr1 = value & 0x00FFFFFF; return;
      case 0x10: a.smpr2 = value & 0x00FFFFFF; return;
      case 0x24: a.htr = value & 0xFFF; return;
      case 0x28: a.ltr = value & 0xFFF; return;
      case 0x2C: a.sqr1 = value & 0x00FFFFFF; return;
      case 0x30: a.sqr2 = value & 0x00FFFFFF; return;
      case 0x34: a.sqr3 = value & 0x00FFFFFF; return;
      case 0x38:
        if (value) this.adcFault('ADC 注入通道未建模（JSQR）');
        return;
      default:
        if (off >= 0x3C && off <= 0x48 && value) this.adcFault('ADC 注入通道未建模（JDR）');
        return;
    }
  };

  /* 给界面用的只读快照：启用的通道、引脚电压、最近一次转换值与次数 */
  STM32F103.prototype.adcInfo = function () {
    var a = this.adc;
    var on = this.adcOn();
    var ch = this.adcSeqChannel(0);
    var pin = this.adcChannelPin(ch);
    return {
      enabled: on,
      calibrated: a.calibrated,
      channel: ch,
      port: pin ? pin.port : null,
      pin: pin ? pin.pin : null,
      mv: this.adcPinMv(ch),
      counts: this.adcRaw(ch),
      dr: a.dr,
      aligned: !!(a.cr2 & 0x800),
      continuous: !!(a.cr2 & 0x2),
      conversions: a.conversions,
      eoc: !!(a.sr & 0x02),
      awd: !!(a.sr & 0x01),
      awdCount: a.awdCount,
      seqLen: a.seqLen,
      sampleTime: ADC_SMP_CYCLES[this.adcSampleCode(ch)],
      clockHz: this.adcClockHz(),
      vref: VREF_MV / 1000
    };
  };

  STM32F103.prototype.adcIrqPending = function () {
    var a = this.adc;
    return !!(((a.sr & 0x01) && (a.cr1 & 0x40)) || ((a.sr & 0x02) && (a.cr1 & 0x20)));
  };

  /* ---------- SPI1（M2 第四步） ----------
     语义对齐 RM0008：CR1 的 MSTR/SPE/BR/CPOL/CPHA/LSBFIRST/DFF/SSM/SSI，
     CR2 的 SSOE/RXNEIE/TXEIE/ERRIE，SR 的 TXE/RXNE/BSY/OVR/MODF/CRCERR。
     时序只做帧级：一帧 = 8 位（DFF=1 时 16 位）× 1 个 SCK，SCK = PCLK2 / BR 分频。
     MISO 用「虚拟从机把 MOSI 回环」代替：读回的字节就是刚发出去的那个。
     未建模：从机模式、半双工（BIDIMODE）、只收（RXONLY）、硬件 CRC、I2S、
     逐位驱动 SCK/MOSI 电平 —— 写进去时记 board.faults，不静默。 */

  STM32F103.prototype.spiClockOn = function () {
    return (this.rcc.apb2enr & (1 << 12)) !== 0;
  };

  /* 默认 PA4~PA7；AFIO_MAPR bit0 = 1 时整组挪到 PA15/PB3/PB4/PB5 */
  STM32F103.prototype.spiPins = function () {
    return SPI1_PINS[(this.afio.mapr & 1) ? 1 : 0];
  };

  STM32F103.prototype.spiBaud = function () {
    return this.pclk2() / SPI_BR_DIV[(this.spi.cr1 >>> 3) & 7];
  };

  STM32F103.prototype.spiBits = function () {
    return (this.spi.cr1 & 0x0800) ? 16 : 8;
  };

  /* 模式 0~3 = CPOL×2 + CPHA；只用于显示，模型不做边沿级时序 */
  STM32F103.prototype.spiMode = function () {
    var s = this.spi;
    return ((s.cr1 & 0x2) ? 2 : 0) + ((s.cr1 & 0x1) ? 1 : 0);
  };

  /* 真能收发的前提：APB2 时钟 + SPE + MSTR（从机模式不走这里） */
  STM32F103.prototype.spiEnabled = function () {
    var s = this.spi;
    return this.spiClockOn() && (s.cr1 & 0x40) !== 0 && (s.cr1 & 0x4) !== 0;
  };

  STM32F103.prototype.spiFault = function (msg) {
    if (this.board.faults.indexOf(msg) < 0) this.board.faults.push(msg);
  };

  /* 一帧走完：TXE 回来、RXNE 置起；上一次没读走就置 OVR（新数据丢、旧数据留） */
  STM32F103.prototype.spiComplete = function () {
    var s = this.spi;
    s.busy = false;
    s.bitLeft = 0;
    s.sr &= ~0x80;                                    /* BSY */
    s.sr |= 0x02;                                     /* TXE */
    var ovr = (s.sr & 0x01) !== 0;
    if (ovr) {
      s.sr |= 0x40;
      s.overruns++;
    } else {
      s.rx = s.tx;                                    /* 虚拟从机：MOSI 回环到 MISO */
      s.sr |= 0x01;
      s.rxCount++;
    }
    s.txCount++;
    s.frames++;
    s.log.push({ tx: s.tx, rx: s.rx, ovr: ovr, cycles: this.cycles });
    if (s.log.length > 24) s.log.shift();
  };

  /* 一个 SCK 周期走完，位计数器减一；减到 0 就收一帧 */
  STM32F103.prototype.spiBitStep = function () {
    var s = this.spi;
    if (s.bitLeft <= 0) return;
    s.bitLeft--;
    if (s.bitLeft === 0) this.spiComplete();
  };

  /* SCK 比内核慢，按「位」累计：累计够 PCLK2/SCK 才走一位 */
  STM32F103.prototype.tickSpi = function (cycles) {
    var s = this.spi;
    if (!s.busy) { s.acc = 0; return; }
    if (!this.spiEnabled()) {
      s.busy = false;
      s.bitLeft = 0;
      s.acc = 0;
      s.sr |= 0x02;
      s.sr &= ~0x80;
      return;
    }
    var hz = this.hclk();
    var baud = this.spiBaud();
    if (!hz || !baud) return;
    s.acc += cycles * baud;
    while (s.acc >= hz) {
      s.acc -= hz;
      this.spiBitStep();
      if (!s.busy) { s.acc = 0; break; }
    }
  };

  /* 主机模式下 NSS 被拉低（不是软件管理、也没配成 NSS 输出）→ MODF，SPE/MSTR 被硬件清 */
  STM32F103.prototype.spiCheckModf = function () {
    var s = this.spi;
    if (!this.spiClockOn()) return false;
    if (!(s.cr1 & 0x40) || !(s.cr1 & 0x4)) return false;
    if (s.cr1 & 0x200) return false;                  /* SSM=1：NSS 由软件管 */
    if (s.cr2 & 0x4) return false;                    /* SSOE=1：NSS 是输出 */
    var p = this.spiPins().nss;
    if (this.pinLevel(p[0], p[1]) !== 0) return false;
    s.sr |= 0x20;
    s.modfCount++;
    s.cr1 &= ~(0x40 | 0x4);
    s.busy = false;
    s.bitLeft = 0;
    s.sr |= 0x02;
    s.sr &= ~0x80;
    return true;
  };

  /* 写 DR：TXE=1 才能进缓冲；进缓冲后 BSY 立刻置起，一帧走完才回落 */
  STM32F103.prototype.spiWriteDr = function (value) {
    var s = this.spi;
    if (!this.spiEnabled()) return;
    if (!(s.sr & 0x02)) {
      this.spiFault('SPI 在 TXE=0 时写 DR：模型按缓冲未空丢弃（真机会覆盖）');
      return;
    }
    s.tx = (s.cr1 & 0x0800) ? (value & 0xFFFF) : (value & 0xFF);
    s.sr &= ~0x02;
    if (!s.busy) {
      s.busy = true;
      s.bitLeft = this.spiBits();
      s.acc = 0;
      s.sr |= 0x80;
    }
  };

  STM32F103.prototype.readSpi = function (off) {
    var s = this.spi;
    switch (off) {
      case 0x00: return s.cr1 >>> 0;
      case 0x04: return s.cr2 >>> 0;
      case 0x08: {
        if (s.ovrPend) {                              /* 读 DR 之后再读 SR 才清 OVR */
          s.sr &= ~0x40;
          s.ovrPend = false;
        }
        return s.sr >>> 0;
      }
      case 0x0C: {
        var data = (s.cr1 & 0x0800) ? (s.rx & 0xFFFF) : (s.rx & 0xFF);
        s.sr &= ~0x01;                                /* 读 DR 清 RXNE */
        s.ovrPend = true;
        return data >>> 0;
      }
      case 0x10: return s.crcpr >>> 0;
      default: return 0;
    }
  };

  STM32F103.prototype.writeSpi = function (off, value) {
    var s = this.spi;
    value = value >>> 0;
    switch (off) {
      case 0x00: {
        s.cr1 = value & 0xFFFF;                       /* bit4 是 BR[1]，不是保留位 */
        if (!(s.cr1 & 0x40)) {                        /* SPE=0：关外设，进行中的传输作废 */
          s.busy = false;
          s.bitLeft = 0;
          s.acc = 0;
          s.sr |= 0x02;
          s.sr &= ~0x80;
        }
        if (s.cr1 & 0x8000) this.spiFault('SPI 半双工未建模（BIDIMODE）');
        if (s.cr1 & 0x0400) this.spiFault('SPI 只收模式未建模（RXONLY）');
        if (s.cr1 & 0x2000) this.spiFault('SPI 硬件 CRC 未建模（CRCEN）');
        if ((s.cr1 & 0x40) && !(s.cr1 & 0x4)) this.spiFault('SPI 从机模式未建模（只做主机的帧级收发）');
        this.spiCheckModf();
        return;
      }
      case 0x04: s.cr2 = value & 0x00E7; return;
      case 0x08:
        if (!(value & 0x10)) s.sr &= ~0x10;           /* CRCERR 是 rc_w0 */
        return;
      case 0x0C: this.spiWriteDr(value); return;
      case 0x10: s.crcpr = value & 0xFFFF; return;
      case 0x1C:
        if (value) this.spiFault('SPI 的 I2S 模式未建模（I2SCFGR）');
        return;
      case 0x20:
        if (value) this.spiFault('SPI 的 I2S 预分频未建模（I2SPR）');
        return;
      default: return;
    }
  };

  /* 给界面用的只读快照 */
  STM32F103.prototype.spiInfo = function () {
    var s = this.spi;
    var pins = this.spiPins();
    return {
      clock: this.spiClockOn(),
      enabled: this.spiEnabled(),
      master: (s.cr1 & 0x4) !== 0,
      slave: (s.cr1 & 0x40) !== 0 && (s.cr1 & 0x4) === 0,
      clockHz: this.spiBaud(),
      prescaler: SPI_BR_DIV[(s.cr1 >>> 3) & 7],
      mode: this.spiMode(),
      lsbFirst: (s.cr1 & 0x80) !== 0,
      bits: this.spiBits(),
      remap: (this.afio.mapr & 1) !== 0,
      pins: { sck: pins.sck, miso: pins.miso, mosi: pins.mosi, nss: pins.nss },
      frames: s.frames,
      tx: s.tx,
      rx: s.rx,
      txe: (s.sr & 0x02) !== 0,
      rxne: (s.sr & 0x01) !== 0,
      bsy: (s.sr & 0x80) !== 0,
      ovr: (s.sr & 0x40) !== 0,
      modf: (s.sr & 0x20) !== 0,
      overruns: s.overruns,
      log: s.log.slice(-8)
    };
  };

  STM32F103.prototype.spiIrqPending = function () {
    var s = this.spi;
    if ((s.sr & 0x01) && (s.cr2 & 0x40)) return true;  /* RXNEIE */
    if ((s.sr & 0x02) && (s.cr2 & 0x80)) return true;  /* TXEIE */
    if ((s.sr & 0x60) && (s.cr2 & 0x20)) return true;  /* OVR/MODF + ERRIE */
    return false;
  };

  /* ---------- USART1 / USART2 / USART3（收发） ----------
   发送沿用队列模型；接收侧既支持「终端整字节入队」的快速路径，也支持
   按 BRR 波特率逐位采样的线路路径：起始位中点确认 → 8/9 位数据（LSB 先）
   → 可选校验位 → 1/2 位停止位；停止位为低置 SR.FE，校验错置 SR.PE。
   64 字节 RX 队列、RXNE/ORE、CR1.RXNEIE、CR3.EIE、CR1.PEIE 及全局中断
   （IRQ 37/38/39 → 异常 53/54/55）。未建模：噪声标志 NE、LIN/同步模式
   与 TXE/TC 中断。 */

  STM32F103.prototype.usartClockOn = function (n) {
    var info = USART_INFO[n];
    if (!info) return false;
    if (info.apb === 2) return (this.rcc.apb2enr & (1 << info.enBit)) !== 0;
    return (this.rcc.apb1enr & (1 << info.enBit)) !== 0;
  };

  STM32F103.prototype.usartOn = function (n) {
    return this.usartClockOn(n);
  };

  STM32F103.prototype.usart1On = function () {
    return this.usartClockOn(1);
  };

  STM32F103.prototype.usartBaud = function (n) {
    var u = this.usarts[n];
    if (!u) return 0;
    var brr = u.brr;
    if (!brr) return 0;
    var mantissa = brr >>> 4;
    var fraction = brr & 0xF;
    var div = mantissa + fraction / 16;
    if (!div) return 0;
    var pclk = n === 1 ? this.pclk2() : this.pclk1();
    return pclk / (16 * div);
  };

  STM32F103.prototype.usart1Baud = function () {
    return this.usartBaud(1);
  };

  STM32F103.prototype.usartTxCount = function (n) {
    var q = this.board.usartTx && this.board.usartTx[n];
    return q ? q.length : 0;
  };

  STM32F103.prototype.usartRxCount = function (n) {
    var u = this.usarts[n];
    return u ? u.rxTotal : 0;
  };

  STM32F103.prototype.usartEnabled = function (n) {
    var u = this.usarts[n];
    return !!(u && this.usartClockOn(n) && (u.cr1 & 0x2000));
  };

  STM32F103.prototype.usartTxEnabled = function (n) {
    var u = this.usarts[n];
    return !!(u && this.usartEnabled(n) && (u.cr1 & 0x0008));
  };

  STM32F103.prototype.usartRxEnabled = function (n) {
    var u = this.usarts[n];
    return !!(u && this.usartEnabled(n) && (u.cr1 & 0x0004));
  };

  STM32F103.prototype.readUsart = function (n, off) {
    if (!this.usartClockOn(n)) return 0;
    var u = this.usarts[n];
    switch (off) {
      case 0x00: return u.sr >>> 0;
      case 0x04:
        if ((u.sr & 0x20) && u.rxQueue.length) {
          var item = u.rxQueue.shift();
          var use9 = (u.cr1 & 0x1000) !== 0;
          u.dr = use9 ? (item.byte & 0x1FF) : (item.byte & 0xFF);
          u.sr &= ~0x0B;                      /* 读 DR 清 PE / FE / ORE */
          if (!u.rxQueue.length) {
            u.sr &= ~0x20;
            this.pendingUsart[n] = false;
          } else if (this.usartIrqPending(n)) {
            this.pendingUsart[n] = true;      /* 队列还有字节：清完当前字节后继续进中断 */
          }
          return u.dr >>> 0;
        }
        return u.dr >>> 0;
      case 0x08: return u.brr >>> 0;
      case 0x0C: return u.cr1 >>> 0;
      case 0x10: return u.cr2 >>> 0;
      case 0x14: return u.cr3 >>> 0;
      case 0x18: return 0;
      default: return 0;
    }
  };

  STM32F103.prototype.writeUsart = function (n, off, value) {
    if (!this.usartClockOn(n)) return;
    var u = this.usarts[n];
    switch (off) {
      case 0x00:
        u.sr = (u.sr & 0xC0) | (value & 0x3F);
        if (u.rxQueue.length) u.sr |= 0x20;   /* RXNE 由接收队列决定 */
        break;
      case 0x04:
        u.dr = value & 0x1FF;
        if ((u.cr1 & 0x2000) && (u.cr1 & 0x0008)) {
          var item = { byte: value & 0xFF, cycles: this.cycles };
          this.board.usartTx[n].push(item);
          this.board.txAll.push({ port: n, byte: item.byte, cycles: item.cycles });
          u.sr |= 0x40;
        }
        break;
      case 0x08: u.brr = value & 0xFFFF; break;
      case 0x0C:
        u.cr1 = value & 0x3FFF;
        if (!(u.cr1 & 0x2000) || !(u.cr1 & 0x0004)) {
          u.rxFrames.length = 0;              /* 关 UE/RE：丢弃还没采完的线路帧 */
          u.rxNextFree = 0;
        }
        if (!(u.cr1 & 0x20) || !(u.cr1 & 0x2000)) this.pendingUsart[n] = false;
        else if (u.rxQueue.length && (u.sr & 0x20)) this.pendingUsart[n] = true;
        break;
      case 0x10: u.cr2 = value & 0x3FFF; break;
      case 0x14: u.cr3 = value & 0x07FF; break;
      default: break;
    }
  };

  /* 从板级虚拟终端向某路 USART 注入接收字节；data 可以是字符串/字节数组/单字节。
     返回实际入队的字节数；未开 UE/RE 时丢弃，队列超过 64 字节置 ORE 并丢弃。 */
  STM32F103.prototype.usartRxBytes = function (data) {
    var bytes = [];
    var i;
    if (typeof data === 'string') {
      for (i = 0; i < data.length; i++) bytes.push(data.charCodeAt(i) & 0xFF);
    } else if (typeof data === 'number') {
      bytes.push(data & 0xFF);
    } else if (data && data.length !== undefined) {
      for (i = 0; i < data.length; i++) bytes.push(data[i] & 0xFF);
    }
    return bytes;
  };

  /* 把一帧按当前 BRR/CR1/CR2 展开成位序列并排到 RX 线路上：起始位 0，
     数据 LSB 先（M=1 时 9 位），可选校验位（PS=0 偶 / 1 奇），1 或 2 位停止位。
     opts 可覆盖 startBit / parityBit / stopBit，用来构造帧错误与校验错误。 */
  STM32F103.prototype.injectUsartRxFrame = function (n, byte, opts) {
    var u = this.usarts[n];
    if (!u || !this.usartRxEnabled(n)) return false;
    var hz = this.hclk(), baud = this.usartBaud(n);
    if (!(hz > 0) || !(baud > 0)) return false;
    opts = opts || {};
    var m9 = (u.cr1 & 0x1000) !== 0;
    var pce = (u.cr1 & 0x0400) !== 0;
    var ps = (u.cr1 & 0x0200) !== 0;
    var dataBits = m9 ? 9 : 8;
    var stopBits = ((u.cr2 >> 12) & 3) === 2 ? 2 : 1;
    var value = byte & (m9 ? 0x1FF : 0xFF);
    var bits = [opts.startBit === undefined ? 0 : (opts.startBit & 1)];
    var ones = 0;
    for (var i = 0; i < dataBits; i++) {
      var b = (value >> i) & 1;
      bits.push(b);
      ones += b;
    }
    var expectedParity = 0;
    if (pce) {
      expectedParity = (ones & 1) ^ (ps ? 1 : 0);
      bits.push(opts.parityBit === undefined ? expectedParity : (opts.parityBit & 1));
    }
    var stopLevel = opts.stopBit === undefined ? 1 : (opts.stopBit ? 1 : 0);
    for (var s = 0; s < stopBits; s++) bits.push(stopLevel);
    var bitCycles = hz / baud;
    var startAt = Math.max(this.cycles, u.rxNextFree || 0);
    u.rxNextFree = startAt + bits.length * bitCycles;
    u.rxFrames.push({
      bits: bits, bitCycles: bitCycles, startAt: startAt, idx: 0,
      value: 0, dataBits: dataBits, m9: m9, pce: pce,
      parityExpected: expectedParity, pe: false, fe: false
    });
    return true;
  };

  /* 线级注入：把字节逐个排成一帧帧串行波形，返回排入的帧数；实际收完要看
     tickUsart 逐位采样（每位的 0.5 位处采样）。 */
  STM32F103.prototype.injectUsartRxLine = function (n, data, opts) {
    var bytes = this.usartRxBytes(data);
    var accepted = 0;
    for (var i = 0; i < bytes.length; i++) {
      if (this.injectUsartRxFrame(n, bytes[i], opts)) accepted++;
    }
    return accepted;
  };

  /* 逐位采样：起始位中点若为高判假起始位丢弃；数据位按 LSB 先移入；
     校验位与预期不符置 PE；任一停止位为低置 FE。全部位采完才入 RX 队列。 */
  STM32F103.prototype.tickUsart = function () {
    for (var n = 1; n <= 3; n++) {
      var u = this.usarts[n];
      if (!u || !u.rxFrames.length) continue;
      if (!this.usartRxEnabled(n)) {
        u.rxFrames.length = 0;
        u.rxNextFree = 0;
        continue;
      }
      while (u.rxFrames.length) {
        var f = u.rxFrames[0];
        var when = f.startAt + (f.idx + 0.5) * f.bitCycles;
        if (this.cycles + 1e-9 < when) break;
        var idx = f.idx++;
        var level = f.bits[idx] & 1;
        if (idx === 0) {
          if (level !== 0) {                 /* 假起始位：线没拉低，丢弃这一帧 */
            u.rxFrames.shift();
            continue;
          }
        } else if (idx <= f.dataBits) {
          if (level) f.value |= (1 << (idx - 1));
        } else if (f.pce && idx === f.dataBits + 1) {
          if (level !== f.parityExpected) f.pe = true;
        } else if (level === 0) {
          f.fe = true;                       /* 停止位采样到低电平：帧错误 */
        }
        if (f.idx < f.bits.length) continue;
        u.rxFrames.shift();
        if (u.rxQueue.length >= 64) {
          u.sr |= 0x08;
          u.overrun++;
          continue;
        }
        var received = {
          byte: f.m9 ? (f.value & 0x1FF) : (f.value & 0xFF),
          cycles: when, fe: f.fe, pe: f.pe
        };
        u.rxQueue.push(received);
        this.board.usartRx[n].push(received);
        this.board.rxAll.push({ port: n, byte: received.byte, cycles: when });
        u.rxTotal++;
        u.sr |= 0x20;
        if (f.fe) { u.sr |= 0x02; u.frameErrors++; }
        if (f.pe) { u.sr |= 0x01; u.parityErrors++; }
        if ((u.cr1 & 0x20) && (u.cr1 & 0x2000)) this.pendingUsart[n] = true;
      }
    }
  };

  /* 快速路径：直接从板级虚拟终端把整字节放进 RX 队列（不经过线路时序）；
     opts.sampled=true 时改走 injectUsartRxLine 的逐位采样路径。 */
  STM32F103.prototype.injectUsartRx = function (n, data, opts) {
    var u = this.usarts[n];
    if (!u || !this.usartRxEnabled(n)) return 0;
    if (opts && opts.sampled) return this.injectUsartRxLine(n, data, opts);
    var bytes = this.usartRxBytes(data);
    var accepted = 0;
    for (var i = 0; i < bytes.length; i++) {
      if (u.rxQueue.length >= 64) {
        u.sr |= 0x08;
        u.overrun++;
        continue;
      }
      var item = { byte: bytes[i], cycles: this.cycles };
      u.rxQueue.push(item);
      this.board.usartRx[n].push(item);
      this.board.rxAll.push({ port: n, byte: bytes[i], cycles: this.cycles });
      u.rxTotal++;
      u.sr |= 0x20;
      accepted++;
    }
    if (accepted && this.usartIrqPending(n)) this.pendingUsart[n] = true;
    return accepted;
  };

  STM32F103.prototype.usartIrqPending = function (n) {
    var u = this.usarts[n];
    if (!u || !this.usartClockOn(n) || !(u.cr1 & 0x2000)) return false;
    if ((u.sr & 0x20) && (u.cr1 & 0x20)) return true;       /* RXNE + RXNEIE */
    if ((u.sr & 0x0E) && (u.cr3 & 0x01)) return true;       /* FE/NE/ORE + EIE */
    if ((u.sr & 0x01) && (u.cr1 & 0x100)) return true;      /* PE + PEIE */
    return false;
  };

  /* 给界面/测试用的串口快照：三个口的时钟、波特率、引脚与收发字节数 */
  STM32F103.prototype.usartInfo = function (n) {
    var info = USART_INFO[n];
    var u = this.usarts[n];
    var txOn = this.usartTxEnabled(n);
    var rxOn = this.usartRxEnabled(n);
    return {
      port: n,
      name: info.name,
      clock: this.usartClockOn(n),
      enabled: txOn || rxOn,
      txEnabled: txOn,
      rxEnabled: rxOn,
      baud: this.usartBaud(n),
      tx: ['P' + info.tx[0] + info.tx[1], 'P' + info.rx[0] + info.rx[1]],
      pins: { tx: info.tx, rx: info.rx },
      txCount: this.usartTxCount(n),
      rxCount: this.usartRxCount(n),
      rxPending: u.rxQueue.length,
      rxFrames: u.rxFrames.length,
      overrun: u.overrun,
      frameErrors: u.frameErrors,
      parityErrors: u.parityErrors,
      fe: (u.sr & 0x02) !== 0,
      pe: (u.sr & 0x01) !== 0,
      bytes: this.board.usartTx[n].slice(-8)
    };
  };

  /* ---------- I2C1 主机 + 板载 AT24C02 ----------
     语义对齐 RM0008：CR1 的 PE/START/STOP/ACK，SR1 的 SB/ADDR/BTF/RxNE/TxE/AF，
     SR2 的 MSL/BUSY/TRA；读写 SR1→SR2 清 ADDR，读/写 DR 清 RxNE/TxE。
     虚拟板上固定挂一颗 AT24C02（7 位地址 0x50，256 字节），支持：
       · 写：START → 0xA0 → 字地址 → 数据（可连写，地址自动 +1）→ STOP
       · 读：START → 0xA0 → 字地址 → 重复 START → 0xA1 → 读 1..N 字节 → STOP
     写入后 1 ms 写周期内再寻址会收到 NACK（AF=1），与真 EEPROM 的忙状态一致。
     未建模：从机模式、10 位地址、SMBus、DMA、中断与逐位 SCL/SDA 电平。 */

  STM32F103.prototype.i2cClockOn = function () {
    return (this.rcc.apb1enr & (1 << 21)) !== 0;
  };

  STM32F103.prototype.i2cFault = function (msg) {
    if (this.board.faults.indexOf(msg) < 0) this.board.faults.push(msg);
  };

  /* AFIO_MAPR bit1 = I2C1_REMAP：0 → PB6/PB7，1 → PB8/PB9 */
  STM32F103.prototype.i2cPins = function () {
    return (this.afio.mapr & 2)
      ? { scl: ['B', 8], sda: ['B', 9], remap: true }
      : { scl: ['B', 6], sda: ['B', 7], remap: false };
  };

  STM32F103.prototype.i2cSpeedHz = function () {
    var i = this.i2c;
    var ccr = i.ccr & 0x0FFF;
    if (!ccr) return 0;
    var pclk = this.pclk1();
    if (i.ccr & 0x8000) {
      var duty = (i.ccr >>> 14) & 1;
      return pclk / (ccr * (duty ? 25 : 3));
    }
    return pclk / (2 * ccr);
  };

  STM32F103.prototype.i2cUpdateSr2 = function () {
    var i = this.i2c;
    var v = 0;
    if (i.active) v |= 0x0001;                       /* MSL */
    if (i.active) v |= 0x0002;                       /* BUSY */
    if (i.mode === 'addr' || i.mode === 'tx') v |= 0x0004;  /* TRA */
    i.sr2 = v;
  };

  STM32F103.prototype.i2cLog = function (entry) {
    var i = this.i2c;
    i.events++;
    i.lastOp = entry;
    i.log.push(entry);
    if (i.log.length > 24) i.log.shift();
  };

  STM32F103.prototype.i2cStart = function () {
    var i = this.i2c;
    i.active = true;
    i.mode = 'addr';
    i.slave = null;
    i.addrPending = false;
    i.sr1AddrSeen = false;
    i.sr1 &= ~(0x0002 | 0x0004 | 0x0040 | 0x0080 | 0x0400);   /* 清 ADDR/BTF/RxNE/TxE/AF */
    i.sr1 |= 0x0001;                                 /* SB：起始条件已发出 */
    this.i2cUpdateSr2();
  };

  STM32F103.prototype.i2cStop = function () {
    var i = this.i2c;
    i.active = false;
    i.mode = 'idle';
    i.addrPending = false;
    i.sr1AddrSeen = false;
    i.sr1 &= ~(0x0001 | 0x0002);                     /* 清 SB/ADDR，保留 RXNE 供读走末字节 */
    this.i2cUpdateSr2();
  };

  STM32F103.prototype.i2cNack = function () {
    var i = this.i2c;
    i.sr1 &= ~0x0001;                                /* 清 SB */
    i.sr1 |= 0x0400;                                 /* AF：无应答 */
    i.mode = 'err';
    i.nacks++;
    this.i2cUpdateSr2();
  };

  STM32F103.prototype.i2cWriteDr = function (value) {
    var i = this.i2c;
    var byte = value & 0xFF;
    if (i.mode === 'addr') {
      var addr7 = byte >>> 1;
      var rw = byte & 1;
      var busyUntil = this.cycles < i.writeUntil;
      var isRtc = addr7 === I2C_RTC_ADDR;
      var isEe = addr7 === I2C_EEPROM_ADDR && !busyUntil;
      if (!isRtc && !isEe) {
        this.i2cNack();
        this.i2cLog({ kind: rw ? 'nack-r' : 'nack-w', addr: addr7, value: byte, cycles: this.cycles });
        return;
      }
      i.slave = isRtc ? 'rtc' : 'eeprom';
      i.sr1 &= ~0x0001;
      i.sr1 |= 0x0002;                               /* ADDR：地址已发完并收到 ACK */
      i.addrPending = true;
      i.sr1AddrSeen = false;
      if (rw) {
        var atRead = i.wordAddr & 0xFF;
        i.mode = 'rx';
        if (isRtc) {
          i.dr = this.rtcReadReg(atRead);
          this.rtc.reads++;
        } else {
          i.dr = this.eepromData[atRead];
        }
        i.wordAddr = (atRead + 1) & 0xFF;
        i.sr1 |= 0x0040;                             /* RxNE：首字节已到 */
        i.reads++;
        this.i2cLog({ kind: 'read', addr: atRead, value: i.dr, cycles: this.cycles });
      } else {
        i.mode = 'tx';
        i.txNext = 'word';
        i.sr1 |= 0x0080;                             /* TxE：可以写第一个数据字节 */
        i.sr1 &= ~0x0004;
      }
      this.i2cUpdateSr2();
      return;
    }
    if (i.mode === 'tx') {
      if (i.txNext === 'word') {
        i.wordAddr = byte;
        i.txNext = 'data';
        i.sr1 |= 0x0080 | 0x0004;
        this.i2cLog({ kind: 'word', addr: byte, value: null, cycles: this.cycles });
      } else {
        var at = i.wordAddr & 0xFF;
        if (i.slave === 'rtc') {
          this.rtcWriteReg(at, byte);
          this.rtc.writes++;
        } else {
          this.eepromData[at] = byte;
          i.writeUntil = this.cycles + Math.round(this.hclk() * 0.001);  /* 教学用 1 ms 写周期 */
        }
        i.wordAddr = (at + 1) & 0xFF;
        i.writes++;
        i.sr1 |= 0x0080 | 0x0004;                    /* TxE + BTF：字节已被从机接收 */
        this.i2cLog({ kind: 'write', addr: at, value: byte, cycles: this.cycles });
      }
      this.i2cUpdateSr2();
    }
  };

  STM32F103.prototype.readI2c = function (off) {
    if (!this.i2cClockOn()) return 0;
    var i = this.i2c;
    switch (off) {
      case 0x00: return i.cr1 >>> 0;
      case 0x04: return i.cr2 >>> 0;
      case 0x08: return i.oar1 >>> 0;
      case 0x0C: return i.oar2 >>> 0;
      case 0x10: {
        var data = i.dr & 0xFF;
        if (i.sr1 & 0x0040) {
          i.sr1 &= ~(0x0040 | 0x0004);               /* 读 DR 清 RxNE 与 BTF */
          /* ACK=1 且还在主机接收态：硬件继续把下一字节搬进 DR */
          if ((i.cr1 & 0x0400) && i.active && i.mode === 'rx') {
            var at = i.wordAddr & 0xFF;
            if (i.slave === 'rtc') {
              i.dr = this.rtcReadReg(at);
              this.rtc.reads++;
            } else {
              i.dr = this.eepromData[at];
            }
            i.wordAddr = (at + 1) & 0xFF;
            i.sr1 |= 0x0040;
            i.reads++;
            this.i2cLog({ kind: 'read', addr: at, value: i.dr, cycles: this.cycles });
          }
        }
        return data >>> 0;
      }
      case 0x14:
        i.sr1AddrSeen = (i.sr1 & 0x0002) !== 0;
        return i.sr1 >>> 0;
      case 0x18:
        if (i.sr1AddrSeen) {
          i.sr1 &= ~0x0002;                          /* 读 SR1 再读 SR2 清 ADDR */
          i.sr1AddrSeen = false;
          i.addrPending = false;
        }
        this.i2cUpdateSr2();
        return i.sr2 >>> 0;
      case 0x1C: return i.ccr >>> 0;
      case 0x20: return i.trise >>> 0;
      case 0x24: return i.fltr >>> 0;
      default: return 0;
    }
  };

  STM32F103.prototype.writeI2c = function (off, value) {
    if (!this.i2cClockOn()) return;
    var i = this.i2c;
    value = value >>> 0;
    switch (off) {
      case 0x00: {
        var pe = (value & 1) !== 0;
        var start = (value & 0x0100) !== 0;
        var stop = (value & 0x0200) !== 0;
        if (value & 0x8000) {                        /* SWRST：清总线状态机 */
          i.active = false;
          i.mode = 'idle';
          i.sr1 = 0;
          i.sr2 = 0;
          i.addrPending = false;
        }
        i.cr1 = value & 0x7FFF & ~0x0300;            /* START/STOP 由硬件自清，不常驻 */
        if (value & 0x0800) this.i2cFault('I2C POS 应答位未建模（只做单字节轮询）');
        if (!pe) {
          i.active = false;
          i.mode = 'idle';
          i.sr1 = 0;
          this.i2cUpdateSr2();
          return;
        }
        if (start) this.i2cStart();
        if (stop) this.i2cStop();
        return;
      }
      case 0x04:
        i.cr2 = value & 0x0000FFFF;
        if (value & 0x00000800) this.i2cFault('I2C DMA 未建模（请用轮询收写 DR）');
        if (value & 0x00000700) this.i2cFault('I2C 中断未建模（请用轮询 SR1/SR2）');
        return;
      case 0x08: i.oar1 = value & 0xFFFF; return;
      case 0x0C: i.oar2 = value & 0xFFFF; return;
      case 0x10: this.i2cWriteDr(value); return;
      case 0x1C: i.ccr = value & 0xFFFF; return;
      case 0x20: i.trise = value & 0x3F; return;
      case 0x24: i.fltr = value & 0x0FFF; return;
      default: return;
    }
  };

  /* 板级直接读写 EEPROM 存储单元（界面编辑/清空用，不走总线时序） */
  STM32F103.prototype.i2cEepromRead = function (addr) {
    addr = addr & 0xFF;
    return this.eepromData[addr];
  };

  STM32F103.prototype.i2cEepromWrite = function (addr, value) {
    addr = addr & 0xFF;
    value = value & 0xFF;
    this.eepromData[addr] = value;
    this.i2cLog({ kind: 'manual', addr: addr, value: value, cycles: this.cycles });
    return value;
  };

  STM32F103.prototype.i2cEepromClear = function () {
    for (var k = 0; k < 256; k++) this.eepromData[k] = 0xFF;
    this.i2cLog({ kind: 'clear', addr: 0, value: null, cycles: this.cycles });
  };

  /* ---------- 板载 I2C RTC（地址 0x68，DS1307 兼容寄存器布局，纽扣电池供电） ---------- */

  STM32F103.prototype.rtcNowSec = function () {
    var r = this.rtc;
    if (!r) return 0;
    if (r.halted) return r.baseSec;
    var hz = this.hclk();
    if (!(hz > 0)) return r.baseSec;
    var d = this.cycles - r.baseCycles;
    return d > 0 ? r.baseSec + Math.floor(d / hz) : r.baseSec;
  };

  /* 直接校时（板级界面/测试用）；走总线时写寄存器 0x00~0x06 效果相同 */
  STM32F103.prototype.rtcSetTime = function (y, mo, d, h, mi, s) {
    var r = this.rtc;
    if (!r) return;
    r.baseSec = rtcToSec(y, mo, d, h, mi, s);
    r.baseCycles = this.cycles;
    r.halted = false;
    r.weekday = rtcParts(r.baseSec).weekday;
  };

  STM32F103.prototype.rtcReadReg = function (reg) {
    var r = this.rtc;
    var p = rtcParts(this.rtcNowSec());
    switch (reg & 0xFF) {
      case 0x00: return rtcToBcd(p.seconds) | (r.halted ? 0x80 : 0);
      case 0x01: return rtcToBcd(p.minutes);
      case 0x02: return rtcToBcd(p.hours);
      case 0x03: return r.weekday & 0x07;
      case 0x04: return rtcToBcd(p.date);
      case 0x05: return rtcToBcd(p.month);
      case 0x06: return rtcToBcd(p.year % 100);
      case 0x07: return r.control & 0xFF;
      default: return 0;
    }
  };

  STM32F103.prototype.rtcWriteReg = function (reg, value) {
    var r = this.rtc;
    var v = value & 0xFF;
    var p = rtcParts(this.rtcNowSec());
    switch (reg & 0xFF) {
      case 0x00:
        r.halted = (v & 0x80) !== 0;                 /* bit7 CH：1 = 停振 */
        p.seconds = Math.min(59, rtcFromBcd(v & 0x7F));
        break;
      case 0x01:
        p.minutes = Math.min(59, rtcFromBcd(v & 0x7F));
        break;
      case 0x02:
        p.hours = Math.min(23, rtcFromBcd(v & 0x3F));   /* 只建模 24 小时制 */
        break;
      case 0x03:
        r.weekday = (v & 0x07) || 7;
        return;
      case 0x04: {
        var dd = rtcFromBcd(v & 0x3F);
        p.date = Math.max(1, Math.min(dd || 1, rtcDaysInMonth(p.year, p.month)));
        break;
      }
      case 0x05: {
        var mo = rtcFromBcd(v & 0x1F);
        p.month = Math.max(1, Math.min(mo || 1, 12));
        p.date = Math.min(p.date, rtcDaysInMonth(p.year, p.month));
        break;
      }
      case 0x06:
        p.year = 2000 + (rtcFromBcd(v) % 100);
        p.date = Math.min(p.date, rtcDaysInMonth(p.year, p.month));
        break;
      case 0x07:
        r.control = v;
        return;
      default:
        return;
    }
    r.baseSec = rtcToSec(p.year, p.month, p.date, p.hours, p.minutes, p.seconds);
    r.baseCycles = this.cycles;
  };

  STM32F103.prototype.rtcInfo = function () {
    var r = this.rtc;
    var p = rtcParts(this.rtcNowSec());
    function p2(n) { return n < 10 ? '0' + n : String(n); }
    var regs = [];
    for (var k = 0; k < 8; k++) regs.push(this.rtcReadReg(k));
    return {
      running: !r.halted,
      year: p.year, month: p.month, date: p.date, weekday: r.weekday,
      hours: p.hours, minutes: p.minutes, seconds: p.seconds,
      dateText: String(p.year) + '-' + p2(p.month) + '-' + p2(p.date),
      timeText: p2(p.hours) + ':' + p2(p.minutes) + ':' + p2(p.seconds),
      text: String(p.year) + '-' + p2(p.month) + '-' + p2(p.date) + ' ' + p2(p.hours) + ':' + p2(p.minutes) + ':' + p2(p.seconds),
      registers: regs,
      control: r.control,
      reads: r.reads,
      writes: r.writes
    };
  };

  /* 给界面用的只读快照 */
  STM32F103.prototype.i2cInfo = function () {
    var i = this.i2c;
    var pins = this.i2cPins();
    return {
      clock: this.i2cClockOn(),
      enabled: this.i2cClockOn() && (i.cr1 & 1) !== 0,
      pins: pins,
      scl: 'P' + pins.scl[0] + pins.scl[1],
      sda: 'P' + pins.sda[0] + pins.sda[1],
      remap: pins.remap,
      speedHz: this.i2cSpeedHz(),
      standard: (i.ccr & 0x8000) === 0,
      mode: i.mode,
      busy: (i.sr2 & 0x0002) !== 0,
      msl: (i.sr2 & 0x0001) !== 0,
      tra: (i.sr2 & 0x0004) !== 0,
      sr1: i.sr1,
      sr2: i.sr2,
      wordAddr: i.wordAddr,
      writeBusy: this.cycles < i.writeUntil,
      address: I2C_EEPROM_ADDR,
      rtcAddress: I2C_RTC_ADDR,
      slave: i.slave,
      writes: i.writes,
      reads: i.reads,
      nacks: i.nacks,
      events: i.events,
      lastOp: i.lastOp,
      log: i.log.slice(-8)
    };
  };

  /* ---------- SysTick ---------- */

  STM32F103.prototype.readSystick = function (off) {
    switch (off) {
      case 0x00: {
        var v = this.systick.ctrl & 7;
        if (this.systick.countflag) v |= 0x00010000;
        this.systick.countflag = false;
        return v >>> 0;
      }
      case 0x04: return this.systick.load & 0xFFFFFF;
      case 0x08: return this.systick.val & 0xFFFFFF;
      case 0x0C: return 0x1D99CB;
      default: return 0;
    }
  };

  STM32F103.prototype.writeSystick = function (off, value) {
    switch (off) {
      case 0x00:
        this.systick.ctrl = value & 7;
        if ((value & 1) && this.systick.val === 0) this.systick.val = this.systick.load;
        return;
      case 0x04:
        this.systick.load = value & 0xFFFFFF;
        return;
      case 0x08:
        this.systick.val = 0;
        this.systick.countflag = false;
        return;
      default:
        return;
    }
  };

  /* ---------- TIM2 / TIM3 / TIM4 / TIM5（通用定时器） ----------
   TIM2/TIM3/TIM4/TIM5 同在 APB1，寄存器布局一致，共用这一套通用定时器逻辑：
   PSC/ARR/CCR 影子寄存器、8 种输出比较模式、PWM1/PWM2、CCxIF/UIF、
   UIE/CCxIE 中断；向上/向下计数、中央对齐（CMS 1/2/3，周期 2×ARR）；
   输入捕获（CCxS=01/10，ICxPSC 分频、CCxP 极性、CCxOF 溢出）；
   TRC 捕获（CCxS=3，触发事件把 CNT 锁存到对应 CCRx）；
   从模式（按 RM0008 SMS 位域：100 复位 / 101 门控 / 110 触发 / 111 外部时钟 1）；
   编码器模式（SMS=001/010/011，TI1/TI2 边沿计数、另一路电平定方向、CCxP 极性，
   011 为 TI1/TI2 双沿计数）；
   外部时钟模式 2（SMCR.ECE bit14 使能，ETP 极性、ETPS 预分频）；TS 可选 ITR0..3 内部触发、
   TI1FP1/TI2FP2/ETR。
   ICxF/ETF 数字滤波：CKD[1:0] 分频出 fDTS，按 RM0008 表换算采样时钟源与 fCK_INT 周期
   采样窗口；滤波状态机仍按「连续 N 次同电平才更新」的逐采样口径判定。
   未建模：DMA、SPI2、I2C2——访问对应地址抛 ArmError，不静默返回 0。 */

  STM32F103.prototype.timPending = function (id) {
    if (id === 1) return this.pendingTim1 || this.pendingTim1CC || this.pendingTim1Brk;
    if (id === 2) return this.pendingTim2;
    if (id === 3) return this.pendingTim3;
    if (id === 4) return this.pendingTim4;
    return this.pendingTim5;
  };

  STM32F103.prototype.setTimPending = function (id, value) {
    if (id === 1) this.pendingTim1 = !!value;
    else if (id === 2) this.pendingTim2 = !!value;
    else if (id === 3) this.pendingTim3 = !!value;
    else if (id === 4) this.pendingTim4 = !!value;
    else this.pendingTim5 = !!value;
  };

  STM32F103.prototype.timOn = function (id) {
    if (id === 1) return (this.rcc.apb2enr & (1 << 11)) !== 0;   /* APB2ENR.TIM1EN */
    return (this.rcc.apb1enr & (1 << TIM_EN_BIT[id])) !== 0;
  };

  /* APB1/APB2 分频≠1 时定时器时钟翻倍 */
  STM32F103.prototype.timClock = function (id) {
    if (id === 1) {
      var ppre2 = PPRE[(this.rcc.cfgr >>> 11) & 7];
      return ppre2 === 1 ? this.pclk2() : this.pclk2() * 2;
    }
    var ppre1 = PPRE[(this.rcc.cfgr >>> 8) & 7];
    return ppre1 === 1 ? this.pclk1() : this.pclk1() * 2;
  };

  /* CR1.CKD[1:0] → fDTS 对 fCK_INT 的分频比：00=1，01=2，10=4（11 保留按 4 处理） */
  STM32F103.prototype.timDtsDiv = function (id) {
    var ckd = (this.timers[id].cr1 >>> 8) & 3;
    return [1, 2, 4, 4][ckd];
  };

  /* 滤波编码 → 采样时钟源名、采样数 N、单次采样占 fCK_INT 周期数、累计观测窗口（fCK_INT 周期）。
     clk 0=fCK_INT，1=fDTS，2=fDTS/2，3=fDTS/4；fDTS = fCK_INT / timDtsDiv。 */
  STM32F103.prototype.timFilterInfo = function (id, code) {
    var desc = TIM_FILTER_DESC[code] || TIM_FILTER_DESC[0];
    var dts = this.timDtsDiv(id);
    var perSample = desc.clk === 0 ? 1 : dts * [1, 2, 4][desc.clk - 1];
    return {
      code: code, clk: TIM_FILTER_CLK[desc.clk], clkCode: desc.clk,
      n: desc.n,
      perSampleCycles: desc.n ? perSample : 0,
      windowCycles: desc.n ? desc.n * perSample : 0
    };
  };

  STM32F103.prototype.timRunning = function (id) {
    var t = this.timers[id];
    if (!t || !this.timOn(id) || t.unsupported) return false;
    if (t.slaveMode === 6) return !!t.slaveRun;      /* 触发沿启动后才计数 */
    return (t.cr1 & 1) === 1;
  };

  STM32F103.prototype.timPeriodCounts = function (id) {
    var t = this.timers[id];
    var cms = (t.cr1 >>> 5) & 3;
    var span = cms ? Math.max(1, 2 * t.arrAct) : (t.arrAct + 1);
    return (t.pscAct + 1) * span;
  };

  STM32F103.prototype.timFreq = function (id) {
    if (!this.timRunning(id)) return 0;
    var counts = this.timPeriodCounts(id);
    return counts ? this.timClock(id) / counts : 0;
  };

  /* 一个完整周期折合多少 HCLK 周期（波形窗口用） */
  STM32F103.prototype.timPeriodCycles = function (id) {
    var hclk = this.hclk();
    var clk = this.timClock(id);
    if (!hclk || !clk) return 0;
    return this.timPeriodCounts(id) * hclk / clk;
  };

  /* 引脚高电平占比 0..1；不是 PWM 模式返回 -1 */
  STM32F103.prototype.timDuty = function (id, i) {
    var t = this.timers[id];
    if (!t || t.ccs[i] !== 0) return -1;
    var mode = t.ocm[i];
    if (mode !== 6 && mode !== 7) return -1;
    var center = ((t.cr1 >>> 5) & 3) !== 0;
    var total = center ? t.arrAct : t.arrAct + 1;
    if (!total) return -1;
    var ratio = Math.min(1, Math.max(0, t.ccrAct[i] / total));
    var high = mode === 6 ? ratio : 1 - ratio;
    return t.pol[i] ? 1 - high : high;
  };

  STM32F103.prototype.timSlot = function (id, i, comp) {
    if (id === 1) return 12 + (comp ? 4 : 0) + i;
    var base = { 2: 0, 3: 4, 4: 8, 5: 20 }[id] || 0;
    return base + i;
  };

  /* 面板与测试用的通道快照 */
  STM32F103.prototype.timChannel = function (id, i) {
    var t = this.timers[id];
    var w = this.board.pwm[this.timSlot(id, i, false)];
    var cw = id === 1 && i < 3 ? this.board.pwm[this.timSlot(1, i, true)] : null;
    return {
      timer: id,
      ch: i + 1,
      port: w.port,
      pin: w.pin,
      name: w.port + w.pin,
      enabled: t.cce[i] === 1,
      mode: t.ocm[i],
      capture: t.ccs[i] !== 0,
      trc: t.ccs[i] === 3,
      icf: t.icF[i],
      filter: this.timFilterInfo(id, t.icF[i]),
      captures: t.captureCount[i] || 0,
      pwm: this.timDuty(id, i) >= 0,
      duty: this.timDuty(id, i),
      level: w.level,
      driven: w.driven,
      ccr: t.ccrAct[i],
      arr: t.arrAct,
      comp: cw ? {
        port: cw.port, pin: cw.pin, level: cw.level, driven: cw.driven,
        enabled: !!(t.ccne && t.ccne[i])
      } : null
    };
  };

  STM32F103.prototype.timerInfo = function (id) {
    if (id === 1) return this.tim1Info();
    var t = this.timers[id];
    var chs = [];
    for (var i = 0; i < 4; i++) chs.push(this.timChannel(id, i));
    return {
      id: id,
      name: 'TIM' + id,
      clock: this.timOn(id),
      running: this.timRunning(id),
      supported: !t.unsupported,
      freq: this.timFreq(id),
      periodCycles: this.timPeriodCycles(id),
      updates: t.updates,
      psc: t.pscAct,
      arr: t.arrAct,
      cnt: t.cnt,
      dir: t.dir,
      centerAligned: (t.cr1 >>> 5) & 3,
      slaveMode: t.slaveMode,
      triggerSel: t.triggerSel,
      smcr: t.smcr & 0xFFFF,
      extClk2: t.extClk2,
      etf: t.etf,
      etps: t.etps,
      ckd: (t.cr1 >>> 8) & 3,
      dtsDiv: this.timDtsDiv(id),
      dtsClock: 'fCK_INT / ' + this.timDtsDiv(id),
      etfFilter: this.timFilterInfo(id, t.etf),
      channels: chs
    };
  };

  STM32F103.prototype.timFault = function (id, msg) {
    var full = 'TIM' + id + ' 尚未建模：' + msg;
    if (this.board.faults.indexOf(full) < 0) this.board.faults.push(full);
  };

  STM32F103.prototype.timField = function (id, i) {
    var t = this.timers[id];
    return { word: i < 2 ? t.ccmr1 : t.ccmr2, shift: (i & 1) * 8 };
  };

  /* CCMR / CCER 变化后刷新派生缓存，并检查是否落在未建模的模式上 */
  STM32F103.prototype.timRefresh = function (id) {
    var t = this.timers[id];
    var bad = [];
    for (var i = 0; i < 4; i++) {
      var f = this.timField(id, i);
      t.ccs[i] = (f.word >>> f.shift) & 3;
      t.ocm[i] = (f.word >>> (f.shift + 4)) & 7;
      t.ope[i] = ((f.word >>> (f.shift + 3)) & 1) === 1;
      t.icPsc[i] = (f.word >>> (f.shift + 2)) & 3;
      t.icF[i] = (f.word >>> (f.shift + 4)) & 0xF;
      t.pol[i] = (t.ccer >>> (i * 4 + 1)) & 1;
      t.cce[i] = (t.ccer >>> (i * 4)) & 1;
      if (id === 1) {
        t.ccne[i] = (t.ccer >>> (i * 4 + 2)) & 1;
        t.ccnp[i] = (t.ccer >>> (i * 4 + 3)) & 1;
      }
      if (id === 1) {
        if (t.ccs[i] !== 0) bad.push('CH' + (i + 1) + ' 输入捕获');
      }
    }
    t.slaveMode = t.smcr & 7;
    t.extClk2 = ((t.smcr >>> 14) & 1) === 1;   /* ECE：外部时钟模式 2（ETR）使能 */
    t.triggerSel = (t.smcr >>> 4) & 7;
    t.etf = (t.smcr >>> 8) & 0xF;
    t.etps = (t.smcr >>> 12) & 3;
    if (id === 1) {
      if (t.cr1 & 0x10) bad.push('向下计数');
      if ((t.cr1 >>> 5) & 3) bad.push('中央对齐');
      if (t.smcr & 7) bad.push('从模式');
    } else if (id >= 2 && id <= 5) {
      /* TIM2/3/4/5 通用定时器：编码器 1/2/3、复位/门控/触发/外部时钟 1、
         外部时钟 2（ETR）与 ITR0..3（含 ITR3=TIM5 主定时器）均已建模。 */
    }
    t.unsupported = bad.length > 0;
    if (bad.length) this.timFault(id, bad.join('、'));
  };

  STM32F103.prototype.readTim = function (id, off) {
    if (!this.timOn(id)) return 0;
    var t = this.timers[id];
    switch (off) {
      case 0x00: return t.cr1 >>> 0;
      case 0x04: return t.cr2 >>> 0;
      case 0x08: return t.smcr >>> 0;
      case 0x0C: return t.dier >>> 0;
      case 0x10: return t.sr >>> 0;
      case 0x14: return 0;                      /* EGR 只写 */
      case 0x18: return t.ccmr1 >>> 0;
      case 0x1C: return t.ccmr2 >>> 0;
      case 0x20: return t.ccer >>> 0;
      case 0x24: return t.cnt & 0xFFFF;
      case 0x28: return t.psc & 0xFFFF;
      case 0x2C: return t.arr & 0xFFFF;
      case 0x30: return id === 1 ? (t.rcr & 0xFF) : 0;   /* RCR：高级定时器才有 */
      case 0x34: case 0x38: case 0x3C: case 0x40:
        return t.ccr[(off - 0x34) / 4] & 0xFFFF;
      case 0x44: return id === 1 ? (t.bdtr & 0xFFFF) : 0;
      default: return 0;
    }
  };

  STM32F103.prototype.writeTim = function (id, off, value) {
    if (!this.timOn(id)) return;
    var t = this.timers[id];
    switch (off) {
      case 0x00: {
        var prevCen = (t.cr1 & 1) === 1;
        var prevCms = (t.cr1 >>> 5) & 3;
        t.cr1 = value & 0x03FF;
        if (id >= 2) {
          var cms = (t.cr1 >>> 5) & 3;
          if (cms) {
            if (!prevCms) t.dir = 0;
            t.cr1 &= ~0x10;                       /* 中央对齐时 DIR 由硬件翻转、只读 */
          } else {
            t.dir = (t.cr1 & 0x10) ? 1 : 0;
            if (t.dir && !prevCen && (t.cr1 & 1)) t.cnt = t.arrAct;
          }
          if (!(t.cr1 & 1)) t.slaveRun = false;
        }
        this.timRefresh(id);
        this.timDrive(id);
        return;
      }
      case 0x04: t.cr2 = value & 0xFFFF; return;
      case 0x08:
        t.smcr = value & 0xFFFF;
        t.slaveRun = false;
        t.gateLevel = 0;
        t.fpLevel = [null, null, null, null];
        t.etLevel = null;
        t.etrDivCnt = 0;
        t.fltLevel = [0, 0, 0, 0];
        t.fltCand = [null, null, null, null];
        t.fltCnt = [0, 0, 0, 0];
        t.etFltLevel = 0;
        t.etFltCand = null;
        t.etFltCnt = 0;
        this.timRefresh(id);
        return;
      case 0x0C: t.dier = value & 0x7FFF; return;
      case 0x10: t.sr = t.sr & (value & 0x1FFF); return;   /* 写 0 清除 */
      case 0x14: this.timEgr(id, value & 0x7F); return;
      case 0x18: case 0x1C:
        if (off === 0x18) t.ccmr1 = value & 0xFFFF; else t.ccmr2 = value & 0xFFFF;
        this.timRefresh(id);
        this.timDrive(id);
        return;
      case 0x20:
        t.ccer = value & (id === 1 ? 0xFFFF : 0x3333);
        this.timRefresh(id);
        this.timDrive(id);
        return;
      case 0x24:
        t.cnt = value & 0xFFFF;
        this.timDrive(id);
        return;
      case 0x28: t.psc = value & 0xFFFF; return;          /* 影子，下个更新生效 */
      case 0x2C:
        t.arr = value & 0xFFFF;
        if (!(t.cr1 & 0x80)) t.arrAct = t.arr;            /* ARPE=0 立即生效 */
        return;
      case 0x30:
        if (id === 1) t.rcr = value & 0xFF;
        return;
      case 0x34: case 0x38: case 0x3C: case 0x40: {
        var i = (off - 0x34) / 4;
        t.ccr[i] = value & 0xFFFF;
        if (!t.ope[i]) t.ccrAct[i] = t.ccr[i];             /* OCxPE=0 立即生效 */
        this.timDrive(id);
        return;
      }
      case 0x44:
        if (id === 1) {
          var prevBrk = this.tim1BreakActive();
          t.bdtr = value & 0xFFFF;
          /* 刹车有效时 MOE 强制为 0；LOCK/BKE/BKP/AOE/DTG 原样保存 */
          if (this.tim1BreakActive()) t.bdtr &= ~0x8000;
          this.tim1CheckBreak(prevBrk);
          this.timDrive(1);
        }
        return;
      default: return;
    }
  };

  STM32F103.prototype.timLoadShadows = function (id) {
    var t = this.timers[id];
    t.pscAct = t.psc;
    if (t.cr1 & 0x80) t.arrAct = t.arr;
    for (var i = 0; i < 4; i++) if (t.ope[i]) t.ccrAct[i] = t.ccr[i];
  };

  STM32F103.prototype.timEgr = function (id, value) {
    var t = this.timers[id];
    if (value & 1) {                                   /* UG：强制更新 */
      t.pscCnt = 0;
      t.rep = 0;
      this.timLoadShadows(id);
      if (id >= 2 && t.dir === 1 && !((t.cr1 >>> 5) & 3)) {
        t.cnt = t.arrAct;                              /* 向下计数：重装 ARR */
      } else {
        t.cnt = 0;
        if (id >= 2 && ((t.cr1 >>> 5) & 3)) {
          t.dir = 0;
          t.cr1 &= ~0x10;                              /* 中央对齐：方向复位为向上 */
        }
      }
      t.sr |= 1;
      if (t.dier & 1) {
        if (id === 1) this.pendingTim1 = true; else this.setTimPending(id, true);
      }
      /* 高级定时器：AOE=1 且刹车已释放时，更新事件自动置回 MOE */
      if (id === 1 && (t.bdtr & 0x4000) && !(t.bdtr & 0x8000) && !this.tim1BreakActive()) {
        t.bdtr |= 0x8000;
      }
    }
    for (var i = 0; i < 4; i++) {
      if (value & (2 << i)) {                          /* CCxG */
        t.sr |= 2 << i;
        if (t.dier & (2 << i)) {
          if (id === 1) this.pendingTim1CC = true; else this.setTimPending(id, true);
        }
      }
    }
    if (value & 0x40) {                                /* TG */
      t.sr |= 0x40;
      if (id !== 1 && (t.dier & 0x40)) this.setTimPending(id, true);
    }
    this.timDrive(id);
  };

  /* 计数溢出产生的更新事件 */
  STM32F103.prototype.timUpdate = function (id) {
    var t = this.timers[id];
    t.updates++;
    if (t.cr1 & 0x02) return;                          /* UDIS：屏蔽更新事件 */
    this.timLoadShadows(id);
    t.sr |= 1;
    if (id === 1) {
      if (t.dier & 1) this.pendingTim1 = true;
      if ((t.bdtr & 0x4000) && !(t.bdtr & 0x8000) && !this.tim1BreakActive()) {
        t.bdtr |= 0x8000;                              /* AOE 自动恢复输出 */
        this.tim1Drive();
      }
    } else if (t.dier & 1) {
      this.setTimPending(id, true);
    }
    this.timSlaveNotify(id);
  };

  /* 主定时器更新事件后，按 ITR 连线把触发沿送给从定时器（复位/门控/触发/外部时钟 1）。
     门控模式下从定时器的计数使能跟随主定时器运行电平（主从模式 MMS 未建模）。 */
  STM32F103.prototype.timSlaveNotify = function (masterId) {
    var master = this.timers[masterId];
    var active = !!master && (master.cr1 & 1) === 1 && !master.unsupported;
    for (var s = 2; s <= 5; s++) {
      if (s === masterId) continue;
      var map = TIM_ITR_MAP[s];
      if (!map) continue;
      var st = this.timers[s];
      if (!st || st.unsupported) continue;
      for (var it = 0; it < 4; it++) {
        if (map[it] === masterId && st.triggerSel === it) this.timTriggerEvent(s, true, active ? 1 : 0);
      }
    }
  };

  STM32F103.prototype.timActive = function (id, i) { return this.timers[id].pol[i] ? 0 : 1; };
  STM32F103.prototype.timInact = function (id, i) { return this.timers[id].pol[i] ? 1 : 0; };

  STM32F103.prototype.timPins = function (id) {
    var mapr = this.afio.mapr;
    if (id === 1) return this.tim1PinSet().main;
    if (id === 2) return TIM2_REMAP_PINS[(mapr >>> 8) & 3] || TIM2_REMAP_PINS[0];
    if (id === 3) return TIM3_REMAP_PINS[(mapr >>> 10) & 3] || TIM3_REMAP_PINS[0];
    if (id === 4) return TIM4_PINS;
    return TIM5_PINS;
  };

  STM32F103.prototype.tim1PinSet = function () {
    var r = this.afio && this.afio.mapr ? ((this.afio.mapr >>> 14) & 3) : 0;
    return TIM1_REMAP_PINS[r] || TIM1_REMAP_PINS[0];
  };

  /* 把通道电平落到引脚；只有 CCxE=1 且引脚配成复用推挽才真正驱动 */
  STM32F103.prototype.timOutput = function (id, i, level) {
    var t = this.timers[id];
    var p = this.timPins(id)[i];
    var wi = this.timSlot(id, i, false);
    var w = this.board.pwm[wi];
    w.timer = id;
    w.port = p[0];
    w.pin = p[1];
    var bit = 1 << p[1];
    var on = t.cce[i] === 1 && this.gpioClockOn(p[0]) && this.isAfOutput(p[0], p[1]);
    if (!on) {
      if (w.driven) {
        var shared = false;
        for (var k = 0; k < this.board.pwm.length; k++) {
          if (k === wi) continue;
          var o = this.board.pwm[k];
          if (o.driven && o.port === p[0] && o.pin === p[1]) { shared = true; break; }
        }
        if (!shared) {
          this.afMask[p[0]] &= ~bit;
          this.afLevel[p[0]] &= ~bit;
        }
        this.updateLed();
        this.extiSample();
      }
      w.driven = false;
      return;
    }
    w.driven = true;
    this.afMask[p[0]] |= bit;
    if (level) this.afLevel[p[0]] |= bit; else this.afLevel[p[0]] &= ~bit;
    if (w.level !== level) {
      w.level = level;
      w.edges.push({ t: this.tickTime === null ? this.cycles : this.tickTime, v: level });
      if (w.edges.length > 512) {
        w.base = w.edges[0].v;
        w.edges.shift();
      }
    }
    this.updateLed();
    this.extiSample();
  };

  /* 寄存器写入后重算连续型输出模式（强制电平、PWM）的电平 */
  STM32F103.prototype.timDrive = function (id) {
    if (id === 1) { this.tim1Drive(); return; }
    var t = this.timers[id];
    for (var i = 0; i < 4; i++) {
      if (t.ccs[i] !== 0) continue;
      var mode = t.ocm[i];
      var level = t.level[i];
      if (mode === 4) level = this.timInact(id, i);
      else if (mode === 5) level = this.timActive(id, i);
      else if (mode === 6) level = t.cnt < t.ccrAct[i] ? this.timActive(id, i) : this.timInact(id, i);
      else if (mode === 7) level = t.cnt < t.ccrAct[i] ? this.timInact(id, i) : this.timActive(id, i);
      t.level[i] = level;
      this.timOutput(id, i, level);
    }
  };

  /* ---------- TIM1 高级定时器：互补输出 / 死区 / 刹车 ---------- */
  STM32F103.prototype.tim1BreakActive = function () {
    var t = this.tim1;
    if (!(t.bdtr & 0x1000)) return false;          /* BKE=0 刹车关闭 */
    var activeHigh = !!(t.bdtr & 0x2000);           /* BKP：0 低有效，1 高有效 */
    return activeHigh ? !!t.bkinLevel : !t.bkinLevel;
  };

  /* DTG[7:0] 换算成死区节拍数（以定时器时钟计）；tDTS 已含 CKD 分频 */
  STM32F103.prototype.tim1DeadTicks = function () {
    var t = this.tim1;
    var dtg = t.bdtr & 0xFF;
    var ckd = [1, 2, 4, 4][(t.cr1 >>> 8) & 3] || 1;
    var base;
    if ((dtg & 0x80) === 0) base = dtg;                 /* DTG[7:5]=0xx：0~127 */
    else if ((dtg & 0xC0) === 0x80) base = (64 + (dtg & 0x3F)) * 2;
    else if ((dtg & 0xE0) === 0xC0) base = (32 + (dtg & 0x1F)) * 8;
    else base = (32 + (dtg & 0x1F)) * 16;
    return base * ckd;
  };

  /* 互补通道物理电平：CCxNP=0 与主输出反相，CCxNP=1 与主输出同相 */
  STM32F103.prototype.tim1CompLevel = function (i, refActive) {
    var t = this.tim1;
    if (t.ccnp[i]) return refActive ? 1 : 0;
    return refActive ? 0 : 1;
  };

  STM32F103.prototype.tim1PushPin = function (i, comp) {
    var t = this.tim1;
    var pins = this.tim1PinSet();
    var p = comp ? pins.comp[i] : pins.main[i];
    var wi = this.timSlot(1, i, comp);
    var w = this.board.pwm[wi];
    var bit, on, level, oldPort = w.port, oldPin = w.pin;
    var moe = !!(t.bdtr & 0x8000) && !this.tim1BreakActive();
    var enabled = moe && (comp ? t.ccne[i] === 1 : t.cce[i] === 1);
    if (!p) enabled = false;
    /* 先处理旧引脚（可能因重映射换脚） */
    if (w.driven && (!p || oldPort !== p[0] || oldPin !== p[1] || !enabled)) {
      var oldBit = 1 << oldPin;
      var shared = false;
      for (var k = 0; k < this.board.pwm.length; k++) {
        if (k === wi) continue;
        var o = this.board.pwm[k];
        if (o.driven && o.port === oldPort && o.pin === oldPin) { shared = true; break; }
      }
      if (!shared && oldPort && oldPort !== '-') {
        this.afMask[oldPort] &= ~oldBit;
        this.afLevel[oldPort] &= ~oldBit;
      }
      w.driven = false;
      this.updateLed();
      this.extiSample();
    }
    if (p) { w.port = p[0]; w.pin = p[1]; } else { w.port = '-'; w.pin = 0; }
    w.timer = 1;
    w.ch = i + 1;
    w.comp = !!comp;
    if (!enabled) { w.driven = false; return; }
    bit = 1 << p[1];
    on = this.gpioClockOn(p[0]) && this.isAfOutput(p[0], p[1]);
    if (!on) { w.driven = false; return; }
    level = comp ? t.compLevel[i] : t.level[i];
    w.driven = true;
    this.afMask[p[0]] |= bit;
    if (level) this.afLevel[p[0]] |= bit; else this.afLevel[p[0]] &= ~bit;
    if (w.level !== level) {
      w.level = level;
      w.edges.push({ t: this.tickTime === null ? this.cycles : this.tickTime, v: level });
      if (w.edges.length > 512) { w.base = w.edges[0].v; w.edges.shift(); }
    }
    this.updateLed();
    this.extiSample();
  };

  STM32F103.prototype.tim1RefState = function (i) {
    var t = this.tim1;
    var mode = t.ocm[i];
    if (mode === 4) return false;
    if (mode === 5) return true;
    if (mode === 6) return t.cnt < t.ccrAct[i];
    if (mode === 7) return t.cnt >= t.ccrAct[i];
    return t.ref[i];
  };

  /* 寄存器写入/初始化时直接算出各通道当前电平（不经过死区延迟） */
  STM32F103.prototype.tim1Drive = function () {
    var t = this.tim1;
    var moe = !!(t.bdtr & 0x8000) && !this.tim1BreakActive();
    for (var i = 0; i < 4; i++) {
      t.pendingMain[i] = -1;
      t.pendingComp[i] = -1;
      if (t.ccs[i] !== 0) { t.ref[i] = false; continue; }
      t.ref[i] = this.tim1RefState(i);
      if (!moe) {
        t.level[i] = this.timInact(1, i);
        t.compLevel[i] = this.tim1CompLevel(i, true);
      } else {
        t.level[i] = t.ref[i] ? this.timActive(1, i) : this.timInact(1, i);
        t.compLevel[i] = this.tim1CompLevel(i, t.ref[i]);
      }
      this.tim1PushPin(i, false);
      this.tim1PushPin(i, true);
    }
  };

  STM32F103.prototype.tim1ForceOff = function () {
    var t = this.tim1;
    for (var i = 0; i < 4; i++) {
      t.pendingMain[i] = -1;
      t.pendingComp[i] = -1;
      t.level[i] = this.timInact(1, i);
      t.compLevel[i] = this.tim1CompLevel(i, true);
      this.tim1PushPin(i, false);
      this.tim1PushPin(i, true);
    }
  };

  STM32F103.prototype.tim1CheckBreak = function (prevActive) {
    var t = this.tim1;
    var active = this.tim1BreakActive();
    if (!active) return;
    t.bdtr &= ~0x8000;                              /* 刹车强制清 MOE */
    if (!prevActive) {
      t.sr |= 0x80;                                  /* BIF */
      if (t.dier & 0x80) this.pendingTim1Brk = true;
    }
    this.tim1ForceOff();
  };

  /* 板级刹车输入：BKIN 引脚电平变化。on=true 表示输入有效电平（低有效时拉低） */
  STM32F103.prototype.setTim1Break = function (on) {
    var t = this.tim1;
    var prev = this.tim1BreakActive();
    var bkp = (t.bdtr >>> 13) & 1;
    t.bkinLevel = (on === true) === (bkp === 1) ? 1 : 0;
    this.tim1CheckBreak(prev);
    this.tim1Drive();
  };

  STM32F103.prototype.tim1PinState = function () {
    var t = this.tim1;
    if (!t.bdtr || !(t.bdtr & 0x1000)) return null;
    var bkp = (t.bdtr >>> 13) & 1;
    return bkp ? !!t.bkinLevel : !t.bkinLevel;
  };

  STM32F103.prototype.tim1ProcessDeadlines = function () {
    var t = this.tim1;
    var moe = !!(t.bdtr & 0x8000) && !this.tim1BreakActive();
    if (!moe) return;
    var now = t.timTicks;
    for (var i = 0; i < 4; i++) {
      if (t.pendingMain[i] >= 0 && now >= t.pendingMain[i]) {
        t.pendingMain[i] = -1;
        t.level[i] = this.timActive(1, i);
        this.tim1PushPin(i, false);
      }
      if (t.pendingComp[i] >= 0 && now >= t.pendingComp[i]) {
        t.pendingComp[i] = -1;
        t.compLevel[i] = this.tim1CompLevel(i, false);
        this.tim1PushPin(i, true);
      }
    }
  };

  /* 参考波形翻转时的互补切换：一侧立即关断，另一侧延迟死区后导通 */
  STM32F103.prototype.tim1Transition = function (i, want) {
    var t = this.tim1;
    var moe = !!(t.bdtr & 0x8000) && !this.tim1BreakActive();
    if (!moe) return;
    var dt = this.tim1DeadTicks();
    if (want) {
      t.compLevel[i] = this.tim1CompLevel(i, true);
      t.pendingComp[i] = -1;
      if (dt <= 0) {
        t.level[i] = this.timActive(1, i);
        t.pendingMain[i] = -1;
      } else {
        t.level[i] = this.timInact(1, i);
        t.pendingMain[i] = t.timTicks + dt;
      }
    } else {
      t.level[i] = this.timInact(1, i);
      t.pendingMain[i] = -1;
      if (dt <= 0) {
        t.compLevel[i] = this.tim1CompLevel(i, false);
        t.pendingComp[i] = -1;
      } else {
        t.compLevel[i] = this.tim1CompLevel(i, true);
        t.pendingComp[i] = t.timTicks + dt;
      }
    }
    this.tim1PushPin(i, false);
    this.tim1PushPin(i, true);
  };

  STM32F103.prototype.tim1Step = function () {
    var t = this.tim1;
    t.timTicks++;
    if (t.pscCnt < t.pscAct) {
      t.pscCnt++;
      this.tim1ProcessDeadlines();
      return;
    }
    t.pscCnt = 0;
    t.cnt++;
    if (t.cnt > t.arrAct) {
      t.cnt = 0;
      t.rep = (t.rep || 0) + 1;
      if (t.rep > (t.rcr & 0xFF)) {
        t.rep = 0;
        this.timUpdate(1);
      }
    }
    var cnt = t.cnt;
    for (var i = 0; i < 4; i++) {
      if (t.ccs[i] !== 0) continue;
      var mode = t.ocm[i];
      var ccr = t.ccrAct[i];
      var match = cnt === ccr;
      if (match) {
        t.sr |= 2 << i;
        if (t.dier & (2 << i)) this.pendingTim1CC = true;
      }
      var want = t.ref[i];
      if (mode === 6) want = cnt < ccr;
      else if (mode === 7) want = cnt >= ccr;
      else if (mode === 4) want = false;
      else if (mode === 5) want = true;
      else if (match && mode === 1) want = true;
      else if (match && mode === 2) want = false;
      else if (match && mode === 3) want = !want;
      if (want !== t.ref[i]) {
        t.ref[i] = want;
        this.tim1Transition(i, want);
      }
    }
    this.tim1ProcessDeadlines();
  };

  STM32F103.prototype.tim1Info = function () {
    var t = this.tim1;
    var pins = this.tim1PinSet();
    var remap = this.afio && this.afio.mapr ? ((this.afio.mapr >>> 14) & 3) : 0;
    var chs = [];
    for (var i = 0; i < 4; i++) chs.push(this.timChannel(1, i));
    var clk = this.timClock(1);
    var deadTicks = this.tim1DeadTicks();
    return {
      id: 1,
      name: 'TIM1',
      clock: this.timOn(1),
      running: this.timRunning(1),
      supported: !t.unsupported,
      freq: this.timFreq(1),
      periodCycles: this.timPeriodCycles(1),
      updates: t.updates,
      psc: t.pscAct,
      arr: t.arrAct,
      cnt: t.cnt,
      channels: chs,
      rcr: t.rcr & 0xFF,
      bdtr: t.bdtr & 0xFFFF,
      moe: !!(t.bdtr & 0x8000),
      aoe: !!(t.bdtr & 0x4000),
      bke: !!(t.bdtr & 0x1000),
      bkp: !!(t.bdtr & 0x2000),
      deadRaw: t.bdtr & 0xFF,
      deadTicks: deadTicks,
      deadUs: clk > 0 ? deadTicks / clk * 1e6 : 0,
      breakActive: this.tim1BreakActive(),
      bkinLevel: t.bkinLevel,
      remap: remap,
      pins: {
        main: pins.main.map(function (p) { return p[0] + p[1]; }),
        comp: pins.comp.map(function (p) { return p ? p[0] + p[1] : '—'; }),
        bkin: pins.bkin[0] + pins.bkin[1]
      },
      sr: t.sr & 0xFFFF,
      dier: t.dier & 0x7FFF
    };
  };

  /* 输入捕获与从模式触发都在同一条「引脚边沿」入口汇合：
     ch=0..3 对应 TI1..TI4，ch=-1 代表 ETR（外部触发）。
   同时做三件事：输入通道按极性/ICxPSC 捕获 CNT；触发选择 TS=4/5/6/7
   命中时驱动从模式（复位/门控/触发启动/外部时钟 1）。 */
  STM32F103.prototype.timTriggerEvent = function (id, rising, level) {
    var t = this.timers[id];
    if (!t || !this.timOn(id) || t.unsupported) return;
    if (t.slaveMode === 4) {                 /* 复位模式：清零 CNT/PSC 并发更新 */
      t.cnt = 0;
      t.pscCnt = 0;
      if ((t.cr1 >>> 5) & 3) { t.dir = 0; t.cr1 &= ~0x10; }
      this.timUpdate(id);
    } else if (t.slaveMode === 5) {         /* 门控模式：触发电平决定计数使能 */
      if (level !== undefined) t.gateLevel = level ? 1 : 0;
    } else if (t.slaveMode === 6) {          /* 触发模式：触发沿启动计数 */
      t.slaveRun = true;
    } else if (t.slaveMode === 7 && (t.cr1 & 1)) {   /* 外部时钟 1：每个触发沿走一拍 */
      t.slaveRun = true;
      this.stepTim(id, true);
    }
    /* TRC 捕获（CCxS=3）：触发事件把当前 CNT 锁进对应 CCRx */
    for (var i = 0; i < 4; i++) {
      if (t.ccs[i] === 3) this.timTrcCapture(id, i);
    }
  };

  /* TRC 捕获：通道配成 CCxS=3 时，触发事件把 CNT 锁进 CCRx；
     上次捕获未读走置 CCxOF，CCxIE=1 时置通道中断挂起。 */
  STM32F103.prototype.timTrcCapture = function (id, i) {
    var t = this.timers[id];
    if (t.sr & (2 << i)) t.sr |= 1 << (9 + i);       /* CCxOF：上次还没读走 */
    t.ccr[i] = t.cnt & 0xFFFF;
    t.ccrAct[i] = t.cnt & 0xFFFF;
    t.captureCount[i] = (t.captureCount[i] || 0) + 1;
    t.sr |= 2 << i;                                   /* CCxIF */
    if (t.dier & (2 << i)) this.setTimPending(id, true);
  };

  /* 编码器模式（SMS=001/010/011）：
     mode1 仅 TI1FP1 边沿计数、方向看 TI2FP2；mode2 仅 TI2FP2 边沿计数、方向看 TI1FP1；
     mode3（双沿）TI1FP1/TI2FP2 跳变沿都计数，方向看另一路电平。
     计数通道的每个 FP 跳变沿都计数；CCxP 反相极性作用于 FP 电平
     （方向电平与边沿相位）。输入滤波 ICxF 已在入口按采样数判定，level 为滤波后电平。 */
  STM32F103.prototype.timEncoderEdge = function (id, ch, level) {
    var t = this.timers[id];
    var mode = t.slaveMode;
    if (!(t.cr1 & 1)) return;
    if (ch < 0 || ch > 1) return;
    level = level ? 1 : 0;
    var fp = t.pol[ch] ? (level ? 0 : 1) : level;
    var prev = t.fpLevel[ch];
    t.fpLevel[ch] = fp;
    var countingCh = mode === 2 ? 1 : ch;
    var dirCh = mode === 1 ? 1 : 0;
    if (mode === 3) { countingCh = ch; dirCh = 1 - ch; }
    if (ch === dirCh) return;                 /* 方向信号只刷新电平，不计数 */
    if (ch !== countingCh) return;
    if (prev === null || prev === fp) return;
    var dirLevel = t.fpLevel[dirCh];
    if (dirLevel === null) return;
    var up = dirLevel === 1;                  /* 另一路高电平向上计数 */
    t.dir = up ? 0 : 1;
    if (up) t.cr1 &= ~0x10; else t.cr1 |= 0x10;
    this.stepTim(id, true);
  };

  /* 数字滤波逐采样判定：raw 电平连续稳定 N 个采样周期后才更新滤波电平；
     中途翻回候选电平视为毛刺滤掉。N 与采样时钟源由 ICxF/ETF 编码查表，
     fDTS 分频与 fSAMPLING 周期换算见 timFilterInfo。
     边界：输入事件按事件喂入而非按 fCK_INT 逐拍采样，换算出的采样周期只作口径
     记录与面板/测试读数，不逐拍驱动滤波状态机。 */
  STM32F103.prototype.timFilterChannel = function (t, ch, raw) {
    var n = TIM_FILTER_DESC[t.icF[ch] || 0].n;
    if (n === 0) return raw;
    if (t.fltLevel[ch] === raw) { t.fltCand[ch] = null; t.fltCnt[ch] = 0; return raw; }
    if (t.fltCand[ch] === raw) t.fltCnt[ch]++;
    else { t.fltCand[ch] = raw; t.fltCnt[ch] = 1; }
    if (t.fltCnt[ch] >= n) {
      t.fltLevel[ch] = raw;
      t.fltCand[ch] = null;
      t.fltCnt[ch] = 0;
      return raw;
    }
    return t.fltLevel[ch];
  };

  STM32F103.prototype.timFilterEtr = function (t, raw) {
    var n = TIM_FILTER_DESC[t.etf || 0].n;
    if (n === 0) return raw;
    if (t.etFltLevel === raw) { t.etFltCand = null; t.etFltCnt = 0; return raw; }
    if (t.etFltCand === raw) t.etFltCnt++;
    else { t.etFltCand = raw; t.etFltCnt = 1; }
    if (t.etFltCnt >= n) {
      t.etFltLevel = raw;
      t.etFltCand = null;
      t.etFltCnt = 0;
      return raw;
    }
    return t.etFltLevel;
  };

  /* 外部时钟模式 2（SMCR.ECE bit14 使能）：时钟来自 ETR 引脚；ETP 选极性，ETPS 预分频，
     ETF 滤波按采样数逐拍判定 */
  STM32F103.prototype.timEtrEdge = function (id, level) {
    var t = this.timers[id];
    if (!(t.cr1 & 1) || !t.extClk2) return;
    level = level ? 1 : 0;
    var fLevel = this.timFilterEtr(t, level);
    var etp = (t.smcr >>> 15) & 1;
    var prev = t.etLevel;
    t.etLevel = fLevel;
    if (prev === null) return;
    var active = etp ? (prev === 1 && fLevel === 0) : (prev === 0 && fLevel === 1);
    if (!active) return;
    var div = [1, 2, 4, 8][(t.smcr >>> 12) & 3];   /* ETPS[1:0] 外部触发预分频 */
    t.etrDivCnt++;
    if (t.etrDivCnt < div) return;
    t.etrDivCnt = 0;
    this.stepTim(id, true);
  };

  STM32F103.prototype.timInputEdge = function (id, ch, rising, level) {
    if (id === 1) return null;
    var t = this.timers[id];
    if (!t || !this.timOn(id) || t.unsupported) return null;
    rising = !!rising;
    if (level === undefined) level = rising ? 1 : 0; else level = level ? 1 : 0;
    var out = { captured: false, trigger: false };
    if (ch === -1) {
      this.timEtrEdge(id, level);
      return out;
    }
    var fLevel = this.timFilterChannel(t, ch, level);
    var fRising = fLevel === 1;
    if (t.slaveMode === 1 || t.slaveMode === 2 || t.slaveMode === 3) {
      this.timEncoderEdge(id, ch, fLevel);
      return out;
    }
    if (ch >= 0 && ch < 4 && (t.ccs[ch] === 1 || t.ccs[ch] === 2) && t.cce[ch]) {
      var wantRising = t.pol[ch] ? false : true;
      if (fRising === wantRising) {
        var div = 1 << (t.icPsc[ch] || 0);
        t.icCnt[ch] = (t.icCnt[ch] || 0) + 1;
        if (t.icCnt[ch] >= div) {
          t.icCnt[ch] = 0;
          if (t.sr & (2 << ch)) t.sr |= 1 << (9 + ch);       /* 上次还没读走 → CCxOF */
          t.ccr[ch] = t.cnt & 0xFFFF;
          t.ccrAct[ch] = t.cnt & 0xFFFF;
          t.captureCount[ch] = (t.captureCount[ch] || 0) + 1;
          t.sr |= 2 << ch;                                   /* CCxIF */
          if (t.dier & (2 << ch)) this.setTimPending(id, true);
          out.captured = true;
        }
      }
    }
    var ts = t.triggerSel;
    var match = (ts === 4 && ch === 0) || (ts === 5 && ch === 0) ||
      (ts === 6 && ch === 1) || (ts === 7 && ch === -1);
    if (match) {
      var pol = ch >= 0 ? t.pol[ch] : ((t.smcr & 0x8000) ? 1 : 0);
      var activeLevel = pol ? (fLevel === 0) : (fLevel === 1);
      if (t.slaveMode === 5) t.gateLevel = activeLevel ? 1 : 0;
      var edge = ts === 4 ? true : activeLevel;
      if (edge) {
        out.trigger = true;
        this.timTriggerEvent(id, rising, activeLevel);
      }
    }
    return out;
  };

  STM32F103.prototype.timExternalTrigger = function (id, rising, level) {
    return this.timInputEdge(id, -1, rising, level);
  };

  /* GPIO 输出电平变化时，同时送给同引脚的定时器输入通道（便于自测/回环） */
  STM32F103.prototype.sampleTimInputs = function (port) {
    var g = this.gpio[port];
    if (!g) return;
    for (var id = 2; id <= 5; id++) {
      var t = this.timers[id];
      if (!t || !this.timOn(id)) continue;
      var pins = this.timPins(id);
      for (var ch = 0; ch < 4; ch++) {
        if (pins[ch][0] !== port) continue;
        var lv = (g.odr >>> pins[ch][1]) & 1;
        if (t.inputLevel === undefined) t.inputLevel = [1, 1, 1, 1];
        if (lv !== t.inputLevel[ch]) {
          t.inputLevel[ch] = lv;
          this.timInputEdge(id, ch, lv === 1, lv);
        }
      }
    }
  };

  /* 推进一个定时器时钟节拍；external=true 表示来自外部时钟模式 1 的触发沿 */
  STM32F103.prototype.stepTim = function (id, external) {
    if (id === 1) { this.tim1Step(); return; }
    var t = this.timers[id];
    var extClk = t.slaveMode === 1 || t.slaveMode === 2 || t.slaveMode === 3 ||
      t.slaveMode === 7 || t.extClk2;
    if (extClk && !external) return;
    if (t.slaveMode === 5 && !t.gateLevel) return;
    if (t.slaveMode === 6 && !t.slaveRun) return;
    if (t.pscCnt < t.pscAct) { t.pscCnt++; return; }
    t.pscCnt = 0;
    var cms = (t.cr1 >>> 5) & 3;
    if (cms) {                                         /* 中央对齐：0→ARR→0 */
      var arr = t.arrAct;
      if (arr <= 1) {
        t.cnt = 0;
        t.dir = 0;
        t.cr1 &= ~0x10;
        this.timUpdate(id, true);
      } else if (t.dir === 0) {
        if (t.cnt >= arr - 1) {
          t.cnt = arr;
          t.dir = 1;
          t.cr1 |= 0x10;
          this.timUpdate(id, true);                    /* 上溢 */
        } else t.cnt++;
      } else {
        if (t.cnt <= 1) {
          t.cnt = 0;
          t.dir = 0;
          t.cr1 &= ~0x10;
          this.timUpdate(id, false);                   /* 下溢 */
        } else t.cnt--;
      }
    } else if (t.dir === 1) {                          /* 向下计数 */
      if (t.cnt === 0) {
        t.cnt = t.arrAct;
        this.timUpdate(id, false);
      } else t.cnt--;
    } else {
      t.cnt++;
      if (t.cnt > t.arrAct) {
        t.cnt = 0;
        this.timUpdate(id, true);
      }
    }
    var cnt = t.cnt;
    var cmsNow = (t.cr1 >>> 5) & 3;
    for (var i = 0; i < 4; i++) {
      if (t.ccs[i] !== 0) continue;
      var mode = t.ocm[i];
      var ccr = t.ccrAct[i];
      var match = cnt === ccr;
      var allowMatch = true;
      if (cmsNow === 1 && t.dir === 0) allowMatch = false;
      if (cmsNow === 2 && t.dir === 1) allowMatch = false;
      if (match && allowMatch) {
        t.sr |= 2 << i;
        if (t.dier & (2 << i)) this.setTimPending(id, true);
      }
      var level = t.level[i];
      if (mode === 6) {
        level = cmsNow
          ? (t.dir === 0 ? (cnt < ccr ? this.timActive(id, i) : this.timInact(id, i))
            : (cnt > ccr ? this.timInact(id, i) : this.timActive(id, i)))
          : (cnt < ccr ? this.timActive(id, i) : this.timInact(id, i));
      } else if (mode === 7) {
        level = cmsNow
          ? (t.dir === 0 ? (cnt < ccr ? this.timInact(id, i) : this.timActive(id, i))
            : (cnt > ccr ? this.timActive(id, i) : this.timInact(id, i)))
          : (cnt < ccr ? this.timInact(id, i) : this.timActive(id, i));
      } else if (match && mode === 1) level = this.timActive(id, i);
      else if (match && mode === 2) level = this.timInact(id, i);
      else if (match && mode === 3) level = level ? 0 : 1;
      else if (mode === 4) level = this.timInact(id, i);
      else if (mode === 5) level = this.timActive(id, i);
      if (level !== t.level[i]) {
        t.level[i] = level;
        this.timOutput(id, i, level);
      }
    }
  };

  STM32F103.prototype.tickTim = function (id, cycles) {
    if (!this.timRunning(id)) return;
    if (id >= 2) {
      /* 编码器 / 外部时钟 1 / 外部时钟 2 不跟内部时钟走 */
      var sm = this.timers[id].slaveMode;
      if (sm === 1 || sm === 2 || sm === 3 || sm === 7 || this.timers[id].extClk2) return;
    }
    var hclk = this.hclk();
    if (!hclk) return;
    this.timerFraction[id] += cycles * this.timClock(id) / hclk;
    var ticks = Math.floor(this.timerFraction[id]);
    this.timerFraction[id] -= ticks;
    if (!ticks) return;
    /* advance() 可能一次推进很多周期，边沿要落在各自的节拍上，
       否则波形会塌成一条竖线 */
    var start = this.cycles - cycles;
    var per = cycles / ticks;
    for (var i = 0; i < ticks; i++) {
      this.tickTime = start + (i + 1) * per;
      this.stepTim(id);
    }
    this.tickTime = null;
  };

  /* TIM2 兼容包装：现有测试与板级代码继续走这些名字 */
  STM32F103.prototype.tim2On = function () { return this.timOn(2); };
  STM32F103.prototype.tim2Clock = function () { return this.timClock(2); };
  STM32F103.prototype.tim2Running = function () { return this.timRunning(2); };
  STM32F103.prototype.tim2PeriodCounts = function () { return this.timPeriodCounts(2); };
  STM32F103.prototype.tim2Freq = function () { return this.timFreq(2); };
  STM32F103.prototype.tim2PeriodCycles = function () { return this.timPeriodCycles(2); };
  STM32F103.prototype.tim2Duty = function (i) { return this.timDuty(2, i); };
  STM32F103.prototype.tim2Channel = function (i) { return this.timChannel(2, i); };
  STM32F103.prototype.tim3Channel = function (i) { return this.timChannel(3, i); };
  STM32F103.prototype.tim4Channel = function (i) { return this.timChannel(4, i); };
  STM32F103.prototype.tim2Pins = function () { return this.timPins(2); };
  STM32F103.prototype.tim2Fault = function (msg) { this.timFault(2, msg); };
  STM32F103.prototype.tim2Refresh = function () { this.timRefresh(2); };
  STM32F103.prototype.tim2LoadShadows = function () { this.timLoadShadows(2); };
  STM32F103.prototype.tim2Egr = function (v) { this.timEgr(2, v); };
  STM32F103.prototype.tim2Update = function () { this.timUpdate(2); };
  STM32F103.prototype.tim2Drive = function () { this.timDrive(2); };
  STM32F103.prototype.readTim2 = function (off) { return this.readTim(2, off); };
  STM32F103.prototype.writeTim2 = function (off, value) { return this.writeTim(2, off, value); };

  /* ---------- NVIC / SCB ---------- */

  /* ISER 两组共 64 根线，够 EXTI15_10（IRQ 40）用 */
  STM32F103.prototype.nvicEnabled = function (irqn) {
    if (irqn < 32) return ((this.nvic.iser >>> irqn) & 1) === 1;
    if (irqn < 64) return ((this.nvic.iser1 >>> (irqn - 32)) & 1) === 1;
    return false;
  };

  STM32F103.prototype.readNvic = function (off) {
    if (off < 0x100) {
      if (off === 0x00) return this.nvic.iser >>> 0;
      if (off === 0x04) return this.nvic.iser1 >>> 0;
      return 0;
    }
    if (off < 0x200) return 0;
    if (off < 0x300) {
      if (off === 0x100) return this.nvic.ispr >>> 0;
      if (off === 0x104) return this.nvic.ispr1 >>> 0;
      return 0;
    }
    return this.nvic.ipr[off] || 0;
  };

  STM32F103.prototype.writeNvic = function (off, value) {
    if (off < 0x80) {                            /* ISER0/ISER1 */
      if (off === 0x00) this.nvic.iser |= value;
      else if (off === 0x04) this.nvic.iser1 |= value;
      return;
    }
    if (off < 0x100) {                           /* ICER0/ICER1 */
      if (off === 0x80) this.nvic.iser &= ~value;
      else if (off === 0x84) this.nvic.iser1 &= ~value;
      return;
    }
    if (off < 0x180) {                           /* ISPR0/ISPR1 */
      if (off === 0x100) this.nvic.ispr |= value;
      else if (off === 0x104) this.nvic.ispr1 |= value;
      return;
    }
    if (off < 0x200) {                           /* ICPR0/ICPR1 */
      if (off === 0x180) this.nvic.ispr &= ~value;
      else if (off === 0x184) this.nvic.ispr1 &= ~value;
      return;
    }
    if (off < 0x300) return;
    this.nvic.ipr[off] = value & 0xFF;
  };

  STM32F103.prototype.readScb = function (off) {
    if (off === 0x00) return 0x410FC231;        /* CPUID：Cortex-M3 r2p1 */
    if (off === 0x04) return 0;                  /* ICSR */
    if (off === 0x08) return this.vtor >>> 0;    /* VTOR */
    if (off === 0x0C) return 0xFA050000;         /* AIRCR */
    return 0;
  };

  STM32F103.prototype.writeScb = function (off, value) {
    if (off === 0x08) this.vtor = value & 0xFFFFFF80;
    if (off === 0x0C && (value & 0xFFFF0000) === 0x05FA0000) {
      if (value & 4) this.reset();
    }
  };

  /* ---------- 异常 ---------- */

  STM32F103.prototype.vectorOf = function (num) {
    return this.cpu.read32((this.vtor + num * 4) >>> 0) & 0xFFFFFFFE;
  };

  STM32F103.prototype.enterException = function (num) {
    var cpu = this.cpu;
    this.interrupts++;
    var sp = (cpu.get(13) - 32) >>> 0;
    cpu.write32(sp + 0x00, cpu.get(0));
    cpu.write32(sp + 0x04, cpu.get(1));
    cpu.write32(sp + 0x08, cpu.get(2));
    cpu.write32(sp + 0x0C, cpu.get(3));
    cpu.write32(sp + 0x10, cpu.get(12));
    cpu.write32(sp + 0x14, cpu.r[14]);
    cpu.write32(sp + 0x18, cpu.get(15));
    cpu.write32(sp + 0x1C, 0x01000000);
    cpu.set(13, sp);
    cpu.r[14] = 0xFFFFFFF9;
    cpu.r[15] = this.vectorOf(num);
    this.inHandler = true;
    this.activeException = num;
  };

  STM32F103.prototype.leaveException = function (value) {
    var cpu = this.cpu;
    var sp = cpu.get(13);
    cpu.set(0, cpu.read32(sp + 0x00));
    cpu.set(1, cpu.read32(sp + 0x04));
    cpu.set(2, cpu.read32(sp + 0x08));
    cpu.set(3, cpu.read32(sp + 0x0C));
    cpu.set(12, cpu.read32(sp + 0x10));
    cpu.r[14] = cpu.read32(sp + 0x14);
    var pc = cpu.read32(sp + 0x18);
    cpu.set(13, (sp + 32) >>> 0);
    cpu.r[15] = pc & 0xFFFFFFFE;
    this.inHandler = false;
    this.activeException = -1;
    if (value !== 0xFFFFFFF9 && value !== 0xFFFFFFF1) {
      this.board.faults.push('异常的 EXC_RETURN 0x' + value.toString(16));
    }
  };

  /* ---------- 时间推进 ---------- */

  STM32F103.prototype.advance = function (cycles) {
    this.cycles += cycles;
    var st = this.systick;
    if ((st.ctrl & 1) && st.load > 0) {
      var ticks = cycles;
      if (!(st.ctrl & 4)) {
        this.systickFraction += cycles;
        ticks = Math.floor(this.systickFraction / 8);
        this.systickFraction -= ticks * 8;
      }
      if (st.val === 0) st.val = st.load;
      while (ticks > 0) {
        var d = Math.min(ticks, st.val);
        st.val -= d;
        ticks -= d;
        if (st.val === 0) {
          st.countflag = true;
          st.val = st.load;
          if (st.ctrl & 2) this.pendingSysTick = true;
        }
      }
    }
    this.tickTim(1, cycles);
    this.tickTim(2, cycles);
    this.tickTim(3, cycles);
    this.tickTim(4, cycles);
    this.tickTim(5, cycles);
    this.tickAdc(cycles);
    this.tickSpi(cycles);
    this.tickUsart();
    this.tickBoard();
    this.tickSensors();
    this.tickRtcPeriph(cycles);
    if (this.tickIwdg(cycles)) return;    /* 看门狗溢出已触发复位，本次推进结束 */
    this.checkInterrupt();
  };

  /* ADC 时钟由 PCLK2 分频而来，和内核不在同一个频率上：
     先把 hclk 周期换算成「半个 ADC 时钟」的累计量，够一格才走一步。 */
  STM32F103.prototype.tickAdc = function (cycles) {
    var a = this.adc;
    if (!this.adcOn()) { a.acc = 0; return; }
    var hz = this.hclk();
    var clk = this.adcClockHz();
    if (!hz || !clk) return;
    a.acc += cycles * clk * 2;
    while (a.acc >= hz) {
      a.acc -= hz;
      this.adcHalfStep();
    }
  };

  /* 按异常号从小到大挑一条：
     15 SysTick → 22~26 EXTI0~4 → 34 ADC → 39 EXTI5~9 →
     44/45/46 TIM2/3/4 → 51 SPI1 → 53/54/55 USART1/2/3 → 56 EXTI15_10 */
  STM32F103.prototype.extiPending = function (from, to) {
    for (var line = from; line <= to; line++) {
      if (!(this.exti.pr & this.exti.imr & (1 << line))) continue;
      if (!this.nvicEnabled(EXTI_IRQ[line][0])) continue;
      return line;
    }
    return -1;
  };

  STM32F103.prototype.checkInterrupt = function () {
    if (this.inHandler) return;
    var line;
    if (this.pendingSysTick && (this.systick.ctrl & 2)) {
      this.pendingSysTick = false;
      this.enterException(15);
      return;
    }
    if (this.rtcIrqPending() && this.nvicEnabled(RTC_IRQN)) {
      this.enterException(RTC_EXCEPTION);
      return;
    }
    line = this.extiPending(0, 4);
    if (line >= 0) { this.enterException(EXTI_IRQ[line][1]); return; }
    if (this.adcIrqPending() && this.nvicEnabled(ADC_IRQN)) {
      this.enterException(ADC_EXCEPTION);
      return;
    }
    line = this.extiPending(5, 9);
    if (line >= 0) { this.enterException(EXTI_IRQ[line][1]); return; }
    if (this.pendingTim1Brk && (this.tim1.dier & 0x80) && this.nvicEnabled(TIM1_BRK_IRQN)) {
      this.pendingTim1Brk = false;
      this.enterException(TIM1_BRK_EXCEPTION);
      return;
    }
    if (this.pendingTim1 && (this.tim1.dier & 1) && this.nvicEnabled(TIM1_IRQN)) {
      this.pendingTim1 = false;
      this.enterException(TIM1_EXCEPTION);
      return;
    }
    if (this.pendingTim1CC && (this.tim1.dier & 0x1E) && this.nvicEnabled(TIM1_CC_IRQN)) {
      this.pendingTim1CC = false;
      this.enterException(TIM1_CC_EXCEPTION);
      return;
    }
    if (this.pendingTim2 && (this.tim2.dier & 0x1F) && this.nvicEnabled(TIM2_IRQN)) {
      this.pendingTim2 = false;
      this.enterException(TIM2_EXCEPTION);
      return;
    }
    if (this.pendingTim3 && (this.tim3.dier & 0x1F) && this.nvicEnabled(TIM3_IRQN)) {
      this.pendingTim3 = false;
      this.enterException(TIM3_EXCEPTION);
      return;
    }
    if (this.pendingTim4 && (this.tim4.dier & 0x1F) && this.nvicEnabled(TIM4_IRQN)) {
      this.pendingTim4 = false;
      this.enterException(TIM4_EXCEPTION);
      return;
    }
    if (this.pendingTim5 && (this.tim5.dier & 0x1F) && this.nvicEnabled(TIM5_IRQN)) {
      this.pendingTim5 = false;
      this.enterException(TIM5_EXCEPTION);
      return;
    }
    if (this.spiIrqPending() && this.nvicEnabled(SPI_IRQN)) {
      this.enterException(SPI_EXCEPTION);
      return;
    }
    for (var uu = 1; uu <= 3; uu++) {
      if (this.usartIrqPending(uu) && this.nvicEnabled(USART_IRQN[uu])) {
        this.enterException(USART_EXCEPTION[uu]);
        return;
      }
    }
    line = this.extiPending(10, 15);
    if (line >= 0) { this.enterException(EXTI_IRQ[line][1]); return; }
  };

  STM32F103.prototype.run = function (maxSteps) {
    var n = 0;
    var limit = maxSteps || 100000;
    while (!this.cpu.error && !this.cpu.halted && n < limit) {
      var cost = this.cpu.step();
      if (!cost) break;
      this.advance(cost);
      n++;
    }
    return n;
  };

  STM32F103.prototype.runMicros = function (micros) {
    var target = this.cycles + Math.round(micros * this.hclk() / 1e6);
    var n = 0;
    while (!this.cpu.error && !this.cpu.halted && this.cycles < target && n < 2000000) {
      var cost = this.cpu.step();
      if (!cost) break;
      this.advance(cost);
      n++;
    }
    return n;
  };

  STM32F103.prototype.setKey = function (pressed) {
    this.board.key = !!pressed;
    this.setPadKey(this.keyPort, this.keyPin, pressed);
  };

  /* 单个独立按键：port/pin 就是它接的那只脚 */
  STM32F103.prototype.setPadKey = function (port, pin, pressed) {
    var k = String(port) + String(pin);
    if (pressed) this.board.keys[k] = true;
    else delete this.board.keys[k];
    this.extiSample();
  };

  /* 矩阵键：行列下标从 0 起，键码 = 行 * 4 + 列 + 1（和 8051 板一致） */
  STM32F103.prototype.setMatrix = function (row, col, pressed) {
    if (!this.board.matrix[row] || this.board.matrix[row][col] === undefined) return false;
    this.board.matrix[row][col] = !!pressed;
    this.extiSample();
    return true;
  };

  STM32F103.prototype.padKeyDown = function (port, pin) {
    return !!this.board.keys[port + pin];
  };

  STM32F103.prototype.matrixDown = function () {
    var list = [], i, j;
    for (i = 0; i < this.board.matrix.length; i++) {
      for (j = 0; j < this.board.matrix[i].length; j++) {
        if (this.board.matrix[i][j]) list.push({ row: i, col: j, code: i * 4 + j + 1 });
      }
    }
    return list;
  };

  return {
    STM32F103: STM32F103,
    FLASH_BASE: FLASH_BASE,
    SRAM_BASE: SRAM_BASE,
    RCC_BASE: RCC_BASE,
    GPIO_BASE: GPIO_BASE,
    USART1_BASE: USART1_BASE,
    USART2_BASE: USART2_BASE,
    USART3_BASE: USART3_BASE,
    I2C1_BASE: I2C1_BASE,
    I2C1_EV_IRQN: I2C1_EV_IRQN,
    I2C1_ER_IRQN: I2C1_ER_IRQN,
    I2C_EEPROM_ADDR: I2C_EEPROM_ADDR,
    I2C_RTC_ADDR: I2C_RTC_ADDR,
    TIM1_BASE: TIM1_BASE,
    TIM2_BASE: TIM2_BASE,
    TIM3_BASE: TIM3_BASE,
    TIM4_BASE: TIM4_BASE,
    IWDG_BASE: IWDG_BASE,
    RTC_BASE: RTC_BASE,
    IWDG_LSI_HZ: IWDG_LSI_HZ,
    FLASH_PAGE_SIZE: FLASH_PAGE_SIZE,
    FLASH_EEPROM_BASE: FLASH_EEPROM_BASE,
    TIM1_IRQN: TIM1_IRQN,
    TIM1_EXCEPTION: TIM1_EXCEPTION,
    TIM1_BRK_IRQN: TIM1_BRK_IRQN,
    TIM1_BRK_EXCEPTION: TIM1_BRK_EXCEPTION,
    TIM1_CC_IRQN: TIM1_CC_IRQN,
    TIM1_CC_EXCEPTION: TIM1_CC_EXCEPTION,
    RTC_IRQN: RTC_IRQN,
    RTC_EXCEPTION: RTC_EXCEPTION,
    TIM1_REMAP_PINS: TIM1_REMAP_PINS,
    EXTI_BASE: EXTI_BASE,
    ADC1_BASE: ADC1_BASE,
    SPI1_BASE: SPI1_BASE,
    TIM2_IRQN: TIM2_IRQN,
    TIM2_EXCEPTION: TIM2_EXCEPTION,
    TIM3_IRQN: TIM3_IRQN,
    TIM3_EXCEPTION: TIM3_EXCEPTION,
    TIM4_IRQN: TIM4_IRQN,
    TIM4_EXCEPTION: TIM4_EXCEPTION,
    USART_IRQN: USART_IRQN,
    USART_EXCEPTION: USART_EXCEPTION,
    ADC_IRQN: ADC_IRQN,
    ADC_EXCEPTION: ADC_EXCEPTION,
    SPI_IRQN: SPI_IRQN,
    SPI_EXCEPTION: SPI_EXCEPTION,
    SPI_BR_DIV: SPI_BR_DIV,
    SPI1_PINS: SPI1_PINS,
    ADC_SMP_CYCLES: ADC_SMP_CYCLES,
    VREF_MV: VREF_MV,
    EXTI_IRQ: EXTI_IRQ,
    SYSTICK_BASE: SYSTICK_BASE,
    HSE_HZ: HSE_HZ,
    HSI_HZ: HSI_HZ,
    SEG595_PINS: SEG595_PINS,
    BUZZER_PIN: BUZZER_PIN,
    SEG_CHARS: SEG_CHARS,
    DS18B20_PIN: DS18B20_PIN,
    DHT11_PIN: DHT11_PIN
  };
});