/* 2.3.42 STC8H8K64U 板级界面验收：
   第六颗芯片能新建、芯片菜单标明预览、STC8H 专属卡片（高级 PWM / MDU16 / UART3·4 / 时钟输出 5 行 / USB 从机 / 比较器 B）显示正确；
   五套示例工程能跑通（含 USB 枚举 + EP1 回显、多端点 EP1~EP3 切换回显与未声明 EP4 拒绝、
   长配置描述符 88 B + 主机控制请求面板 + EP5 回显），切回 STC8A 能正确收起，并截图留档。 */
const puppeteer = require('puppeteer');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.join(__dirname, '..');
const URL = pathToFileURL(path.join(ROOT, 'index.html')).href;
const OUT = path.join(ROOT, 'docs', 'screenshots');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0;

function ok(cond, msg) {
  if (!cond) throw new Error('FAIL: ' + msg);
  pass++;
  console.log('PASS ' + msg);
}

async function chooseChip(page, chipId) {
  await page.click('#chip-btn');
  await sleep(180);
  await page.click('#chip-menu .chip-opt[data-chip-id="' + chipId + '"]');
  await sleep(320);
}

(async () => {
  const browser = await puppeteer.launch({ headless: 'new' });
  const errors = [];
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900 });
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('console', m => {
      if (m.type() !== 'error') return;
      const t = m.text();
      if (t.indexOf('manifest.webmanifest') >= 0 || t.indexOf('ERR_FAILED') >= 0) return;
      errors.push('console: ' + t);
    });

    await page.goto(URL, { waitUntil: 'load' });
    await page.waitForSelector('#code', { timeout: 15000 });
    await sleep(500);

    const menuText = await page.$eval('#chip-menu .chip-opt[data-chip-id="stc8h8k64u"]', el => el.textContent);
    ok(/STC8H8K64U/.test(menuText) && /预览/.test(menuText) && /24MHz/.test(menuText) && /1T/.test(menuText),
      '芯片菜单列出 STC8H8K64U（24MHz · 1T · 预览）：' + menuText);

    await chooseChip(page, 'stc8h8k64u');
    const dialog = await page.evaluate(() => ({
      open: document.getElementById('dlg-chip').classList.contains('on'),
      title: document.getElementById('chip-dlg-title').textContent
    }));
    ok(dialog.open && /STC8H8K64U/.test(dialog.title), '切到 STC8H8K64U 弹出快照确认');
    await page.click('#chip-new');
    await sleep(800);

    const created = await page.evaluate(() => {
      const p = JSON.parse(localStorage.getItem('c51lab.project.v1.free') || 'null');
      return {
        chip: p && p.chipId,
        label: document.getElementById('chip-btn-label').textContent,
        statusError: document.getElementById('status').classList.contains('error'),
        groupHidden: document.getElementById('dev-group-stc15').hidden,
        groupTitle: document.getElementById('dev-group-stc15-title').textContent,
        pcaHidden: document.getElementById('dev-pca-card').hidden,
        clockHidden: document.getElementById('dev-clock-card').hidden,
        usbHidden: document.getElementById('dev-usb-card').hidden,
        l5Hidden: document.getElementById('dev-l5-card').hidden,
        pwmHidden: document.getElementById('dev-pwmadv-card').hidden,
        mduHidden: document.getElementById('dev-mdu-card').hidden,
        u34Hidden: document.getElementById('dev-uart34-card').hidden,
        extHidden: document.getElementById('dev-extport-card').hidden,
        epwmHidden: document.getElementById('dev-epwm-card').hidden
      };
    });
    ok(created.chip === 'stc8h8k64u' && created.label === 'STC8H8K64U', '新建工程切到 STC8H8K64U');
    ok(!created.statusError, 'STC8H 空白工程不是编译失败');
    ok(!created.groupHidden && created.groupTitle === 'STC8H 片内', '片内分组标题改为「STC8H 片内」');
    ok(created.pcaHidden && created.epwmHidden, 'STC8H 不显示 PCA/增强型 PWM 卡片');
    ok(!created.pwmHidden && !created.mduHidden && !created.u34Hidden && !created.extHidden,
      '高级 PWM、MDU16、串口 3/4、扩展口四张卡片都显示');
    ok(!created.clockHidden && !created.usbHidden && !created.l5Hidden,
      'STC8H 显示可编程时钟输出（5 行）、USB 从机枚举与端点卡片及比较器卡片');
    ok(!!created.pcaHidden && !!created.epwmHidden, '隐藏标记是布尔值');

    // 从工程菜单打开 STC8H 示例并运行
    await page.evaluate(() => document.querySelector('.nav-item[data-page="code"]').click());
    await sleep(300);
    await page.click('#src-badge');
    await sleep(200);
    const hasDemo = await page.evaluate(() => Array.from(document.getElementById('src-menu').querySelectorAll('button'))
      .some(b => b.textContent.indexOf('打开高级 PWM + MDU 示例工程') >= 0));
    ok(hasDemo, '工程菜单里有「打开高级 PWM + MDU 示例工程（STC8H）」');
    await page.evaluate(() => {
      const btn = Array.from(document.getElementById('src-menu').querySelectorAll('button'))
        .find(b => b.textContent.indexOf('打开高级 PWM + MDU 示例工程') >= 0);
      if (btn) btn.click();
    });
    await sleep(1800);

    const demo = await page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('#pwmadv-rows .dev-pwmadv-row'));
      return {
        chip: document.getElementById('chip-select').value,
        status: document.getElementById('status').textContent,
        problems: document.getElementById('build-sum').textContent,
        paOut: document.getElementById('pwmadv-out').textContent,
        aOut: document.getElementById('pwmadv-a').textContent,
        afreq: document.getElementById('pwmadv-afreq').textContent,
        bOut: document.getElementById('pwmadv-b').textContent,
        bfreq: document.getElementById('pwmadv-bfreq').textContent,
        moe: document.getElementById('pwmadv-moe').textContent,
        dead: document.getElementById('pwmadv-dead').textContent,
        rows: rows.map(r => ({
          name: r.children[0].textContent,
          pin: r.children[1].textContent,
          duty: r.children[3].textContent,
          off: r.classList.contains('is-off')
        })),
        mduOut: document.getElementById('mdu-out').textContent,
        mduMode: document.getElementById('mdu-mode').textContent,
        mduRes: document.getElementById('mdu-res').textContent,
        mduOps: document.getElementById('mdu-ops').textContent,
        u34Out: document.getElementById('uart34-out').textContent,
        u3Pins: document.getElementById('uart3-pins').textContent,
        u3Baud: document.getElementById('uart3-baud').textContent,
        u3Log: document.getElementById('uart3-log').textContent,
        pcaHidden: document.getElementById('dev-pca-card').hidden
      };
    });
    ok(demo.chip === 'stc8h8k64u' && /运行中/.test(demo.status) && /^0 Error/.test(demo.problems),
      'STC8H 示例进入运行中且 0 错误：' + demo.status + ' / ' + demo.problems);
    ok(demo.paOut === '运行' && demo.moe === '开', '高级 PWM 卡片状态为运行、主输出开');
    ok(demo.aOut === '边沿对齐' && demo.afreq === '1 kHz', 'PWMA 边沿对齐、1 kHz：' + demo.aOut + ' / ' + demo.afreq);
    ok(demo.bOut === '边沿对齐' && demo.bfreq === '500 Hz', 'PWMB 边沿对齐、500 Hz：' + demo.bOut + ' / ' + demo.bfreq);
    ok(demo.dead === '死区 A 32 / B 0', '死区显示 A 32 / B 0：' + demo.dead);
    ok(demo.rows.length === 8 && demo.rows.map(r => r.name).join(',') === 'PWM1,PWM2,PWM3,PWM4,PWM5,PWM6,PWM7,PWM8',
      '8 行通道依次是 PWM1~PWM8');
    ok(demo.rows[0].pin === 'P1.0 / P1.1' && demo.rows[0].duty === '25.0%'
      && demo.rows[1].duty === '50.0%' && demo.rows[2].duty === '75.0%' && demo.rows[3].duty === '12.5%',
      'PWMA 通道显示 P/N 引脚与 25/50/75/12.5% 占空比');
    ok(demo.rows[4].pin === 'P2.0' && demo.rows[4].duty === '25.0%'
      && demo.rows[5].duty === '50.0%' && demo.rows[6].duty === '75.0%' && demo.rows[7].off,
      'PWMB 显示 P2.0~P2.2 的 25/50/75%，未启用的 PWM8 置灰');
    ok(demo.mduOut === '运行' && demo.mduMode === '32÷16 除' && demo.mduRes === 'Q 300 · R 100' && demo.mduOps === '1',
      'MDU16 卡片显示 32÷16 除法结果 Q 300 · R 100：' + demo.mduRes);
    ok(demo.u34Out === '收发中' && demo.u3Pins === 'P0.0 / P0.1' && /9\.6 kbps/.test(demo.u3Baud)
      && /STC8H OK/.test(demo.u3Log), 'UART3 卡片显示 P0.0/P0.1、9.6 kbps 与 STC8H OK：' + demo.u3Log);
    ok(demo.pcaHidden, 'STC8H 下 PCA 卡片保持隐藏');

    await page.evaluate(() => document.querySelector('.nav-item[data-page="board"]').click());
    await sleep(700);
    await page.screenshot({ path: path.join(OUT, 'stc8h-board.png') });
    // 侧栏滚到 MDU / 高级 PWM 卡片，两张一起入镜
    await page.evaluate(() => {
      const side = document.querySelector('.side');
      const card = document.getElementById('dev-mdu-card');
      const top = card.getBoundingClientRect().top - side.getBoundingClientRect().top + side.scrollTop;
      side.scrollTop = Math.max(0, top - 40);
    });
    await sleep(400);
    await page.screenshot({ path: path.join(OUT, 'stc8h-pwm-mdu.png') });
    // 再滚到串口 3 / 4 卡片
    await page.evaluate(() => {
      const side = document.querySelector('.side');
      const card = document.getElementById('dev-uart34-card');
      const top = card.getBoundingClientRect().top - side.getBoundingClientRect().top + side.scrollTop;
      side.scrollTop = Math.max(0, top - 50);
    });
    await sleep(400);
    await page.screenshot({ path: path.join(OUT, 'stc8h-uart34.png') });

    // 第二套 STC8H 示例：比较器 B 版 + T3 时钟输出 + USB
    await page.evaluate(() => document.querySelector('.nav-item[data-page="code"]').click());
    await sleep(300);
    await page.click('#src-badge');
    await sleep(200);
    const hasCmpDemo = await page.evaluate(() => Array.from(document.getElementById('src-menu').querySelectorAll('button'))
      .some(b => b.textContent.indexOf('打开比较器 + T3 时钟输出 + USB 示例工程') >= 0));
    ok(hasCmpDemo, '工程菜单里有「打开比较器 + T3 时钟输出 + USB 示例工程（STC8H）」');
    await page.evaluate(() => {
      const btn = Array.from(document.getElementById('src-menu').querySelectorAll('button'))
        .find(b => b.textContent.indexOf('打开比较器 + T3 时钟输出 + USB 示例工程') >= 0);
      if (btn) btn.click();
    });
    await sleep(1800);
    const cmpDemo = await page.evaluate(() => ({
      chip: document.getElementById('chip-select').value,
      status: document.getElementById('status').textContent,
      problems: document.getElementById('build-sum').textContent,
      cmpState: document.getElementById('cmp-state').textContent,
      cmpNote: document.getElementById('cmp-note').textContent,
      extHidden: document.getElementById('cmp-ext-row').hidden,
      plus: document.getElementById('cmp-plus-src').textContent,
      minus: document.getElementById('cmp-minus-src').textContent,
      hyst: document.getElementById('cmp-hyst').textContent,
      clockHidden: document.getElementById('dev-clock-card').hidden,
      clkP0: document.getElementById('clock-p0').textContent,
      clkV0: document.getElementById('clock-v0').textContent,
      clkP3: document.getElementById('clock-p3').textContent,
      clkV3: document.getElementById('clock-v3').textContent,
      clkM3: document.getElementById('clock-m3').textContent,
      clkP4: document.getElementById('clock-p4').textContent,
      clkV4: document.getElementById('clock-v4').textContent,
      row3Hidden: document.getElementById('clock-p3').parentNode.hidden,
      row4Hidden: document.getElementById('clock-p4').parentNode.hidden,
      usbOut: document.getElementById('usb-out').textContent,
      usbCon: document.getElementById('usb-con').textContent,
      usbAdr: document.getElementById('usb-adr').textContent,
      usbDat: document.getElementById('usb-dat').textContent,
      usbFaddr: document.getElementById('usb-faddr').textContent,
      usbIntr: document.getElementById('usb-intr').textContent,
      usbNote: document.getElementById('usb-note').textContent
    }));
    ok(cmpDemo.chip === 'stc8h8k64u' && /运行中/.test(cmpDemo.status) && /^0 Error/.test(cmpDemo.problems),
      '比较器 + T3 + USB 示例编译运行 0 错误：' + cmpDemo.status + ' / ' + cmpDemo.problems);
    ok(cmpDemo.cmpState === '1' && /P3\.7 5\.00V > CMP- REF 1\.19V/.test(cmpDemo.cmpNote)
      && /出 P3\.4/.test(cmpDemo.cmpNote) && !cmpDemo.extHidden
      && cmpDemo.plus === 'P3.7' && cmpDemo.minus === 'REF' && cmpDemo.hyst === '0 mV',
      'B 版比较器显示 CMP+ P3.7 5.00V > CMP- REF 1.19V，CMPO 出 P3.4：' + cmpDemo.cmpNote);
    ok(!cmpDemo.clockHidden && cmpDemo.clkP3 === 'P0.5' && cmpDemo.clkV3 === '62.5 kHz'
      && cmpDemo.clkM3 === '输出' && cmpDemo.clkP4 === 'P0.7' && cmpDemo.clkV4 === '—'
      && !cmpDemo.row3Hidden && !cmpDemo.row4Hidden && cmpDemo.clkV0 === '—',
      '时钟输出卡片 5 行：T3 输出 62.5 kHz 到 P0.5，T4 待命，T0 待命');
    ok(cmpDemo.usbOut === '已接入' && cmpDemo.usbCon === '0x90' && cmpDemo.usbFaddr === '0x15'
      && cmpDemo.usbAdr === '0x00' && cmpDemo.usbDat === '0x95' && /0x04/.test(cmpDemo.usbIntr)
      && /已接入主机/.test(cmpDemo.usbNote),
      'USB 卡片显示已接入、USBCON=0x90、FADDR=0x15、INTRUSB=0x04：' + cmpDemo.usbNote);

    await page.evaluate(() => document.querySelector('.nav-item[data-page="board"]').click());
    await sleep(700);
    await page.evaluate(() => {
      const side = document.querySelector('.side');
      const card = document.getElementById('dev-l5-card');
      const top = card.getBoundingClientRect().top - side.getBoundingClientRect().top + side.scrollTop;
      side.scrollTop = Math.max(0, top - 40);
    });
    await sleep(400);
    await page.screenshot({ path: path.join(OUT, 'stc8h-cmp-usb.png') });
    await page.evaluate(() => {
      const side = document.querySelector('.side');
      const card = document.getElementById('dev-clock-card');
      const top = card.getBoundingClientRect().top - side.getBoundingClientRect().top + side.scrollTop;
      side.scrollTop = Math.max(0, top - 100);
    });
    await sleep(400);
    await page.screenshot({ path: path.join(OUT, 'stc8h-clock.png') });

    // 第三套 STC8H 示例：USB 从机枚举 + EP1 回显
    await page.evaluate(() => document.querySelector('.nav-item[data-page="code"]').click());
    await sleep(300);
    await page.click('#src-badge');
    await sleep(200);
    const hasUsbDemo = await page.evaluate(() => Array.from(document.getElementById('src-menu').querySelectorAll('button'))
      .some(b => b.textContent.indexOf('打开 USB 枚举 + EP1 回显示例工程') >= 0));
    ok(hasUsbDemo, '工程菜单里有「打开 USB 枚举 + EP1 回显示例工程（STC8H）」');
    await page.evaluate(() => {
      const btn = Array.from(document.getElementById('src-menu').querySelectorAll('button'))
        .find(b => b.textContent.indexOf('打开 USB 枚举 + EP1 回显示例工程') >= 0);
      if (btn) btn.click();
    });
    await sleep(2000);
    const usbReady = await page.evaluate(() => ({
      chip: document.getElementById('chip-select').value,
      status: document.getElementById('status').textContent,
      problems: document.getElementById('build-sum').textContent,
      out: document.getElementById('usb-out').textContent,
      enumTxt: document.getElementById('usb-enum').textContent,
      hostCount: document.getElementById('usb-host-count').textContent,
      log: document.getElementById('usb-log').textContent,
      note: document.getElementById('usb-note').textContent,
      faddr: document.getElementById('usb-faddr').textContent,
      ep0: document.getElementById('usb-ep0').textContent,
      ep1In: document.getElementById('usb-ep1-in').textContent,
      ep1Out: document.getElementById('usb-ep1-out').textContent,
      btnHidden: document.getElementById('btn-usb-send').hidden
    }));
    ok(usbReady.chip === 'stc8h8k64u' && /运行中/.test(usbReady.status) && /^0 Error/.test(usbReady.problems),
      'USB 回显示例编译运行 0 错误：' + usbReady.status + ' / ' + usbReady.problems);
    ok(usbReady.out === '已枚举' && /已枚举 · 1 个端点就绪/.test(usbReady.enumTxt)
      && usbReady.faddr === '0x15' && /已枚举/.test(usbReady.note)
      && /VID 0x1209/.test(usbReady.note) && /PID 0x0001/.test(usbReady.note) && /地址 0x15/.test(usbReady.note),
      'USB 卡片自动完成枚举：已枚举 · 1 个端点就绪，VID 0x1209 / PID 0x0001 / 地址 0x15');
    ok(/EP 日志：等待主机发送/.test(usbReady.log) && usbReady.hostCount === 'OUT 0 · IN 0'
      && /CSR0 0x/.test(usbReady.ep0) && /0 B/.test(usbReady.ep1In) && /0 B/.test(usbReady.ep1Out)
      && usbReady.btnHidden === false,
      'USB 卡片初始状态：等待主机发送，EP0/EP1 计数归零，发送框可见');

    await page.evaluate(() => {
      const inp = document.getElementById('usb-host-tx');
      inp.value = 'HELLO';
      document.getElementById('btn-usb-send').click();
    });
    await sleep(400);
    const usbSent = await page.evaluate(() => ({
      out: document.getElementById('usb-out').textContent,
      hostCount: document.getElementById('usb-host-count').textContent,
      log: document.getElementById('usb-log').textContent,
      ep1In: document.getElementById('usb-ep1-in').textContent,
      ep1Out: document.getElementById('usb-ep1-out').textContent,
      inputValue: document.getElementById('usb-host-tx').value,
      consoleLog: document.getElementById('console').textContent
    }));
    ok(usbSent.hostCount === 'OUT 1 · IN 1'
      && /> EP1 OUT 48 45 4C 4C 4F 00 00 00\s+"HELLO\.\.\."/.test(usbSent.log)
      && /< EP1 IN\s+48 45 4C 4C 4F 00 00 00\s+"HELLO\.\.\."/.test(usbSent.log),
      '输入 HELLO 点发送：EP1 OUT 写入、固件中断 24 回显到 IN，日志显示两行 8 字节：' + usbSent.log.replace(/\n/g, ' | '));
    ok(usbSent.out === '已枚举' && /0 B/.test(usbSent.ep1In) && /0 B/.test(usbSent.ep1Out)
      && usbSent.inputValue === '' && /USB 主机向 EP1 OUT 发送 8 字节/.test(usbSent.consoleLog),
      '发送后清空输入框、输出提示日志，EP1 FIFO 恢复为空，枚举状态保持「已枚举」');

    const traceOne = await page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('#usb-trace-list .usb-tr')).map(r => ({
        seq: r.getAttribute('data-seq'),
        dir: (r.querySelector('.usb-tr-dir') || {}).textContent || '',
        main: (r.querySelector('.usb-tr-main') || {}).textContent || '',
        pid: (r.querySelector('.usb-tr-pid') || {}).textContent || '',
        status: (r.querySelector('.usb-tr-status') || {}).textContent || '',
        selected: r.getAttribute('aria-selected') === 'true'
      }));
      return {
        count: document.getElementById('usb-trace-count').textContent,
        rows,
        detail: document.getElementById('usb-trace-detail').textContent,
        detailHidden: document.getElementById('usb-trace-detail').hidden
      };
    });
    ok(traceOne.count === '16 条事务' && traceOne.rows.length === 16, '协议分析仪：14 条枚举事务 + EP1 OUT/IN 2 条 = 16 条，实际 ' + traceOne.count);
    ok(traceOne.rows.filter(r => r.dir === 'SETUP').length === 5
      && traceOne.rows.filter(r => r.dir === 'STATUS').length === 5
      && traceOne.rows.some(r => r.dir === 'SETUP' && r.main.indexOf('GET_DESCRIPTOR(Device)') >= 0)
      && traceOne.rows.some(r => r.dir === 'SETUP' && r.main.indexOf('SET_ADDRESS(0x15)') >= 0)
      && traceOne.rows.some(r => r.dir === 'SETUP' && r.main.indexOf('GET_DESCRIPTOR(Config · 头 9 B)') >= 0)
      && traceOne.rows.some(r => r.dir === 'SETUP' && r.main.indexOf('GET_DESCRIPTOR(Config)') >= 0)
      && traceOne.rows.some(r => r.dir === 'IN' && r.main.indexOf('EP0') === 0 && r.main.indexOf('9 B') >= 0)
      && traceOne.rows.some(r => r.dir === 'IN' && r.main.indexOf('EP0') === 0 && r.main.indexOf('32 B') >= 0)
      && traceOne.rows.some(r => r.dir === 'SETUP' && r.main.indexOf('SET_CONFIGURATION(1)') >= 0),
      '协议分析仪：枚举展开为 5 条 SETUP + 5 条 STATUS + EP0 IN 9 B / 32 B 两段数据');
    const trOut = traceOne.rows.find(r => r.dir === 'OUT' && r.main.indexOf('EP1') === 0);
    const trIn = traceOne.rows.find(r => r.dir === 'IN' && r.main.indexOf('EP1') === 0);
    ok(trOut && trOut.pid === 'DATA0' && trOut.status === 'ACK' && trOut.main.indexOf('8 B') >= 0 && trOut.main.indexOf('HELLO...') >= 0
      && trIn && trIn.pid === 'DATA0' && trIn.status === 'ACK' && trIn.main.indexOf('8 B') >= 0,
      '协议分析仪：EP1 OUT/IN 行显示端点、长度、DATA0 与 ACK');
    ok(!traceOne.detailHidden && /EP1 IN · DATA0 · 8 B · ACK/.test(traceOne.detail)
      && /数据：48 45 4C 4C 4F 00 00 00/.test(traceOne.detail) && /ASCII：HELLO/.test(traceOne.detail),
      '协议分析仪：默认选中最新一条，详情给出 PID / 长度 / 状态 / 十六进制与 ASCII');

    await page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('#usb-trace-list .usb-tr'));
      const row = rows.find(r => r.querySelector('.usb-tr-dir').textContent === 'SETUP'
        && r.querySelector('.usb-tr-main').textContent.indexOf('GET_DESCRIPTOR(Device)') >= 0);
      if (row) row.click();
    });
    await sleep(200);
    const tracePick = await page.evaluate(() => ({
      selectedMain: (document.querySelector('#usb-trace-list .usb-tr[aria-selected="true"] .usb-tr-main') || {}).textContent || '',
      detail: document.getElementById('usb-trace-detail').textContent
    }));
    ok(tracePick.selectedMain.indexOf('GET_DESCRIPTOR(Device)') >= 0
      && /bmRequestType=0x80/.test(tracePick.detail) && /bRequest=0x06/.test(tracePick.detail)
      && /wValue=0x0100/.test(tracePick.detail) && /wLength=0x0012/.test(tracePick.detail)
      && /SETUP 数据：80 06 00 01 00 00 12 00/.test(tracePick.detail),
      '协议分析仪：点击历史 SETUP 行可逐条查看，解码 bmRequestType/bRequest/wValue/wLength 与原始 8 字节');

    await page.evaluate(() => document.querySelector('.nav-item[data-page="board"]').click());
    await sleep(700);
    await page.evaluate(() => {
      const side = document.querySelector('.side');
      const card = document.getElementById('dev-usb-card');
      const top = card.getBoundingClientRect().top - side.getBoundingClientRect().top + side.scrollTop;
      side.scrollTop = Math.max(0, top - 40);
    });
    await sleep(400);
    await page.screenshot({ path: path.join(OUT, 'stc8h-usb.png') });

    // 第四套 STC8H 示例：多端点 USB 回显（EP1~EP3）
    await page.evaluate(() => document.querySelector('.nav-item[data-page="code"]').click());
    await sleep(300);
    await page.click('#src-badge');
    await sleep(200);
    const hasMultiDemo = await page.evaluate(() => Array.from(document.getElementById('src-menu').querySelectorAll('button'))
      .some(b => b.textContent.indexOf('打开多端点 USB 回显示例工程') >= 0));
    ok(hasMultiDemo, '工程菜单里有「打开多端点 USB 回显示例工程（STC8H）」');
    await page.evaluate(() => {
      const btn = Array.from(document.getElementById('src-menu').querySelectorAll('button'))
        .find(b => b.textContent.indexOf('打开多端点 USB 回显示例工程') >= 0);
      if (btn) btn.click();
    });
    await sleep(2200);
    const multiReady = await page.evaluate(() => ({
      chip: document.getElementById('chip-select').value,
      status: document.getElementById('status').textContent,
      problems: document.getElementById('build-sum').textContent,
      out: document.getElementById('usb-out').textContent,
      enumTxt: document.getElementById('usb-enum').textContent,
      eps: document.getElementById('usb-eps').textContent,
      hostCount: document.getElementById('usb-host-count').textContent,
      epOptions: Array.from(document.getElementById('usb-host-ep').options).map(o => o.textContent).join(','),
      epValue: document.getElementById('usb-host-ep').value,
      log: document.getElementById('usb-log').textContent
    }));
    ok(multiReady.chip === 'stc8h8k64u' && /运行中/.test(multiReady.status) && /^0 Error/.test(multiReady.problems),
      '多端点 USB 示例编译运行 0 错误：' + multiReady.status + ' / ' + multiReady.problems);
    ok(multiReady.out === '已枚举' && /已枚举 · 3 个端点就绪/.test(multiReady.enumTxt)
      && /EP1 IN\/OUT 8 B/.test(multiReady.eps) && /EP2 IN\/OUT 8 B/.test(multiReady.eps) && /EP3 IN\/OUT 8 B/.test(multiReady.eps)
      && multiReady.epOptions === 'EP1,EP2,EP3,EP4,EP5' && multiReady.epValue === '1'
      && multiReady.hostCount === 'OUT 0 · IN 0' && /EP 日志：等待主机发送/.test(multiReady.log),
      '多端点卡片：3 个端点就绪，端点列表 EP1~EP3，发送下拉含 EP1~EP5：' + multiReady.eps);

    await page.evaluate(() => {
      document.getElementById('usb-host-ep').value = '2';
      document.getElementById('usb-host-tx').value = 'EP2';
      document.getElementById('btn-usb-send').click();
    });
    await sleep(600);
    const multiEp2 = await page.evaluate(() => ({
      hostCount: document.getElementById('usb-host-count').textContent,
      log: document.getElementById('usb-log').textContent,
      consoleLog: document.getElementById('console').textContent,
      ep1Out: document.getElementById('usb-ep1-out').textContent,
      ep1In: document.getElementById('usb-ep1-in').textContent
    }));
    ok(multiEp2.hostCount === 'OUT 1 · IN 1'
      && /> EP2 OUT 45 50 32 00 00 00 00 00\s+"EP2\.\.\.\.\."/.test(multiEp2.log)
      && /< EP2 IN\s+45 50 32 00 00 00 00 00\s+"EP2\.\.\.\.\."/.test(multiEp2.log)
      && /USB 主机向 EP2 OUT 发送 8 字节/.test(multiEp2.consoleLog),
      '选择 EP2 发送 EP2：日志显示 EP2 OUT/IN 回显：' + multiEp2.log.replace(/\n/g, ' | '));
    ok(/0x00 · 0 B/.test(multiEp2.ep1Out) && /0x00 · 0 B/.test(multiEp2.ep1In),
      'EP2 收发不影响 EP1 的 CSR 与 FIFO 状态');

    await page.evaluate(() => {
      document.getElementById('usb-host-ep').value = '3';
      document.getElementById('usb-host-tx').value = 'ABC';
      document.getElementById('btn-usb-send').click();
    });
    await sleep(600);
    const multiEp3 = await page.evaluate(() => ({
      hostCount: document.getElementById('usb-host-count').textContent,
      log: document.getElementById('usb-log').textContent,
      consoleLog: document.getElementById('console').textContent
    }));
    ok(multiEp3.hostCount === 'OUT 2 · IN 2'
      && /> EP3 OUT 41 42 43 00 00 00 00 00\s+"ABC\.\.\.\.\."/.test(multiEp3.log)
      && /< EP3 IN\s+41 42 43 00 00 00 00 00\s+"ABC\.\.\.\.\."/.test(multiEp3.log)
      && /USB 主机向 EP3 OUT 发送 8 字节/.test(multiEp3.consoleLog),
      '切到 EP3 发送 ABC：日志显示 EP3 OUT/IN 回显，计数累计到 OUT 2 · IN 2');

    await page.evaluate(() => {
      document.getElementById('usb-host-ep').value = '4';
      document.getElementById('usb-host-tx').value = 'NO';
      document.getElementById('btn-usb-send').click();
    });
    await sleep(300);
    const multiBad = await page.evaluate(() => ({
      hostCount: document.getElementById('usb-host-count').textContent,
      consoleLog: document.getElementById('console').textContent,
      inputValue: document.getElementById('usb-host-tx').value
    }));
    ok(multiBad.hostCount === 'OUT 2 · IN 2' && /USB 主机发送失败：EP4 未在配置描述符中声明/.test(multiBad.consoleLog)
      && multiBad.inputValue === 'NO',
      '向未声明的 EP4 发送被拒绝并提示原因，输入框保留内容、计数不变');
    await page.evaluate(() => {
      const inp = document.getElementById('usb-host-tx');
      if (inp) inp.value = '';
      document.getElementById('usb-host-ep').value = '3';
      const side = document.querySelector('.side');
      const card = document.getElementById('dev-usb-card');
      const top = card.getBoundingClientRect().top - side.getBoundingClientRect().top + side.scrollTop;
      side.scrollTop = Math.max(0, top - 40);
    });
    await sleep(400);
    await page.screenshot({ path: path.join(OUT, 'stc8h-usb-multi.png') });

    const traceMulti = await page.evaluate(() => ({
      count: document.getElementById('usb-trace-count').textContent,
      rows: Array.from(document.querySelectorAll('#usb-trace-list .usb-tr')).map(r => ({
        dir: r.querySelector('.usb-tr-dir').textContent,
        main: r.querySelector('.usb-tr-main').textContent,
        pid: (r.querySelector('.usb-tr-pid') || {}).textContent || '',
        status: r.querySelector('.usb-tr-status').textContent
      })),
      detail: document.getElementById('usb-trace-detail').textContent
    }));
    ok(traceMulti.count === '19 条事务'
      && traceMulti.rows.some(r => r.dir === 'OUT' && r.main.indexOf('EP2') === 0 && r.pid === 'DATA0' && r.status === 'ACK')
      && traceMulti.rows.some(r => r.dir === 'IN' && r.main.indexOf('EP2') === 0 && r.main.indexOf('EP2...') >= 0)
      && traceMulti.rows.some(r => r.dir === 'OUT' && r.main.indexOf('EP3') === 0 && r.pid === 'DATA0' && r.status === 'ACK')
      && traceMulti.rows.some(r => r.dir === 'IN' && r.main.indexOf('EP3') === 0 && r.main.indexOf('ABC...') >= 0)
      && /EP4 OUT · STALL/.test(traceMulti.detail) && /端点未在配置描述符中声明/.test(traceMulti.detail),
      '协议分析仪：多端点 EP2/EP3 各自 OUT/IN 事务按端点分列，EP4 拒绝事务入分析仪并显示 STALL 原因');

    /* 暂停冻结快照：暂停后再发一包，列表仍保持 19 条；继续后补上新事务 */
    await page.evaluate(() => document.getElementById('usb-trace-pause').click());
    await sleep(150);
    await page.evaluate(() => {
      document.getElementById('usb-host-ep').value = '1';
      document.getElementById('usb-host-tx').value = 'Z';
      document.getElementById('btn-usb-send').click();
    });
    await sleep(500);
    const paused = await page.evaluate(() => ({
      label: document.getElementById('usb-trace-pause').textContent,
      pressed: document.getElementById('usb-trace-pause').getAttribute('aria-pressed'),
      count: document.getElementById('usb-trace-count').textContent,
      rows: document.querySelectorAll('#usb-trace-list .usb-tr').length
    }));
    ok(paused.label === '继续' && paused.pressed === 'true'
      && paused.count === '19 条事务 · 已暂停' && paused.rows === 19,
      '协议分析仪：暂停后按钮变「继续」并冻结快照，新发的 EP1 包不刷新列表：' + paused.count);
    await page.evaluate(() => document.getElementById('usb-trace-pause').click());
    await sleep(250);
    const resumed = await page.evaluate(() => ({
      label: document.getElementById('usb-trace-pause').textContent,
      count: document.getElementById('usb-trace-count').textContent,
      rows: Array.from(document.querySelectorAll('#usb-trace-list .usb-tr')).map(r => ({
        dir: r.querySelector('.usb-tr-dir').textContent,
        main: r.querySelector('.usb-tr-main').textContent
      }))
    }));
    ok(resumed.label === '暂停' && resumed.count === '21 条事务'
      && resumed.rows.some(r => r.dir === 'OUT' && r.main.indexOf('EP1') === 0 && r.main.indexOf('Z...') >= 0)
      && resumed.rows.some(r => r.dir === 'IN' && r.main.indexOf('EP1') === 0 && r.main.indexOf('Z...') >= 0),
      '协议分析仪：继续后补上新发的 EP1 OUT/IN，共 21 条事务：' + resumed.count);

    await page.evaluate(() => document.getElementById('usb-trace-clear').click());
    await sleep(200);
    const cleared = await page.evaluate(() => ({
      count: document.getElementById('usb-trace-count').textContent,
      rows: document.querySelectorAll('#usb-trace-list .usb-tr').length,
      empty: (document.querySelector('#usb-trace-list .usb-trace-empty') || {}).textContent || '',
      detailHidden: document.getElementById('usb-trace-detail').hidden,
      pauseLabel: document.getElementById('usb-trace-pause').textContent
    }));
    ok(cleared.count === '0 条事务' && cleared.rows === 0 && cleared.empty === '等待 USB 事务…'
      && cleared.detailHidden === true && cleared.pauseLabel === '暂停',
      '协议分析仪：清空后事务归零、列表回到空状态、详情收起、暂停自动恢复');

    // 第五套 STC8H 示例：USB 长配置描述符（88 B）+ 主机控制请求面板
    await page.evaluate(() => document.querySelector('.nav-item[data-page="code"]').click());
    await sleep(300);
    await page.click('#src-badge');
    await sleep(200);
    const hasCtrlDemo = await page.evaluate(() => Array.from(document.getElementById('src-menu').querySelectorAll('button'))
      .some(b => b.textContent.indexOf('打开 USB 控制传输示例工程') >= 0));
    ok(hasCtrlDemo, '工程菜单里有「打开 USB 控制传输示例工程（STC8H）」');
    await page.evaluate(() => {
      const btn = Array.from(document.getElementById('src-menu').querySelectorAll('button'))
        .find(b => b.textContent.indexOf('打开 USB 控制传输示例工程') >= 0);
      if (btn) btn.click();
    });
    await sleep(2400);
    const ctrlReady = await page.evaluate(() => ({
      chip: document.getElementById('chip-select').value,
      status: document.getElementById('status').textContent,
      problems: document.getElementById('build-sum').textContent,
      out: document.getElementById('usb-out').textContent,
      enumTxt: document.getElementById('usb-enum').textContent,
      eps: document.getElementById('usb-eps').textContent,
      ctrlState: document.getElementById('usb-ctrl-state').textContent,
      ctrlResult: document.getElementById('usb-ctrl-result').textContent,
      btnDisabled: Array.from(document.querySelectorAll('#usb-ctrl-panel [data-usb-ctrl]')).map(b => b.disabled),
      traceCount: document.getElementById('usb-trace-count').textContent,
      rows: Array.from(document.querySelectorAll('#usb-trace-list .usb-tr')).map(r => ({
        dir: r.querySelector('.usb-tr-dir').textContent,
        main: r.querySelector('.usb-tr-main').textContent
      }))
    }));
    ok(ctrlReady.chip === 'stc8h8k64u' && /运行中/.test(ctrlReady.status) && /^0 Error/.test(ctrlReady.problems),
      'USB 控制传输示例编译运行 0 错误：' + ctrlReady.status + ' / ' + ctrlReady.problems);
    ok(ctrlReady.out === '已枚举' && /已枚举 · 5 个端点就绪/.test(ctrlReady.enumTxt)
      && /EP5 IN\/OUT 8 B/.test(ctrlReady.eps),
      '长配置描述符示例：88 B 配置描述符枚举成功，EP1~EP5 五个端点就绪：' + ctrlReady.eps);
    ok(ctrlReady.ctrlState === '就绪' && ctrlReady.btnDisabled.length === 8
      && ctrlReady.btnDisabled.every(d => d === false)
      && /点击按钮发起标准\/厂商控制请求/.test(ctrlReady.ctrlResult),
      '主机控制请求面板：枚举完成后八个按钮启用，并给出操作提示');
    ok(ctrlReady.traceCount === '15 条事务'
      && ctrlReady.rows.some(r => r.dir === 'SETUP' && r.main.indexOf('GET_DESCRIPTOR(Config · 头 9 B)') >= 0)
      && ctrlReady.rows.some(r => r.dir === 'IN' && r.main.indexOf('EP0') === 0 && r.main.indexOf('9 B') >= 0)
      && ctrlReady.rows.some(r => r.dir === 'IN' && r.main.indexOf('EP0') === 0 && r.main.indexOf('64 B') >= 0)
      && ctrlReady.rows.some(r => r.dir === 'IN' && r.main.indexOf('EP0') === 0 && r.main.indexOf('24 B') >= 0),
      '协议分析仪：88 B 配置描述符按 9 B 头 + 64 B + 24 B 三笔数据读完：' + ctrlReady.traceCount);

    const waitCtrlText = async want => {
      await page.waitForFunction(w => {
        const el = document.getElementById('usb-ctrl-result');
        return el && el.textContent.indexOf(w) >= 0;
      }, { timeout: 4000 }, want);
      return page.evaluate(() => document.getElementById('usb-ctrl-result').textContent);
    };
    await page.evaluate(() => document.querySelector('#usb-ctrl-panel [data-usb-ctrl="status"]').click());
    const statusText = await waitCtrlText('GET_STATUS · ACK');
    ok(statusText.indexOf('数据 00 00') >= 0, 'GET_STATUS 按钮：返回 2 字节 00 00：' + statusText);
    await page.evaluate(() => document.querySelector('#usb-ctrl-panel [data-usb-ctrl="config"]').click());
    const configText = await waitCtrlText('GET_CONFIGURATION · ACK');
    ok(configText.indexOf('数据 01') >= 0, 'GET_CONFIGURATION 按钮：返回 1 字节配置值 01：' + configText);
    await page.evaluate(() => document.querySelector('#usb-ctrl-panel [data-usb-ctrl="iface"]').click());
    const ifaceText = await waitCtrlText('GET_INTERFACE · ACK');
    ok(ifaceText.indexOf('数据 00') >= 0, 'GET_INTERFACE 按钮：返回 1 字节接口号 00：' + ifaceText);
    await page.evaluate(() => document.querySelector('#usb-ctrl-panel [data-usb-ctrl="vendor"]').click());
    const vendorText = await waitCtrlText('厂商 OUT→IN · 写 AB CD / 读 AB CD · ACK');
    ok(vendorText.indexOf('写 AB CD / 读 AB CD') >= 0, '厂商 OUT→IN 按钮：OUT 写 AB CD，再经 IN 读回 AB CD：' + vendorText);
    const ctrlTrace = await page.evaluate(() => ({
      count: document.getElementById('usb-trace-count').textContent,
      rows: Array.from(document.querySelectorAll('#usb-trace-list .usb-tr')).map(r => ({
        dir: r.querySelector('.usb-tr-dir').textContent,
        main: r.querySelector('.usb-tr-main').textContent,
        status: r.querySelector('.usb-tr-status').textContent
      }))
    }));
    ok(ctrlTrace.count === '30 条事务'
      && ctrlTrace.rows.some(r => r.dir === 'SETUP' && r.main.indexOf('GET_STATUS') >= 0)
      && ctrlTrace.rows.some(r => r.dir === 'SETUP' && r.main.indexOf('GET_CONFIGURATION') >= 0)
      && ctrlTrace.rows.some(r => r.dir === 'SETUP' && r.main.indexOf('GET_INTERFACE') >= 0)
      && ctrlTrace.rows.some(r => r.dir === 'SETUP' && r.main.indexOf('VENDOR OUT 0x10') >= 0)
      && ctrlTrace.rows.some(r => r.dir === 'SETUP' && r.main.indexOf('VENDOR IN 0x11') >= 0)
      && ctrlTrace.rows.some(r => r.dir === 'OUT' && r.main.indexOf('EP0') === 0 && r.main.indexOf('2 B') >= 0),
      '协议分析仪：四次控制请求共新增 15 条事务（含厂商 OUT 2 B 与 IN 读回）：' + ctrlTrace.count);

    await page.evaluate(() => {
      document.getElementById('usb-host-ep').value = '5';
      document.getElementById('usb-host-tx').value = 'EP5';
      document.getElementById('btn-usb-send').click();
    });
    await sleep(600);
    const ctrlEp5 = await page.evaluate(() => ({
      hostCount: document.getElementById('usb-host-count').textContent,
      log: document.getElementById('usb-log').textContent,
      consoleLog: document.getElementById('console').textContent
    }));
    ok(ctrlEp5.hostCount === 'OUT 1 · IN 1'
      && /> EP5 OUT 45 50 35 00 00 00 00 00\s+"EP5\.\.\.\.\."/.test(ctrlEp5.log)
      && /< EP5 IN\s+45 50 35 00 00 00 00 00\s+"EP5\.\.\.\.\."/.test(ctrlEp5.log),
      '长描述符示例：EP5 发送 EP5 可正常 OUT/IN 回显');
    const setCustomFields = vals => page.evaluate(v => {
      const set = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
      set('usb-ctrl-rt', v.rt); set('usb-ctrl-req', v.req);
      set('usb-ctrl-val', v.val); set('usb-ctrl-idx', v.idx);
      set('usb-ctrl-len', v.len); set('usb-ctrl-out', v.out || '');
      const d = document.getElementById('usb-ctrl-custom');
      if (d) d.open = true;
    }, vals);
    await setCustomFields({ rt: 'ZZ', req: '00', val: '0000', idx: '0000', len: '00' });
    await page.evaluate(() => document.getElementById('usb-ctrl-send').click());
    const badHex = await waitCtrlText('bmReq 需填 1~2 位十六进制');
    const afterBadHex = await page.evaluate(() => document.getElementById('usb-trace-count').textContent);
    ok(afterBadHex === '32 条事务', '自定义 SETUP：非法 bmReq 被拦截且不产生事务：' + badHex);
    await setCustomFields({ rt: '40', req: '10', val: '1234', idx: '0000', len: '02', out: '' });
    await page.evaluate(() => document.getElementById('usb-ctrl-send').click());
    const noOut = await waitCtrlText('控制写请求需要 OUT 数据（wLength=2）');
    const afterNoOut = await page.evaluate(() => document.getElementById('usb-trace-count').textContent);
    ok(afterNoOut === '32 条事务', '自定义 SETUP：OUT 请求缺数据被拦截并提示 wLength：' + noOut);

    await setCustomFields({ rt: 'C0', req: '11', val: '0000', idx: '0000', len: '02', out: '' });
    await page.evaluate(() => document.getElementById('usb-ctrl-send').click());
    const customIn = await waitCtrlText('自定义：VENDOR IN 0x11 · ACK');
    const afterCustomIn = await page.evaluate(() => document.getElementById('usb-trace-count').textContent);
    ok(afterCustomIn === '35 条事务' && customIn.indexOf('数据 AB CD') >= 0,
      '自定义 SETUP：C0/11 控制读返回 AB CD 并新增 3 条事务：' + customIn);
    await setCustomFields({ rt: '40', req: '10', val: '1234', idx: '0000', len: '02', out: 'AB CD' });
    await page.evaluate(() => document.getElementById('usb-ctrl-send').click());
    const customOut = await waitCtrlText('自定义：VENDOR OUT 0x10 · ACK');
    const afterCustomOut = await page.evaluate(() => document.getElementById('usb-trace-count').textContent);
    ok(afterCustomOut === '38 条事务' && customOut.indexOf('OUT AB CD') >= 0,
      '自定义 SETUP：40/10 控制写发送 AB CD 并新增 3 条事务：' + customOut);

    await page.evaluate(() => {
      const side = document.querySelector('.side');
      const card = document.getElementById('dev-usb-card');
      const top = card.getBoundingClientRect().top - side.getBoundingClientRect().top + side.scrollTop;
      side.scrollTop = Math.max(0, top + 20);
      const list = document.getElementById('usb-trace-list');
      if (list) list.scrollTop = list.scrollHeight;
    });
    await sleep(400);
    await page.screenshot({ path: path.join(OUT, 'stc8h-usb-ctrl.png') });

    await setCustomFields({ rt: '00', req: '01', val: '0000', idx: '0000', len: '00', out: '' });
    await page.evaluate(() => document.getElementById('usb-ctrl-send').click());
    const customStall = await waitCtrlText('自定义：CLEAR_FEATURE · STALL');
    const afterStall = await page.evaluate(() => document.getElementById('usb-trace-count').textContent);
    ok(afterStall === '40 条事务', '自定义 SETUP：CLEAR_FEATURE 返回 STALL 并新增 2 条事务：' + customStall);

    const presetInfo = await page.evaluate(() => ({
      count: document.querySelectorAll('#usb-ctrl-presets [data-usb-preset]').length,
      recent: Array.from(document.querySelectorAll('#usb-ctrl-recent-list [data-usb-hist]'))
        .map(b => b.textContent),
      recentHidden: document.getElementById('usb-ctrl-recent').hidden,
      saved: (() => { try { return JSON.parse(localStorage.getItem('c51lab.usbCtrlHistory') || '[]').length; } catch (e) { return -1; } })()
    }));
    ok(presetInfo.count === 4 && !presetInfo.recentHidden && presetInfo.recent.length === 3
      && presetInfo.recent[0] === '00/01 · 0B' && presetInfo.recent[1] === '40/10 · 2B'
      && presetInfo.recent[2] === 'C0/11 · 2B' && presetInfo.saved === 3,
      '自定义 SETUP：4 个常用预设，3 次成功发送记入最近历史（非法/缺数据拦截不记录）');
    await page.evaluate(() => document.querySelector('#usb-ctrl-presets [data-usb-preset="vendor-out"]').click());
    const filledPreset = await page.evaluate(() => ({
      rt: document.getElementById('usb-ctrl-rt').value, req: document.getElementById('usb-ctrl-req').value,
      val: document.getElementById('usb-ctrl-val').value, idx: document.getElementById('usb-ctrl-idx').value,
      len: document.getElementById('usb-ctrl-len').value, out: document.getElementById('usb-ctrl-out').value
    }));
    ok(filledPreset.rt === '40' && filledPreset.req === '10' && filledPreset.val === '1234'
      && filledPreset.idx === '0000' && filledPreset.len === '02' && filledPreset.out === 'AB CD',
      '自定义 SETUP：点「厂商 OUT」预设填入 40/10/1234/0000/02 与 OUT AB CD');
    await page.evaluate(() => document.querySelectorAll('#usb-ctrl-recent-list [data-usb-hist]')[1].click());
    const filledRecent = await page.evaluate(() => ({
      rt: document.getElementById('usb-ctrl-rt').value, req: document.getElementById('usb-ctrl-req').value,
      val: document.getElementById('usb-ctrl-val').value, idx: document.getElementById('usb-ctrl-idx').value,
      len: document.getElementById('usb-ctrl-len').value, out: document.getElementById('usb-ctrl-out').value
    }));
    ok(filledRecent.rt === '40' && filledRecent.req === '10' && parseInt(filledRecent.len, 16) === 2
      && filledRecent.out === 'AB CD', '自定义 SETUP：点最近历史第 2 条恢复 40/10 写 AB CD 的全部字段：' + JSON.stringify(filledRecent));

    await page.evaluate(() => {
      window.__copiedCtrl = '';
      try {
        if (navigator.clipboard) {
          navigator.clipboard.writeText = function (t) { window.__copiedCtrl = t; return Promise.resolve(); };
        }
      } catch (e) { /* 回退路径由页面处理 */ }
    });
    await page.evaluate(() => document.getElementById('usb-ctrl-copy').click());
    await sleep(250);
    const copiedCtrl = await page.evaluate(() => ({
      text: window.__copiedCtrl || '',
      hint: document.getElementById('usb-ctrl-copy-hint').textContent,
      hintHidden: document.getElementById('usb-ctrl-copy-hint').hidden,
      disabled: document.getElementById('usb-ctrl-copy').disabled
    }));
    ok(copiedCtrl.text.indexOf('CLEAR_FEATURE') >= 0 && copiedCtrl.text.indexOf('STALL') >= 0
      && copiedCtrl.hint === '已复制结果' && !copiedCtrl.hintHidden && !copiedCtrl.disabled,
      '自定义 SETUP「复制结果」：复制上次 STALL 结果并提示已复制：' + copiedCtrl.hint);

    const setFilter = async value => {
      await page.evaluate(v => {
        const el = document.getElementById('usb-trace-filter');
        el.value = v;
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }, value);
      await sleep(250);
      return page.evaluate(() => ({
        count: document.getElementById('usb-trace-count').textContent,
        shown: document.getElementById('usb-trace-shown').textContent,
        detailHidden: document.getElementById('usb-trace-detail').hidden,
        detail: document.getElementById('usb-trace-detail').textContent,
        rows: Array.from(document.querySelectorAll('#usb-trace-list .usb-tr')).map(r => ({
          dir: r.querySelector('.usb-tr-dir').textContent,
          main: r.querySelector('.usb-tr-main').textContent,
          status: r.querySelector('.usb-tr-status').textContent
        }))
      }));
    };
    const fErr = await setFilter('err');
    ok(fErr.count === '40 条事务' && fErr.shown === '显示 1 / 40' && fErr.rows.length === 1
      && fErr.rows[0].status === 'STALL' && !fErr.detailHidden && /STALL/.test(fErr.detail),
      '协议分析仪筛选「仅错误」：只显示 1 条 STALL 并自动选中详情：' + fErr.shown);
    await page.evaluate(() => {
      const side = document.querySelector('.side');
      const card = document.getElementById('dev-usb-card');
      const top = card.getBoundingClientRect().top - side.getBoundingClientRect().top + side.scrollTop;
      side.scrollTop = Math.max(0, top + 330);
    });
    await sleep(350);
    await page.screenshot({ path: path.join(OUT, 'stc8h-usb-trace-filter.png') });
    const fEp5 = await setFilter('ep5');
    ok(fEp5.shown === '显示 2 / 40' && fEp5.rows.length === 2
      && fEp5.rows.every(r => r.main.indexOf('EP5') === 0)
      && /EP5 IN · DATA0 · 8 B · ACK/.test(fEp5.detail),
      '协议分析仪筛选 EP5：只保留 EP5 OUT/IN 两条事务：' + fEp5.shown);
    const fEp0 = await setFilter('ep0');
    ok(fEp0.shown === '显示 38 / 40' && fEp0.rows.length === 38
      && !fEp0.rows.some(r => r.main.indexOf('EP5') === 0),
      '协议分析仪筛选 EP0 / 控制：隐藏 EP5 数据事务后显示 38 条：' + fEp0.shown);
    const fAll = await setFilter('all');
    ok(fAll.shown === '显示全部' && fAll.rows.length === 40 && fAll.count === '40 条事务',
      '协议分析仪筛选切回全部：恢复 40 条事务与「显示全部」');

    await page.evaluate(() => { const list = document.getElementById('usb-trace-list'); list.scrollTop = 0; });
    await page.evaluate(() => document.getElementById('usb-trace-latest').click());
    await sleep(250);
    const latestState = await page.evaluate(() => {
      const list = document.getElementById('usb-trace-list');
      const sel = document.querySelector('#usb-trace-list .usb-tr[aria-selected="true"] .usb-tr-main');
      return {
        top: list.scrollTop,
        max: list.scrollHeight - list.clientHeight,
        selected: sel ? sel.textContent : ''
      };
    });
    ok(latestState.max > 0 && latestState.top >= latestState.max - 2
      && latestState.selected.indexOf('CLEAR_FEATURE') >= 0,
      '协议分析仪「最新」按钮：滚回底部并选中最后一条 STALL 事务：' + latestState.selected);

    await page.evaluate(() => {
      const list = document.getElementById('usb-trace-list');
      list.scrollTop = 70;
      const rows = list.querySelectorAll('.usb-tr');
      if (rows[4]) rows[4].click();
    });
    await sleep(250);
    const scrollStay = await page.evaluate(() => {
      const list = document.getElementById('usb-trace-list');
      const sel = document.querySelector('#usb-trace-list .usb-tr[aria-selected="true"]');
      return { top: list.scrollTop, seq: sel ? sel.getAttribute('data-seq') : '' };
    });
    ok(Math.abs(scrollStay.top - 70) <= 2 && scrollStay.seq === '5',
      '协议分析仪手动选行后刷新：保留滚动位置 ' + scrollStay.top + ' 并选中 #' + scrollStay.seq);
    await page.evaluate(() => document.getElementById('usb-trace-latest').click());
    await sleep(200);

    await page.evaluate(() => {
      window.__copiedUsb = '';
      try {
        if (navigator.clipboard) {
          navigator.clipboard.writeText = function (t) { window.__copiedUsb = t; return Promise.resolve(); };
        }
      } catch (e) { /* 某些环境 clipboard 只读，下面用 execCommand 回退 */ }
    });
    await page.evaluate(() => document.getElementById('usb-trace-copy').click());
    await sleep(300);
    const copied = await page.evaluate(() => ({
      text: window.__copiedUsb || '',
      hint: document.getElementById('usb-trace-action-hint').textContent,
      detail: document.getElementById('usb-trace-detail').textContent
    }));
    ok(copied.text.indexOf('#40') >= 0 && copied.text.indexOf('CLEAR_FEATURE') >= 0
      && copied.text.indexOf('STALL') >= 0 && copied.hint.indexOf('已复制 #40 详情') >= 0,
      '协议分析仪「复制详情」：复制当前选中事务 #40 的解码文本并提示：' + copied.hint);

    await setFilter('err');
    await page.evaluate(() => {
      window.__usbExport = null;
      window.__usbExportName = '';
      const origCreate = URL.createObjectURL;
      URL.createObjectURL = function (blob) { window.__usbExport = blob; return 'blob:usb-export-mock'; };
      const origClick = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function () {
        if (this.download) window.__usbExportName = this.download;
        else origClick.call(this);
      };
    });
    await page.evaluate(() => document.getElementById('usb-trace-export').click());
    await sleep(250);
    const exported = await page.evaluate(async () => ({
      name: window.__usbExportName,
      text: window.__usbExport ? await window.__usbExport.text() : '',
      hint: document.getElementById('usb-trace-action-hint').textContent
    }));
    const csvLines = exported.text ? exported.text.replace(/^\ufeff/, '').trim().split(/\r?\n/) : [];
    ok(exported.name === 'usb-trace-err.csv' && csvLines.length === 2
      && csvLines[0] === 'seq,time_ms,kind,ep,dir,pid,len,status,name,setup_hex,data_hex'
      && csvLines[1].indexOf('CLEAR_FEATURE') >= 0 && csvLines[1].indexOf('STALL') >= 0
      && exported.hint.indexOf('已导出 1 条') >= 0,
      '协议分析仪「导出 CSV」：按当前「仅错误」筛选导出 1 条 STALL 事务：' + exported.name);
    await page.screenshot({ path: path.join(OUT, 'stc8h-usb-trace-actions.png') });
    await setFilter('all');

    /* 2.3.45 USB 卡片分区折叠：默认展开，点标题可收起/展开，状态栏仍可见 */
    const foldDefault = await page.evaluate(() => ({
      ctrl: document.getElementById('usb-ctrl-fold').open,
      trace: document.getElementById('usb-trace-fold').open,
      ctrlHead: document.querySelector('#usb-ctrl-fold > summary').textContent,
      traceHead: document.querySelector('#usb-trace-fold > summary').textContent
    }));
    ok(foldDefault.ctrl && foldDefault.trace
      && foldDefault.ctrlHead.indexOf('主机控制请求') >= 0 && foldDefault.ctrlHead.length > 6
      && foldDefault.traceHead.indexOf('协议分析仪') >= 0 && foldDefault.traceHead.indexOf('40 条') >= 0,
      'USB 卡片默认展开「主机控制请求」「协议分析仪」两个分区，标题行带状态与事务数');
    await page.evaluate(() => document.querySelector('#usb-trace-fold > summary').click());
    await sleep(150);
    const collapsed = await page.evaluate(() => ({
      traceOpen: document.getElementById('usb-trace-fold').open,
      ctrlOpen: document.getElementById('usb-ctrl-fold').open,
      listH: document.getElementById('usb-trace-list').getBoundingClientRect().height
    }));
    ok(!collapsed.traceOpen && collapsed.ctrlOpen && collapsed.listH === 0,
      '点协议分析仪标题可收起时间线，主机控制请求分区保持展开：' + JSON.stringify(collapsed));
    await page.evaluate(() => document.querySelector('#usb-trace-fold > summary').click());
    await sleep(150);
    const reopened = await page.evaluate(() => ({
      traceOpen: document.getElementById('usb-trace-fold').open,
      rows: document.querySelectorAll('#usb-trace-list .usb-tr').length
    }));
    ok(reopened.traceOpen && reopened.rows === 40,
      '再次点击协议分析仪标题展开，40 条事务仍保留');

    /* 390px 窄屏：两个折叠分区与工具行不横向溢出 */
    await page.setViewport({ width: 390, height: 900 });
    await sleep(350);
    await page.evaluate(() => {
      const side = document.querySelector('.side');
      const card = document.getElementById('dev-usb-card');
      if (side) {
        const top = card.getBoundingClientRect().top - side.getBoundingClientRect().top + side.scrollTop;
        side.scrollTop = Math.max(0, top - 40);
      }
    });
    await sleep(150);
    const narrow = await page.evaluate(() => {
      const card = document.getElementById('dev-usb-card');
      const head = document.querySelector('#usb-trace-fold > summary');
      const actions = document.querySelector('.usb-trace-actions');
      const r = head.getBoundingClientRect();
      const cr = card.getBoundingClientRect();
      return {
        innerW: window.innerWidth,
        docW: document.documentElement.scrollWidth,
        viewW: document.documentElement.clientWidth,
        cardW: Math.round(cr.width),
        cardLeft: Math.round(cr.left),
        cardRight: Math.round(cr.right),
        pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        cardOverflow: card.scrollWidth - card.clientWidth,
        headLeft: Math.round(r.left),
        headRight: Math.round(r.right),
        actionsRight: Math.round(actions.getBoundingClientRect().right),
        rows: document.querySelectorAll('#usb-trace-list .usb-tr').length
      };
    });
    ok(narrow.pageOverflow <= 1 && narrow.cardOverflow <= 1
      && narrow.headLeft >= narrow.cardLeft - 1 && narrow.headRight <= narrow.cardRight + 1
      && narrow.actionsRight <= narrow.cardRight + 1,
      '390px 窄屏：USB 卡片与折叠标题/操作行不横向溢出：' + JSON.stringify(narrow));
    await page.screenshot({ path: path.join(OUT, 'stc8h-usb-fold-390.png') });
    await page.setViewport({ width: 1440, height: 900 });
    await sleep(300);

    /* 字符串描述符 + 多类型端点示例：枚举、类型/方向、字符串解码、截图 */
    await page.evaluate(() => document.querySelector('.nav-item[data-page="code"]').click());
    await sleep(300);
    await page.click('#src-badge');
    await sleep(200);
    const hasStrDemo = await page.evaluate(() => Array.from(document.getElementById('src-menu').querySelectorAll('button'))
      .some(b => b.textContent.indexOf('打开 USB 字符串描述符示例工程') >= 0));
    ok(hasStrDemo, '工程菜单里有「打开 USB 字符串描述符示例工程（STC8H）」');
    await page.evaluate(() => {
      const btn = Array.from(document.getElementById('src-menu').querySelectorAll('button'))
        .find(b => b.textContent.indexOf('打开 USB 字符串描述符示例工程') >= 0);
      if (btn) btn.click();
    });
    await sleep(2200);
    const strReady = await page.evaluate(() => ({
      chip: document.getElementById('chip-select').value,
      status: document.getElementById('status').textContent,
      problems: document.getElementById('build-sum').textContent,
      out: document.getElementById('usb-out').textContent,
      enumTxt: document.getElementById('usb-enum').textContent,
      eps: document.getElementById('usb-eps').textContent,
      strings: document.getElementById('usb-strings').textContent
    }));
    ok(strReady.chip === 'stc8h8k64u' && /运行中/.test(strReady.status) && /^0 Error/.test(strReady.problems),
      '字符串示例编译运行 0 错误：' + strReady.status + ' / ' + strReady.problems);
    ok(strReady.out === '已枚举' && /批量/.test(strReady.eps) && /中断/.test(strReady.eps) && /同步/.test(strReady.eps),
      '枚举成功，端点卡片标注批量/中断/同步类型：' + strReady.eps);
    ok(/EP1 IN\/OUT 64 B/.test(strReady.eps) && /EP2 IN\/OUT 8 B/.test(strReady.eps)
      && /EP3 IN 16 B/.test(strReady.eps) && /周期 10/.test(strReady.eps),
      '端点类型/包长/间隔：EP1 批量 64 B、EP2 中断 8 B 周期 10、EP3 同步 16 B：' + strReady.eps);
    /* 逐个读取制造商 / 产品名 / 序列号字符串，卡片字符串行同步解码 */
    const readString = async (preset, label) => {
      await page.evaluate((p) => document.querySelector('#usb-ctrl-panel [data-usb-preset="' + p + '"]').click(), preset);
      await page.waitForFunction((lbl) => {
        const el = document.getElementById('usb-ctrl-result');
        return el && el.textContent.indexOf(lbl) >= 0;
      }, { timeout: 4000 }, label);
      return page.evaluate(() => ({
        result: document.getElementById('usb-ctrl-result').textContent,
        strings: document.getElementById('usb-strings').textContent
      }));
    };
    const strManu = await readString('string-manu', '制造商');
    ok(/制造商/.test(strManu.result), '字符串 制造商：解码显示制造商名：' + strManu.result);
    const strProd = await readString('string-prod', '产品名');
    ok(/产品名：MCU Virtual Lab/.test(strProd.result), '字符串 产品名：解码显示 MCU Virtual Lab：' + strProd.result);
