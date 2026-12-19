/* 主界面「开发板」页的 STM32 板级。
   和切芯菜单里的只读预览是两套 DOM：那边在对话框里，这边嵌在页面 03 卡片里，
   所以 id 一律用 ba- 前缀，样式也用 .ba-，不会和 .arm- 抢。

   这一层只管画：拿到一颗已经跑过的 STM32F103 实例，把引脚、电平、串口、时钟
   摊到板上；按钮动作（运行/复位/示例/载入固件）由 app.js 绑，避免这里反过来依赖 IDE。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ArmBoard = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* 与预览面板同一份排针：PA0~15、PB0~15、PC13~15，共 35 格 */
  var PINS = (function () {
    var list = [];
    var i;
    for (i = 0; i < 16; i++) list.push({ port: 'A', pin: i });
    for (i = 0; i < 16; i++) list.push({ port: 'B', pin: i });
    for (i = 13; i < 16; i++) list.push({ port: 'C', pin: i });
    return list;
  })();

  /* 板面几何只有一份源：src/arm-geom.json。
     build.py 把它内联成 window.ARM_GEOM，SVG 和这里的点击区读同一组坐标，
     所以不会再有「SVG 挪了、热区没挪」的错位。 */
  var GEOM = null;
  function geom() {
    if (!GEOM) {
      GEOM = (typeof window !== 'undefined' && window.ARM_GEOM) || null;
      if (!GEOM) throw new Error('ARM_GEOM 未加载：请用 npm run build 重新构建页面');
    }
    return GEOM;
  }
  function boardW() { return geom().board.w; }
  function boardH() { return geom().board.h; }

  /* 接线：矩阵行 PB0~PB3、列 PB4~PB7；独立键 K1=PA0、K2~K4=PB8~PB10 */
  var WIRING = {
    keyRows: [['B', 0], ['B', 1], ['B', 2], ['B', 3]],
    keyCols: [['B', 4], ['B', 5], ['B', 6], ['B', 7]],
    padKeys: [['A', 0], ['B', 8], ['B', 9], ['B', 10]]
  };
  var PAD_KEY_NAMES = ['K1', 'K2', 'K3', 'K4'];

  var cells = null;
  var keyCells = [];
  var selected = '';
  var hooks = { onPick: null };

  /* STM32 GPIO 监视：PA0~15 / PB0~15 / PC13~15 共 35 脚，外加 CRL/CRH/ODR/IDR 与 RCC 只读读数 */
  var GPIO_MON_PORTS = ['A', 'B', 'C'];
  var gpioBits = { A: [], B: [], C: [] };
  var gpioMonBuilt = false;
  var gpioMonCache = {};

  function $(id) { return typeof document === 'undefined' ? null : document.getElementById(id); }
  function nameOf(port, pin) { return 'P' + port + pin; }

  function fmt(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  /* 引脚配置 → 中文读数，口径与 CRL/CRH 的 MODEy/CNFy 一致 */
  function modeText(vm, port, pin) {
    if (!vm.gpioClockOn(port)) return '时钟未使能';
    var m = vm.pinMode(port, pin);
    if (m.mode === 0) {
      return m.cnf === 2 ? '上拉输入' : (m.cnf === 1 ? '下拉输入' : '浮空/模拟输入');
    }
    var speed = m.mode === 1 ? '10 MHz' : (m.mode === 2 ? '2 MHz' : '50 MHz');
    var kind = m.cnf === 0 ? '推挽' : (m.cnf === 1 ? '开漏' : (m.cnf === 2 ? '复用推挽' : '复用开漏'));
    return kind + '输出 · ' + speed;
  }

  function tim2Pins(vm) {
    var map = {};
    for (var i = 0; i < 4; i++) {
      var info = vm.tim2Channel(i);
      map[info.port + info.pin] = { ch: i, enabled: info.enabled, duty: info.duty };
    }
    return map;
  }

  function spiRoleOf(vm, port, pin) {
    if (!vm.spiEnabled()) return '';
    var p = vm.spiPins();
    var roles = [['sck', 'SPI1_SCK'], ['miso', 'SPI1_MISO'], ['mosi', 'SPI1_MOSI']];
    if (!(vm.spi.cr1 & 0x200)) roles.push(['nss', 'SPI1_NSS']);
    for (var i = 0; i < roles.length; i++) {
      var at = p[roles[i][0]];
      if (at[0] === port && at[1] === pin) return roles[i][1];
    }
    return '';
  }

  function adcChannelOf(vm, port, pin) {
    for (var ch = 0; ch < 10; ch++) {
      var p = vm.adcChannelPin(ch);
      if (p && p.port === port && p.pin === pin) return ch;
    }
    return -1;
  }

  function isGpio(key) { return /^[ABC]\d+$/.test(key); }
  function labelOf(key) { return isGpio(key) ? 'P' + key : key; }

  /* 一颗焊盘：GPIO 是可点的 button，电源/复位是只读的 i */
  function addPad(host, key, x, y, side, opts) {
    opts = opts || {};
    var gpio = isGpio(key);
    var el = document.createElement(gpio ? 'button' : 'i');
    if (gpio) el.type = 'button';
    else el.setAttribute('aria-hidden', 'true');
    el.className = 'ba-pad-cell ' + side + (gpio ? '' : ' fixed');
    el.style.left = (x / boardW() * 100).toFixed(3) + '%';
    el.style.top = (y / boardH() * 100).toFixed(3) + '%';
    if (gpio) {
      el.setAttribute('data-pin', key);
      el.title = opts.label !== undefined ? opts.label : labelOf(key);
    }
    var pad = document.createElement('i');
    pad.className = 'ba-pad';
    el.appendChild(pad);
    if (!opts.bare) {
      var lbl = document.createElement('span');
      lbl.textContent = opts.label !== undefined ? opts.label : labelOf(key);
      el.appendChild(lbl);
    }
    if (gpio) {
      var bar = document.createElement('em');
      bar.className = 'ba-pin-bar';
      el.appendChild(bar);
      (function (k) {
        el.addEventListener('click', function () {
          selected = k;
          if (hooks.onPick) hooks.onPick(k);
          renderPins();
          renderGpioMonitor(currentVm);
        });
      })(key);
      cells.push(el);
    }
    host.appendChild(el);
  }

  /* 键面白帽是 SVG 画的：按下时和 8051 板一样改成灰蓝 #b7c4d2，弹回 #e9edf0 */
  function svgFaceAt(x, y, size) {
    var list = document.querySelectorAll('#board-arm .ba-art rect[fill="#e9edf0"]');
    for (var i = 0; i < list.length; i++) {
      var rx = Number(list[i].getAttribute('x'));
      var ry = Number(list[i].getAttribute('y'));
      if (Math.abs(rx - x) < 0.6 && Math.abs(ry - y) < 0.6) return list[i];
    }
    return null;
  }

  /* 一只按键的点击区：pointerdown 按下、up/leave/cancel 松开，按住能连发 */
  function addKeyCell(host, spec, x, y, w, h, label) {
    var el = document.createElement('button');
    el.type = 'button';
    el.className = 'ba-kcell';
    el.style.left = (x / boardW() * 100).toFixed(3) + '%';
    el.style.top = (y / boardH() * 100).toFixed(3) + '%';
    el.style.width = (w / boardW() * 100).toFixed(3) + '%';
    el.style.height = (h / boardH() * 100).toFixed(3) + '%';
    el.setAttribute('aria-label', label);
    el.title = label;
    el.setAttribute('data-key', spec.code);
    el._face = svgFaceAt(x + 3, y + 3, w - 6);
    function down() {
      if (hooks.onKey) hooks.onKey(spec, true);
    }
    function up() {
      if (hooks.onKey) hooks.onKey(spec, false);
    }
    el.addEventListener('pointerdown', function (e) {
      if (e && e.preventDefault) e.preventDefault();
      down();
    });
    el.addEventListener('pointerup', up);
    el.addEventListener('pointerleave', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('keydown', function (e) {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); down(); }
    });
    el.addEventListener('keyup', up);
    /* 悬停：逐键出四角框，框住这一只键面（8051 板也是这么做的） */
    el.addEventListener('mouseenter', function () {
      if (hooks.onHot) hooks.onHot([x - 2, y - 2, w + 4, h + 6, label]);
    });
    el.addEventListener('mouseleave', function () {
      if (hooks.onHot) hooks.onHot(null);
    });
    host.appendChild(el);
    return el;
  }

  function buildKeys() {
    var host = $('ba-keys');
    if (!host || host.childElementCount) return;
    keyCells.length = 0;
    var km = geom().keys.matrix;
    var kp = geom().keys.pad;
    var r, c;
    for (r = 0; r < WIRING.keyRows.length; r++) {
      for (c = 0; c < WIRING.keyCols.length; c++) {
        keyCells.push(addKeyCell(host, { kind: 'matrix', row: r, col: c, code: 'M' + r + c },
          km.x0 + c * km.pitch, km.y0 + r * km.pitch, km.size, km.size,
          '矩阵键盘 · 第' + (r + 1) + '行第' + (c + 1) + '列，键码 ' + (r * 4 + c + 1)
            + '：行 PB' + r + '、列 PB' + (4 + c) + '，按住不放程序才读得到。'));
      }
    }
    for (r = 0; r < PAD_KEY_NAMES.length; r++) {
      var wire = WIRING.padKeys[r];
      keyCells.push(addKeyCell(host, { kind: 'pad', port: wire[0], pin: wire[1], code: 'K' + (r + 1) },
        kp.xs[r], kp.y, kp.size, kp.size,
        PAD_KEY_NAMES[r] + ' · P' + wire[0] + wire[1]
          + '：独立按键，按下就是把 P' + wire[0] + wire[1] + ' 拉低接地。'));
    }
  }

  function build(hostEl, options) {
    hooks = options || hooks;
    buildGpioMonitor();
    var pins = $('ba-pins');
    if (!pins || pins.childElementCount) return;
    cells = [];
    var g = geom();
    var i, r, row;
    for (r = 0; r < g.rows.length; r++) {
      row = g.rows[r];
      for (i = 0; i < row.labels.length; i++) {
        addPad(pins, row.labels[i], row.x, row.y + i * row.dy, row.side);
      }
    }
    for (i = 0; i < g.boot.pads.length; i++) {
      var bp = g.boot.pads[i];
      var hd = g.boot.headers[bp.h];
      addPad(pins, bp.key, hd.x + g.boot.pinOffset, hd.holes[bp.i], 'x', { bare: true });
    }
    buildKeys();
  }

  /* 按键状态一律从内核读，点击区只是把手势转成 press/release */
  function paintKeys(vm) {
    var cells = keyCells;
    if (!cells.length) return;
    var mdown = vm && vm.matrixDown ? vm.matrixDown() : [];
    var kdown = vm && vm.board && vm.board.keys ? vm.board.keys : {};
    for (var i = 0; i < cells.length; i++) {
      var code = cells[i].getAttribute('data-key');
      var on = false;
      if (code.charAt(0) === 'M') {
        for (var j = 0; j < mdown.length; j++) {
          if (code === 'M' + mdown[j].row + mdown[j].col) { on = true; break; }
        }
      } else {
        var w = WIRING.padKeys[Number(code.slice(1)) - 1];
        on = !!(w && kdown[w[0] + w[1]]);
      }
      if (on !== cells[i]._down) {
        cells[i]._down = on;
        if (on) cells[i].classList.add('down');
        else cells[i].classList.remove('down');
        if (cells[i]._face) cells[i]._face.setAttribute('fill', on ? '#b7c4d2' : '#e9edf0');
        cells[i].setAttribute('aria-pressed', on ? 'true' : 'false');
      }
    }
  }

  /* 说明条上的一行字：按着哪些键 */
  function keySummary(vm) {
    if (!vm || !vm.board) return '未按下';
    var list = [];
    var i;
    for (i = 0; i < WIRING.padKeys.length; i++) {
      var w = WIRING.padKeys[i];
      if (vm.board.keys && vm.board.keys[w[0] + w[1]]) list.push(PAD_KEY_NAMES[i]);
    }
    var mdown = vm.matrixDown ? vm.matrixDown() : [];
    for (i = 0; i < mdown.length; i++) list.push('键码 ' + mdown[i].code);
    if (!list.length) return '未按下';
    if (list.length > 2) return list.slice(0, 2).join(' / ') + ' 等 ' + list.length + ' 个';
    return list.join(' / ');
  }

  function setSelected(key) { selected = key || ''; renderGpioMonitor(currentVm); }

  function renderPins() {
    var vm = currentVm;
    if (!vm || !cells) return;
    var map = tim2Pins(vm);
    var adc = vm.adcInfo();
    var adcKey = adc.enabled && adc.port !== null ? adc.port + adc.pin : '';
    var idr = {
      A: vm.readGpio('A', 0x08),
      B: vm.readGpio('B', 0x08),
      C: vm.readGpio('C', 0x08)
    };
    for (var i = 0; i < cells.length; i++) {
      var cell = cells[i];
      var key = cell.getAttribute('data-pin');
      var port = key.charAt(0);
      var pin = Number(key.slice(1));
      var on = (idr[port] >> pin) & 1;
      var clock = vm.gpioClockOn(port);
      cell.classList.toggle('hi', !!on && clock);
      cell.classList.toggle('off', !clock);
      cell.classList.toggle('sel', selected === key);
      var bar = cell.lastChild;
      var pw = map[key];
      var sampling = key === adcKey;
      var spi = spiRoleOf(vm, port, pin);
      cell.classList.toggle('ana', sampling);
      cell.classList.toggle('spi', !!spi && !sampling);
      bar.className = 'ba-pin-bar' + (sampling ? ' adc' : '');
      if (sampling) {
        bar.style.height = (adc.mv / 33).toFixed(1) + '%';
      } else {
        bar.style.height = pw && pw.enabled && pw.duty >= 0 ? (pw.duty * 100).toFixed(1) + '%' : '0';
      }
    }
    pinDetail(vm);
  }

  /* 引脚说明：板面详情条、GPIO 监视的提示与详情共用同一份口径 */
  function pinText(vm, key) {
    var port = key.charAt(0);
    var pin = Number(key.slice(1));
    var text = nameOf(port, pin) + ' · ' + modeText(vm, port, pin);
    if (vm.gpioClockOn(port)) {
      var md = vm.pinMode(port, pin);
      if (!(md.mode === 0 && md.cnf === 0)) {
        var idr = vm.readGpio(port, 0x08);
        text += ' · ' + (((idr >> pin) & 1) ? '高' : '低');
      }
    }
    var pw = tim2Pins(vm)[port + pin];
    if (pw && pw.enabled) {
      text += pw.duty >= 0
        ? ' · TIM2_CH' + (pw.ch + 1) + ' 占空比 ' + (pw.duty * 100).toFixed(1) + '%'
        : ' · TIM2_CH' + (pw.ch + 1) + ' 非 PWM';
    }
    var lines = vm.extiInfo();
    for (var i = 0; i < lines.length; i++) {
      var el = lines[i];
      if (el.port === port && el.pin === pin) {
        text += ' · EXTI' + el.line + ' ' + (el.rising && el.falling ? '双边沿' : (el.rising ? '上升沿' : '下降沿'))
          + ' → IRQ ' + el.irq;
      }
    }
    var adcInfo = vm.adcInfo();
    var ch = adcChannelOf(vm, port, pin);
    if (ch >= 0 && adcInfo.enabled && adcInfo.channel === ch) {
      text += ' · ADC_IN' + ch + ' ' + (vm.analogGet(port, pin) / 1000).toFixed(3) + ' V';
    }
    var role = spiRoleOf(vm, port, pin);
    if (role) text += ' · ' + role;
    return text;
  }

  function pinDetail(vm) {
    var box = $('ba-detail');
    if (!box) return;
    if (!selected || !isGpio(selected)) {
      box.textContent = '点引脚看配置与电平。';
      return;
    }
    box.textContent = pinText(vm, selected);
  }

  function hexHex(v, digits) {
    var s = (v >>> 0).toString(16).toUpperCase();
    while (s.length < digits) s = '0' + s;
    return '0x' + s.slice(-digits);
  }

  /* 构建 GPIO 监视的 3×16 位格与寄存器小块（只建一次，之后每帧只改状态） */
  function buildGpioMonitor() {
    if (gpioMonBuilt || !$('ba-gpio')) return;
    var bonded = {};
    var i;
    for (i = 0; i < PINS.length; i++) bonded[PINS[i].port + PINS[i].pin] = true;
    for (var pi = 0; pi < GPIO_MON_PORTS.length; pi++) {
      var port = GPIO_MON_PORTS[pi];
      var host = $('ba-bits-' + port);
      if (!host) continue;
      host.innerHTML = '';
      gpioBits[port] = [];
      for (var bit = 15; bit >= 0; bit--) {
        var key = port + bit;
        var col = document.createElement('div');
        col.className = 'ba-bit-col';
        var idx = document.createElement('i');
        idx.className = 'ba-bit-i';
        idx.setAttribute('aria-hidden', 'true');
        idx.textContent = String(bit);
        col.appendChild(idx);
        var el;
        if (bonded[key]) {
          el = document.createElement('button');
          el.type = 'button';
          el.className = 'ba-bit';
          el.setAttribute('data-pin', key);
          el.textContent = '0';
          el.title = labelOf(key);
          el.setAttribute('aria-label', labelOf(key));
          (function (k, node) {
            function refreshTip() {
              var vm = currentVm;
              if (!vm) return;
              var t = pinText(vm, k);
              node.title = t;
              node.setAttribute('aria-label', t);
            }
            node.addEventListener('mouseenter', refreshTip);
            node.addEventListener('focus', refreshTip);
            node.addEventListener('click', function () {
              selected = k;
              if (hooks.onPick) hooks.onPick(k);
              renderPins();
              renderGpioMonitor(currentVm);
            });
          })(key, el);
          gpioBits[port].push({ key: key, bit: bit, el: el });
        } else {
          el = document.createElement('span');
          el.className = 'ba-bit na';
          el.textContent = '·';
          el.title = 'PC' + bit + ' 没有引出到排针';
        }
        col.appendChild(el);
        host.appendChild(col);
      }
    }
    var regHost = $('ba-reg-ports');
    if (regHost && !regHost.childElementCount) {
      GPIO_MON_PORTS.forEach(function (p) {
        var row = document.createElement('div');
        row.className = 'ba-reg-port';
        var name = document.createElement('b');
        name.className = 'ba-reg-port-name';
        name.textContent = 'GPIO' + p;
        var items = document.createElement('div');
        items.className = 'ba-reg-items';
        ['CRL', 'CRH', 'ODR', 'IDR'].forEach(function (rn) {
          var sp = document.createElement('span');
          sp.textContent = rn;
          var b = document.createElement('b');
          b.id = 'ba-reg-' + p + '-' + rn.toLowerCase();
          b.textContent = (rn === 'ODR' || rn === 'IDR') ? '0x0000' : '0x00000000';
          sp.appendChild(b);
          items.appendChild(sp);
        });
        row.appendChild(name);
        row.appendChild(items);
        regHost.appendChild(row);
      });
    }
    gpioMonBuilt = true;
  }

  /* 每帧刷新 GPIO 监视：IDR 电平、时钟状态、CRL/CRH/ODR/IDR 与 RCC_APB2ENR */
  function renderGpioMonitor(vm) {
    if (!gpioMonBuilt) buildGpioMonitor();
    if (!gpioMonBuilt) return;
    var detail = $('ba-gpio-detail');
    var summary = $('ba-gpio-summary');
    var t;
    if (!vm) {
      gpioMonCache = {};
      if (summary) summary.textContent = '未载入固件';
      setText('ba-reg-apb2', '0x00000000');
      for (t = 0; t < GPIO_MON_PORTS.length; t++) {
        var p0 = GPIO_MON_PORTS[t];
        var clk0 = $('ba-gpio-clk-' + p0);
        if (clk0) { clk0.textContent = '时钟未使能'; clk0.classList.remove('on'); }
        setText('ba-gpio-idr-' + p0, 'IDR 0x0000');
        setText('ba-reg-' + p0 + '-crl', '0x00000000');
        setText('ba-reg-' + p0 + '-crh', '0x00000000');
        setText('ba-reg-' + p0 + '-odr', '0x0000');
        setText('ba-reg-' + p0 + '-idr', '0x0000');
        var list0 = gpioBits[p0];
        for (var j0 = 0; j0 < list0.length; j0++) {
          var c0 = list0[j0];
          c0.el._one = false; c0.el._off = true; c0.el._sel = false; c0.el._v = '0';
          c0.el.classList.remove('one', 'sel');
          c0.el.classList.add('off');
          c0.el.textContent = '0';
        }
      }
      var tags0 = document.querySelectorAll('#ba-clk-tags i');
      for (var k0 = 0; k0 < tags0.length; k0++) tags0[k0].classList.remove('on');
      if (detail) {
        detail._text = '运行后显示 PA / PB / PC 电平与配置。';
        detail.textContent = detail._text;
      }
      return;
    }
    var apb2 = vm.rcc && typeof vm.rcc.apb2enr === 'number' ? (vm.rcc.apb2enr >>> 0) : 0;
    if (gpioMonCache.apb2 !== apb2) {
      gpioMonCache.apb2 = apb2;
      setText('ba-reg-apb2', hexHex(apb2, 8));
    }
    var enabledNames = [];
    for (var pi = 0; pi < GPIO_MON_PORTS.length; pi++) {
      var port = GPIO_MON_PORTS[pi];
      var clk = vm.gpioClockOn(port);
      if (clk) enabledNames.push('IOP' + port);
      var idr = vm.readGpio(port, 0x08) >>> 0;
      var crl = vm.readGpio(port, 0x00) >>> 0;
      var crh = vm.readGpio(port, 0x04) >>> 0;
      var odr = vm.readGpio(port, 0x0C) >>> 0;
      var c = gpioMonCache[port] || (gpioMonCache[port] = {});
      if (c.clk !== clk) {
        c.clk = clk;
        var clkEl = $('ba-gpio-clk-' + port);
        if (clkEl) {
          clkEl.textContent = clk ? '时钟开' : '时钟未使能';
          clkEl.classList.toggle('on', clk);
        }
        var tagEl = document.querySelector('#ba-clk-tags i[data-clk="' + port + '"]');
        if (tagEl) tagEl.classList.toggle('on', clk);
      }
      if (c.idr !== idr) {
        c.idr = idr;
        setText('ba-gpio-idr-' + port, 'IDR ' + hexHex(idr, 4));
      }
      if (c.crl !== crl) { c.crl = crl; setText('ba-reg-' + port + '-crl', hexHex(crl, 8)); }
      if (c.crh !== crh) { c.crh = crh; setText('ba-reg-' + port + '-crh', hexHex(crh, 8)); }
      if (c.odr !== odr) { c.odr = odr; setText('ba-reg-' + port + '-odr', hexHex(odr, 4)); }
      if (c.idrReg !== idr) { c.idrReg = idr; setText('ba-reg-' + port + '-idr', hexHex(idr, 4)); }
      var list = gpioBits[port];
      for (var j = 0; j < list.length; j++) {
        var cell = list[j];
        var el = cell.el;
        var val = (idr >>> cell.bit) & 1;
        var one = clk && !!val;
        if (el._one !== one) { el._one = one; el.classList.toggle('one', one); }
        if (el._off !== !clk) { el._off = !clk; el.classList.toggle('off', !clk); }
        var sel = selected === cell.key;
        if (el._sel !== sel) { el._sel = sel; el.classList.toggle('sel', sel); }
        var txt = clk ? String(val) : '0';
        if (el._v !== txt) { el._v = txt; el.textContent = txt; }
      }
    }
    var sum = enabledNames.length === 0 ? '端口时钟未开'
      : (enabledNames.length === GPIO_MON_PORTS.length ? '3 个端口时钟开' : enabledNames.join(' / ') + ' 时钟开');
    if (summary && gpioMonCache.summary !== sum) {
      gpioMonCache.summary = sum;
      summary.textContent = sum;
    }
    if (detail) {
      var want = (selected && isGpio(selected)) ? pinText(vm, selected)
        : '点上方引脚看配置与电平，点引脚会联动板面高亮。';
      if (detail._text !== want) { detail._text = want; detail.textContent = want; }
    }
  }

  var currentVm = null;

  /* vm 为 null 表示「板还在，但还没载入固件」——只清读数，不隐藏板子 */
  function render(vm, st) {
    currentVm = vm;
    st = st || {};
    setText('ba-clk', '');
    setText('ba-cycles', '');
    setText('ba-time', '');
    setText('ba-irq', '');
    setText('ba-tx', '');
    setText('ba-state', vm && vm.cpu.error ? '出错停机' : (st.running ? '运行中' : '已暂停'));
    setText('ba-baud', '—');
    setText('ba-led-state', '熄灭');
    setText('ba-key-state', st.key ? '按下' : '未按下');
    setText('ba-tree', 'HSI 8 MHz（复位默认）');
    setText('ba-bus', 'APB1 8 MHz · APB2 8 MHz');

    var led = $('ba-led');
    if (led) led.classList.remove('on');
    if (!vm) {
      if (cells) {
        for (var i = 0; i < cells.length; i++) {
          cells[i].classList.remove('hi', 'ana', 'spi', 'sel');
          cells[i].classList.add('off');
          cells[i].lastChild.style.height = '0';
        }
      }
      var empty = $('ba-detail');
      if (empty) empty.textContent = '点引脚看配置与电平。';
      paintKeys(null);
      renderGpioMonitor(null);
      return;
    }

    var sw = vm.rcc.cfgr & 3;
    var tree = sw === 2 ? 'HSE 8 MHz → PLL ×9 → 72 MHz'
      : (sw === 1 ? 'HSE 8 MHz（旁路 PLL）' : 'HSI 8 MHz（复位默认）');
    setText('ba-tree', tree);
    setText('ba-bus', 'APB1 ' + (vm.pclk1() / 1e6) + ' MHz · APB2 ' + (vm.pclk2() / 1e6) + ' MHz');

    var mhz = vm.sysclk() / 1e6;
    setText('ba-clk', (mhz % 1 ? mhz.toFixed(2) : mhz.toFixed(0)) + ' MHz');
    setText('ba-cycles', fmt(vm.cycles));
    setText('ba-time', (vm.cycles / vm.hclk() * 1000).toFixed(2) + ' ms');
    setText('ba-irq', fmt(vm.interrupts || 0));
    setText('ba-tx', fmt(vm.board.tx.length) + ' B');

    if (led) led.classList.toggle('on', !!vm.board.led);
    setText('ba-led-state', vm.board.led ? '点亮' : '熄灭');
    setText('ba-key-state', keySummary(vm));
    paintKeys(vm);

    var baud = vm.usart1Baud();
    setText('ba-baud', baud ? Math.round(baud) + ' · 8N1' : '—');

    renderPins();
    renderGpioMonitor(vm);
    logTail(vm, st.hint);
  }

  function setText(id, text) {
    var el = $(id);
    if (el) el.textContent = text;
  }

  /* 串口输出 + 内核告警；hint 是「当前这板在做什么」的一行说明 */
  function logTail(vm, hint) {
    var box = $('ba-log');
    if (!box || !vm) return;
    var text = vm.board.tx.map(function (x) {
      return String.fromCharCode(x.byte);
    }).join('');
    if (text.length > 1200) text = text.slice(-1200);
    var faults = vm.board.faults.length ? '\n\n[告警] ' + vm.board.faults.join('\n[告警] ') : '';
    box.textContent = (hint || '') + (text ? '\n\n' + text : '') + faults;
    box.scrollTop = box.scrollHeight;
  }

  function setRunning(on) {
    setText('ba-state', on ? '运行中' : '已暂停');
    var btn = $('ba-run');
    if (btn) btn.textContent = on ? '暂停' : '运行';
  }

  function setDemo(id) {
    var btns = document.querySelectorAll('[data-ba-demo]');
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute('data-ba-demo') === id;
      if (on) btns[i].classList.add('on'); else btns[i].classList.remove('on');
    }
  }

  /* 外部固件条：只在载入了 hex/bin 时出现，显示文件名与入口信息 */
  function setFirmware(info) {
    var box = $('ba-fw');
    if (!box) return;
    if (!info) { box.hidden = true; return; }
    box.hidden = false;
    setText('ba-fw-name', info.name || '固件');
    var meta = [];
    if (info.bytes) meta.push(info.bytes + ' B');
    if (info.sp) meta.push('SP 0x' + info.sp.toString(16).toUpperCase());
    if (info.entry) meta.push('入口 0x' + info.entry.toString(16).toUpperCase());
    setText('ba-fw-meta', meta.join(' · '));
  }

  function log(html) {
    var box = $('ba-log');
    if (box) box.textContent = html;
  }

  return {
    PINS: PINS,
    WIRING: WIRING,
    build: build,
    render: render,
    renderPins: renderPins,
    setSelected: setSelected,
    setRunning: setRunning,
    setDemo: setDemo,
    setFirmware: setFirmware,
    log: log
  };
});
