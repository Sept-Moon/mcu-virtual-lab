/* 2.3.38 STM32 高级外设（TIM1 互补 PWM/死区/刹车、IWDG、内部 RTC、内部 Flash 数据页）浏览器验收。 */
const puppeteer = require('puppeteer');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.join(__dirname, '..');
const URL = pathToFileURL(path.join(ROOT, 'index.html')).href + '#page=board';
const sleep = ms => new Promise(r => setTimeout(r, ms));

let pass = 0;
function ok(cond, msg) {
  if (!cond) throw new Error('FAIL: ' + msg);
  pass++;
  console.log('PASS ' + msg);
}

async function switchChip(page, id) {
  await page.click('#chip-btn');
  await sleep(160);
  await page.click('#chip-menu .chip-opt[data-chip-id="' + id + '"]');
  await sleep(320);
  await page.click('#chip-new');
  await sleep(650);
}

async function clickDemo(page, name) {
  await page.evaluate(n => document.querySelector('[data-ba-demo="' + n + '"]').click(), name);
  await sleep(900);
}

async function texts(page, ids) {
  return page.evaluate(list => {
    const out = {};
    list.forEach(id => {
      const e = document.getElementById(id);
      out[id] = e ? e.textContent.trim() : null;
    });
    return out;
  }, ids);
}

