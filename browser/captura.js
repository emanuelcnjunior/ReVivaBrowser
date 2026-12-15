const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { resumo } = require('./metricas');

async function ensaio() {
  const browser = await chromium.launch({ chromiumSandbox: true, timeout: 30000 });
  try {
    const page = await browser.newPage({
      viewport: { width: 1024, height: 768 }, hasTouch: true, serviceWorkers: 'block'
    });
    page.setDefaultTimeout(10000);
    const url = 'http://alvo:8000/';
    await page.route('**/*', route => route.request().url() === url &&
      route.request().method() === 'GET' ? route.continue() : route.abort());
    assert.equal((await page.goto(url)).status(), 200);
    await page.tap('#tap');
    assert.equal(await page.textContent('#tap'), 'Toques 1');
    await page.tap('#texto');
    await page.keyboard.insertText('ação');
    assert.equal(await page.textContent('#eco'), 'ação');
    const cdp = await page.context().newCDPSession(page);
    for (const [largura, quality] of [[1024, 60], [768, 45]]) {
      const amostras = [];
      const clip = { x: 0, y: 0, width: 1024, height: 768, scale: largura / 1024 };
      for (let i = 0; i <= 30; i++) {
        await page.evaluate(y => window.scrollTo(0, y), i * 60);
        const inicio = performance.now();
        const { data } = await cdp.send('Page.captureScreenshot', {
          format: 'jpeg', quality, clip, captureBeyondViewport: false
        });
        const ms = performance.now() - inicio;
        const jpeg = Buffer.from(data, 'base64');
        assert.equal(jpeg.readUInt16BE(0), 0xffd8);
        if (!i) {
          const dimensoes = await page.evaluate(async base64 => {
            const img = new Image();
            img.src = 'data:image/jpeg;base64,' + base64;
            await img.decode();
            return [img.naturalWidth, img.naturalHeight];
          }, data);
          assert.deepEqual(dimensoes, [largura, largura * 0.75]);
        } else amostras.push({ ms, bytes: jpeg.length });
      }
      assert.equal(await page.evaluate(() => window.scrollY), 1800);
      console.log(JSON.stringify({ largura, quality, ...resumo(amostras) }));
    }
  } finally {
    await browser.close();
  }
}
ensaio().catch(error => { console.error(error.message); process.exitCode = 1; });
