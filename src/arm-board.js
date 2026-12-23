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
  /* 板载显示/发声器件的固定接线：引脚详情里直接标出用途，和内核 SEG595_PINS / BUZZER_PIN 一致 */
  var DEVICE_PIN_ROLES = {
    A8: '74HC138_A', A11: '74HC138_B', A12: '74HC138_C',
    B12: '74HC595_SER', B13: '74HC595_SRCLK', B14: '74HC595_RCLK', B15: 'BUZZER',
    C14: 'DS18B20_DQ', C15: 'DHT11_DATA'
  };

  var cells = null;
  var keyCells = [];
  var eeCells = [];
  var segCells = null;
  var dotCells = null;
  var mdotCells = null;
  var buzzWave = null;
  var displayMode = 'seg';
  var eeSelected = 0;
  var eeSnap = '';
  var selected = '';
  var hooks = { onPick: null };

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

  function timerPins(vm) {
    var map = {};
    for (var id = 2; id <= 5; id++) {
      for (var i = 0; i < 4; i++) {
        var info = vm.timChannel ? vm.timChannel(id, i) : (id === 2 && vm.tim2Channel ? vm.tim2Channel(i) : null);
        if (!info) continue;
        var key = info.port + info.pin;
        var prev = map[key];
        /* TIM2/TIM5 固定复用 PA0–PA3：引脚角色冲突时优先保留已使能的通道，
           未使能的一方不覆盖先登记的一方。 */
        if (!prev || (!prev.enabled && info.enabled)) {
          map[key] = { timer: id, ch: i, enabled: info.enabled, duty: info.duty };
        }
      }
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
    buildEe();
  }

  /* AT24C02 的 256 字节存成 16×16 网格：高亮非 0xFF 单元与最近一次总线访问 */
  function buildEe() {
    var host = $('ba-ee');
    if (!host || host.childElementCount) return;
    eeCells = [];
    for (var row = 0; row < 16; row++) {
      var rl = document.createElement('span');
      rl.className = 'ba-ee-r';
      rl.textContent = (row * 16).toString(16).toUpperCase();
      if (rl.textContent.length < 2) rl.textContent = '0' + rl.textContent;
      host.appendChild(rl);
      for (var col = 0; col < 16; col++) {
        var addr = row * 16 + col;
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ba-ee-c';
        btn.setAttribute('data-ee-addr', addr);
        btn.setAttribute('aria-label', 'EEPROM 地址 0x' + addr.toString(16).toUpperCase().padStart(2, '0'));
        btn.textContent = 'FF';
        (function (a, el) {
          el.addEventListener('click', function () {
            eeSelected = a;
            var addrIn = $('ba-ee-addr');
            var valIn = $('ba-ee-val');
            if (addrIn) addrIn.value = a.toString(16).toUpperCase().padStart(2, '0');
            if (valIn && currentVm && currentVm.eepromData) {
              valIn.value = currentVm.eepromData[a].toString(16).toUpperCase().padStart(2, '0');
            }
            eeSnap = '';
            paintEe(currentVm);
          });
        })(addr, btn);
        host.appendChild(btn);
        eeCells.push(btn);
      }
    }
  }

  function paintEe(vm) {
    if (!eeCells.length) return;
    var data = vm && vm.eepromData;
    var last = vm && vm.i2c ? vm.i2c.lastOp : null;
    var hit = last && (last.kind === 'write' || last.kind === 'read' || last.kind === 'manual') ? last.addr : -1;
    var snap = (data ? Array.prototype.join.call(data, ',') : '') + '|' + hit + '|' + eeSelected;
    if (snap === eeSnap) return;
    eeSnap = snap;
    for (var i = 0; i < 256; i++) {
      var v = data ? data[i] : 0xFF;
      var el = eeCells[i];
      var hex = v.toString(16).toUpperCase().padStart(2, '0');
      if (el.textContent !== hex) el.textContent = hex;
      el.classList.toggle('nz', v !== 0xFF);
      el.classList.toggle('hit', i === hit);
      el.classList.toggle('sel', i === eeSelected);
    }
  }

  function fmtBaud(b) {
    return b ? Math.round(b) + ' · 8N1' : '—';
  }

  function i2cModeText(info) {
    if (!info.clock) return '时钟关';
    if (!info.enabled) return '未使能';
    if (info.writeBusy) return '写周期';
    if (info.mode === 'addr') return '寻址中';
    if (info.mode === 'tx') return '发送中';
    if (info.mode === 'rx') return '接收中';
    if (info.mode === 'err') return 'NACK 停机';
    return '空闲';
  }

  /* I2C1 + AT24C02 卡片与 USART1/2/3 状态 */
  function renderPeriph(vm) {
    var info = vm && vm.i2cInfo ? vm.i2cInfo() : null;
    if (!info) {
      setText('ba-i2c-pins', 'PB6 / PB7');
      setText('ba-i2c-speed', '—');
      setText('ba-i2c-mode', '空闲');
      setText('ba-i2c-cnt', '0 / 0 / 0');
      setText('ba-i2c-tag', '未使能');
      setText('ba-ee-last', '最近访问：—');
      setText('ba-i2c-part', '0/256 已写');
      var d0 = $('ba-i2c-dot'); if (d0) d0.className = 'ba-dot';
      var ud = $('ba-uart-dot'); if (ud) ud.className = 'ba-dot';
      var ut = $('ba-uart-tag'); if (ut) ut.textContent = '仅发送';
      for (var k = 1; k <= 3; k++) {
        setText('ba-u' + k + '-baud', '—');
        setText('ba-u' + k + '-tx', '0 B');
        setText('ba-u' + k + '-rx', '收 0 B');
      }
      var rows0 = document.querySelectorAll('#board-arm .ba-uart-row');
      for (var r0 = 0; r0 < rows0.length; r0++) rows0[r0].classList.remove('on');
      paintEe(null);
      renderTimers(null);
      renderTim1(null);
      renderSys(null);
      renderBoardDevices(null);
      return;
    }

    var mode = i2cModeText(info);
    setText('ba-i2c-pins', info.scl + ' / ' + info.sda + (info.remap ? ' · 重映射' : ''));
    var sp = info.speedHz
      ? (info.speedHz >= 1000 ? (info.speedHz / 1000).toFixed(0) + ' kHz' : Math.round(info.speedHz) + ' Hz')
        + (info.standard ? ' 标准' : ' 快速')
      : '—';
    setText('ba-i2c-speed', sp);
    setText('ba-i2c-mode', mode);
    setText('ba-i2c-cnt', info.writes + ' / ' + info.reads + ' / ' + info.nacks);
    var tag = $('ba-i2c-tag');
    if (tag) {
      tag.textContent = mode;
      tag.classList.toggle('on', info.enabled && !info.writeBusy);
    }
    var dot = $('ba-i2c-dot');
    if (dot) dot.className = 'ba-dot' + (info.enabled ? (info.writeBusy || info.busy ? ' busy' : ' on') : '');

    var nonFf = 0;
    for (var i = 0; i < 256; i++) {
      if (vm.eepromData[i] !== 0xFF) nonFf++;
    }
    setText('ba-i2c-part', nonFf + '/256 已写');

    var lo = info.lastOp;
    var lastText = '最近访问：—';
    if (lo) {
      var ah = (lo.addr & 0xFF).toString(16).toUpperCase().padStart(2, '0');
      var vh = lo.value === null || lo.value === undefined ? '' : ' = 0x' + (lo.value & 0xFF).toString(16).toUpperCase().padStart(2, '0');
      var kind = lo.kind === 'write' ? '总线写' : (lo.kind === 'read' ? '总线读' : (lo.kind === 'manual' ? '手动写入' : (lo.kind === 'word' ? '字地址' : (lo.kind === 'clear' ? '清空' : (lo.kind === 'nack-w' ? '写地址 NACK' : (lo.kind === 'nack-r' ? '读地址 NACK' : lo.kind))))));
      lastText = '最近访问：' + kind + ' 0x' + ah + vh;
    }
    setText('ba-ee-last', lastText);
    paintEe(vm);

    var portsOn = 0;
    for (var n = 1; n <= 3; n++) {
      var u = vm.usartInfo(n);
      if (u.enabled) portsOn++;
      setText('ba-u' + n + '-baud', u.baud ? Math.round(u.baud) + ' 8N1' : '—');
      setText('ba-u' + n + '-tx', u.txCount + ' B');
      setText('ba-u' + n + '-rx', '收 ' + u.rxCount + ' B');
      if (n === 1) setText('ba-baud', fmtBaud(u.baud));
      if (n === 2) setText('ba-baud2', fmtBaud(u.baud));
      if (n === 3) setText('ba-baud3', fmtBaud(u.baud));
    }
    var rows = document.querySelectorAll('#board-arm .ba-uart-row');
    for (var r = 0; r < rows.length; r++) {
      var un = Number(rows[r].getAttribute('data-ba-uart')) || (r + 1);
      rows[r].classList.toggle('on', !!vm.usartInfo(un).enabled);
    }
    var udot = $('ba-uart-dot');
    if (udot) udot.className = 'ba-dot' + (portsOn ? ' on' : '');
    setText('ba-uart-tag', portsOn ? portsOn + ' 路使能' : '未使能');
    renderTimers(vm);
    renderTim1(vm);
    renderSys(vm);
    renderBoardDevices(vm);
  }

  function boardParts() {
    if (segCells) return;
    var host = $('board-arm');
    if (!host) return;
    segCells = host.querySelectorAll('.ba-seg');
    dotCells = host.querySelectorAll('.ba-seg-dot');
    mdotCells = host.querySelectorAll('.ba-mdot');
    buzzWave = $('ba-buzz-wave');
  }

  function fmtTone(f) {
    if (!f) return '';
    return f >= 1000
      ? (f / 1000).toFixed(2).replace(/\.?0+$/, '') + ' kHz'
      : Math.round(f) + ' Hz';
  }

  /* 板面 8 位数码管 / 8×8 点阵（共用 74HC595+74HC138 缓冲）+ 蜂鸣器 */
  function renderBoardDevices(vm) {
    boardParts();
    var isMatrix = displayMode === 'matrix';
    var info = vm && vm.displayInfo ? vm.displayInfo() : null;
    var seg = info ? info.segments : null;
    var mInfo = vm && vm.matrixInfo ? vm.matrixInfo() : null;
    var i;
    if (segCells) {
      for (i = 0; i < segCells.length; i++) {
        var cell = segCells[i];
        var dg = Number(cell.getAttribute('data-digit'));
        var sb = Number(cell.getAttribute('data-seg'));
        var on = !isMatrix && !!(seg && (seg[dg] & (1 << sb)));
        if (on !== cell._on) {
          cell._on = on;
          cell.classList.toggle('on', on);
        }
      }
    }
    if (dotCells) {
      for (i = 0; i < dotCells.length; i++) {
        var dc = dotCells[i];
        var dd = Number(dc.getAttribute('data-digit'));
        var don = !isMatrix && !!(seg && (seg[dd] & 0x80));
        if (don !== dc._on) {
          dc._on = don;
          dc.classList.toggle('on', don);
        }
      }
    }
    if (mdotCells) {
      var rows = mInfo ? mInfo.rows : null;
      for (i = 0; i < mdotCells.length; i++) {
        var mc = mdotCells[i];
        var mr = Number(mc.getAttribute('data-row'));
        var mcol = Number(mc.getAttribute('data-col'));
        var mon = isMatrix && !!(rows && (rows[mr] & (1 << (7 - mcol))));
        if (mon !== mc._on) {
          mc._on = mon;
          mc.classList.toggle('on', mon);
        }
      }
    }
    var showing = !!(info && info.writes > 0);
    var lit = info ? info.lit : 0;
    var mLit = mInfo ? mInfo.lit : 0;
    var dispText;
    if (isMatrix) {
      dispText = showing ? mLit + ' / 64' : '—';
      setText('ba-disp-label', '8×8 点阵屏');
      setText('ba-disp-part-label', '点阵');
    } else {
      dispText = showing && lit ? (info.text.trim() || '—') : '—';
      setText('ba-disp-label', '8 位七段数码管');
      setText('ba-disp-part-label', '数码管');
    }
    setText('ba-seg-text', dispText);
    setText('ba-seg-part', dispText);
    var dispCell = $('ba-disp-cell');
    if (dispCell) dispCell.classList.toggle('lit', showing && (isMatrix ? mLit > 0 : lit > 0));

    var bz = vm && vm.buzzerInfo ? vm.buzzerInfo() : null;
    var active = !!(bz && bz.active);
    var tone = bz ? fmtTone(bz.freq) : '';
    var buzzText = active ? ('鸣响' + (tone ? ' ' + tone : '')) : '停止';
    setText('ba-buzz-state', buzzText);
    setText('ba-buzz-part', active ? (tone || '鸣响') : '停止');
    var buzzCell = $('ba-buzz-cell');
    if (buzzCell) buzzCell.classList.toggle('on', active);
    if (buzzWave) buzzWave.classList.toggle('on', active);

    var tag = $('ba-disp-tag');
    if (tag) {
      tag.textContent = showing ? '显示中' : (active ? '鸣响' : '未点亮');
      tag.classList.toggle('on', showing || active);
    }
    var dot = $('ba-disp-dot');
    if (dot) dot.className = 'ba-dot' + ((showing || active) ? ' on' : '');
    renderRtc(vm);
    renderSensors(vm);
  }

  function hex2(n) {
    return (n & 0xFF).toString(16).toUpperCase().padStart(2, '0');
  }

  /* 板载 I2C RTC（0x68）：虚拟时钟 + 总线读写计数 + BCD 寄存器快照 */
  function renderRtc(vm) {
    var info = vm && vm.rtcInfo ? vm.rtcInfo() : null;
    var tag = $('ba-rtc-tag');
    var dot = $('ba-rtc-dot');
    if (!info) {
      setText('ba-rtc-time', '--:--:--');
      setText('ba-rtc-date', '—');
      setText('ba-rtc-part', '—');
      setText('ba-rtc-cnt', '0 / 0');
      setText('ba-rtc-regs', '—');
      setText('ba-rtc-bus', 'I2C1 · PB6/PB7');
      if (tag) { tag.textContent = '—'; tag.classList.remove('on'); }
      if (dot) dot.className = 'ba-dot';
      return;
    }
    setText('ba-rtc-time', info.timeText);
    setText('ba-rtc-date', info.dateText);
    setText('ba-rtc-part', info.timeText);
    setText('ba-rtc-cnt', info.reads + ' / ' + info.writes);
    var r = info.registers;
    setText('ba-rtc-regs', hex2(r[0]) + ' ' + hex2(r[1]) + ' ' + hex2(r[2]) + ' · ' +
      hex2(r[4]) + ' ' + hex2(r[5]) + ' ' + hex2(r[6]));
    if (tag) {
      tag.textContent = info.running ? '走时中' : '已停振';
      tag.classList.toggle('on', info.running);
    }
    if (dot) dot.className = 'ba-dot' + (info.running ? ' on' : '');
  }

  /* 板载传感器：DS18B20 / DHT11 环境温湿度、滑杆、读取计数与最近字节 */
  function renderSensors(vm) {
    var info = vm && vm.sensorInfo ? vm.sensorInfo() : null;
    var tag = $('ba-sensor-tag');
    var dot = $('ba-sensor-dot');
    if (!info) {
      setText('ba-ds-temp', '—');
      setText('ba-dht-val', '—');
      setText('ba-sensor-temp-val', '—');
      setText('ba-sensor-hum-val', '—');
      setText('ba-ds-count', '—');
      setText('ba-dht-count', '—');
      setText('ba-ds-part', '—');
      setText('ba-dht-part', '—');
      if (tag) { tag.textContent = '—'; tag.classList.remove('on'); }
      if (dot) dot.className = 'ba-dot';
      return;
    }
    var ts = $('ba-sensor-temp');
    var hs = $('ba-sensor-hum');
    if (ts && Number(ts.value) !== info.tempC) ts.value = String(info.tempC);
    if (hs && Number(hs.value) !== info.humidity) hs.value = String(info.humidity);
    var ds = info.ds18b20;
    var dh = info.dht11;
    setText('ba-ds-temp', info.tempC.toFixed(1) + ' °C');
    setText('ba-dht-val', info.tempC + ' °C · ' + info.humidity + ' %RH');
    setText('ba-sensor-temp-val', info.tempC + ' °C');
    setText('ba-sensor-hum-val', info.humidity + ' %');
    setText('ba-ds-count', '复位 ' + ds.resets + ' · 转换 ' + ds.converts + ' · 读取 ' + ds.reads);
    var bytes = dh.lastBytes && dh.lastBytes.length
      ? dh.lastBytes.map(hex2).join(' ')
      : '—';
    setText('ba-dht-count', '读取 ' + dh.reads + ' 次 · 最近 ' + bytes);
    setText('ba-ds-part', info.tempC + ' °C');
    setText('ba-dht-part', info.tempC + ' °C · ' + info.humidity + ' %');
    var active = !!(dh.active || ds.state === 'presence' || ds.state === 'romCmd' ||
      ds.state === 'funcCmd' || ds.state === 'read');
    if (tag) {
      tag.textContent = active ? '读取中' : '已就绪';
      tag.classList.toggle('on', active);
    }
    if (dot) dot.className = 'ba-dot on';
  }

  var TIM_MODE_NAMES = ['内部时钟', '编码器 1', '编码器 2', '编码器 3', '复位', '门控', '触发', '外部时钟 1'];
  function timSourceName(sel) {
    if (sel <= 3) return 'ITR' + sel;
    if (sel === 4 || sel === 5) return 'TI1';
    if (sel === 6) return 'TI2';
    return 'ETR';
  }

  /* TIM2 / TIM3 / TIM4 / TIM5 四栏定时器的频率、更新次数、模式/方向与四路通道占空比 */
  function renderTimers(vm) {
    var running = 0;
    for (var id = 2; id <= 5; id++) {
      var info = vm && vm.timerInfo ? vm.timerInfo(id) : null;
      if (info && info.running) running++;
      var tag = $('ba-t' + id + '-tag');
      if (tag) {
        var state = !info || !info.clock ? '未使能' : (!info.supported ? '不支持' : (info.running ? '运行中' : '已暂停'));
        tag.textContent = state;
        tag.classList.toggle('on', !!(info && info.running));
      }
      var f = info && info.freq ? info.freq : 0;
      setText('ba-t' + id + '-freq', f
        ? (f >= 1000 ? (f / 1000).toFixed(2).replace(/\.?0+$/, '') + ' kHz' : f.toFixed(1) + ' Hz')
        : '—');
      setText('ba-t' + id + '-up', info ? String(info.updates) : '0');
      var modeName = '—', subName = '—';
      if (info && info.supported) {
        var sm = info.slaveMode || 0;
        if (info.extClk2) { modeName = '外部时钟 2'; subName = 'ETR'; }
        else {
          modeName = TIM_MODE_NAMES[sm] || '—';
          if (sm === 1 || sm === 2 || sm === 3) subName = info.dir === 1 ? '向下' : '向上';
          else if (sm === 4 || sm === 5 || sm === 6 || sm === 7) subName = timSourceName(info.triggerSel || 0);
          else subName = info.running ? '向上' : '—';
        }
      }
      setText('ba-t' + id + '-mode', modeName);
      setText('ba-t' + id + '-dir', subName);
      for (var i = 0; i < 4; i++) {
        var ch = info ? info.channels[i] : null;
        setText('ba-t' + id + '-p' + i, ch ? 'P' + ch.port + ch.pin : '—');
        var duty = '—';
        if (ch && ch.enabled && info.running && ch.capture) duty = '捕获 ' + (ch.captures || 0);
        else if (ch && ch.enabled && info.running && ch.duty >= 0) duty = Math.round(ch.duty * 100) + '%';
        setText('ba-t' + id + '-d' + i, duty);
        var cell = $('ba-t' + id + '-c' + i);
        if (cell) cell.classList.toggle('on', !!(ch && ch.enabled && info.running));
      }
    }
    var dot = $('ba-tim-dot');
    if (dot) dot.className = 'ba-dot' + (running ? ' on' : '');
    setText('ba-tim-tag', running ? running + ' 路运行' : '未使能');
  }

  function fmtFreqText(f) {
    if (!f) return '—';
    return f >= 1000 ? (f / 1000).toFixed(2).replace(/\.?0+$/, '') + ' kHz' : f.toFixed(1) + ' Hz';
  }

  /* TIM1 高级定时器卡片：频率/死区/MOE/刹车 + 三路主输出与互补输出 */
  function renderTim1(vm) {
    var info = vm && vm.tim1Info ? vm.tim1Info() : null;
    var btn = $('ba-tim1-break');
    if (!info) {
      var dot0 = $('ba-tim1-dot'); if (dot0) dot0.className = 'ba-dot';
      var tag0 = $('ba-tim1-tag'); if (tag0) { tag0.textContent = '未使能'; tag0.classList.remove('on'); }
      setText('ba-tim1-freq', '—'); setText('ba-tim1-up', '0'); setText('ba-tim1-dead', '—');
      setText('ba-tim1-moe', '关断'); setText('ba-tim1-remap', '无'); setText('ba-tim1-brk', '释放');
      for (var j = 0; j < 3; j++) {
        setText('ba-t1-mp' + j, '—'); setText('ba-t1-md' + j, '—');
        setText('ba-t1-np' + j, '—'); setText('ba-t1-nd' + j, '—');
        var c0 = $('ba-t1-c' + j); if (c0) { c0.classList.remove('is-off'); }
      }
      if (btn) { btn.setAttribute('aria-pressed', 'false'); btn.textContent = '刹车'; }
      return;
    }
    var dot = $('ba-tim1-dot');
    if (dot) dot.className = 'ba-dot' + (info.running ? ' on' : '');
    var tag = $('ba-tim1-tag');
    if (tag) {
      tag.textContent = !info.clock ? '未使能' : (!info.supported ? '不支持' : (info.running ? '运行中' : '已暂停'));
      tag.classList.toggle('on', !!info.running);
    }
    setText('ba-tim1-freq', info.running ? fmtFreqText(info.freq) : '—');
    setText('ba-tim1-up', String(info.updates));
    setText('ba-tim1-dead', info.deadTicks ? info.deadTicks + ' 拍 · ' + info.deadUs.toFixed(2) + ' µs' : '0 拍');
    var moeEl = $('ba-tim1-moe');
    var outOff = !info.moe || info.breakActive;
    setText('ba-tim1-moe', outOff ? (info.breakActive ? '刹车关断' : '关断') : '使能');
    if (moeEl) moeEl.classList.toggle('is-warn', outOff);
    setText('ba-tim1-remap', info.remap === 0 ? '无 · 默认引脚' : (info.remap === 1 ? '部分重映射' : '完全（不支持）'));
    var brkEl = $('ba-tim1-brk');
    setText('ba-tim1-brk', info.breakActive ? '有效' : '释放');
    if (brkEl) brkEl.classList.toggle('is-warn', !!info.breakActive);
    if (btn) {
      btn.setAttribute('aria-pressed', info.breakActive ? 'true' : 'false');
      btn.textContent = info.breakActive ? '释放刹车' : '刹车';
      btn.disabled = !info.bke;
      btn.title = info.bke ? '拉低 BKIN（' + info.pins.bkin + '）触发刹车' : '当前固件未设置 BDTR.BKE，刹车输入未开启';
    }
    for (var i = 0; i < 3; i++) {
      var ch = info.channels[i];
      var comp = ch.comp;
      var active = !!(info.moe && !info.breakActive && info.running);
      var mainP = 'P' + ch.port + ch.pin;
      var compP = comp && comp.port !== '-' ? 'P' + comp.port + comp.pin : '—';
      setText('ba-t1-mp' + i, mainP);
      setText('ba-t1-np' + i, compP);
      var duty = ch.duty >= 0 ? Math.round(ch.duty * 100) : null;
      var mainTxt = '—';
      if (active && ch.enabled) {
        if (!ch.driven) mainTxt = '未驱动';
        else mainTxt = duty !== null ? duty + '%' : (ch.level ? '高' : '低');
      }
      var compTxt = '—';
      if (active && comp && comp.enabled) {
        if (!comp.driven) compTxt = '未驱动';
        else compTxt = duty !== null ? (100 - duty) + '%' : (comp.level ? '高' : '低');
      }
      setText('ba-t1-md' + i, mainTxt);
      setText('ba-t1-nd' + i, compTxt);
      var cell = $('ba-t1-c' + i);
      if (cell) {
        cell.classList.toggle('is-off', !(active && ch.enabled));
        var m = cell.querySelector('.main');
        var cm = cell.querySelector('.comp');
        if (m) m.classList.toggle('on', !!(ch.driven && active));
        if (cm) cm.classList.toggle('on', !!(comp && comp.driven && active));
      }
    }
  }

  function causeText(c) {
    if (c === 'iwdg') return 'IWDG';
    if (c === 'software') return '软件';
    return '上电';
  }

  /* 系统外设卡片：IWDG / 内部 RTC / 内部 Flash 数据页 */
  function renderSys(vm) {
    var wi = vm && vm.iwdgInfo ? vm.iwdgInfo() : null;
    var rtc = vm && vm.rtcPeriphInfo ? vm.rtcPeriphInfo() : null;
    var fl = vm && vm.flashInfo ? vm.flashInfo() : null;
    var sysDot = $('ba-sys-dot');
    if (sysDot) sysDot.className = 'ba-dot' + ((wi && wi.started) || (rtc && rtc.enabled) || (fl && !fl.locked) ? ' on' : '');

    if (!wi) {
      setText('ba-iwdg-timeout', '—'); setText('ba-iwdg-remain', '—');
      setText('ba-iwdg-cnt', '0 / 0'); setText('ba-iwdg-cause', '上电');
    } else {
      setText('ba-iwdg-timeout', wi.timeoutMs.toFixed(0) + ' ms');
      setText('ba-iwdg-remain', wi.started ? wi.remainingMs.toFixed(0) + ' ms' : '—');
      setText('ba-iwdg-cnt', wi.reloads + ' / ' + wi.resets);
      setText('ba-iwdg-cause', causeText(wi.lastCause));
      var bar = $('ba-iwdg-bar');
      if (bar) {
        var ratio = wi.started && wi.timeoutMs ? wi.remainingMs / wi.timeoutMs : 0;
        ratio = Math.max(0, Math.min(1, ratio));
        bar.style.width = (ratio * 100).toFixed(1) + '%';
        bar.classList.toggle('is-warn', wi.started && ratio < 0.35);
      }
      var feed = $('ba-iwdg-feed');
      if (feed) feed.disabled = !wi.started;
    }
    if (!rtc) {
      setText('ba-irtc-tag', '未选时钟'); setText('ba-irtc-src', '—'); setText('ba-irtc-cnt', '0');
      setText('ba-irtc-alr', '0'); setText('ba-irtc-sec', '0 s / 0');
    } else {
      var rt = $('ba-irtc-tag');
      if (rt) { rt.textContent = rtc.enabled ? '运行中' : '未选时钟'; rt.classList.toggle('on', !!rtc.enabled); }
      setText('ba-irtc-src', rtc.enabled ? rtc.source : '未选时钟');
      setText('ba-irtc-cnt', String(rtc.cnt));
      setText('ba-irtc-alr', String(rtc.alr));
      setText('ba-irtc-sec', rtc.seconds + ' s / ' + rtc.alarms);
      var flags = [['ba-irtc-secf', 'SECF', rtc.secf], ['ba-irtc-alrf', 'ALRF', rtc.alrf], ['ba-irtc-owf', 'OWF', rtc.owf]];
      for (var i = 0; i < flags.length; i++) {
        var fe = $(flags[i][0]);
        if (!fe) continue;
        fe.textContent = flags[i][1] + ' ' + (flags[i][2] ? '1' : '0');
        fe.classList.toggle('on', !!flags[i][2]);
      }
    }
    if (!fl) {
      setText('ba-flash-locked', '已锁定'); setText('ba-flash-boot', '— / —'); setText('ba-flash-ops', '0 / 0');
      setText('ba-flash-word', 'FF FF FF FF'); setText('ba-flash-nonff', '已写 0 B'); setText('ba-flash-last', '擦除态');
    } else {
      var lk = $('ba-flash-locked');
      if (lk) lk.textContent = fl.locked ? '已锁定' : '已解锁';
      var bytes = fl.dataFirst || [];
      setText('ba-flash-word', (bytes[0] | 0).toString(16).toUpperCase().padStart(2, '0') + ' '
        + (bytes[1] | 0).toString(16).toUpperCase().padStart(2, '0') + ' '
        + (bytes[2] | 0).toString(16).toUpperCase().padStart(2, '0') + ' '
        + (bytes[3] | 0).toString(16).toUpperCase().padStart(2, '0'));
      if (fl.dataNonFF === 0) {
        setText('ba-flash-boot', '— / —');
      } else {
        var count = (bytes[0] || 0) | ((bytes[1] || 0) << 8);
        var magic = ((bytes[2] || 0) | ((bytes[3] || 0) << 8)).toString(16).toUpperCase().padStart(4, '0');
        setText('ba-flash-boot', '#' + count + ' / 0x' + magic);
      }
      setText('ba-flash-ops', fl.programs + ' / ' + fl.erases);
      setText('ba-flash-nonff', '已写 ' + fl.dataNonFF + ' B');
      setText('ba-flash-last', fl.lastOp || '擦除态');
    }
    var sysTag = $('ba-iwdg-tag');
    if (sysTag) {
      var sysTxt = '未启动';
      var sysOn = false;
      if (wi && wi.started) { sysTxt = '运行中'; sysOn = true; }
      else if (rtc && rtc.enabled) { sysTxt = 'RTC 运行中'; sysOn = true; }
      else if (fl && fl.dataNonFF > 0) { sysTxt = 'Flash 已保存'; sysOn = true; }
      sysTag.textContent = sysTxt;
      sysTag.classList.toggle('on', sysOn);
    }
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

  function setSelected(key) { selected = key || ''; }

  function renderPins() {
    var vm = currentVm;
    if (!vm || !cells) return;
    var map = timerPins(vm);
    var adc = vm.adcInfo();
    var adcKey = adc.enabled && adc.port !== null ? adc.port + adc.pin : '';
    var idr = {
      A: vm.readGpio('A', 0x08),
      B: vm.readGpio('B', 0x08),
      C: vm.readGpio('C', 0x08)
    };
    var i2c = vm.i2cInfo ? vm.i2cInfo() : null;
    var i2cOn = i2c && i2c.enabled;
    var uartRole = {};
    for (var un = 1; un <= 3; un++) {
      var ui = vm.usartInfo ? vm.usartInfo(un) : null;
      if (!ui) continue;
      if (ui.txEnabled) uartRole[ui.pins.tx[0] + ui.pins.tx[1]] = 'tx';
      if (ui.rxEnabled) uartRole[ui.pins.rx[0] + ui.pins.rx[1]] = 'rx';
    }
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
      var isI2c = !!i2cOn && ((i2c.pins.scl[0] === port && i2c.pins.scl[1] === pin) ||
        (i2c.pins.sda[0] === port && i2c.pins.sda[1] === pin));
      cell.classList.toggle('ana', sampling);
      cell.classList.toggle('spi', !!spi && !sampling);
      cell.classList.toggle('i2c', isI2c);
      var ur = uartRole[key];
      cell.classList.toggle('uart', ur === 'tx');
      cell.classList.toggle('uart-rx', ur === 'rx');
      bar.className = 'ba-pin-bar' + (sampling ? ' adc' : '');
      if (sampling) {
        bar.style.height = (adc.mv / 33).toFixed(1) + '%';
      } else {
        bar.style.height = pw && pw.enabled && pw.duty >= 0 ? (pw.duty * 100).toFixed(1) + '%' : '0';
      }
    }
    pinDetail(vm);
  }

  function pinDetail(vm) {
    var box = $('ba-detail');
    if (!box) return;
    if (!selected) {
      box.textContent = '点引脚看配置与电平。';
      return;
    }
    var port = selected.charAt(0);
    var pin = Number(selected.slice(1));
    var text = nameOf(port, pin) + ' · ' + modeText(vm, port, pin);
    if (vm.gpioClockOn(port)) {
      var md = vm.pinMode(port, pin);
      if (!(md.mode === 0 && md.cnf === 0)) {
        var idr = vm.readGpio(port, 0x08);
        text += ' · ' + (((idr >> pin) & 1) ? '高' : '低');
      }
    }
    var pw = timerPins(vm)[port + pin];
    if (pw && pw.enabled) {
      text += pw.duty >= 0
        ? ' · TIM' + pw.timer + '_CH' + (pw.ch + 1) + ' 占空比 ' + (pw.duty * 100).toFixed(1) + '%'
        : ' · TIM' + pw.timer + '_CH' + (pw.ch + 1) + ' 非 PWM';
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
    if (DEVICE_PIN_ROLES[selected]) text += ' · ' + DEVICE_PIN_ROLES[selected];
    var i2c = vm.i2cInfo ? vm.i2cInfo() : null;
    if (i2c && i2c.enabled) {
      if (i2c.pins.scl[0] === port && i2c.pins.scl[1] === pin) text += ' · I2C1_SCL → AT24C02 / RTC';
      if (i2c.pins.sda[0] === port && i2c.pins.sda[1] === pin) text += ' · I2C1_SDA → AT24C02 / RTC';
    }
    for (var un = 1; un <= 3; un++) {
      var ui = vm.usartInfo ? vm.usartInfo(un) : null;
      if (!ui) continue;
      if (ui.txEnabled && ui.pins.tx[0] === port && ui.pins.tx[1] === pin) {
        text += ' · ' + ui.name + '_TX';
      }
      if (ui.rxEnabled && ui.pins.rx[0] === port && ui.pins.rx[1] === pin) {
        text += ' · ' + ui.name + '_RX';
      }
    }
    box.textContent = text;
  }

  var currentVm = null;

  /* vm 为 null 表示「板还在，但还没载入固件」——只清读数，不隐藏板子 */
  function render(vm, st) {
    currentVm = vm;
    st = st || {};
    displayMode = st.displayMode === 'matrix' ? 'matrix' : 'seg';
    setText('ba-clk', '');
    setText('ba-cycles', '');
    setText('ba-time', '');
    setText('ba-irq', '');
    setText('ba-tx', '');
    setText('ba-state', vm && vm.cpu.error ? '出错停机' : (st.running ? '运行中' : '已暂停'));
    setText('ba-baud', '—');
    setText('ba-baud2', '—');
    setText('ba-baud3', '—');
    setText('ba-led-state', '熄灭');
    setText('ba-key-state', st.key ? '按下' : '未按下');
    setText('ba-tree', 'HSI 8 MHz（复位默认）');
    setText('ba-bus', 'APB1 8 MHz · APB2 8 MHz');

    var led = $('ba-led');
    if (led) led.classList.remove('on');
    if (!vm) {
      if (cells) {
        for (var i = 0; i < cells.length; i++) {
          cells[i].classList.remove('hi', 'ana', 'spi', 'sel', 'i2c', 'uart', 'uart-rx');
          cells[i].classList.add('off');
          cells[i].lastChild.style.height = '0';
        }
      }
      var empty = $('ba-detail');
      if (empty) empty.textContent = '点引脚看配置与电平。';
      paintKeys(null);
      renderPeriph(null);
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
    setText('ba-tx', fmt(vm.board.txAll ? vm.board.txAll.length : vm.board.tx.length) + ' B');

    if (led) led.classList.toggle('on', !!vm.board.led);
    setText('ba-led-state', vm.board.led ? '点亮' : '熄灭');
    setText('ba-key-state', keySummary(vm));
    paintKeys(vm);

    var baud = vm.usart1Baud();
    setText('ba-baud', baud ? Math.round(baud) + ' · 8N1' : '—');

    renderPeriph(vm);
    renderPins();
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
    var groups = { 1: [], 2: [], 3: [] };
    if (vm.board.txAll && vm.board.txAll.length) {
      for (var i = 0; i < vm.board.txAll.length; i++) {
        var it = vm.board.txAll[i];
        if (groups[it.port]) groups[it.port].push(String.fromCharCode(it.byte));
      }
    } else {
      groups[1] = vm.board.tx.map(function (x) { return String.fromCharCode(x.byte); });
    }
    var multi = groups[2].length > 0 || groups[3].length > 0;
    var text;
    if (multi) {
      var parts = [];
      for (var n = 1; n <= 3; n++) {
        if (!groups[n].length) continue;
        var s = groups[n].join('');
        if (s.length > 500) s = s.slice(-500);
        parts.push('[USART' + n + '] ' + s.replace(/\r?\n$/, ''));
      }
      text = parts.join('\n');
    } else {
      text = groups[1].join('');
      if (text.length > 1200) text = text.slice(-1200);
    }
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
    log: log,
    eeSelected: function () { return eeSelected; },
    selectEe: function (addr) {
      eeSelected = addr & 0xFF;
      eeSnap = '';
      var addrIn = $('ba-ee-addr');
      var valIn = $('ba-ee-val');
      if (addrIn) addrIn.value = eeSelected.toString(16).toUpperCase().padStart(2, '0');
      if (valIn && currentVm && currentVm.eepromData) {
        valIn.value = currentVm.eepromData[eeSelected].toString(16).toUpperCase().padStart(2, '0');
      }
      paintEe(currentVm);
    }
  };
});
