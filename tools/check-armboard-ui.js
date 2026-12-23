/* 主界面 STM32 板浏览器验收（2.3.22 起替代旧的「试玩面板」验收）：
   切芯 → 开发板整块换掉 → IDE 跟着换 → 跑示例 → 引脚板降级 → 编译提示 → 切回 8051；
   同时断言「试玩 / M3 预览」那套入口和面板已经不存在，切芯后不会弹任何浮层。 */
const puppeteer = require('puppeteer');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.join(__dirname, '..');
const PAGE_URL = pathToFileURL(path.join(ROOT, 'index.html')).href;
const sleep = ms => new Promise(r => setTimeout(r, ms));

let pass = 0;
const fails = [];
function ok(cond, name, extra) {
  if (cond) { pass++; console.log('PASS  ' + name); return; }
  fails.push(name);
  console.log('FAIL  ' + name + (extra ? '  → ' + extra : ''));
}

/* 下拉换芯 → 对话框选「新建空白工程」 */
async function switchChipBySelect(page, id) {
  await page.evaluate((chip) => {
    const sel = document.getElementById('chip-select');
    sel.value = chip;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  }, id);
  await sleep(350);
  await page.evaluate(() => document.getElementById('chip-new').click());
  await sleep(700);
}

/* 自绘菜单换芯：点菜单项 → 同样走对话框 */
async function switchChipByMenu(page, id) {
  await page.evaluate(() => document.getElementById('chip-btn').click());
  await sleep(200);
  await page.evaluate((chip) => {
    document.querySelector('#chip-menu [data-chip-id="' + chip + '"]').click();
  }, id);
  await sleep(350);
  await page.evaluate(() => document.getElementById('chip-new').click());
  await sleep(700);
}

async function overlays(page) {
  return page.evaluate(() => Array.prototype.slice.call(document.querySelectorAll('.dlg-mask.on, #chip-preview:not([hidden])'))
    .map(el => el.id || el.className));
}

