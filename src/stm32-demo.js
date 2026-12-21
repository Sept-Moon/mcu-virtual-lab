/* ==========================================================================
 * STM32F103 示例固件生成器（手写 Thumb 机器码，供预览面板与回归使用）
 *
 * 只覆盖演示需要的几条指令：LDR 字面量、STR/LDR 寄存器偏移、MOVS/SUBS、
 * ADD/CMP/BNE、B、BX LR。生成的镜像带向量表，可直接喂给 STM32F103。
 * ========================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.STM32DEMO = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var FLASH_BASE = 0x08000000;
  var STACK_TOP = 0x20005000;
  var CODE_BASE = 0x08000100;
  var HANDLER_BASE = 0x08000400;

  function Prog(base) {
    this.base = base || 0x08000100;
    this.items = [];
  }

  Prog.prototype.label = function (name) {
    this.items.push({ k: 'label', name: name });
  };

  Prog.prototype.raw = function (hw) {
    this.items.push({ k: 'raw', hw: hw & 0xFFFF });
  };

  /* LDR rd,[pc,#imm]：字面量统一放在代码之后、4 字节对齐 */
  Prog.prototype.ldr = function (rd, value) {
    this.items.push({ k: 'ldr', rd: rd & 7, value: value >>> 0 });
  };

  /* STR rd,[rn,#imm]（imm 为 0..124，4 的倍数） */
  Prog.prototype.str = function (rd, rn, imm) {
    this.raw(0x6000 | (((imm || 0) / 4) << 6) | ((rn & 7) << 3) | (rd & 7));
  };

  /* STRH rd,[rn,#imm]（imm 为 0..62 的偶数）：内部 Flash 数据页按半字编程用 */
  Prog.prototype.strh = function (rd, rn, imm) {
    this.raw(0x8000 | (((imm || 0) >> 1) << 6) | ((rn & 7) << 3) | (rd & 7));
  };

  /* LDR rd,[rn,#imm] */
  Prog.prototype.ldrReg = function (rd, rn, imm) {
    this.raw(0x6800 | (((imm || 0) / 4) << 6) | ((rn & 7) << 3) | (rd & 7));
  };

  Prog.prototype.movs = function (rd, imm) {
    this.raw(0x2000 | ((rd & 7) << 8) | (imm & 0xFF));
  };

  Prog.prototype.subs = function (rd, imm) {
    this.raw(0x3800 | ((rd & 7) << 8) | (imm & 0xFF));
  };

  Prog.prototype.adds = function (rd, imm) {
    this.raw(0x3000 | ((rd & 7) << 8) | (imm & 0xFF));
  };

  Prog.prototype.cmp = function (rd, imm) {
    this.raw(0x2800 | ((rd & 7) << 8) | (imm & 0xFF));
  };

  /* 移位立即数（MOVS/LSL/LSR/ASR 的 T1 形式）：amount 为 1..31 */
  Prog.prototype.lsls = function (rd, rm, amount) {
    this.raw(0x0000 | (((amount || 0) & 0x1F) << 6) | ((rm & 7) << 3) | (rd & 7));
  };

  Prog.prototype.lsrs = function (rd, rm, amount) {
    this.raw(0x0800 | (((amount || 0) & 0x1F) << 6) | ((rm & 7) << 3) | (rd & 7));
  };

  Prog.prototype.eors = function (rd, rm) {
    this.raw(0x4040 | ((rm & 7) << 3) | (rd & 7));
  };

  Prog.prototype.bx = function (reg) {
    this.raw(0x4700 | ((reg & 0xF) << 3));
  };

  Prog.prototype.b = function (label) {
    this.items.push({ k: 'b', label: label });
  };

  Prog.prototype.bne = function (label) {
    this.items.push({ k: 'bne', label: label });
  };

  /* BCC（BLO，无符号小于 / 进位清零） */
  Prog.prototype.bcc = function (label) {
    this.items.push({ k: 'bcc', label: label });
  };

  /* BEQ（相等 / Z=1） */
  Prog.prototype.beq = function (label) {
    this.items.push({ k: 'beq', label: label });
  };

  /* ADDS Rd, Rn, Rm（arm.js 的 3 寄存器 ADD 编码） */
  Prog.prototype.addReg = function (rd, rn, rm) {
    this.raw(0x1800 | ((rm & 7) << 6) | ((rn & 7) << 3) | (rd & 7));
  };

  Prog.prototype.assemble = function () {
    var addr = this.base;
    var i, it;
    for (i = 0; i < this.items.length; i++) {
      it = this.items[i];
      if (it.k === 'label') { it.addr = addr; continue; }
      it.addr = addr;
      addr += 2;
    }
    var byName = {};
    for (i = 0; i < this.items.length; i++) {
      it = this.items[i];
      if (it.k === 'label') byName[it.name] = it.addr;
    }
    var litStart = (addr + 3) & ~3;
    var lits = [];
    var words = [];
    for (i = 0; i < this.items.length; i++) {
      it = this.items[i];
      if (it.k === 'label') continue;
      if (it.k === 'raw') { words.push(it.hw & 0xFFFF); continue; }
      if (it.k === 'ldr') {
        var litAddr = litStart + lits.length * 4;
        var base = (it.addr + 4) & ~3;
        var off = litAddr - base;
        if (off < 0 || off > 1020 || off % 4) throw new Error('字面量超出 LDR 范围：' + off);
        words.push(0x4800 | (it.rd << 8) | (off / 4));
        lits.push(it.value);
        continue;
      }
      var target = byName[it.label];
      if (target === undefined) throw new Error('未定义标号：' + it.label);
      var delta = target - (it.addr + 4);
      if (delta % 2) throw new Error('分支目标未对齐：' + it.label);
      var half = delta / 2;
      if (it.k === 'b') {
        if (half < -2048 || half > 2047) throw new Error('B 超出范围');
        words.push(0xE000 | (half & 0x7FF));
      } else {
        if (half < -256 || half > 255) throw new Error('条件分支超出范围：' + it.label);
        var condBits = { bne: 0xD100, beq: 0xD000, bcc: 0xD300 };
        words.push((condBits[it.k] || 0xD100) | (half & 0xFF));
      }
    }
    var total = litStart + lits.length * 4;
    var bytes = new Uint8Array(total - this.base);
    var self = this;
    function putAt(a, v) {
      var o = a - self.base;
      bytes[o] = v & 0xFF;
      bytes[o + 1] = (v >>> 8) & 0xFF;
    }
    for (i = 0; i < words.length; i++) putAt(this.base + i * 2, words[i]);
    for (i = 0; i < lits.length; i++) {
      putAt(litStart + i * 4, lits[i]);
      putAt(litStart + i * 4 + 2, (lits[i] >>> 16) & 0xFFFF);
    }
    return bytes;
  };

  /* 把若干段代码拼成完整 Flash 镜像，并填向量表。
     vectors：{ 异常号: 处理函数地址 }，例如 { 15: 0x08000400, 44: 0x08000400 } */
  function image(reset, vectors, chunks) {
    var flash = new Uint8Array(0x10000);
    for (var i = 0; i < chunks.length; i++) {
      flash.set(chunks[i].bytes, chunks[i].base - FLASH_BASE);
    }
    function put(a, v) {
      var o = a - FLASH_BASE;
      flash[o] = v & 0xFF;
      flash[o + 1] = (v >>> 8) & 0xFF;
      flash[o + 2] = (v >>> 16) & 0xFF;
      flash[o + 3] = (v >>> 24) & 0xFF;
    }
    put(FLASH_BASE, STACK_TOP);
    put(FLASH_BASE + 4, reset | 1);
    for (var num in vectors) {
      if (!Object.prototype.hasOwnProperty.call(vectors, num)) continue;
      put(FLASH_BASE + Number(num) * 4, vectors[num] | 1);
    }
    return flash;
  }

  function chunk(base, prog) {
    return { base: base, bytes: prog.assemble() };
  }

  /* 时钟初始化：HSE 8 MHz → PLL ×9 → SYSCLK 72 MHz，APB1 二分频 36 MHz。
     真机上这里要轮询 HSERDY/PLLRDY；模型里就绪位即时置起，只用一小段
     延时循环代替等待，保持指令形态和真实启动代码接近。
     APB1 不得超过 36 MHz；APB1 分频≠1 时定时器时钟翻倍，所以 TIM2CLK 仍是 72 MHz。 */
  function setupClock(p) {
    p.ldr(0, 0x40021000);       /* RCC_CR */
    p.ldr(1, 0x01010000);       /* HSEON | PLLON */
    p.str(1, 0);
    p.ldr(0, 0x40021004);       /* RCC_CFGR */
    p.ldr(1, 0x001D0402);       /* PLLSRC=HSE, PLLMUL=×9, PPRE1=/2, SW=PLL */
    p.str(1, 0);
    p.ldr(3, 200);
    p.label('pllwait');
    p.subs(3, 1);
    p.bne('pllwait');
  }

  /* 时钟 + PC13 推挽输出 */
  function setupLed(p) {
    setupClock(p);
    p.ldr(0, 0x40021018);       /* RCC_APB2ENR */
    p.ldr(1, 1 << 4);           /* IOPCEN */
    p.str(1, 0);
    p.ldr(0, 0x40011004);       /* GPIOC_CRH */
    p.ldr(1, 0x44244444);       /* PC13 推挽输出 2 MHz */
    p.str(1, 0);
  }

  /* 主循环延时翻转 PC13（72 MHz 下默认约 0.1 s 翻转一次） */
  function buildBlink(delay) {
    var wait = delay || 600000;
    var p = new Prog();
    setupLed(p);
    p.ldr(0, 0x40011010);       /* GPIOC_BSRR */
    p.ldr(1, 1 << 13);          /* 置位：PC13 高 → 灭 */
    p.ldr(2, 1 << 29);          /* 复位：PC13 低 → 亮 */
    p.label('loop');
    p.str(1, 0);
    p.ldr(3, wait);
    p.label('w1');
    p.subs(3, 1);
    p.bne('w1');
    p.str(2, 0);
    p.ldr(3, wait);
    p.label('w2');
    p.subs(3, 1);
    p.bne('w2');
    p.b('loop');
    return {
      name: '点灯',
      flash: image(CODE_BASE, {}, [chunk(CODE_BASE, p)])
    };
  }

  /* 串口 Hello：72 MHz、开 GPIOA/USART1 时钟、配 PA9 复用推挽、115200 8N1 */
  function buildHello() {
    var text = 'Hello STM32\r\n';
    var p = new Prog();
    setupClock(p);
    p.ldr(0, 0x40021018);
    p.ldr(1, (1 << 2) | (1 << 14));
    p.str(1, 0);
    p.ldr(0, 0x40010804);       /* GPIOA_CRH */
    p.ldr(1, 0x444444B4);       /* PA9：复用推挽 50 MHz */
    p.str(1, 0);
    p.ldr(0, 0x4001380C);       /* USART1_CR1 */
    p.ldr(1, 0x2008);           /* UE | TE */
    p.str(1, 0);
    p.ldr(0, 0x40013808);       /* USART1_BRR */
    p.ldr(1, 0x271);            /* 72 MHz / 115200 */
    p.str(1, 0);
    p.ldr(0, 0x40013804);       /* USART1_DR */
    for (var i = 0; i < text.length; i++) {
      p.movs(1, text.charCodeAt(i));
      p.str(1, 0);
    }
    p.label('end');
    p.b('end');
    return {
      name: '串口',
      flash: image(CODE_BASE, {}, [chunk(CODE_BASE, p)])
    };
  }

  /* SysTick 1 ms 中断（72 MHz）：处理函数给 0x20000000 的计数加一 */
  function buildSystick() {
    var p = new Prog();
    setupClock(p);
    p.ldr(0, 0xE000E010);
    p.ldr(1, 71999);            /* 72 MHz / 72000 = 1 ms */
    p.str(1, 0, 4);             /* LOAD */
    p.movs(1, 0);
    p.str(1, 0, 8);             /* VAL */
    p.movs(1, 7);               /* ENABLE | TICKINT | CLKSOURCE */
    p.str(1, 0, 0);             /* CTRL */
    p.label('loop');
    p.b('loop');

    var h = new Prog(HANDLER_BASE);
    h.ldr(0, 0x20000000);
    h.ldrReg(1, 0, 0);
    h.adds(1, 1);
    h.str(1, 0, 0);
    h.bx(14);
    return {
      name: 'SysTick',
      flash: image(CODE_BASE, { 15: HANDLER_BASE }, [chunk(CODE_BASE, p), chunk(HANDLER_BASE, h)])
    };
  }

  /* TIM2 PWM：PA1/PA2/PA3 分别输出 25% / 50% / 75%，1 kHz，
     同时开更新中断（异常 44），处理函数清 UIF 并给 0x20000000 计数加一。
     PA0 留给按键，所以不用 CH1。 */
  function buildPwm() {
    var p = new Prog();
    setupClock(p);
    p.ldr(0, 0x40021018);       /* RCC_APB2ENR */
    p.ldr(1, 1 << 2);           /* IOPAEN */
    p.str(1, 0);
    p.ldr(0, 0x4002101C);       /* RCC_APB1ENR */
    p.ldr(1, 1 << 0);           /* TIM2EN */
    p.str(1, 0);
    p.ldr(0, 0x40010800);       /* GPIOA_CRL */
    p.ldr(1, 0x4444BBB8);       /* PA0 上拉输入；PA1~PA3 复用推挽 50 MHz */
    p.str(1, 0);

    p.ldr(0, 0x40000000);       /* TIM2 基址 */
    p.ldr(1, 71);
    p.str(1, 0, 0x28);          /* PSC：72 MHz / 72 = 1 MHz */
    p.ldr(1, 999);
    p.str(1, 0, 0x2C);          /* ARR：1 MHz / 1000 = 1 kHz */
    p.ldr(1, 250);
    p.str(1, 0, 0x38);          /* CCR2：25% */
    p.ldr(1, 500);
    p.str(1, 0, 0x3C);          /* CCR3：50% */
    p.ldr(1, 750);
    p.str(1, 0, 0x40);          /* CCR4：75% */
    p.ldr(1, 0x6800);
    p.str(1, 0, 0x18);          /* CCMR1：OC2M=PWM1、OC2PE */
    p.ldr(1, 0x6868);
    p.str(1, 0, 0x1C);          /* CCMR2：OC3M/OC4M=PWM1、OC3PE/OC4PE */
    p.ldr(1, 0x1110);
    p.str(1, 0, 0x20);          /* CCER：CC2E、CC3E、CC4E */
    p.ldr(1, 1);
    p.str(1, 0, 0x14);          /* EGR：UG 装载影子寄存器 */
    p.ldr(1, 1);
    p.str(1, 0, 0x0C);          /* DIER：UIE */
    p.ldr(1, 0x0081);
    p.str(1, 0, 0x00);          /* CR1：CEN | ARPE */

    p.ldr(0, 0xE000E100);       /* NVIC_ISER */
    p.ldr(1, 1 << 28);          /* TIM2_IRQn */
    p.str(1, 0);
    p.label('loop');
    p.b('loop');

    var h = new Prog(HANDLER_BASE);
    h.ldr(0, 0x40000010);       /* TIM2_SR */
    h.movs(1, 0);
    h.str(1, 0, 0);             /* 写 0 清 UIF 与 CCxIF */
    h.ldr(0, 0x20000000);
    h.ldrReg(1, 0, 0);
    h.adds(1, 1);
    h.str(1, 0, 0);
    h.bx(14);
    return {
      name: 'PWM',
      flash: image(CODE_BASE, { 44: HANDLER_BASE }, [chunk(CODE_BASE, p), chunk(HANDLER_BASE, h)])
    };
  }

  /* EXTI：PA0 上拉输入走 EXTI0（下降沿＝按下、上升沿＝松开），开 AFIO 时钟、
     配 EXTICR1，两沿都置位，NVIC 使能 IRQ 6。处理函数清 PR、翻转 PC13、计数加一。 */
  function buildExti() {
    var p = new Prog();
    setupClock(p);
    p.ldr(0, 0x40021018);       /* RCC_APB2ENR */
    p.ldr(1, (1 << 0) | (1 << 2) | (1 << 4));   /* AFIOEN | IOPAEN | IOPCEN */
    p.str(1, 0);
    p.ldr(0, 0x40010800);       /* GPIOA_CRL */
    p.ldr(1, 0x44444448);       /* PA0 上拉输入，其余浮空输入 */
    p.str(1, 0);
    p.ldr(0, 0x40011004);       /* GPIOC_CRH */
    p.ldr(1, 0x44244444);       /* PC13 推挽输出 2 MHz */
    p.str(1, 0);
    p.ldr(0, 0x40010008);       /* AFIO_EXTICR1 */
    p.movs(1, 0);               /* EXTI0 选端口 A */
    p.str(1, 0);
    p.ldr(0, 0x40010400);       /* EXTI_IMR */
    p.ldr(1, 1);
    p.str(1, 0, 0x14);          /* 先清一次残留挂起（配引脚时产生的边沿） */
    p.str(1, 0);                /* 开线 0 中断 */
    p.str(1, 0, 0x08);          /* RTSR：上升沿 */
    p.str(1, 0, 0x0C);          /* FTSR：下降沿 */
    p.ldr(0, 0xE000E100);       /* NVIC_ISER0 */
    p.ldr(1, 1 << 6);           /* EXTI0_IRQn = 6 */
    p.str(1, 0);
    p.label('loop');
    p.b('loop');

    var h = new Prog(HANDLER_BASE);
    h.ldr(0, 0x40010414);       /* EXTI_PR：写 1 清挂起 */
    h.ldr(1, 1);
    h.str(1, 0);
    h.ldr(0, 0x4001100C);       /* GPIOC_ODR */
    h.ldrReg(1, 0, 0);
    h.ldr(2, 1 << 13);          /* PC13 翻转 */
    h.eors(1, 2);
    h.str(1, 0);
    h.ldr(0, 0x20000000);       /* 中断计数 */
    h.ldrReg(1, 0, 0);
    h.adds(1, 1);
    h.str(1, 0);
    h.bx(14);
    return {
      name: 'EXTI',
      flash: image(CODE_BASE, { 22: HANDLER_BASE }, [chunk(CODE_BASE, p), chunk(HANDLER_BASE, h)])
    };
  }

  /* ADC1：PA4 模拟输入（ADC_IN4）接板上电位器，ADCCLK = 72/6 = 12 MHz。
     规则序列 1 个通道、55.5 周期采样、连续 + 软件触发，主循环轮询 EOC 取 DR，
     结果存 0x20000004、次数存 0x20000008；转换值过半量程就点亮 PC13。 */
  function buildAdc() {
    var p = new Prog();
    p.ldr(0, 0x40021000);       /* RCC_CR */
    p.ldr(1, 0x01010000);       /* HSEON | PLLON */
    p.str(1, 0);
    p.ldr(0, 0x40021004);       /* RCC_CFGR */
    p.ldr(1, 0x001D8402);       /* 同默认时钟，但 ADCPRE=10 → ADCCLK = PCLK2/6 */
    p.str(1, 0);
    p.ldr(3, 200);              /* 等 PLL 锁定（模型里就绪位立即可用，留延时形态） */
    p.label('pllwait');
    p.subs(3, 1);
    p.bne('pllwait');
    p.ldr(0, 0x40021018);       /* RCC_APB2ENR */
    p.ldr(1, (1 << 2) | (1 << 4) | (1 << 9));   /* IOPAEN | IOPCEN | ADC1EN */
    p.str(1, 0);
    p.ldr(0, 0x40010800);       /* GPIOA_CRL */
    p.ldr(1, 0x44404444);       /* PA4 模拟输入（MODE=00 CNF=00），其余浮空输入 */
    p.str(1, 0);
    p.ldr(0, 0x40011004);       /* GPIOC_CRH */
    p.ldr(1, 0x44244444);       /* PC13 推挽输出 2 MHz */
    p.str(1, 0);

    p.ldr(0, 0x40012400);       /* r0 固定为 ADC1 基址 */
    p.movs(1, 1);
    p.str(1, 0, 8);             /* CR2 = ADON，给 ADC 上电 */
    p.ldr(3, 60);               /* tSTAB ≈ 1 µs */
    p.label('stabwait');
    p.subs(3, 1);
    p.bne('stabwait');

    p.ldr(1, 0x9);              /* ADON | RSTCAL：复位校准 */
    p.str(1, 0, 8);
    p.ldr(1, 0x5);              /* ADON | CAL：启动校准，位由硬件自清 */
    p.str(1, 0, 8);
    p.label('calwait');         /* 等 CAL 自清，校准没完不能启动转换 */
    p.ldrReg(1, 0, 8);
    p.lsrs(1, 1, 2);            /* CAL 挪到 bit0 */
    p.lsls(1, 1, 31);
    p.cmp(1, 0);
    p.bne('calwait');

    p.ldr(1, 5 << 12);          /* SMPR2：通道 4 采样 55.5 周期 */
    p.str(1, 0, 0x10);
    p.movs(1, 0);
    p.str(1, 0, 0x2C);          /* SQR1：L=0，规则序列 1 个通道 */
    p.movs(1, 4);
    p.str(1, 0, 0x34);          /* SQR3：SQ1 = 通道 4 */
    p.ldr(1, 0x4E0003);         /* ADON | CONT | EXTSEL=111 | SWSTART */
    p.str(1, 0, 8);

    p.label('loop');
    p.ldrReg(1, 0, 0);          /* SR */
    p.lsrs(1, 1, 1);            /* EOC 挪到 bit0 */
    p.lsls(1, 1, 31);           /* 再推到最高位，用 Z 标志判 EOC */
    p.cmp(1, 0);
    p.bne('sample');
    p.b('loop');

    p.label('sample');
    p.ldrReg(2, 0, 0x4C);       /* DR：读走就清 EOC */
    p.ldr(3, 0x20000004);
    p.str(2, 3, 0);             /* 存最近一次转换值 */
    p.ldr(3, 0x20000008);
    p.ldrReg(4, 3, 0);
    p.adds(4, 1);
    p.str(4, 3, 0);             /* 转换次数加一 */

    p.lsrs(2, 2, 11);           /* 取 bit11：是否过半量程（空载 1.65 V） */
    p.lsls(2, 2, 31);
    p.cmp(2, 0);
    p.bne('lit');
    p.ldr(3, 0x40011010);       /* GPIOC_BSRR */
    p.ldr(4, 1 << 13);          /* 置位 ODR → PC13 灭 */
    p.str(4, 3, 0);
    p.b('loop');

    p.label('lit');
    p.ldr(3, 0x40011010);
    p.ldr(4, 1 << 29);          /* 复位 ODR → PC13 亮 */
    p.str(4, 3, 0);
    p.b('loop');
    return {
      name: 'ADC',
      flash: image(CODE_BASE, {}, [chunk(CODE_BASE, p)])
    };
  }

  /* SPI1：主机、软件管理 NSS、模式 0、8 位、SCK = 72/128 = 562.5 kHz。
     PA5 复用推挽当 SCK、PA7 复用推挽当 MOSI、PA6 浮空输入当 MISO。
     主循环交替发 0xA5 / 0x5A，等到 RXNE 读 DR（虚拟从机回环），
     收到的字节存 0x20000000、帧数存 0x20000004。 */
  function buildSpi() {
    var p = new Prog();
    setupClock(p);
    p.ldr(0, 0x40021018);       /* RCC_APB2ENR */
    p.ldr(1, (1 << 2) | (1 << 4) | (1 << 12));   /* IOPAEN | IOPCEN | SPI1EN */
    p.str(1, 0);
    p.ldr(0, 0x40010800);       /* GPIOA_CRL */
    p.ldr(1, 0xB4B44444);       /* PA5/PA7 复用推挽 50 MHz，其余浮空输入 */
    p.str(1, 0);
    p.ldr(0, 0x40011004);       /* GPIOC_CRH */
    p.ldr(1, 0x44244444);       /* PC13 推挽输出 2 MHz */
    p.str(1, 0);

    p.ldr(0, 0x40013000);       /* r0 固定为 SPI1 基址 */
    p.ldr(1, 0x374);            /* MSTR | SSM | SSI | SPE | BR=110（/128） */
    p.str(1, 0, 0);
    p.ldr(3, 0x40011010);       /* GPIOC_BSRR：亮灯表示在跑 */
    p.ldr(4, 1 << 29);
    p.str(4, 3, 0);

    p.label('loop');
    p.label('txwait');          /* 等 TXE（SR.bit1） */
    p.ldrReg(1, 0, 8);
    p.lsrs(1, 1, 1);
    p.lsls(1, 1, 31);
    p.cmp(1, 0);
    p.bne('txok');
    p.b('txwait');
    p.label('txok');

    p.ldr(3, 0x2000000C);       /* 发送字节在 A5 / 5A 之间交替 */
    p.ldrReg(4, 3, 0);
    p.adds(4, 1);
    p.str(4, 3, 0);
    p.lsls(4, 4, 31);
    p.cmp(4, 0);
    p.bne('odd');
    p.movs(2, 0x5A);
    p.b('send');
    p.label('odd');
    p.movs(2, 0xA5);
    p.label('send');
    p.str(2, 0, 0xC);           /* DR：写进去就开一帧 */

    p.label('rxwait');          /* 等 RXNE（SR.bit0） */
    p.ldrReg(1, 0, 8);
    p.lsls(1, 1, 31);
    p.cmp(1, 0);
    p.bne('rxok');
    p.b('rxwait');
    p.label('rxok');
    p.ldrReg(2, 0, 0xC);        /* 读 DR：清 RXNE */
    p.ldr(3, 0x20000000);
    p.str(2, 3, 0);             /* 存收到的字节 */
    p.ldr(3, 0x20000004);
    p.ldrReg(4, 3, 0);
    p.adds(4, 1);
    p.str(4, 3, 0);             /* 帧数加一 */
    p.b('loop');
    return {
      name: 'SPI',
      flash: image(CODE_BASE, {}, [chunk(CODE_BASE, p)])
    };
  }

  /* 轮询 I2C_SR1 的某一位直到置 1；r0 必须固定为 I2C1 基址，只用 r1 作临时寄存器 */
  function waitI2cBit(p, tag, bit) {
    p.label(tag + 'w');
    p.ldrReg(1, 0, 0x14);
    p.lsrs(1, 1, bit);
    p.lsls(1, 1, 31);
    p.cmp(1, 0);
    p.bne(tag + 'x');
    p.b(tag + 'w');
    p.label(tag + 'x');
  }

  /* USART2 + USART3：36 MHz PCLK1、115200 8N1（BRR=0x138）。
     PA2 复用推挽发 USART2，PB10 复用推挽发 USART3，各发一行启动信息。 */
  function buildUart2() {
    var p = new Prog();
    setupClock(p);
    p.ldr(0, 0x40021018);       /* RCC_APB2ENR */
    p.ldr(1, (1 << 0) | (1 << 2) | (1 << 3));   /* AFIOEN | IOPAEN | IOPBEN */
    p.str(1, 0);
    p.ldr(0, 0x4002101C);       /* RCC_APB1ENR */
    p.ldr(1, (1 << 17) | (1 << 18));            /* USART2EN | USART3EN */
    p.str(1, 0);

    p.ldr(0, 0x40010800);       /* GPIOA_CRL */
    p.ldr(1, 0x44444B44);       /* PA2 复用推挽 50 MHz（USART2_TX），PA3 浮空输入 */
    p.str(1, 0);
    p.ldr(0, 0x40010C04);       /* GPIOB_CRH */
    p.ldr(1, 0x44444B44);       /* PB10 复用推挽 50 MHz（USART3_TX），PB11 浮空输入 */
    p.str(1, 0);

    /* USART2：36 MHz / 115200 → 0x138 */
    p.ldr(0, 0x40004408);
    p.ldr(1, 0x138);
    p.str(1, 0);
    p.ldr(0, 0x4000440C);
    p.ldr(1, 0x2008);           /* UE | TE */
    p.str(1, 0);
    p.ldr(0, 0x40004404);
    var text2 = 'USART2 OK 115200\r\n';
    for (var i = 0; i < text2.length; i++) {
      p.movs(1, text2.charCodeAt(i));
      p.str(1, 0);
    }

    /* USART3：同一组时钟与波特率 */
    p.ldr(0, 0x40004808);
    p.ldr(1, 0x138);
    p.str(1, 0);
    p.ldr(0, 0x4000480C);
    p.ldr(1, 0x2008);
    p.str(1, 0);
    p.ldr(0, 0x40004804);
    var text3 = 'USART3 OK 115200\r\n';
    for (var j = 0; j < text3.length; j++) {
      p.movs(1, text3.charCodeAt(j));
      p.str(1, 0);
    }
    p.label('end');
    p.b('end');
    return {
      name: 'USART2/3',
      flash: image(CODE_BASE, {}, [chunk(CODE_BASE, p)])
    };
  }

  /* I2C1 + 板载 AT24C02：PB6=SCL、PB7=SDA 复用开漏，100 kHz 标准模式。
     流程：START→0xA0→字地址 0x10→写 0x5A→STOP → 等 1 ms 写周期 →
     读回：START→0xA0→0x10→重复 START→0xA1→读 1 字节（NACK）→STOP。
     读回值存 0x20000000；与 0x5A 一致则点亮 PC13（低电平点亮），不一致保持灭。 */
  function buildI2c() {
    var p = new Prog();
    setupClock(p);
    p.ldr(0, 0x40021018);       /* RCC_APB2ENR */
    p.ldr(1, (1 << 0) | (1 << 3) | (1 << 4));   /* AFIOEN | IOPBEN | IOPCEN */
    p.str(1, 0);
    p.ldr(0, 0x4002101C);       /* RCC_APB1ENR */
    p.ldr(1, 1 << 21);          /* I2C1EN */
    p.str(1, 0);

    p.ldr(0, 0x40010C00);       /* GPIOB_CRL */
    p.ldr(1, 0xFF444444);       /* PB6/PB7 复用开漏 50 MHz，其余浮空输入 */
    p.str(1, 0);
    p.ldr(0, 0x40011004);       /* GPIOC_CRH */
    p.ldr(1, 0x44244444);       /* PC13 推挽输出 2 MHz，驱动 LED */
    p.str(1, 0);

    p.ldr(0, 0x40005400);       /* r0 固定为 I2C1 基址 */
    p.ldr(1, 0x24);             /* CR2.FREQ = 36（36 MHz） */
    p.str(1, 0, 0x04);
    p.ldr(1, 180);              /* CCR = 180 → 36 MHz / (2×180) = 100 kHz */
    p.str(1, 0, 0x1C);
    p.ldr(1, 37);               /* TRISE = 36 + 1 */
    p.str(1, 0, 0x20);
    p.ldr(1, 0x0401);           /* CR1：PE | ACK */
    p.str(1, 0, 0x00);

    /* ---- 写：0x10 ← 0x5A ---- */
    p.ldr(1, 0x0501);           /* PE | ACK | START */
    p.str(1, 0, 0x00);
    waitI2cBit(p, 'sb1', 0);    /* SB */
    p.ldr(1, 0xA0);             /* 写地址 0x50<<1 */
    p.str(1, 0, 0x10);
    waitI2cBit(p, 'ad1', 1);    /* ADDR */
    p.ldrReg(1, 0, 0x14);       /* 读 SR1 再读 SR2 清 ADDR */
    p.ldrReg(1, 0, 0x18);
    p.ldr(1, 0x10);             /* 字地址 */
    p.str(1, 0, 0x10);
    waitI2cBit(p, 'tx1', 7);    /* TxE */
    p.ldr(1, 0x5A);             /* 数据 */
    p.str(1, 0, 0x10);
    waitI2cBit(p, 'bt1', 2);    /* BTF：字节写完 */
    p.ldr(1, 0x0601);           /* PE | ACK | STOP */
    p.str(1, 0, 0x00);
    p.ldr(1, 0x0401);           /* 恢复 PE | ACK，准备读 */
    p.str(1, 0, 0x00);

    /* 等 1 ms 写周期：72 MHz 下约 26000×3 周期 */
    p.ldr(3, 26000);
    p.label('wdelay');
    p.subs(3, 1);
    p.bne('wdelay');

    /* ---- 读回：0x10 → 1 字节 ---- */
    p.ldr(1, 0x0501);
    p.str(1, 0, 0x00);
    waitI2cBit(p, 'sb2', 0);
    p.ldr(1, 0xA0);
    p.str(1, 0, 0x10);
    waitI2cBit(p, 'ad2', 1);
    p.ldrReg(1, 0, 0x14);
    p.ldrReg(1, 0, 0x18);
    p.ldr(1, 0x10);
    p.str(1, 0, 0x10);
    waitI2cBit(p, 'tx2', 7);

    p.ldr(1, 0x0501);           /* 重复 START */
    p.str(1, 0, 0x00);
    waitI2cBit(p, 'sb3', 0);
    p.ldr(1, 0xA1);             /* 读地址 0x50<<1 | 1 */
    p.str(1, 0, 0x10);
    waitI2cBit(p, 'ad3', 1);
    p.ldrReg(1, 0, 0x14);
    p.ldrReg(1, 0, 0x18);

    p.ldr(1, 0x0001);           /* 清 ACK：最后一字节回 NACK */
    p.str(1, 0, 0x00);
    p.ldrReg(2, 0, 0x10);       /* 读 DR → r2 */
    p.ldr(1, 0x0201);           /* PE | STOP */
    p.str(1, 0, 0x00);

    p.ldr(5, 0x20000000);
    p.str(2, 5, 0);             /* 读回值存 0x20000000，界面可查 */

    p.ldr(1, 0x5A);
    p.eors(2, 1);               /* 相等则 Z=1 */
    p.cmp(2, 0);
    p.bne('fail');
    p.ldr(3, 0x40011010);       /* 成功：PC13 低电平点亮 LED */
    p.ldr(4, 1 << 29);
    p.str(4, 3, 0);
    p.b('end');
    p.label('fail');
    p.ldr(3, 0x40011010);       /* 失败：PC13 高电平灭灯 */
    p.ldr(4, 1 << 13);
    p.str(4, 3, 0);
    p.label('end');
    p.b('end');
    return {
      name: 'I2C',
      flash: image(CODE_BASE, {}, [chunk(CODE_BASE, p)])
    };
  }

  /* TIM3 + TIM4：TIM3 CH1/CH2（PA6/PA7）输出 20% / 60%，1 kHz；
     TIM4 CH3/CH4（PB8/PB9）输出 50% / 75%，500 Hz；两路都开更新中断
     （异常 45 / 46），处理函数清 UIF 并分别给 0x20000000 / 0x20000004 计数加一。 */
  function buildTim34() {
    var p = new Prog();
    setupClock(p);
    p.ldr(0, 0x40021018);       /* RCC_APB2ENR */
    p.ldr(1, (1 << 2) | (1 << 3));   /* IOPAEN | IOPBEN */
    p.str(1, 0);
    p.ldr(0, 0x4002101C);       /* RCC_APB1ENR */
    p.ldr(1, (1 << 1) | (1 << 2));   /* TIM3EN | TIM4EN */
    p.str(1, 0);
    p.ldr(0, 0x40010800);       /* GPIOA_CRL */
    p.ldr(1, 0xBB444444);       /* PA6 / PA7 复用推挽 50 MHz */
    p.str(1, 0);
    p.ldr(0, 0x40010C04);       /* GPIOB_CRH */
    p.ldr(1, 0x444444BB);       /* PB8 / PB9 复用推挽 50 MHz */
    p.str(1, 0);

    /* TIM3：72 MHz / 72 / 1000 = 1 kHz，CH1 20%、CH2 60% */
    p.ldr(0, 0x40000400);
    p.ldr(1, 71);
    p.str(1, 0, 0x28);          /* PSC */
    p.ldr(1, 999);
    p.str(1, 0, 0x2C);          /* ARR */
    p.ldr(1, 200);
    p.str(1, 0, 0x34);          /* CCR1：20% */
    p.ldr(1, 600);
    p.str(1, 0, 0x38);          /* CCR2：60% */
    p.ldr(1, 0x6868);
    p.str(1, 0, 0x18);          /* CCMR1：CH1/CH2 PWM1 + 预装载 */
    p.ldr(1, 0x0011);
    p.str(1, 0, 0x20);          /* CCER：CC1E | CC2E */
    p.ldr(1, 1);
    p.str(1, 0, 0x14);          /* UG */
    p.ldr(1, 1);
    p.str(1, 0, 0x0C);          /* DIER：UIE */
    p.ldr(1, 0x0081);
    p.str(1, 0, 0x00);          /* CR1：CEN | ARPE */

    /* TIM4：72 MHz / 72 / 2000 = 500 Hz，CH3 50%、CH4 75% */
    p.ldr(0, 0x40000800);
    p.ldr(1, 71);
    p.str(1, 0, 0x28);
    p.ldr(1, 1999);
    p.str(1, 0, 0x2C);
    p.ldr(1, 1000);
    p.str(1, 0, 0x3C);          /* CCR3：50% */
    p.ldr(1, 1500);
    p.str(1, 0, 0x40);          /* CCR4：75% */
    p.ldr(1, 0x6868);
    p.str(1, 0, 0x1C);          /* CCMR2：CH3/CH4 PWM1 + 预装载 */
    p.ldr(1, 0x1100);
    p.str(1, 0, 0x20);          /* CCER：CC3E | CC4E */
    p.ldr(1, 1);
    p.str(1, 0, 0x14);          /* UG */
    p.ldr(1, 1);
    p.str(1, 0, 0x0C);          /* DIER：UIE */
    p.ldr(1, 0x0081);
    p.str(1, 0, 0x00);

    p.ldr(0, 0xE000E100);       /* NVIC_ISER0 */
    p.ldr(1, (1 << 29) | (1 << 30));   /* TIM3_IRQn | TIM4_IRQn */
    p.str(1, 0);
    p.label('loop');
    p.b('loop');

    var h3 = new Prog(HANDLER_BASE);
    h3.ldr(0, 0x40000410);      /* TIM3_SR */
    h3.movs(1, 0);
    h3.str(1, 0, 0);
    h3.ldr(0, 0x20000000);
    h3.ldrReg(1, 0, 0);
    h3.adds(1, 1);
    h3.str(1, 0, 0);
    h3.bx(14);

    var h4 = new Prog(HANDLER_BASE + 0x40);
    h4.ldr(0, 0x40000810);      /* TIM4_SR */
    h4.movs(1, 0);
    h4.str(1, 0, 0);
    h4.ldr(0, 0x20000004);
    h4.ldrReg(1, 0, 0);
    h4.adds(1, 1);
    h4.str(1, 0, 0);
    h4.bx(14);

    return {
      name: 'TIM3/4',
      flash: image(CODE_BASE, { 45: HANDLER_BASE, 46: HANDLER_BASE + 0x40 },
        [chunk(CODE_BASE, p), chunk(HANDLER_BASE, h3), chunk(HANDLER_BASE + 0x40, h4)])
    };
  }

  /* USART1 RX 中断回显：72 MHz、115200 8N1，UE | TE | RE | RXNEIE。
     上电先发一行 ready；之后每收到一个字节进异常 53，读 DR 再写回 DR 原样回显，
     并把回显次数累加到 0x20000000。板级面板向 USART1 RX 注入文本即可看到效果。 */
  function buildUartRx() {
    var p = new Prog();
    setupClock(p);
    p.ldr(0, 0x40021018);       /* RCC_APB2ENR */
    p.ldr(1, (1 << 2) | (1 << 14));   /* IOPAEN | USART1EN */
    p.str(1, 0);
    p.ldr(0, 0x40010804);       /* GPIOA_CRH */
    p.ldr(1, 0x444444B4);       /* PA9 复用推挽 50 MHz，PA10 浮空输入 */
    p.str(1, 0);
    p.ldr(0, 0x40013808);       /* BRR */
    p.ldr(1, 0x271);            /* 72 MHz / 115200 */
    p.str(1, 0);
    p.ldr(0, 0x4001380C);       /* CR1 */
    p.ldr(1, 0x202C);           /* UE | TE | RE | RXNEIE */
    p.str(1, 0);
    p.ldr(0, 0x40013804);       /* DR */
    var text = 'RX echo ready\r\n';
    for (var i = 0; i < text.length; i++) {
      p.movs(1, text.charCodeAt(i));
      p.str(1, 0);
    }
    p.ldr(0, 0xE000E104);       /* NVIC_ISER1：IRQ 32~63 */
    p.ldr(1, 1 << (37 - 32));   /* USART1_IRQn = 37 → bit5 */
    p.str(1, 0);
    p.label('end');
    p.b('end');

    var h = new Prog(HANDLER_BASE);
    h.ldr(0, 0x40013800);       /* USART1_BASE */
    h.ldrReg(1, 0, 0x04);       /* 读 DR：取走接收字节并清 RXNE */
    h.str(1, 0, 0x04);          /* 写 DR：原样回显 */
    h.ldr(2, 0x20000000);
    h.ldrReg(3, 2, 0);
    h.adds(3, 1);
    h.str(3, 2, 0);             /* 回显计数加一 */
    h.bx(14);
    return {
      name: 'USART1 RX',
      flash: image(CODE_BASE, { 53: HANDLER_BASE }, [chunk(CODE_BASE, p), chunk(HANDLER_BASE, h)])
    };
  }

  /* 74HC595 + 74HC138 扫描数码管 + 无源蜂鸣器：
     PA8/PA11/PA12 = 74HC138 的 A/B/C 位选，PB12/PB13/PB14 = 74HC595 的 SER/SRCLK/RCLK，
     PB15 翻转驱动蜂鸣器。先把 8 位段码（1~8）逐位串行移入并锁存，
     然后进入死循环：PB15 高/低各延时约 0.5 ms（约 1 kHz 方波）。 */
  function buildDisplay() {
    var p = new Prog();
    setupClock(p);
    p.ldr(0, 0x40021018);       /* RCC_APB2ENR */
    p.ldr(1, (1 << 2) | (1 << 3));   /* IOPAEN | IOPBEN */
    p.str(1, 0);
    p.ldr(0, 0x40010804);       /* GPIOA_CRH：PA8/PA11/PA12 推挽输出 50 MHz */
    p.ldr(1, 0x44433443);
    p.str(1, 0);
    p.ldr(0, 0x40010C04);       /* GPIOB_CRH：PB12~PB15 推挽输出 50 MHz */
    p.ldr(1, 0x33334444);
    p.str(1, 0);

    p.ldr(7, 0x40010C10);       /* r7 = GPIOB_BSRR */
    p.ldr(4, 0x4001080C);       /* r4 = GPIOA_ODR（位选输出） */
    var codes = [0x06, 0x5B, 0x4F, 0x66, 0x6D, 0x7D, 0x07, 0x7F];   /* 1~8 的共阴段码 */
    for (var i = 0; i < 8; i++) {
      var sel = ((i & 1) ? (1 << 8) : 0) | ((i & 2) ? (1 << 11) : 0) | ((i & 4) ? (1 << 12) : 0);
      p.ldr(1, sel);
      p.str(1, 4, 0);           /* A0/A1/A2 → 选中第 i 位 */
      p.movs(5, codes[i]);
      p.lsls(5, 5, 24);         /* 段码挪到高 8 位：之后每次左移 1 位，最高位进进位 */
      p.movs(6, 8);
      var tag = 'd' + i;
      p.label(tag + 'bit');
      p.lsls(5, 5, 1);          /* 最高位移进进位标志，相当于先送 bit7 */
      p.bcc(tag + 'zero');
      p.ldr(1, 1 << 12);        /* SER=1 */
      p.str(1, 7, 0);
      p.b(tag + 'ds');
      p.label(tag + 'zero');
      p.ldr(1, 1 << (12 + 16)); /* SER=0 */
      p.str(1, 7, 0);
      p.label(tag + 'ds');
      p.ldr(1, 1 << 13);        /* SRCLK 上升沿移入 */
      p.str(1, 7, 0);
      p.ldr(1, 1 << (13 + 16));
      p.str(1, 7, 0);
      p.subs(6, 1);
      p.bne(tag + 'bit');
      p.ldr(1, 1 << 14);        /* RCLK 上升沿锁存到段输出 */
      p.str(1, 7, 0);
      p.ldr(1, 1 << (14 + 16));
      p.str(1, 7, 0);
    }

    p.label('buzz');            /* 主循环：PB15 方波，半周期 9000 × 4 = 36000 周期 ≈ 0.5 ms */
    p.ldr(1, 1 << 15);
    p.str(1, 7, 0);
    p.ldr(3, 9000);
    p.label('buzzhi');
    p.subs(3, 1);
    p.bne('buzzhi');
    p.ldr(1, 1 << (15 + 16));
    p.str(1, 7, 0);
    p.ldr(3, 9000);
    p.label('buzzlo');
    p.subs(3, 1);
    p.bne('buzzlo');
    p.b('buzz');

    return {
      name: '数码管/蜂鸣器',
      flash: image(CODE_BASE, {}, [chunk(CODE_BASE, p)])
    };
  }

  /* 8×8 点阵：与数码管共用 74HC595（PB12/PB13/PB14）+ 74HC138（PA8/PA11/PA12）
     的显示总线，逐行移入 8 个行图案并锁存。行字节 bit7→bit0 对应屏幕左→右列，
     图案是一颗 8×8 爱心（40 个点亮像素）。 */
  function buildMatrix() {
    var p = new Prog();
    setupClock(p);
    p.ldr(0, 0x40021018);       /* RCC_APB2ENR */
    p.ldr(1, (1 << 2) | (1 << 3));   /* IOPAEN | IOPBEN */
    p.str(1, 0);
    p.ldr(0, 0x40010804);       /* GPIOA_CRH：PA8/PA11/PA12 推挽输出 50 MHz */
    p.ldr(1, 0x44433443);
    p.str(1, 0);
    p.ldr(0, 0x40010C04);       /* GPIOB_CRH：PB12~PB15 推挽输出 50 MHz */
    p.ldr(1, 0x33334444);
    p.str(1, 0);

    p.ldr(7, 0x40010C10);       /* r7 = GPIOB_BSRR */
    p.ldr(4, 0x4001080C);       /* r4 = GPIOA_ODR（位选输出） */
    var rows = [0x66, 0xFF, 0xFF, 0xFF, 0x7E, 0x3C, 0x18, 0x00];
    for (var i = 0; i < 8; i++) {
      var sel = ((i & 1) ? (1 << 8) : 0) | ((i & 2) ? (1 << 11) : 0) | ((i & 4) ? (1 << 12) : 0);
      p.ldr(1, sel);
      p.str(1, 4, 0);           /* A0/A1/A2 → 选中第 i 行 */
      p.movs(5, rows[i]);
      p.lsls(5, 5, 24);         /* 行图案挪到高 8 位，之后逐位左移进进位 */
      p.movs(6, 8);
      var tag = 'm' + i;
      p.label(tag + 'bit');
      p.lsls(5, 5, 1);
      p.bcc(tag + 'zero');
      p.ldr(1, 1 << 12);        /* SER=1 */
      p.str(1, 7, 0);
      p.b(tag + 'ds');
      p.label(tag + 'zero');
      p.ldr(1, 1 << (12 + 16)); /* SER=0 */
      p.str(1, 7, 0);
      p.label(tag + 'ds');
      p.ldr(1, 1 << 13);        /* SRCLK 上升沿移入 */
      p.str(1, 7, 0);
      p.ldr(1, 1 << (13 + 16));
      p.str(1, 7, 0);
      p.subs(6, 1);
      p.bne(tag + 'bit');
      p.ldr(1, 1 << 14);        /* RCLK 上升沿锁存到点阵行输出 */
      p.str(1, 7, 0);
      p.ldr(1, 1 << (14 + 16));
      p.str(1, 7, 0);
    }
    p.label('end');
    p.b('end');
    return {
      name: '8×8 点阵',
      flash: image(CODE_BASE, {}, [chunk(CODE_BASE, p)])
    };
  }

  /* 输出两个 ASCII 数字（BCD 字节的高/低半字节），r0 指向 USART1_DR */
  function emitRtcDigits(p, reg) {
    p.lsrs(5, reg, 4);
    p.lsls(5, 5, 28);
    p.lsrs(5, 5, 28);
    p.adds(5, 48);
    p.str(5, 0, 0);
    p.lsls(5, reg, 28);
    p.lsrs(5, 5, 28);
    p.adds(5, 48);
    p.str(5, 0, 0);
  }

  function emitRtcChar(p, code) {
    p.movs(5, code);
    p.str(5, 0, 0);
  }

  /* I2C RTC（0x68，DS1307 兼容寄存器）：配置 I2C1 100 kHz + USART1 115200，
     从寄存器 0x00 起连续读秒/分/时 3 个 BCD 字节，存到 0x20000000 起三字，
     再把时:分:秒按 ASCII 从 USART1 输出（如 RTC 12:00:00\r\n）。 */
  function buildRtc() {
    var p = new Prog();
    setupClock(p);
    p.ldr(0, 0x40021018);       /* RCC_APB2ENR */
    p.ldr(1, (1 << 2) | (1 << 3) | (1 << 14));   /* IOPAEN | IOPBEN | USART1EN */
    p.str(1, 0);
    p.ldr(0, 0x4002101C);       /* RCC_APB1ENR */
    p.ldr(1, 1 << 21);          /* I2C1EN */
    p.str(1, 0);
    p.ldr(0, 0x40010804);       /* GPIOA_CRH：PA9 TX 复用推挽，PA10 浮空 */
    p.ldr(1, 0x444444B4);
    p.str(1, 0);
    p.ldr(0, 0x40010C00);       /* GPIOB_CRL：PB6/PB7 复用开漏 50 MHz */
    p.ldr(1, 0xFF444444);
    p.str(1, 0);
    p.ldr(0, 0x40013808);       /* USART1_BRR：72 MHz / 115200 */
    p.ldr(1, 0x271);
    p.str(1, 0);
    p.ldr(0, 0x4001380C);       /* USART1_CR1：UE | TE */
    p.ldr(1, 0x2008);
    p.str(1, 0);

    p.ldr(0, 0x40005400);       /* I2C1 基址 */
    p.ldr(1, 0x24);             /* CR2.FREQ = 36 MHz */
    p.str(1, 0, 0x04);
    p.ldr(1, 180);              /* CCR = 180 → 100 kHz */
    p.str(1, 0, 0x1C);
    p.ldr(1, 37);               /* TRISE = 36 + 1 */
    p.str(1, 0, 0x20);
    p.ldr(1, 0x0401);           /* CR1：PE | ACK */
    p.str(1, 0, 0x00);

    p.ldr(1, 0x0501);           /* START */
    p.str(1, 0, 0x00);
    waitI2cBit(p, 'rsb1', 0);
    p.ldr(1, 0xD0);             /* 0x68<<1：写地址 */
    p.str(1, 0, 0x10);
    waitI2cBit(p, 'rad1', 1);
    p.ldrReg(1, 0, 0x14);       /* 读 SR1 再读 SR2 清 ADDR */
    p.ldrReg(1, 0, 0x18);
    p.movs(1, 0);               /* 字地址 0x00：秒寄存器 */
    p.str(1, 0, 0x10);
    waitI2cBit(p, 'rtx1', 7);
    p.ldr(1, 0x0501);           /* 重复 START */
    p.str(1, 0, 0x00);
    waitI2cBit(p, 'rsb2', 0);
    p.ldr(1, 0xD1);             /* 0x68<<1 | 1：读地址 */
    p.str(1, 0, 0x10);
    waitI2cBit(p, 'rad2', 1);
    p.ldrReg(1, 0, 0x14);
    p.ldrReg(1, 0, 0x18);
    p.ldrReg(2, 0, 0x10);       /* DR → r2：秒（自动预取分） */
    p.ldrReg(3, 0, 0x10);       /* DR → r3：分（自动预取时） */
    p.ldr(1, 0x0001);           /* 清 ACK：最后 1 字节回 NACK */
    p.str(1, 0, 0x00);
    p.ldrReg(4, 0, 0x10);       /* DR → r4：时 */
    p.ldr(1, 0x0201);           /* PE | STOP */
    p.str(1, 0, 0x00);

    p.ldr(6, 0x20000000);
    p.str(2, 6, 0);             /* SRAM 记录原始 BCD：秒 / 分 / 时 */
    p.str(3, 6, 4);
    p.str(4, 6, 8);

    p.ldr(0, 0x40013804);       /* USART1_DR */
    emitRtcChar(p, 82);         /* R */
    emitRtcChar(p, 84);         /* T */
    emitRtcChar(p, 67);         /* C */
    emitRtcChar(p, 32);         /* 空格 */
    emitRtcDigits(p, 4);        /* 时 */
    emitRtcChar(p, 58);         /* : */
    emitRtcDigits(p, 3);        /* 分 */
    emitRtcChar(p, 58);         /* : */
    emitRtcDigits(p, 2);        /* 秒 */
    emitRtcChar(p, 13);
    emitRtcChar(p, 10);
    p.label('end');
    p.b('end');
    return {
      name: 'RTC 时钟',
      flash: image(CODE_BASE, {}, [chunk(CODE_BASE, p)])
    };
  }

  /* 72 MHz 下延时约 us 微秒：SUBS(1)+BNE(3)=4 周期/拍 */
  function emitDelayUs(p, tag, us) {
    var n = Math.max(1, Math.round(us * 72 / 4));
    p.ldr(1, n);
    p.label(tag);
    p.subs(1, 1);
    p.bne(tag);
  }

  /* DHT11 温湿度：PC15 单总线。起始拉低 20 ms，释放后按「等低→等高→延时 40us→采样」
     读 40 位（每字节高位先发）存到 0x20000000 起 5 个字，最后一个字是校验和；
     再把前 4 字节求和取低 8 位与校验和比较，结果写入 0x20000014（1=通过）。 */
  function buildDht() {
    var p = new Prog();
    setupClock(p);
    p.ldr(0, 0x40021018);       /* RCC_APB2ENR：GPIOCEN */
    p.ldr(1, 1 << 4);
    p.str(1, 0);
    p.ldr(0, 0x40011004);       /* GPIOC_CRH：PC15 推挽输出 50 MHz，PC14 浮空 */
    p.ldr(1, 0x34444444);
    p.str(1, 0);
    p.ldr(0, 0x4001100C);       /* r0 = GPIOC_ODR */
    p.movs(1, 0);
    p.str(1, 0, 0);             /* PC15 拉低，起始信号 */
    emitDelayUs(p, 'dhtstart', 20000);
    p.ldr(1, 1 << 15);
    p.str(1, 0, 0);             /* 释放，外部上拉拉高 */
    p.ldr(7, 0x40011008);       /* r7 = GPIOC_IDR */

    /* 等传感器响应低电平（80us），再等它拉高（80us） */
    p.label('dhtwl0');
    p.ldrReg(3, 7, 0);
    p.lsls(3, 3, 16);           /* PC15 → bit31 */
    p.lsrs(3, 3, 31);           /* 清掉其它引脚位，只留 0/1 */
    p.cmp(3, 0);
    p.bne('dhtwl0');
    p.label('dhtwh0');
    p.ldrReg(3, 7, 0);
    p.lsls(3, 3, 16);
    p.lsrs(3, 3, 31);
    p.cmp(3, 0);
    p.beq('dhtwh0');

    p.ldr(6, 0x20000000);       /* SRAM 存储指针 */
    p.movs(4, 5);               /* 5 字节 */
    p.label('dhtbyte');
    p.movs(5, 0);               /* 当前字节 */
    p.movs(2, 8);               /* 8 位 */
    p.label('dhtbit');
    p.label('dhtwl');
    p.ldrReg(3, 7, 0);
    p.lsls(3, 3, 16);
    p.lsrs(3, 3, 31);
    p.cmp(3, 0);
    p.bne('dhtwl');             /* 等 50us 低电平结束 */
    p.label('dhtwh');
    p.ldrReg(3, 7, 0);
    p.lsls(3, 3, 16);
    p.lsrs(3, 3, 31);
    p.cmp(3, 0);
    p.beq('dhtwh');             /* 等高电平开始 */
    emitDelayUs(p, 'dhtdl', 40);   /* 40us 后采样：高=1，低=0 */
    p.ldrReg(3, 7, 0);
    p.lsls(3, 3, 16);
    p.lsrs(3, 3, 31);
    p.lsls(5, 5, 1);
    p.cmp(3, 0);
    p.beq('dhtnoadd');
    p.adds(5, 1);
    p.label('dhtnoadd');
    p.subs(2, 1);
    p.bne('dhtbit');
    p.str(5, 6, 0);
    p.adds(6, 4);
    p.subs(4, 1);
    p.bne('dhtbyte');

    /* 校验和：sum(bytes[0..3]) & 0xFF == bytes[4] */
    p.ldr(0, 0x20000000);
    p.ldrReg(1, 0, 0x00);
    p.ldrReg(2, 0, 0x04);
    p.addReg(1, 1, 2);
    p.ldrReg(2, 0, 0x08);
    p.addReg(1, 1, 2);
    p.ldrReg(2, 0, 0x0C);
    p.addReg(1, 1, 2);
    p.lsls(1, 1, 24);
    p.lsrs(1, 1, 24);
    p.ldrReg(2, 0, 0x10);
    p.lsls(2, 2, 24);
    p.lsrs(2, 2, 24);
    p.movs(4, 0);
    p.eors(2, 1);               /* 相等则 Z=1 */
    p.bne('dhtfail');
    p.movs(4, 1);
    p.label('dhtfail');
    p.str(4, 0, 0x14);          /* 0x20000014：校验结果 1/0 */
    p.label('dhtdone');
    p.b('dhtdone');
    return {
      name: 'DHT11',
      flash: image(CODE_BASE, {}, [chunk(CODE_BASE, p)])
    };
  }

  /* DS18B20 1-Wire：PC14。复位（480us）+ 0xCC/0x44 启动转换，再复位 + 0xCC/0xBE
     读 9 字节暂存器（LSB 先发），逐位反转后存到 0x20000000 起 9 个字。 */
  function emitOwWriteByte(p, tag, value) {
    p.movs(5, value);
    p.movs(2, 8);
    p.label(tag + 'loop');
    p.lsls(3, 5, 31);           /* 取 r5 最低位到 bit31 */
    p.cmp(3, 0);
    p.beq(tag + 'zero');
    /* 写 1：拉低 6us → 释放 → 等 64us（总槽约 70us） */
    p.movs(1, 0);
    p.str(1, 0, 0);
    emitDelayUs(p, tag + 'd1', 6);
    p.str(6, 0, 0);             /* r6 = 高电平掩码 1<<14 */
    emitDelayUs(p, tag + 'd2', 64);
    p.b(tag + 'next');
    p.label(tag + 'zero');
    /* 写 0：拉低 60us → 释放 → 等 10us */
    p.movs(1, 0);
    p.str(1, 0, 0);
    emitDelayUs(p, tag + 'd3', 60);
    p.str(6, 0, 0);
    emitDelayUs(p, tag + 'd4', 10);
    p.label(tag + 'next');
    p.lsrs(5, 5, 1);            /* LSB 先发 */
    p.subs(2, 1);
    p.bne(tag + 'loop');
  }

  function buildDs18b20() {
    var p = new Prog();
    setupClock(p);
    p.ldr(0, 0x40021018);       /* RCC_APB2ENR：GPIOCEN */
    p.ldr(1, 1 << 4);
    p.str(1, 0);
    p.ldr(0, 0x40011004);       /* GPIOC_CRH：PC14 推挽输出 50 MHz */
    p.ldr(1, 0x43444444);
    p.str(1, 0);
    p.ldr(0, 0x4001100C);       /* r0 = GPIOC_ODR */
    p.ldr(6, 1 << 14);          /* r6 = 释放高电平掩码 */
    p.str(6, 0, 0);             /* 先释放总线 */

    /* 第一次复位脉冲：拉低 480us → 释放 → 等 70us 采样存在脉冲 → 补 410us */
    p.movs(1, 0);
    p.str(1, 0, 0);
    emitDelayUs(p, 'owr0a', 480);
    p.str(6, 0, 0);
    emitDelayUs(p, 'owr0b', 70);
    emitDelayUs(p, 'owr0c', 410);
    emitOwWriteByte(p, 'oww1', 0xCC);   /* Skip ROM */
    emitOwWriteByte(p, 'oww2', 0x44);   /* Convert T */

    /* 第二次复位脉冲，准备读暂存器 */
    p.movs(1, 0);
    p.str(1, 0, 0);
    emitDelayUs(p, 'owr1a', 480);
    p.str(6, 0, 0);
    emitDelayUs(p, 'owr1b', 70);
    emitDelayUs(p, 'owr1c', 410);
    emitOwWriteByte(p, 'oww3', 0xCC);
    emitOwWriteByte(p, 'oww4', 0xBE);   /* Read Scratchpad */

    /* 读 9 字节：每个读槽拉低 6us → 释放 → 等 9us 采样（距下降沿 15us）→ 45us 收尾 */
    p.ldr(6, 0x20000000);
    p.ldr(7, 0x40011008);       /* GPIOC_IDR */
    p.movs(4, 9);
    p.label('owrbyte');
    p.movs(5, 0);
    p.movs(2, 8);
    p.label('owrbit');
    p.movs(1, 0);
    p.str(1, 0, 0);
    emitDelayUs(p, 'owrd0', 6);
    p.ldr(1, 1 << 14);
    p.str(1, 0, 0);
    emitDelayUs(p, 'owrd1', 9);
    p.ldrReg(3, 7, 0);
    p.lsls(3, 3, 17);           /* PC14 → bit31 */
    p.lsrs(3, 3, 31);           /* 采样位 0/1 */
    p.lsls(5, 5, 1);
    p.addReg(5, 5, 3);          /* 先按接收顺序累加（高位先入） */
    emitDelayUs(p, 'owrd2', 45);
    p.subs(2, 1);
    p.bne('owrbit');
    /* 接收顺序是 LSB 先，反转 8 位还原成正常字节 */
    p.movs(3, 0);
    p.movs(2, 8);
    p.label('owrev');
    p.lsls(3, 3, 1);
    p.lsrs(5, 5, 1);            /* 移出的 LSB 进进位标志 */
    p.bcc('owrev0');
    p.adds(3, 1);
    p.label('owrev0');
    p.subs(2, 1);
    p.bne('owrev');
    p.str(3, 6, 0);
    p.adds(6, 4);
    p.subs(4, 1);
    p.bne('owrbyte');
    p.label('owdone');
    p.b('owdone');
    return {
      name: 'DS18B20',
      flash: image(CODE_BASE, {}, [chunk(CODE_BASE, p)])
    };
  }

  /* ---------- 2.3.38 高级外设示例 ---------- */

  /* TIM1 互补 PWM + 死区 + 刹车：
     部分重映射（AFIO_MAPR.TIM1_REMAP=01）：CH1 PA8 / CH1N PA7，CH2 PA9 / CH2N PB0，
     CH3 PA10 / CH3N PB1，BKIN PA6（低有效，板载 UI 的「刹车」按钮驱动）。
     72 MHz / 72 / 1000 = 1 kHz，三路主输出 60% / 40% / 20%，互补输出反相；
     DTG=100（约 1.39 µs 死区），BDTR 打开 MOE | AOE | BKE，刹车释放后下个更新自动恢复。 */
  function buildTim1() {
    var p = new Prog();
    setupClock(p);
    p.ldr(0, 0x40021018);       /* RCC_APB2ENR */
    p.ldr(1, (1 << 0) | (1 << 2) | (1 << 3) | (1 << 11));  /* AFIO | IOPA | IOPB | TIM1 */
    p.str(1, 0);
    p.ldr(0, 0x40010004);       /* AFIO_MAPR */
    p.ldr(1, 0x00004000);       /* TIM1_REMAP=01 部分重映射 */
    p.str(1, 0);
    p.ldr(0, 0x40010800);       /* GPIOA_CRL：PA7(CH1N) 复用推挽，PA6(BKIN) 浮空输入 */
    p.ldr(1, 0xB4444444);
    p.str(1, 0);
    p.ldr(0, 0x40010804);       /* GPIOA_CRH：PA8/PA9/PA10 复用推挽 50 MHz */
    p.ldr(1, 0x4444BBBB);
    p.str(1, 0);
    p.ldr(0, 0x40010C00);       /* GPIOB_CRL：PB0/PB1(CH2N/CH3N) 复用推挽 50 MHz */
    p.ldr(1, 0x444444BB);
    p.str(1, 0);

    p.ldr(0, 0x40012C00);       /* TIM1 基址 */
    p.ldr(1, 71);
    p.str(1, 0, 0x28);          /* PSC：72 MHz / 72 = 1 MHz */
    p.ldr(1, 999);
    p.str(1, 0, 0x2C);          /* ARR：1 MHz / 1000 = 1 kHz */
    p.ldr(1, 600);
    p.str(1, 0, 0x34);          /* CCR1：60% */
    p.ldr(1, 400);
    p.str(1, 0, 0x38);          /* CCR2：40% */
    p.ldr(1, 200);
    p.str(1, 0, 0x3C);          /* CCR3：20% */
    p.ldr(1, 0x6868);
    p.str(1, 0, 0x18);          /* CCMR1：CH1/CH2 PWM1 + 预装载 */
    p.ldr(1, 0x0068);
    p.str(1, 0, 0x1C);          /* CCMR2：CH3 PWM1 + 预装载 */
    p.ldr(1, 0x0555);
    p.str(1, 0, 0x20);          /* CCER：CH1/2/3 主输出 + 互补输出使能 */
    p.ldr(1, 0xD064);           /* BDTR：MOE | AOE | BKE | DTG=0x64（100 拍死区） */
    p.str(1, 0, 0x44);
    p.ldr(1, 1);
    p.str(1, 0, 0x14);          /* EGR：UG 装载影子寄存器 */
    p.ldr(1, 1);
    p.str(1, 0, 0x0C);          /* DIER：UIE */
    p.ldr(1, 0x0081);
    p.str(1, 0, 0x00);          /* CR1：CEN | ARPE */

    p.ldr(0, 0xE000E100);       /* NVIC_ISER0 */
    p.ldr(1, 1 << 25);          /* TIM1_UP_IRQn = 25 */
    p.str(1, 0);
    p.label('loop');
    p.b('loop');

    var h = new Prog(HANDLER_BASE);
    h.ldr(0, 0x40012C10);       /* TIM1_SR */
    h.movs(1, 0);
    h.str(1, 0, 0);
    h.ldr(0, 0x20000000);
    h.ldrReg(1, 0, 0);
    h.adds(1, 1);
    h.str(1, 0, 0);
    h.bx(14);
    return {
      name: 'TIM1 互补 PWM',
      flash: image(CODE_BASE, { 41: HANDLER_BASE }, [chunk(CODE_BASE, p), chunk(HANDLER_BASE, h)])
    };
  }

  /* 独立看门狗 IWDG：LSI 40 kHz / 32 = 1250 Hz，RLR=187 → 约 150 ms 超时。
     主循环每约 10 ms 翻转 PC13 并喂狗一次，喂狗次数存 0x20000000；
     按住 PA0（板载按键）时跳过喂狗，约 150 ms 后看门狗复位，复位原因记为 IWDG。 */
  function buildIwdg() {
    var p = new Prog();
    setupClock(p);
    p.ldr(0, 0x40021018);       /* RCC_APB2ENR */
    p.ldr(1, (1 << 2) | (1 << 4));   /* IOPAEN | IOPCEN */
    p.str(1, 0);
    p.ldr(0, 0x40010800);       /* GPIOA_CRL：PA0 上拉输入，其余浮空 */
    p.ldr(1, 0x44444448);
    p.str(1, 0);
    p.ldr(0, 0x40010810);       /* GPIOA_BSRR：PA0 上拉 */
    p.ldr(1, 1);
    p.str(1, 0);
    p.ldr(0, 0x40011004);       /* GPIOC_CRH：PC13 推挽输出 */
    p.ldr(1, 0x44244444);
    p.str(1, 0);

    p.ldr(0, 0x40003000);       /* r0 = IWDG 基址 */
    p.ldr(1, 0x5555);
    p.str(1, 0, 0);             /* KR：解锁 PR/RLR */
    p.ldr(1, 3);
    p.str(1, 0, 4);             /* PR=/32 → 1250 Hz */
    p.ldr(1, 187);
    p.str(1, 0, 8);             /* RLR=187 → 188 / 1250 ≈ 150 ms */
    p.ldr(1, 0xAAAA);
    p.str(1, 0, 0);             /* KR：装载计数器 */
    p.ldr(1, 0xCCCC);
    p.str(1, 0, 0);             /* KR：启动看门狗 */

    p.label('loop');
    p.ldr(2, 300000);           /* 约 10 ms 软件延时 */
    p.label('delay');
    p.subs(2, 1);
    p.bne('delay');
    p.ldr(3, 0x4001100C);       /* GPIOC_ODR：翻转 PC13 心跳灯 */
    p.ldrReg(4, 3, 0);
    p.ldr(5, 1 << 13);
    p.eors(4, 5);
    p.str(4, 3, 0);
    p.ldr(3, 0x40010808);       /* GPIOA_IDR：读 PA0 */
    p.ldrReg(4, 3, 0);
    p.lsls(4, 4, 31);           /* bit0 挪到最高位；按下=0 → Z=1 */
    p.cmp(4, 0);
    p.beq('skipfeed');          /* 按住 PA0 不喂狗 */
    p.ldr(0, 0x40003000);
    p.ldr(1, 0xAAAA);
    p.str(1, 0, 0);             /* 喂狗 */
    p.ldr(0, 0x20000000);
    p.ldrReg(1, 0, 0);
    p.adds(1, 1);
    p.str(1, 0, 0);             /* 喂狗计数加一 */
    p.label('skipfeed');
    p.b('loop');
    return {
      name: 'IWDG',
      flash: image(CODE_BASE, {}, [chunk(CODE_BASE, p)])
    };
  }

  /* 内部 RTC：LSE 32.768 kHz，PRL=0x7FFF → 1 Hz；CNT 从 0 开始，ALR=1。
     CRH 打开 SECIE | ALRIE，RTC 中断（IRQ 3 → 异常 19）每秒进入一次：
     清标志、翻转 PC13、秒中断次数存 0x20000000；第 1 秒同时命中闹钟。 */
  function buildRtcAlarm() {
    var p = new Prog();
    setupClock(p);
    p.ldr(0, 0x40021018);       /* RCC_APB2ENR */
    p.ldr(1, 1 << 4);           /* IOPCEN */
    p.str(1, 0);
    p.ldr(0, 0x40011004);       /* GPIOC_CRH：PC13 推挽输出 */
    p.ldr(1, 0x44244444);
    p.str(1, 0);
    p.ldr(0, 0x40021020);       /* RCC_BDCR：RTCEN | RTCSEL=LSE | LSEON */
    p.ldr(1, 0x00008101);
    p.str(1, 0);

    p.ldr(0, 0x40002800);       /* r0 = RTC 基址 */
    p.ldr(1, 0x10);
    p.str(1, 0, 4);             /* CRL：CNF=1 进入配置模式 */
    p.movs(1, 0);
    p.str(1, 0, 8);             /* PRLH=0 */
    p.ldr(1, 0x7FFF);
    p.str(1, 0, 0x0C);          /* PRLL=0x7FFF → 32768 分频 */
    p.movs(1, 0);
    p.str(1, 0, 0x18);          /* CNTH=0 */
    p.str(1, 0, 0x1C);          /* CNTL=0 */
    p.str(1, 0, 0x20);          /* ALRH=0 */
    p.ldr(1, 1);
    p.str(1, 0, 0x24);          /* ALRL=1：1 秒后闹钟 */
    p.movs(1, 0);
    p.str(1, 0, 4);             /* CRL：CNF=0，清标志 */
    p.ldr(1, 6);
    p.str(1, 0, 0);             /* CRH：ALRIE | SECIE */
    p.ldr(0, 0xE000E100);       /* NVIC_ISER0 */
    p.ldr(1, 1 << 3);           /* RTC_IRQn = 3 */
    p.str(1, 0);
    p.label('loop');
    p.b('loop');

    var h = new Prog(HANDLER_BASE);
    h.ldr(0, 0x40002800);       /* RTC 基址 */
    h.movs(1, 0);
    h.str(1, 0, 4);             /* CRL 写 0：清 SECF/ALRF/OWF，保持 CNF=0 */
    h.ldr(0, 0x20000000);
    h.ldrReg(1, 0, 0);
    h.adds(1, 1);
    h.str(1, 0, 0);             /* 秒中断计数加一 */
    h.ldr(0, 0x4001100C);       /* GPIOC_ODR：翻转 PC13 */
    h.ldrReg(1, 0, 0);
    h.ldr(2, 1 << 13);
    h.eors(1, 2);
    h.str(1, 0, 0);
    h.bx(14);
    return {
      name: '内部 RTC 闹钟',
      flash: image(CODE_BASE, { 19: HANDLER_BASE }, [chunk(CODE_BASE, p), chunk(HANDLER_BASE, h)])
    };
  }

  /* 内部 Flash 数据页（0x0800FC00 末页 1 KB）模拟 EEPROM：
     上电读数据页首字；若为擦除态 0xFFFFFFFF，则直接编程半字「计数=1、魔数=0xA55A」；
     否则计数加一，先按页擦除（PER + STRT），再编程计数与魔数。
     计数保存到 SRAM 0x20000000 并点亮 PC13。重新复位/重新装载示例后，数据页保留，计数递增。 */
  function buildFlashEeprom() {
    var p = new Prog();
    setupClock(p);
    p.ldr(0, 0x40021018);       /* RCC_APB2ENR */
    p.ldr(1, 1 << 4);           /* IOPCEN */
    p.str(1, 0);
    p.ldr(0, 0x40011004);       /* GPIOC_CRH：PC13 推挽输出 */
    p.ldr(1, 0x44244444);
    p.str(1, 0);

    p.ldr(0, 0x40022000);       /* r0 = FLASH_R_BASE */
    p.ldr(1, 0x45670123);
    p.str(1, 0, 4);             /* KEYR 解锁序列第一字 */
    p.ldr(1, 0xCDEF89AB);
    p.str(1, 0, 4);             /* KEYR 解锁序列第二字 → LOCK=0 */
    p.ldr(2, 0x0800FC00);       /* r2 = 数据页起始地址 */
    p.ldrReg(3, 2, 0);          /* 读首字 */
    p.ldr(4, 0xFFFFFFFF);
    p.eors(3, 4);
    p.cmp(3, 0);
    p.beq('erased');            /* 擦除态：首次写入 */

    /* 已写：计数加一，擦除整页后重写 */
    p.ldrReg(3, 2, 0);
    p.adds(3, 1);               /* 低 16 位计数 +1（高 16 位为魔数） */
    p.ldr(1, 0x02);
    p.str(1, 0, 0x10);          /* CR：PER */
    p.ldr(1, 0x0800FC00);
    p.str(1, 0, 0x14);          /* AR：页地址 */
    p.ldr(1, 0x42);
    p.str(1, 0, 0x10);          /* CR：PER | STRT 启动页擦除 */
    p.ldr(1, 0x20);
    p.str(1, 0, 0x0C);          /* SR：写 1 清 EOP */
    p.ldr(1, 0x01);
    p.str(1, 0, 0x10);          /* CR：PG */
    p.strh(3, 2, 0);            /* 编程数据页半字 0：计数 */
    p.ldr(5, 0xA55A);
    p.strh(5, 2, 2);            /* 编程数据页半字 1：魔数 */
    p.b('done');

    p.label('erased');
    p.ldr(1, 0x01);
    p.str(1, 0, 0x10);          /* CR：PG */
    p.movs(3, 1);
    p.strh(3, 2, 0);            /* 计数 = 1 */
    p.ldr(5, 0xA55A);
    p.strh(5, 2, 2);            /* 魔数 = 0xA55A */

    p.label('done');
    p.ldr(6, 0x20000000);
    p.ldrReg(3, 2, 0);          /* 重新读出数据页首字（完整 32 位） */
    p.str(3, 6, 0);             /* 保存到 SRAM 0x20000000 供面板查看 */
    p.ldr(1, 0x80);
    p.str(1, 0, 0x10);          /* CR：重新上锁 */
    p.ldr(0, 0x40011010);       /* GPIOC_BSRR：点亮 PC13 */
    p.ldr(1, 1 << 29);
    p.str(1, 0, 0);
    p.label('loop');
    p.b('loop');
    return {
      name: '内部 Flash 数据页',
      flash: image(CODE_BASE, {}, [chunk(CODE_BASE, p)])
    };
  }

  return {
    buildBlink: buildBlink,
    buildHello: buildHello,
    buildSystick: buildSystick,
    buildPwm: buildPwm,
    buildExti: buildExti,
    buildAdc: buildAdc,
    buildSpi: buildSpi,
    buildI2c: buildI2c,
    buildUart2: buildUart2,
    buildTim34: buildTim34,
    buildUartRx: buildUartRx,
    buildDisplay: buildDisplay,
    buildMatrix: buildMatrix,
    buildRtc: buildRtc,
    buildDht: buildDht,
    buildDs18b20: buildDs18b20,
    buildTim1: buildTim1,
    buildIwdg: buildIwdg,
    buildRtcAlarm: buildRtcAlarm,
    buildFlashEeprom: buildFlashEeprom
  };
});