const strSerial = await readString('string-serial', '序列号');
    ok(/序列号：SN2026/.test(strSerial.result), '字符串 序列号：解码显示序列号：' + strSerial.result);
    ok(/制造商/.test(strSerial.strings) && /产品名 MCU Virtual Lab/.test(strSerial.strings)
      && /序列号 SN2026/.test(strSerial.strings),
      '字符串行解码制造商/产品名/序列号：' + strSerial.strings);
    await page.evaluate(() => document.querySelector('[data-usb-preset="string-auto"]').click());
    await page.waitForFunction(() => /自动读取 \d+ 条字符串/.test(document.getElementById('usb-ctrl-result').textContent), { timeout: 4000 });
    const strAuto = await page.evaluate(() => ({
      result: document.getElementById('usb-ctrl-result').textContent,
      strings: document.getElementById('usb-strings').textContent
    }));
    ok(/自动读取 4 条字符串/.test(strAuto.result) && /制造商/.test(strAuto.strings)
      && /产品名/.test(strAuto.strings) && /序列号/.test(strAuto.strings) && /0x0409/.test(strAuto.strings),
      '自动读取四条字符串：面板列出制造商/产品名/序列号与语言 ID：' + strAuto.strings);
    await page.evaluate(() => {
      const side = document.querySelector('.side');
      const card = document.getElementById('dev-usb-card');
      if (side && card) {
        const top = card.getBoundingClientRect().top - side.getBoundingClientRect().top + side.scrollTop;
        side.scrollTop = Math.max(0, top + 20);
      }
    });
    await sleep(400);
    await page.screenshot({ path: path.join(OUT, 'stc8h-usb-str.png') });

    /* 示例 7：复合端点 + 类请求 + 端点停止；帧调度/带宽行与枚举自动读取开关可见 */
    await page.evaluate(() => document.querySelector('.nav-item[data-page="code"]').click());
    await sleep(300);
    await page.click('#src-badge');
    await sleep(200);
    const hasClassDemo = await page.evaluate(() => Array.from(document.getElementById('src-menu').querySelectorAll('button'))
      .some(b => b.textContent.indexOf('打开 USB 类请求与端点停止示例工程') >= 0));
    ok(hasClassDemo, '工程菜单里有「打开 USB 类请求与端点停止示例工程（STC8H）」');
    const presetButtons = await page.evaluate(() => Array.from(document.querySelectorAll('#usb-ctrl-panel [data-usb-ctrl]'))
      .map(b => b.getAttribute('data-usb-ctrl')));
    ok(['ep-status', 'set-feature', 'clear-feature', 'class-in'].every(k => presetButtons.indexOf(k) >= 0),
      '主机控制面板新增 GET_STATUS(EP)/停止/解除停止/类 IN 四个预设按钮');
    await page.evaluate(() => {
      const btn = Array.from(document.getElementById('src-menu').querySelectorAll('button'))
        .find(b => b.textContent.indexOf('打开 USB 类请求与端点停止示例工程') >= 0);
      if (btn) btn.click();
    });
    await sleep(2200);
    const classReady = await page.evaluate(() => ({
      chip: document.getElementById('chip-select').value,
      status: document.getElementById('status').textContent,
      problems: document.getElementById('build-sum').textContent,
      out: document.getElementById('usb-out').textContent,
      eps: document.getElementById('usb-eps').textContent,
      bw: document.getElementById('usb-bw').textContent,
      arState: document.getElementById('usb-autoread-state').textContent,
      arToggle: !!document.getElementById('usb-enum-autoread'),
      fifo: document.getElementById('usb-fifo') && document.getElementById('usb-fifo').textContent,
      handshake: document.getElementById('usb-handshake') && document.getElementById('usb-handshake').textContent
    }));
    ok(classReady.chip === 'stc8h8k64u' && /运行中/.test(classReady.status) && /^0 Error/.test(classReady.problems),
      '示例 7 编译运行 0 错误：' + classReady.status + ' / ' + classReady.problems);
    ok(classReady.out === '已枚举' && /批量/.test(classReady.eps) && /中断/.test(classReady.eps) && /同步/.test(classReady.eps),
      '示例 7 枚举成功，端点卡片标注批量/中断/同步类型：' + classReady.eps);
    ok(/同步 \d+ 包\/帧/.test(classReady.bw) && /批量 \d+ 包\/帧/.test(classReady.bw) && /丢弃 \d+/.test(classReady.bw) && /NAK \d+/.test(classReady.bw),
      '帧调度/带宽行显示每帧包数、丢弃与 NAK 计数：' + classReady.bw);
    ok(typeof classReady.fifo === 'string' && /峰值|—/.test(classReady.fifo),
      'FIFO 水位行显示峰值/溢出或空闲：' + classReady.fifo);
    ok(typeof classReady.handshake === 'string' && classReady.handshake !== '',
      '握手行显示各端点最近 ACK/NAK/STALL：' + classReady.handshake);
    ok(classReady.arToggle && /枚举后自动读取字符串：关/.test(classReady.arState),
      '枚举自动读取开关存在且默认关闭：' + classReady.arState);
    const clickCtrl = async (key) => {
      await page.evaluate((k) => document.querySelector('#usb-ctrl-panel [data-usb-ctrl="' + k + '"]').click(), key);
      await sleep(700);
      return page.evaluate(() => document.getElementById('usb-ctrl-result').textContent);
    };
    const cEp1 = await clickCtrl('ep-status');
    ok(/GET_STATUS/.test(cEp1) && /ACK/.test(cEp1), '示例 7：GET_STATUS(EP1) 返回 ACK：' + cEp1);
    await clickCtrl('set-feature');
    const cEp1Halted = await clickCtrl('ep-status');
    ok(/ACK/.test(cEp1Halted), '示例 7：SET_FEATURE 停止 EP1 后 GET_STATUS(EP1) 返回 ACK');
    await clickCtrl('clear-feature');
    const cEp1Clear = await clickCtrl('ep-status');
    ok(/ACK/.test(cEp1Clear), '示例 7：CLEAR_FEATURE 解除停止后 GET_STATUS(EP1) 返回 ACK');
    const cClass = await clickCtrl('class-in');
    ok(/ACK/.test(cClass) && /01 00|02 00/.test(cClass), '示例 7：类接口 IN 返回 2 B 计数并 ACK：' + cClass);
    await page.evaluate(() => {
      const side = document.querySelector('.side');
      const card = document.getElementById('dev-usb-card');
      if (side && card) {
        const top = card.getBoundingClientRect().top - side.getBoundingClientRect().top + side.scrollTop;
        side.scrollTop = Math.max(0, top + 20);
      }
    });
    await sleep(400);
    await page.screenshot({ path: path.join(OUT, 'stc8h-usb-class.png') });

    /* 2.3.45 STC8H T2 外部计数卡片：加载示例、单步脉冲与溢出重装 */
    await page.evaluate(() => document.querySelector('.nav-item[data-page="code"]').click());
    await sleep(300);
    await page.evaluate(() => {
      const el = document.getElementById('code');
      el.value = 'unsigned char ovf;\nvoid T2ISR() interrupt 12 { ovf++; }\nvoid main() {\n'
        + '  SCON = 0x50;\n  T2_CT = 1; T2H = 0xFF; T2L = 0xF0;\n'
        + '  IE2 |= 0x04; EA = 1; AUXR |= 0x10;\n  while (1) { }\n}';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await sleep(350);
    await page.evaluate(() => document.getElementById('btn-run').click());
    await sleep(900);
    await page.evaluate(() => document.querySelector('.nav-item[data-page="board"]').click());
    await sleep(500);
    const t2pre = await page.evaluate(() => ({
      hidden: document.getElementById('dev-t2-card').hidden,
      head: document.querySelector('#dev-t2-card .dev-head b').textContent.trim(),
      pin: document.getElementById('t2-pin').textContent.trim(),
      out: document.getElementById('t2-out').textContent.trim(),
      count: document.getElementById('t2-count').textContent.trim(),
      reload: document.getElementById('t2-reload').textContent.trim(),
      edges: document.getElementById('t2-edges').textContent.trim(),
      note: document.getElementById('t2-note').textContent.trim()
    }));
    ok(!t2pre.hidden && t2pre.head === '定时器 T2 · 外部计数' && t2pre.pin === 'P3.1/T2'
      && t2pre.out === '计数中' && t2pre.count === '0xFFF0' && t2pre.reload === '0xFFF0'
      && t2pre.edges === '0' && /P3\.1\/T2 下降沿/.test(t2pre.note),
      'STC8H 开发板显示 T2 外部计数卡片，运行后为计数中、初值 0xFFF0、边沿 0：' + JSON.stringify(t2pre));
    await page.evaluate(() => {
      const b = document.getElementById('btn-t2-pulse');
      for (let i = 0; i < 3; i++) b.click();
    });
    await sleep(250);
    const t2p3 = await page.evaluate(() => ({
      count: document.getElementById('t2-count').textContent.trim(),
      edges: document.getElementById('t2-edges').textContent.trim(),
      ovf: document.getElementById('t2-ovf').textContent.trim()
    }));
    ok(t2p3.count === '0xFFF3' && t2p3.edges === '3' && t2p3.ovf === '0',
      'STC8H T2 单步脉冲 3 次：计数 0xFFF3、边沿 3、溢出 0');
    await page.evaluate(() => {
      const b = document.getElementById('btn-t2-pulse');
      for (let i = 0; i < 13; i++) b.click();
    });
    await sleep(250);
    const t2p16 = await page.evaluate(() => ({
      count: document.getElementById('t2-count').textContent.trim(),
      edges: document.getElementById('t2-edges').textContent.trim(),
      ovf: document.getElementById('t2-ovf').textContent.trim()
    }));
    ok(t2p16.ovf === '1' && t2p16.count === '0xFFF0' && t2p16.edges === '16',
      'STC8H T2 累计 16 个下降沿：溢出 1 次并重装 0xFFF0：' + JSON.stringify(t2p16));
    await page.evaluate(() => {
      const side = document.querySelector('.side');
      const card = document.getElementById('dev-t2-card');
      if (side && card) {
        const top = card.getBoundingClientRect().top - side.getBoundingClientRect().top + side.scrollTop;
        side.scrollTop = Math.max(0, top - 60);
      }
    });
    await sleep(200);
    await page.screenshot({ path: path.join(OUT, 'stc8h-t2.png') });

    // 切回 STC8A：STC8H 专属卡片收起，PCA 卡片恢复
    await chooseChip(page, 'stc8a8k64s4a12');
    await page.click('#chip-new');
    await sleep(700);
    const back = await page.evaluate(() => ({
      pwmHidden: document.getElementById('dev-pwmadv-card').hidden,
      mduHidden: document.getElementById('dev-mdu-card').hidden,
      u34Hidden: document.getElementById('dev-uart34-card').hidden,
      usbHidden: document.getElementById('dev-usb-card').hidden,
      clockHidden: document.getElementById('dev-clock-card').hidden,
      clockRows: ['0', '1', '2', '3', '4'].map(n => document.getElementById('clock-p' + n).parentNode.hidden),
      pcaHidden: document.getElementById('dev-pca-card').hidden,
      groupTitle: document.getElementById('dev-group-stc15-title').textContent
    }));
    ok(back.pwmHidden && back.mduHidden && back.u34Hidden && !back.pcaHidden,
      '切回 STC8A：STC8H 三张卡片收起，PCA 卡片恢复');
    ok(back.usbHidden && !back.clockHidden,
      '切回 STC8A：USB 卡片收起，可编程时钟输出卡片仍显示');
    ok(back.clockRows.join(',') === 'false,false,false,true,true',
      '切回 STC8A：时钟输出显示 T0/T1/T2 三行与 SYS 行，T3/T4 两行收起：' + back.clockRows.join(','));
    ok(back.groupTitle === 'STC8 片内', '切回 STC8A 分组标题为「STC8 片内」');

    if (errors.length) throw new Error('页面报错：\n' + errors.join('\n'));
    console.log('\nSTC8H 界面验收：' + pass + ' 通过 / 0 失败');
  } catch (e) {
    console.error(e && e.message || e);
    process.exit(1);
  } finally {
    await browser.close();
  }
})();