(async () => {
  const browser = await puppeteer.launch({ headless: 'new' });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => {
      if (m.type() !== 'error') return;
      const t = m.text();
      if (t.indexOf('manifest.webmanifest') >= 0 || t.indexOf('ERR_FAILED') >= 0) return;
      errors.push('console: ' + t);
    });
    await page.goto(URL, { waitUntil: 'load' });
    await sleep(700);
    await switchChip(page, 'stm32f103c8');

    const pre = await page.evaluate(() => ({
      demos: Array.from(document.querySelectorAll('[data-ba-demo]')).map(b => b.getAttribute('data-ba-demo')),
      tim1Card: !!document.querySelector('[aria-label="TIM1 高级定时器"]'),
      sysCard: !!document.querySelector('[aria-label="IWDG、内部 RTC 与内部 Flash"]'),
      tim1Tag: document.getElementById('ba-tim1-tag').textContent.trim(),
      iwdgTag: document.getElementById('ba-iwdg-tag').textContent.trim(),
      irtcTag: document.getElementById('ba-irtc-tag').textContent.trim(),
      breakDisabled: document.getElementById('ba-tim1-break').disabled,
      feedDisabled: document.getElementById('ba-iwdg-feed').disabled
    }));
    ok(pre.demos.length === 20 && ['tim1', 'iwdg', 'rtcalarm', 'flasheeprom'].every(x => pre.demos.includes(x)),
      '示例按钮扩到 20 个，含 TIM1/IWDG/内部 RTC/Flash 数据页');
    ok(pre.tim1Card && pre.sysCard, 'TIM1 高级定时器卡片与系统外设卡片都在 STM32 板上');
    ok(pre.tim1Tag === '未使能' && pre.iwdgTag === '未启动' && pre.irtcTag === '未选时钟',
      '未载入示例时 TIM1 未使能、IWDG 未启动、内部 RTC 未选时钟');
    ok(pre.breakDisabled && pre.feedDisabled, '刹车与喂狗按钮在无固件时禁用');

    /* ---- TIM1 示例 ---- */
    await clickDemo(page, 'tim1');
    const t1 = await texts(page, ['ba-tim1-tag', 'ba-tim1-freq', 'ba-tim1-up', 'ba-tim1-dead', 'ba-tim1-moe',
      'ba-tim1-remap', 'ba-tim1-brk', 'ba-t1-mp0', 'ba-t1-md0', 'ba-t1-np0', 'ba-t1-nd0',
      'ba-t1-mp1', 'ba-t1-md1', 'ba-t1-np1', 'ba-t1-nd1', 'ba-t1-mp2', 'ba-t1-md2', 'ba-t1-np2', 'ba-t1-nd2']);
    ok(t1['ba-tim1-tag'] === '运行中' && t1['ba-tim1-freq'] === '1 kHz' && +t1['ba-tim1-up'] >= 1,
      'TIM1 示例运行：运行中、1 kHz、更新计数递增（' + t1['ba-tim1-up'] + '）');
    ok(/100 拍/.test(t1['ba-tim1-dead']) && /1\.39 µs/.test(t1['ba-tim1-dead']),
      'TIM1 卡片显示死区 100 拍 · 约 1.39 µs：' + t1['ba-tim1-dead']);
    ok(t1['ba-tim1-moe'] === '使能' && t1['ba-tim1-remap'] === '部分重映射' && t1['ba-tim1-brk'] === '释放',
      'TIM1 卡片：MOE 使能、部分重映射、BKIN 释放');
    ok(t1['ba-t1-mp0'] === 'PA8' && t1['ba-t1-np0'] === 'PA7' && t1['ba-t1-mp1'] === 'PA9' &&
      t1['ba-t1-np1'] === 'PB0' && t1['ba-t1-mp2'] === 'PA10' && t1['ba-t1-np2'] === 'PB1',
      'TIM1 卡显示部分重映射引脚 PA8/PA7、PA9/PB0、PA10/PB1');
    ok(t1['ba-t1-md0'] === '60%' && t1['ba-t1-nd0'] === '40%' && t1['ba-t1-md1'] === '40%' &&
      t1['ba-t1-nd1'] === '60%' && t1['ba-t1-md2'] === '20%' && t1['ba-t1-nd2'] === '80%',
      'TIM1 三路主/互补占空比 60/40、40/60、20/80');

    await page.click('#ba-tim1-break');
    await sleep(300);
    const brk = await texts(page, ['ba-tim1-moe', 'ba-tim1-brk']);
    const brkAttr = await page.evaluate(() => ({
      pressed: document.getElementById('ba-tim1-break').getAttribute('aria-pressed'),
      label: document.getElementById('ba-tim1-break').textContent.trim()
    }));
    ok(brk['ba-tim1-moe'] === '刹车关断' && brk['ba-tim1-brk'] === '有效' && brkAttr.pressed === 'true' &&
      brkAttr.label === '释放刹车', '点「刹车」：BKIN 有效、MOE 刹车关断、按钮变为「释放刹车」');
    await page.click('#ba-tim1-break');
    await sleep(700);
    const rel = await texts(page, ['ba-tim1-moe', 'ba-tim1-brk', 'ba-t1-md0']);
    ok(rel['ba-tim1-moe'] === '使能' && rel['ba-tim1-brk'] === '释放' && rel['ba-t1-md0'] === '60%',
      '释放刹车后 AOE 在下一次更新自动恢复 MOE 与 60% 输出');

    /* ---- IWDG 示例 ---- */
    await clickDemo(page, 'iwdg');
    await sleep(500);
    const iw = await texts(page, ['ba-iwdg-tag', 'ba-iwdg-timeout', 'ba-iwdg-remain', 'ba-iwdg-cnt', 'ba-iwdg-cause']);
    const feedDis = await page.evaluate(() => document.getElementById('ba-iwdg-feed').disabled);
    ok(iw['ba-iwdg-tag'] === '运行中' && iw['ba-iwdg-timeout'] === '150 ms' && /^\d+ ms$/.test(iw['ba-iwdg-remain']) &&
      !feedDis, 'IWDG 示例运行：超时 150 ms，剩余时间实时显示，喂狗按钮可用（' + iw['ba-iwdg-remain'] + '）');
    const beforeFeed = await page.evaluate(() => document.getElementById('ba-iwdg-cnt').textContent.trim());
    await page.click('#ba-iwdg-feed');
    await sleep(250);
    const afterFeed = await texts(page, ['ba-iwdg-cnt', 'ba-iwdg-cause']);
    const beforeReloads = parseInt(beforeFeed.split('/')[0], 10);
    const afterReloads = parseInt(afterFeed['ba-iwdg-cnt'].split('/')[0], 10);
    ok(afterReloads > beforeReloads && afterFeed['ba-iwdg-cause'] === '上电',
      '点「喂狗」后喂狗次数增加且未发生复位（' + beforeFeed + ' → ' + afterFeed['ba-iwdg-cnt'] + '）');
    const bar = await page.evaluate(() => {
      const b = document.getElementById('ba-iwdg-bar');
      return { w: b.style.width, warn: b.classList.contains('is-warn') };
    });
    ok(/%$/.test(bar.w) && parseFloat(bar.w) > 0 && parseFloat(bar.w) <= 100, 'IWDG 剩余时间进度条宽度在 0~100%：' + bar.w);

    /* ---- 内部 RTC 示例：等 1 秒虚拟时间（每帧 2 ms，约需 8~9 秒真实时间） ---- */
    await clickDemo(page, 'rtcalarm');
    const rtc0 = await texts(page, ['ba-irtc-tag', 'ba-irtc-src', 'ba-irtc-alr', 'ba-irtc-cnt', 'ba-irtc-sec']);
    ok(rtc0['ba-irtc-tag'] === '运行中' && /LSE/.test(rtc0['ba-irtc-src']) && rtc0['ba-irtc-alr'] === '1',
      '内部 RTC 示例启动：LSE 32.768 kHz 运行中，闹钟值 1');
    let rtc1 = null;
    for (let waited = 0; waited < 20000; waited += 400) {
      await sleep(400);
      rtc1 = await texts(page, ['ba-irtc-sec', 'ba-irtc-cnt', 'ba-irtc-alrf', 'ba-irtc-secf']);
      if (/^[12] s \/ 1$/.test(rtc1['ba-irtc-sec'])) break;
    }
    ok(/^1 s \/ 1$/.test(rtc1['ba-irtc-sec']) || /^[12] s \/ 1$/.test(rtc1['ba-irtc-sec']),
      '约 1 秒虚拟时间后秒中断已进入且命中闹钟 1 次：' + rtc1['ba-irtc-sec']);
    ok(rtc1['ba-irtc-alrf'] === 'ALRF 0' && rtc1['ba-irtc-secf'] === 'SECF 0',
      'RTC_IRQHandler 已清掉 ALRF/SECF 标志（' + rtc1['ba-irtc-alrf'] + '、' + rtc1['ba-irtc-secf'] + '）');

    /* ---- 内部 Flash 数据页示例：上电计数 1 → 2，清空后回到 1 ---- */
    await clickDemo(page, 'flasheeprom');
    const fl1 = await texts(page, ['ba-flash-boot', 'ba-flash-word', 'ba-flash-ops', 'ba-flash-locked', 'ba-flash-last']);
    ok(fl1['ba-flash-boot'] === '#1 / 0xA55A' && fl1['ba-flash-word'] === '01 00 5A A5' &&
      fl1['ba-flash-ops'] === '2 / 0' && fl1['ba-flash-locked'] === '已锁定',
      'Flash 示例首次上电：计数 #1、魔数 0xA55A、编程 2 次、已锁定');
    await clickDemo(page, 'flasheeprom');
    const fl2 = await texts(page, ['ba-flash-boot', 'ba-flash-word', 'ba-flash-ops', 'ba-flash-last']);
    ok(fl2['ba-flash-boot'] === '#2 / 0xA55A' && fl2['ba-flash-word'] === '02 00 5A A5' &&
      fl2['ba-flash-ops'] === '4 / 1', '再次载入示例：数据页保留，计数递增到 #2，页擦除 1 次');
    await page.click('#ba-flash-clear');
    await sleep(300);
    const fl3 = await texts(page, ['ba-flash-boot', 'ba-flash-word', 'ba-flash-nonff', 'ba-flash-last']);
    ok(fl3['ba-flash-boot'] === '— / —' && fl3['ba-flash-word'] === 'FF FF FF FF' &&
      fl3['ba-flash-nonff'] === '已写 0 B' && fl3['ba-flash-last'] === '清空数据页',
      '点「清空」：数据页 1 KB 恢复 0xFF，首字 FF FF FF FF');
    await clickDemo(page, 'flasheeprom');
    const fl4 = await texts(page, ['ba-flash-boot', 'ba-flash-word']);
    ok(fl4['ba-flash-boot'] === '#1 / 0xA55A' && fl4['ba-flash-word'] === '01 00 5A A5',
      '清空后重新运行示例：上电计数从 #1 重新开始');

    /* ---- 窄屏不横向溢出 ---- */
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
    await sleep(350);
    const narrow = await page.evaluate(() => ({
      sw: document.documentElement.scrollWidth,
      iw: window.innerWidth,
      tim1Cols: getComputedStyle(document.querySelector('.ba-tim1-chs')).gridTemplateColumns.split(' ').length,
      sysCols: getComputedStyle(document.querySelector('.ba-sys-row')).gridTemplateColumns.split(' ').length
    }));
    ok(narrow.sw <= narrow.iw + 1, '390 px 窄屏页面不横向溢出（scrollWidth ' + narrow.sw + ' / ' + narrow.iw + '）');
    ok(narrow.tim1Cols === 1 && narrow.sysCols === 1, '窄屏下 TIM1 通道与系统外设三栏改为单列堆叠');
    ok(errors.length === 0, '全程无页面脚本报错：' + (errors[0] || '无'));
  } finally {
    await browser.close();
  }
  console.log('\n高级外设 UI 验收通过：' + pass + ' 项');
})().catch(e => { console.error(String(e && e.stack || e)); process.exit(1); });