(async () => {
  const browser = await puppeteer.launch({ headless: 'new' });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => {
    if (m.type() !== 'error') return;
    const t = m.text();
    /* file:// 打开时浏览器自带的 manifest 抓取报错，与本项目无关 */
    if (/webmanifest|ERR_FAILED|manifest/i.test(t)) return;
    errors.push('console: ' + t);
  });
  await page.goto(PAGE_URL, { waitUntil: 'load' });
  await sleep(700);

  /* 1. 初始：8051 板 */
  let s = await page.evaluate(() => ({
    legacy: !document.getElementById('board').hidden,
    arm: !document.getElementById('board-arm').hidden,
    label: document.getElementById('chip-btn-label').textContent,
    menuItems: document.querySelectorAll('#chip-menu .chip-opt').length,
    playEntry: !!document.querySelector('#chip-menu [data-arm-preview]'),
    dlgArm: !!document.getElementById('dlg-arm'),
    previewBox: !!document.getElementById('chip-preview'),
    previewLink: !!document.getElementById('chip-preview-link'),
    menuText: document.getElementById('chip-menu').textContent
  }));
  ok(s.legacy && !s.arm, '初始显示 8051 板，STM32 板隐藏', JSON.stringify(s));
  ok(s.menuItems === 6, '切芯菜单 6 项，全是正式芯片', String(s.menuItems));
  ok(!s.playEntry && !/试玩/.test(s.menuText), '菜单里没有「试玩 STM32 板」入口', s.menuText.slice(0, 80));
  ok(!s.dlgArm && !s.previewBox && !s.previewLink, '「M3 预览」面板与只读试用盒都不在页面里');

  /* 2. 下拉切到 STM32：整块板换掉，IDE 跟着换 */
  await switchChipBySelect(page, 'stm32f103c8');
  s = await page.evaluate(() => ({
    legacyHidden: document.getElementById('board').hidden,
    armVisible: !document.getElementById('board-arm').hidden,
    pins: document.getElementById('ba-pins').children.length,
    gpio: document.querySelectorAll('#ba-pins [data-pin]').length,
    fixed: document.querySelectorAll('#ba-pins .ba-pad-cell.fixed').length,
    grads: document.querySelectorAll('#board-arm linearGradient, #board-arm radialGradient').length,
    caps: document.querySelectorAll('#board-arm [fill="#e9edf0"]').length,
    dots: document.querySelectorAll('#board-arm [fill="#b5573a"]').length,
    segs: document.querySelectorAll('#board-arm [fill="#5c6057"] polygon').length,
    bounce: document.getElementById('btn-bounce').hidden,
    run: !document.getElementById('ba-run').hidden,
    load: !document.getElementById('ba-load').hidden,
    exp: !document.getElementById('ba-export').hidden,
    note: getComputedStyle(document.getElementById('board-arm-note')).display !== 'none',
    devGroup: getComputedStyle(document.querySelector('.dev-body .dev-group')).display,
    label: document.getElementById('chip-btn-label').textContent,
    h2: document.querySelector('#board-card .panel-h h2').textContent,
    code: document.getElementById('code').value.slice(0, 80),
    overlays: Array.prototype.slice.call(document.querySelectorAll('.dlg-mask.on')).map(el => el.id)
  }));
  ok(s.legacyHidden && s.armVisible, '开发板整块换成 STM32 完整开发板', JSON.stringify(s).slice(0, 120));
  ok(s.pins === 45 && s.gpio === 33 && s.fixed === 12,
    '实物板 45 个焊盘：33 个 GPIO 可点 + 12 个电源/复位/BOOT 固定盘（SWD 是固定排针）',
    JSON.stringify({ pins: s.pins, gpio: s.gpio, fixed: s.fixed }));
  ok(s.bounce && s.run && s.load && s.exp, '标题栏动作换成 STM32 的四个', JSON.stringify(s).slice(0, 120));
  ok(s.note && s.devGroup === 'none', '侧栏器件换成 STM32 说明', JSON.stringify({ note: s.note, devGroup: s.devGroup }));
  ok(s.label === 'STM32F103C8T6', '芯片按钮显示 STM32F103C8T6', s.label);
  ok(/STM32F103C8T6/.test(s.code), '新建工程带 STM32 骨架 main.c', s.code);
  ok(/STM32/.test(s.h2), '卡片标题标明 STM32', s.h2);
  ok(s.grads === 0, '板卡不含任何渐变（纯色阻焊与焊盘）', String(s.grads));
  ok(s.caps === 20 && s.dots === 20,
    '按键沿用 C51 板造型：16 矩阵键 + 4 独立键都是白帽红点',
    JSON.stringify({ caps: s.caps, dots: s.dots }));
  ok(s.segs === 56, '8 位数码管沿用 C51 板的七段笔画（8×7）', String(s.segs));
  ok(s.overlays.length === 0, '切芯后没有留下任何弹层', JSON.stringify(s.overlays));

  /* 2b. 悬停热区：STM32 板与 8051 板共用同一个四角取景框 */
  const hotAt = await page.evaluate(() => {
    const art = document.querySelector('#board-arm .ba-art');
    const r = art.getBoundingClientRect();
    const vb = art.viewBox.baseVal;
    return { x: r.x + 588 * r.width / vb.width, y: r.y + 555 * r.height / vb.height };
  });
  await page.mouse.move(hotAt.x, hotAt.y);
  await sleep(700);
  const hot = await page.evaluate(() => {
    const el = document.getElementById('reticle');
    const r = el.getBoundingClientRect();
    return {
      ready: el.classList.contains('ready'),
      w: Math.round(r.width),
      h: Math.round(r.height),
      label: document.getElementById('reticle-label').textContent,
      tipHidden: document.getElementById('board-tip').hidden,
      tip: document.getElementById('board-tip').textContent.slice(0, 12)
    };
  });
  ok(hot.ready && hot.w > 60 && hot.h > 60 && /矩阵键盘/.test(hot.label) && !hot.tipHidden,
    'STM32 板悬停元件也有四角取景框与说明条', JSON.stringify(hot));

  /* 2c. 20 个按键都能按：16 矩阵 + 4 独立，按下去内核与键面都要跟着变 */
  s = await page.evaluate(() => ({
    keys: document.querySelectorAll('#ba-keys .ba-kcell').length,
    label: document.getElementById('ba-key-state').textContent,
    matrixTip: (document.querySelector('#ba-keys [data-key="M23"]') || {}).title || ''
  }));
  ok(s.keys === 20 && /未按下/.test(s.label), '板上 20 个按键都有点击区（16 矩阵 + 4 独立）',
    JSON.stringify({ keys: s.keys, label: s.label }));
  ok(/键码 12/.test(s.matrixTip), '矩阵键面标出键码与行列引脚', s.matrixTip);

  /* 悬停单只键面：取景框贴住这一键（宽度只有一格 30 多大，不是整块键盘） */
  const hovAt = await page.evaluate(() => {
    const el = document.querySelector('#ba-keys [data-key="M00"]');
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await page.mouse.move(hovAt.x, hovAt.y);
  await sleep(800);
  const hov = await page.evaluate(() => {
    const el = document.getElementById('reticle');
    const r = el.getBoundingClientRect();
    return {
      ready: el.classList.contains('ready'),
      w: Math.round(r.width),
      h: Math.round(r.height),
      label: document.getElementById('reticle-label').textContent
    };
  });
  ok(hov.ready && hov.w > 20 && hov.w < 70 && hov.h > 20 && hov.h < 80 && /第1行第1列/.test(hov.label),
    '悬停单只矩阵键：取景框只框住这一键', JSON.stringify(hov));

  const keyAt = await page.evaluate(() => {
    const el = document.querySelector('#ba-keys [data-key="M23"]');
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await page.mouse.move(keyAt.x, keyAt.y);
  await page.mouse.down();
  await sleep(300);
  const pressed = await page.evaluate(() => ({
    label: document.getElementById('ba-key-state').textContent,
    down: document.querySelector('#ba-keys [data-key="M23"]').classList.contains('down'),
    fill: (() => {
      const el = document.querySelector('#ba-keys [data-key="M23"]');
      return el._face ? el._face.getAttribute('fill') : '';
    })()
  }));
  ok(/键码 12/.test(pressed.label) && pressed.down && pressed.fill === '#b7c4d2',
    '按住矩阵键 12：状态条显示键码、键面变灰蓝', JSON.stringify(pressed));
  await page.mouse.up();
  await sleep(250);
  s = await page.evaluate(() => ({
    label: document.getElementById('ba-key-state').textContent,
    fill: (() => {
      const el = document.querySelector('#ba-keys [data-key="M23"]');
      return el._face ? el._face.getAttribute('fill') : '';
    })()
  }));
  ok(/未按下/.test(s.label) && s.fill === '#e9edf0', '松手后按键回到弹起态', JSON.stringify(s));

  /* 2d. 独立键 K1 = PA0：EXTI 示例里按它要能进中断 */
  await page.evaluate(() => document.querySelector('[data-ba-demo="exti"]').click());
  await sleep(600);
  const irq0 = await page.evaluate(() => document.getElementById('ba-irq').textContent);
  const k1 = await page.evaluate(() => {
    const el = document.querySelector('#ba-keys [data-key="K1"]');
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, title: el.title };
  });
  ok(/PA0/.test(k1.title), 'K1 标出它接的脚', k1.title);
  await page.mouse.move(k1.x, k1.y);
  await page.mouse.down();
  await sleep(500);
  const irq1 = await page.evaluate(() => document.getElementById('ba-irq').textContent);
  await page.mouse.up();
  await sleep(300);
  const num = t => Number(String(t).replace(/[^0-9]/g, ''));
  ok(num(irq1) > num(irq0), '按住 K1（PA0）触发 EXTI0 中断', irq0 + ' → ' + irq1);

  /* 3. 点灯示例：PC13 亮、读数在走 */
  await page.evaluate(() => document.querySelector('[data-ba-demo="blink"]').click());
  let lit = false;
  for (let i = 0; i < 60; i++) {
    lit = await page.evaluate(() => document.getElementById('ba-led').classList.contains('on'));
    if (lit) break;
    await sleep(50);
  }
  ok(lit, '点灯示例能把 PC13 点亮');
  const st = await page.evaluate(() => ({
    cycles: document.getElementById('ba-cycles').textContent,
    clk: document.getElementById('ba-clk').textContent
  }));
  ok(/[1-9]/.test(st.cycles) && /MHz/.test(st.clk), '六格读数在走', JSON.stringify(st));

  /* 4. PWM 示例 + 选中 PA1 */
  await page.evaluate(() => document.querySelector('[data-ba-demo="pwm"]').click());
  await sleep(1200);
  await page.evaluate(() => document.querySelector('#ba-pins [data-pin="A1"]').click());
  await sleep(300);
  s = await page.evaluate(() => ({ detail: document.getElementById('ba-detail').textContent }));
  ok(/TIM2_CH2/.test(s.detail) && /占空比/.test(s.detail), 'PA1 详情读出 TIM2_CH2 占空比', s.detail);

  /* 5. 引脚板 tab 降级 */
  const pinTab = await page.evaluate(() => {
    const b = document.querySelector('#board-view-tabs button[data-view="pin"]');
    return { disabled: !!b.disabled, title: b.getAttribute('title') || '' };
  });
  ok(pinTab.disabled, 'STM32 下引脚板按钮置灰', JSON.stringify(pinTab));
  await page.evaluate(() => document.querySelector('#board-view-tabs button[data-view="pin"]').click());
  await sleep(300);
  s = await page.evaluate(() => ({
    hwMode: document.getElementById('page-board').classList.contains('hw-mode'),
    armVisible: !document.getElementById('board-arm').hidden
  }));
  ok(!s.hwMode && s.armVisible, '点引脚板不会切走，仍停在 STM32 板', JSON.stringify(s));

  /* 6. 编译：给明确提示，不报错 */
  await page.evaluate(() => document.getElementById('btn-build').click());
  await sleep(400);
  const build = await page.evaluate(() => ({
    sum: (document.getElementById('build-sum') || {}).textContent || '',
    lines: Array.prototype.slice.call(document.querySelectorAll('#build-out .ln, #problem-list .pl-item')).map(x => x.textContent).join(' | ')
  }));
  ok(/ARM/.test(build.sum || '') || /不在网页里编译/.test(build.lines), '编译给出 ARM 未编译提示', JSON.stringify(build).slice(0, 140));

  /* 7. 讲义页提示 */
  const lessonNote = await page.evaluate(() => {
    document.getElementById('page-notes').classList.add('active');
    return document.getElementById('lesson-arm-note').offsetHeight > 0;
  });
  ok(lessonNote, '讲义页出现「只覆盖 8051」提示');
  await page.evaluate(() => document.getElementById('page-board').classList.add('active'));

  /* 7.5 板上丝印不许互相压字（与 51 板同一条规则） */
  const silkCrowd = await page.evaluate(() => {
    const svg = document.querySelector('#board-arm .ba-art');
    const items = Array.prototype.slice.call(svg.querySelectorAll('text')).map(t => {
      const b = t.getBBox();
      return { s: (t.textContent || '').trim(), x: b.x, y: b.y, w: b.width, h: b.height };
    }).filter(t => t.s);
    const bad = [];
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i], b = items[j];
        const dx = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
        const dy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
        if (dx > 1 && dy > 1) bad.push([a.s, b.s]);
      }
    }
    return bad;
  });
  ok(silkCrowd.length === 0, '丝印之间没有互相压字', silkCrowd.slice(0, 4));

  /* 7.6 I2C1 + AT24C02：跑示例、EEPROM 网格、手动写/清空 */
  await page.evaluate(() => document.querySelector('[data-ba-demo="i2c"]').click());
  await sleep(1400);
  let i2cUi = await page.evaluate(() => ({
    tag: document.getElementById('ba-i2c-tag').textContent,
    speed: document.getElementById('ba-i2c-speed').textContent,
    cnt: document.getElementById('ba-i2c-cnt').textContent,
    pins: document.getElementById('ba-i2c-pins').textContent,
    part: document.getElementById('ba-i2c-part').textContent,
    cell: (document.querySelector('#ba-ee .ba-ee-c[data-ee-addr="16"]') || {}).textContent || '',
    nz: (document.querySelector('#ba-ee .ba-ee-c[data-ee-addr="16"]') || {}).className || '',
    last: document.getElementById('ba-ee-last').textContent,
    led: document.getElementById('ba-led').classList.contains('on'),
    gridCount: document.querySelectorAll('#ba-ee .ba-ee-c').length,
    log: document.getElementById('ba-log').textContent
  }));
  ok(i2cUi.tag === '空闲' && /100 kHz/.test(i2cUi.speed) && /PB6 \/ PB7/.test(i2cUi.pins),
    'I2C 卡片显示就绪、100 kHz、PB6/PB7', JSON.stringify(i2cUi).slice(0, 160));
  ok(i2cUi.cnt === '1 / 1 / 0' && i2cUi.part === '1/256 已写', 'I2C 计数 1 写 1 读 0 NACK，已写 1 字节', i2cUi.cnt + ' / ' + i2cUi.part);
  ok(i2cUi.gridCount === 256 && i2cUi.cell === '5A' && /nz/.test(i2cUi.nz) && /hit/.test(i2cUi.nz),
    'EEPROM 网格 256 格，地址 0x10 显示 5A 并高亮', i2cUi.cell + ' / ' + i2cUi.nz);
  ok(i2cUi.led && /0x10/.test(i2cUi.last), 'I2C 示例读回一致点亮 PC13，最近访问写 0x10', i2cUi.last);

  await page.evaluate(() => document.querySelector('#ba-pins [data-pin="B6"]').click());
  await sleep(120);
  const i2cPinDetail = await page.evaluate(() => document.getElementById('ba-detail').textContent);
  ok(/I2C1_SCL/.test(i2cPinDetail) && /AT24C02/.test(i2cPinDetail), '点 PB6 显示 I2C1_SCL → AT24C02', i2cPinDetail);

  await page.evaluate(() => {
    document.getElementById('ba-ee-addr').value = '20';
    document.getElementById('ba-ee-val').value = 'A5';
    document.getElementById('ba-ee-write').click();
  });
  await sleep(150);
  let eeEdit = await page.evaluate(() => ({
    v: (document.querySelector('#ba-ee .ba-ee-c[data-ee-addr="32"]') || {}).textContent || '',
    last: document.getElementById('ba-ee-last').textContent
  }));
  ok(eeEdit.v === 'A5' && /手动写入 0x20 = 0xA5/.test(eeEdit.last), 'EEPROM 手动写入 0x20=A5 并更新网格与最近访问', JSON.stringify(eeEdit));

  await page.evaluate(() => document.getElementById('ba-ee-clear').click());
  await sleep(200);
  eeEdit = await page.evaluate(() => ({
    v1: (document.querySelector('#ba-ee .ba-ee-c[data-ee-addr="16"]') || {}).textContent || '',
    v2: (document.querySelector('#ba-ee .ba-ee-c[data-ee-addr="32"]') || {}).textContent || '',
    part: document.getElementById('ba-i2c-part').textContent
  }));
  ok(eeEdit.v1 === 'FF' && eeEdit.v2 === 'FF' && eeEdit.part === '0/256 已写', '清空 EEPROM 后全部回 FF', JSON.stringify(eeEdit));

  /* 7.7 USART2/3 示例：两路分别计数、日志带端口前缀、PA2 引脚角色 */
  await page.evaluate(() => document.querySelector('[data-ba-demo="uart2"]').click());
  await sleep(700);
  const u23Ui = await page.evaluate(() => ({
    b2: document.getElementById('ba-u2-baud').textContent,
    b3: document.getElementById('ba-u3-baud').textContent,
    t2: document.getElementById('ba-u2-tx').textContent,
    t3: document.getElementById('ba-u3-tx').textContent,
    tag: document.getElementById('ba-uart-tag').textContent,
    tx: document.getElementById('ba-tx').textContent,
    log: document.getElementById('ba-log').textContent,
    onRows: document.querySelectorAll('#board-arm .ba-uart-row.on').length,
    logLines: (document.getElementById('ba-log').textContent.match(/\[USART2\] USART2 OK 115200/g) || []).length,
    logLines3: (document.getElementById('ba-log').textContent.match(/\[USART3\] USART3 OK 115200/g) || []).length
  }));
  ok(/115385/.test(u23Ui.b2) && /115385/.test(u23Ui.b3) && u23Ui.t2 === '18 B' && u23Ui.t3 === '18 B',
    'USART2/3 波特率 115385、各发 18 B', JSON.stringify(u23Ui).slice(0, 180));
  ok(u23Ui.onRows === 2 && /2 路/.test(u23Ui.tag) && u23Ui.tx === '36 B', '串口卡片显示 2 路使能，总计 36 B', u23Ui.tag + ' / ' + u23Ui.tx);
  ok(u23Ui.logLines >= 1 && u23Ui.logLines3 >= 1, '日志按 [USART2] / [USART3] 分端口显示', u23Ui.log.slice(-120));

  await page.evaluate(() => document.querySelector('#ba-pins [data-pin="A2"]').click());
  await sleep(120);
  const u2PinDetail = await page.evaluate(() => document.getElementById('ba-detail').textContent);
  ok(/USART2_TX/.test(u2PinDetail), '点 PA2 显示 USART2_TX', u2PinDetail);

  /* 7.8 TIM3/4 示例：三颗定时器卡片、四路占空比、引脚详情 */
  await page.evaluate(() => document.querySelector('[data-ba-demo="tim34"]').click());
  await sleep(1200);
  const timUi = await page.evaluate(() => ({
    timTag: document.getElementById('ba-tim-tag').textContent,
    tag3: document.getElementById('ba-t3-tag').textContent,
    tag4: document.getElementById('ba-t4-tag').textContent,
    freq3: document.getElementById('ba-t3-freq').textContent,
    freq4: document.getElementById('ba-t4-freq').textContent,
    up3: Number(document.getElementById('ba-t3-up').textContent),
    up4: Number(document.getElementById('ba-t4-up').textContent),
    p30: document.getElementById('ba-t3-p0').textContent,
    p31: document.getElementById('ba-t3-p1').textContent,
    p42: document.getElementById('ba-t4-p2').textContent,
    p43: document.getElementById('ba-t4-p3').textContent,
    d30: document.getElementById('ba-t3-d0').textContent,
    d31: document.getElementById('ba-t3-d1').textContent,
    d42: document.getElementById('ba-t4-d2').textContent,
    d43: document.getElementById('ba-t4-d3').textContent,
    onChs: document.querySelectorAll('#board-arm .ba-tim-chs span.on').length,
    tag2: document.getElementById('ba-t2-tag').textContent,
    log: document.getElementById('ba-log').textContent
  }));
  ok(timUi.timTag === '2 路运行' && timUi.tag3 === '运行中' && timUi.tag4 === '运行中' && timUi.tag2 === '未使能',
    '定时器卡片显示 TIM3/TIM4 运行、TIM2 未使能', JSON.stringify(timUi).slice(0, 160));
  ok(/1 kHz/.test(timUi.freq3) && /500/.test(timUi.freq4) && timUi.up3 > 0 && timUi.up4 > 0,
    'TIM3 1 kHz / TIM4 500 Hz，更新计数在走', timUi.freq3 + ' / ' + timUi.freq4);
  ok(timUi.p30 === 'PA6' && timUi.p31 === 'PA7' && timUi.p42 === 'PB8' && timUi.p43 === 'PB9',
    'TIM3 引脚 PA6/PA7，TIM4 引脚 PB8/PB9', JSON.stringify([timUi.p30, timUi.p31, timUi.p42, timUi.p43]));
  ok(timUi.d30 === '20%' && timUi.d31 === '60%' && timUi.d42 === '50%' && timUi.d43 === '75%' && timUi.onChs === 4,
    '四路占空比 20% / 60% / 50% / 75% 且通道高亮', JSON.stringify([timUi.d30, timUi.d31, timUi.d42, timUi.d43]));

  await page.evaluate(() => document.querySelector('#ba-pins [data-pin="A6"]').click());
  await sleep(120);
  const t3PinDetail = await page.evaluate(() => document.getElementById('ba-detail').textContent);
  ok(/TIM3_CH1/.test(t3PinDetail) && /20\.0%/.test(t3PinDetail), '点 PA6 显示 TIM3_CH1 占空比 20.0%', t3PinDetail);
  await page.evaluate(() => document.querySelector('#ba-pins [data-pin="B8"]').click());
  await sleep(120);
  const t4PinDetail = await page.evaluate(() => document.getElementById('ba-detail').textContent);
  ok(/TIM4_CH3/.test(t4PinDetail) && /50\.0%/.test(t4PinDetail), '点 PB8 显示 TIM4_CH3 占空比 50.0%', t4PinDetail);

  /* 7.8b TIM 编码器 1 / 外部时钟 2 / ITR：面板模式、方向与触发源读数 */
  const timModeUi = await page.evaluate(() => {
    if (!window.STM32F103 || !window.ArmBoard) return { error: 'VM 未加载' };
    const vm = new window.STM32F103.STM32F103(window.ArmBoard.WIRING);
    const wr = (a, v) => vm.write32(a, v >>> 0);
    const B2 = 0x40000000, B3 = 0x40000400, B4 = 0x40000800;
    wr(0x4002101C, (1 << 0) | (1 << 1) | (1 << 2));
    /* TIM2 编码器 1：SMS=001，CC1S=01 / CC2S=10 */
    wr(B2 + 0x08, 0x0001);
    wr(B2 + 0x18, 0x0201);
    wr(B2 + 0x00, 0x0001);
    /* TIM3 外部时钟 2：ECE bit14 使能（ETR），与 SMS 位域无关 */
    wr(B3 + 0x08, 0x4000);
    wr(B3 + 0x00, 0x0001);
    /* TIM4 ITR1 复位从模式：SMS=100，TS=001 */
    wr(B4 + 0x08, 0x04 | (1 << 4));
    wr(B4 + 0x00, 0x0001);
    window.ArmBoard.render(vm, { running: true });
    const read = (id) => ({
      mode: document.getElementById('ba-t' + id + '-mode').textContent,
      dir: document.getElementById('ba-t' + id + '-dir').textContent,
      tag: document.getElementById('ba-t' + id + '-tag').textContent
    });
    return { t2: read(2), t3: read(3), t4: read(4) };
  });
  ok(!timModeUi.error && timModeUi.t2.mode === '编码器 1' && timModeUi.t2.dir === '向上',
    'TIM2 面板显示编码器模式 1 与计数方向：' + JSON.stringify(timModeUi.t2));
  ok(!timModeUi.error && timModeUi.t3.mode === '外部时钟 2' && timModeUi.t3.dir === 'ETR',
    'TIM3 面板显示外部时钟模式 2（ETR）：' + JSON.stringify(timModeUi.t3));
  ok(!timModeUi.error && timModeUi.t4.mode === '复位' && timModeUi.t4.dir === 'ITR1',
    'TIM4 面板显示 ITR1 复位从模式：' + JSON.stringify(timModeUi.t4));

  /* 7.9 USART1 RX 回显示例：RXNE 中断、注入文本、回显计数与引脚角色 */
  await page.evaluate(() => document.querySelector('[data-ba-demo="uartrx"]').click());
  await sleep(800);
  let rxUi = await page.evaluate(() => ({
    b1: document.getElementById('ba-u1-baud').textContent,
    onRows: document.querySelectorAll('#board-arm .ba-uart-row.on').length,
    tag: document.getElementById('ba-uart-tag').textContent,
    rx1: document.getElementById('ba-u1-rx').textContent,
    tx1: document.getElementById('ba-u1-tx').textContent,
    log: document.getElementById('ba-log').textContent
  }));
  ok(/115200/.test(rxUi.b1) && rxUi.onRows === 1 && /1 路/.test(rxUi.tag),
    'RX 示例只开 USART1，波特率 115200', JSON.stringify(rxUi).slice(0, 160));
  ok(/RX echo ready/.test(rxUi.log) && rxUi.rx1 === '收 0 B' && rxUi.tx1 === '15 B',
    'RX 示例上电输出 ready，RX 计数 0 B', rxUi.log.slice(-80));
  await page.evaluate(() => document.querySelector('#ba-pins [data-pin="A10"]').click());
  await sleep(120);
  const a10Detail = await page.evaluate(() => document.getElementById('ba-detail').textContent);
  ok(/USART1_RX/.test(a10Detail), '点 PA10 显示 USART1_RX', a10Detail);

  await page.evaluate(() => {
    document.getElementById('ba-urx-text').value = 'Hi';
    document.getElementById('ba-urx-send').click();
  });
  await sleep(500);
  rxUi = await page.evaluate(() => ({
    rx1: document.getElementById('ba-u1-rx').textContent,
    tx1: document.getElementById('ba-u1-tx').textContent,
    tx: document.getElementById('ba-tx').textContent,
    log: document.getElementById('ba-log').textContent,
    hint: document.getElementById('ba-log').textContent.split('\n')[0],
    irq: document.getElementById('ba-irq').textContent
  }));
  ok(rxUi.rx1 === '收 2 B' && rxUi.tx1 === '17 B' && rxUi.tx === '17 B',
    '注入 Hi 后 USART1 收 2 B、发 17 B', JSON.stringify(rxUi).slice(0, 160));
  ok(/RX echo ready/.test(rxUi.log) && /\nHi\s*$/.test(rxUi.log) && Number(rxUi.irq) >= 2,
    '固件逐字节回显 Hi，进入 2 次中断', rxUi.log.slice(-100));

  /* 7.10 数码管 + 蜂鸣器示例：板面 8 位段码点亮、状态卡读数、PB15 约 1 kHz 与引脚角色 */
  await page.evaluate(() => document.querySelector('[data-ba-demo="display"]').click());
  await sleep(1200);
  const dispUi = await page.evaluate(() => ({
    text: document.getElementById('ba-seg-text').textContent,
    part: document.getElementById('ba-seg-part').textContent,
    litSegs: document.querySelectorAll('#board-arm .ba-seg.on').length,
    totalSegs: document.querySelectorAll('#board-arm .ba-seg').length,
    dots: document.querySelectorAll('#board-arm .ba-seg-dot.on').length,
    buzz: document.getElementById('ba-buzz-state').textContent,
    buzzPart: document.getElementById('ba-buzz-part').textContent,
    buzzCellOn: document.getElementById('ba-buzz-cell').classList.contains('on'),
    waveOn: document.getElementById('ba-buzz-wave').classList.contains('on'),
    dispCellLit: document.getElementById('ba-disp-cell').classList.contains('lit'),
    tag: document.getElementById('ba-disp-tag').textContent,
    dotOn: document.getElementById('ba-disp-dot').classList.contains('on'),
    log: document.getElementById('ba-log').textContent
  }));
  ok(dispUi.totalSegs === 56 && dispUi.litSegs === 37 && dispUi.dots === 0,
    '8 位共 56 段，12345678 正好点亮 37 段、无小数点', JSON.stringify(dispUi).slice(0, 180));
  ok(dispUi.text === '12345678' && dispUi.part === '12345678' && dispUi.dispCellLit === true,
    '数码管读数卡与板载状态条都显示 12345678', dispUi.text + ' / ' + dispUi.part);
  ok(/鸣响/.test(dispUi.buzz) && /1 kHz/.test(dispUi.buzz) && dispUi.buzzPart === '1 kHz',
    '蜂鸣器状态显示鸣响约 1 kHz', dispUi.buzz + ' / ' + dispUi.buzzPart);
  ok(dispUi.buzzCellOn && dispUi.waveOn && dispUi.tag === '显示中' && dispUi.dotOn,
    '蜂鸣器卡片高亮、SVG 声波动画开启、标题标签显示中', JSON.stringify([dispUi.buzzCellOn, dispUi.waveOn, dispUi.tag, dispUi.dotOn]));

  await page.evaluate(() => document.querySelector('#ba-pins [data-pin="B12"]').click());
  await sleep(120);
  const b12Detail = await page.evaluate(() => document.getElementById('ba-detail').textContent);
  ok(/74HC595_SER/.test(b12Detail), '点 PB12 显示 74HC595_SER', b12Detail);
  await page.evaluate(() => document.querySelector('#ba-pins [data-pin="A8"]').click());
  await sleep(120);
  const a8Detail = await page.evaluate(() => document.getElementById('ba-detail').textContent);
  ok(/74HC138_A/.test(a8Detail), '点 PA8 显示 74HC138_A', a8Detail);
  await page.evaluate(() => document.querySelector('#ba-pins [data-pin="B15"]').click());
  await sleep(120);
  const b15Detail = await page.evaluate(() => document.getElementById('ba-detail').textContent);
  ok(/BUZZER/.test(b15Detail), '点 PB15 显示 BUZZER', b15Detail);

  /* 7.11 8×8 点阵示例：40 点爱心、显存共用与显示目标切换 */
  await page.evaluate(() => document.querySelector('[data-ba-demo="matrix"]').click());
  await sleep(1200);
  const matrixUi = await page.evaluate(() => ({
    label: document.getElementById('ba-disp-label').textContent,
    partLabel: document.getElementById('ba-disp-part-label').textContent,
    text: document.getElementById('ba-seg-text').textContent,
    part: document.getElementById('ba-seg-part').textContent,
    dots: document.querySelectorAll('#board-arm .ba-mdot').length,
    onDots: document.querySelectorAll('#board-arm .ba-mdot.on').length,
    onSegs: document.querySelectorAll('#board-arm .ba-seg.on').length,
    tabMatrix: document.querySelector('[data-ba-display="matrix"]').classList.contains('on'),
    tabSeg: document.querySelector('[data-ba-display="seg"]').classList.contains('on'),
    tag: document.getElementById('ba-disp-tag').textContent,
    lit: document.getElementById('ba-disp-cell').classList.contains('lit'),
    log: document.getElementById('ba-log').textContent
  }));
  ok(matrixUi.dots === 64 && matrixUi.onDots === 40 && matrixUi.onSegs === 0,
    '8×8 点阵共 64 格点亮 40 格，数码管段不亮', JSON.stringify(matrixUi).slice(0, 180));
  ok(matrixUi.label === '8×8 点阵屏' && matrixUi.partLabel === '点阵' &&
    matrixUi.text === '40 / 64' && matrixUi.part === '40 / 64',
    '点阵读数卡显示 8×8 点阵屏 · 40 / 64', matrixUi.label + ' / ' + matrixUi.text);
  ok(matrixUi.tabMatrix && !matrixUi.tabSeg && matrixUi.tag === '显示中' && matrixUi.lit,
    '点阵页签高亮、卡片标题显示中', JSON.stringify([matrixUi.tabMatrix, matrixUi.tag, matrixUi.lit]));

  await page.evaluate(() => document.querySelector('[data-ba-display="seg"]').click());
  await sleep(200);
  const backSeg = await page.evaluate(() => ({
    onDots: document.querySelectorAll('#board-arm .ba-mdot.on').length,
    onSegs: document.querySelectorAll('#board-arm .ba-seg.on').length,
    label: document.getElementById('ba-disp-label').textContent,
    tabSeg: document.querySelector('[data-ba-display="seg"]').classList.contains('on')
  }));
  ok(backSeg.onDots === 0 && backSeg.onSegs > 0 && backSeg.label === '8 位七段数码管' && backSeg.tabSeg,
    '切回数码管页签：点阵熄灭、同一显示缓冲按段码点亮', JSON.stringify(backSeg).slice(0, 140));

  /* 7.12 RTC 示例：I2C 0x68 连续读 3 字节、卡片时间/寄存器/计数与校时按钮 */
  await page.evaluate(() => document.querySelector('[data-ba-demo="rtc"]').click());
  await sleep(1200);
  let rtcUi = await page.evaluate(() => ({
    time: document.getElementById('ba-rtc-time').textContent,
    date: document.getElementById('ba-rtc-date').textContent,
    part: document.getElementById('ba-rtc-part').textContent,
    tag: document.getElementById('ba-rtc-tag').textContent,
    cnt: document.getElementById('ba-rtc-cnt').textContent,
    regs: document.getElementById('ba-rtc-regs').textContent,
    dotOn: document.getElementById('ba-rtc-dot').classList.contains('on'),
    log: document.getElementById('ba-log').textContent,
    onDots: document.querySelectorAll('#board-arm .ba-mdot.on').length,
    onSegs: document.querySelectorAll('#board-arm .ba-seg.on').length
  }));
  ok(rtcUi.time === '12:00:00' && rtcUi.date === '2026-12-21' && rtcUi.part === '12:00:00',
    'RTC 默认走时 2026-12-21 12:00:00，状态条同步', rtcUi.date + ' ' + rtcUi.time);
  ok(/RTC 12:00:00/.test(rtcUi.log) && rtcUi.cnt === '3 / 0' && rtcUi.regs === '00 00 12 · 21 12 26',
    'RTC 示例读 3 字节，日志输出 RTC 12:00:00，BCD 寄存器快照正确', rtcUi.cnt + ' / ' + rtcUi.regs);
  ok(rtcUi.tag === '走时中' && rtcUi.dotOn && rtcUi.onDots === 0 && rtcUi.onSegs === 0,
    'RTC 卡片走时中高亮，显示缓冲清空不误亮点阵/数码管', JSON.stringify([rtcUi.tag, rtcUi.dotOn]));

  await page.evaluate(() => document.querySelector('#ba-pins [data-pin="B6"]').click());
  await sleep(120);
  const rtcPinDetail = await page.evaluate(() => document.getElementById('ba-detail').textContent);
  ok(/I2C1_SCL/.test(rtcPinDetail) && /AT24C02 \/ RTC/.test(rtcPinDetail),
    '点 PB6 显示 I2C1_SCL → AT24C02 / RTC', rtcPinDetail);

  const syncRes = await page.evaluate(() => {
    document.getElementById('ba-rtc-sync').click();
    return {
      time: document.getElementById('ba-rtc-time').textContent,
      date: document.getElementById('ba-rtc-date').textContent
    };
  });
  await sleep(150);
  const syncUi = await page.evaluate(() => ({
    time: document.getElementById('ba-rtc-time').textContent,
    date: document.getElementById('ba-rtc-date').textContent,
    cnt: document.getElementById('ba-rtc-cnt').textContent
  }));
  ok(/^\d{2}:\d{2}:\d{2}$/.test(syncUi.time) && syncUi.time !== '12:00:00' && /^\d{4}-\d{2}-\d{2}$/.test(syncUi.date),
    '点「同步本机时间」把 RTC 校到当前时间', JSON.stringify(syncUi));
  ok(syncRes && syncRes.time !== undefined, '校时后卡片立即刷新', JSON.stringify(syncRes));

  /* 7.13 板载传感器：滑杆调温湿度、DHT11 40 位读取、DS18B20 9 字节暂存器 */
  await page.evaluate(() => {
    const tr = document.getElementById('ba-sensor-temp');
    const hr = document.getElementById('ba-sensor-hum');
    tr.value = '26'; tr.dispatchEvent(new Event('input', { bubbles: true }));
    hr.value = '68'; hr.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await sleep(200);
  const sensorSet = await page.evaluate(() => ({
    dsTemp: document.getElementById('ba-ds-temp').textContent,
    dhtVal: document.getElementById('ba-dht-val').textContent,
    tempVal: document.getElementById('ba-sensor-temp-val').textContent,
    humVal: document.getElementById('ba-sensor-hum-val').textContent,
    dsPart: document.getElementById('ba-ds-part').textContent,
    dhtPart: document.getElementById('ba-dht-part').textContent,
    dotOn: document.getElementById('ba-sensor-dot').classList.contains('on')
  }));
  ok(sensorSet.dsTemp === '26.0 °C' && sensorSet.dhtVal === '26 °C · 68 %RH' &&
    sensorSet.tempVal === '26 °C' && sensorSet.humVal === '68 %',
    '温湿度滑杆联动：26 °C / 68 %RH', JSON.stringify(sensorSet).slice(0, 180));
  ok(sensorSet.dsPart === '26 °C' && sensorSet.dhtPart === '26 °C · 68 %' && sensorSet.dotOn,
    '状态条同步 DS18B20 / DHT11 环境读数', JSON.stringify([sensorSet.dsPart, sensorSet.dhtPart]));

  await page.evaluate(() => document.querySelector('[data-ba-demo="dht"]').click());
  await sleep(1600);
  const dhtUi = await page.evaluate(() => ({
    count: document.getElementById('ba-dht-count').textContent,
    dsCount: document.getElementById('ba-ds-count').textContent,
    tag: document.getElementById('ba-sensor-tag').textContent,
    dhtVal: document.getElementById('ba-dht-val').textContent,
    log: document.getElementById('ba-log').textContent
  }));
  ok(dhtUi.count === '读取 1 次 · 最近 44 00 1A 00 5E',
    'DHT11 示例读 5 字节：68% / 26°C / 校验和 5E', dhtUi.count);
  ok(dhtUi.dhtVal === '26 °C · 68 %RH' && dhtUi.tag === '已就绪' && /DHT11/.test(dhtUi.log),
    'DHT11 读完后卡片保持 26 °C · 68 %RH 并回到已就绪', dhtUi.tag + ' / ' + dhtUi.dhtVal);

  await page.evaluate(() => document.querySelector('#ba-pins [data-pin="C15"]').click());
  await sleep(120);
  const c15Detail = await page.evaluate(() => document.getElementById('ba-detail').textContent);
  ok(/DHT11_DATA/.test(c15Detail), '点 PC15 显示 DHT11_DATA', c15Detail);

  await page.evaluate(() => {
    const tr = document.getElementById('ba-sensor-temp');
    tr.value = '31'; tr.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await sleep(150);
  await page.evaluate(() => document.querySelector('[data-ba-demo="ds18b20"]').click());
  await sleep(1800);
  const dsUi = await page.evaluate(() => ({
    dsTemp: document.getElementById('ba-ds-temp').textContent,
    dhtVal: document.getElementById('ba-dht-val').textContent,
    count: document.getElementById('ba-ds-count').textContent,
    tag: document.getElementById('ba-sensor-tag').textContent,
    part: document.getElementById('ba-ds-part').textContent,
    log: document.getElementById('ba-log').textContent
  }));
  ok(dsUi.dsTemp === '31.0 °C' && dsUi.dhtVal === '31 °C · 68 %RH' && dsUi.part === '31 °C',
    '改温到 31 °C 后两个传感器读数同步', dsUi.dsTemp + ' / ' + dsUi.dhtVal);
  ok(dsUi.count === '复位 2 · 转换 1 · 读取 1' && dsUi.tag === '已就绪' && /DS18B20/.test(dsUi.log),
    'DS18B20 示例完成 2 次复位、1 次转换、读 1 次暂存器', dsUi.count);

  await page.evaluate(() => document.querySelector('#ba-pins [data-pin="C14"]').click());
  await sleep(120);
  const c14Detail = await page.evaluate(() => document.getElementById('ba-detail').textContent);
  ok(/DS18B20_DQ/.test(c14Detail), '点 PC14 显示 DS18B20_DQ', c14Detail);

  /* 8. 从自绘菜单切回 8051：板子整块还原，也不弹东西 */
  await switchChipByMenu(page, 'stc15f2k60s2');
  s = await page.evaluate(() => ({
    legacy: !document.getElementById('board').hidden,
    arm: document.getElementById('board-arm').hidden,
    bounce: !document.getElementById('btn-bounce').hidden,
    label: document.getElementById('chip-btn-label').textContent,
    armChip: document.body.classList.contains('arm-chip'),
    overlays: Array.prototype.slice.call(document.querySelectorAll('.dlg-mask.on')).map(el => el.id)
  }));
  ok(s.legacy && s.arm && s.bounce && !s.armChip, '切回 8051 后板子整块还原', JSON.stringify(s));
  ok(s.label === 'STC15F2K60S2', '芯片按钮回到 STC15', s.label);
  ok(s.overlays.length === 0, '切回后也没有弹层残留', JSON.stringify(s.overlays));

  ok(errors.length === 0, '控制台没有报错', errors.slice(0, 3).join(' | '));
  console.log(fails.length ? ('--- 失败 ' + fails.length + ' 项 / 通过 ' + pass + ' 项 ---') : ('--- 全部通过（' + pass + ' 项）---'));
  await browser.close();
  process.exit(fails.length ? 1 : 0);
})();
