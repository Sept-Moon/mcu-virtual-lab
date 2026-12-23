/* 重拍 STM32 TIM2/3/4 面板截图：编码器 3（双沿）、外部时钟模式 2（ETR）、ITR 复位从模式。
   不改动 src 业务逻辑：在页面里直接构造 STM32F103 实例、按测试用例口径写定时器寄存器，
   再走 ArmBoard.render 画到真实板级面板上，截下 TIM 卡片存回 docs/screenshots/。
   用法：node tools/shots-tim-modes.js
*/
const puppeteer = require('puppeteer');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.join(__dirname, '..');
const PAGE_URL = pathToFileURL(path.join(ROOT, 'index.html')).href;
const OUT = path.join(ROOT, 'docs', 'screenshots');
const sleep = ms => new Promise(r => setTimeout(r, ms));

const TIM_BASE = { 2: 0x40000000, 3: 0x40000400, 4: 0x40000800 };
const RCC_APB1ENR = 0x4002101C;

async function switchChip(page, chip) {
  await page.evaluate((id) => {
    const sel = document.getElementById('chip-select');
    sel.value = id;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  }, chip);
  await sleep(350);
  await page.evaluate(() => document.getElementById('chip-new').click());
  await sleep(700);
}

(async () => {
  const browser = await puppeteer.launch({ headless: 'new' });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 });
  await page.goto(PAGE_URL, { waitUntil: 'load' });
  await sleep(700);

  await switchChip(page, 'stm32f103c8');

  /* 构造演示用 VM：TIM2 编码器 1、TIM3 外部时钟 2、TIM4 ITR1 复位从模式 */
  const summary = await page.evaluate((base, apb1enr) => {
    if (!window.STM32F103 || !window.ArmBoard) return { error: 'VM 或板级未加载' };
    const vm = new window.STM32F103.STM32F103(window.ArmBoard.WIRING);
    const wr = (addr, val) => vm.write32(addr, val >>> 0);

    /* TIM2/3/4 时钟使能（APB1ENR 位 0/1/2） */
    wr(apb1enr, (1 << 0) | (1 << 1) | (1 << 2));

    /* TIM2：编码器模式 3（SMS=011 双沿，CC1S=01 接 TI1FP1，CC2S=10 接 TI2FP2） */
    wr(base[2] + 0x08, 0x0003);   /* SMCR SMS=011 */
    wr(base[2] + 0x18, 0x0201);   /* CCMR1：CC1S=01，CC2S=10 */
    wr(base[2] + 0x00, 0x0001);   /* CR1 CEN=1 */

    /* TIM3：外部时钟模式 2（ECE bit14 使能，ETR 输入，与 SMS 位域无关） */
    wr(base[3] + 0x08, 0x4000);   /* SMCR ECE=1 */
    wr(base[3] + 0x00, 0x0001);

    /* TIM4：ITR1 复位从模式（SMS=100 复位，TS=001 选 ITR1=TIM2） */
    wr(base[4] + 0x08, 0x04 | (1 << 4));
    wr(base[4] + 0x00, 0x0001);

    window.ArmBoard.render(vm, { running: true });

    const read = (id) => ({
      mode: document.getElementById('ba-t' + id + '-mode').textContent,
      dir: document.getElementById('ba-t' + id + '-dir').textContent,
      tag: document.getElementById('ba-t' + id + '-tag').textContent
    });
    return { t2: read(2), t3: read(3), t4: read(4) };
  }, TIM_BASE, RCC_APB1ENR);

  if (summary.error) throw new Error(summary.error);
  console.log('TIM 面板状态：' + JSON.stringify(summary));

  const card = await page.$('#ba-tim-tag');
  if (!card) throw new Error('未找到 TIM 卡片');
  const section = await card.evaluateHandle(el => el.closest('section'));
  await section.asElement().screenshot({ path: path.join(OUT, 'stm32-tim-modes.png') });

  await browser.close();
  console.log('已重拍：docs/screenshots/stm32-tim-modes.png');
})().catch(e => {
  console.error(e);
  process.exit(1);
});
