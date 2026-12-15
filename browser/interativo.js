const http = require('node:http');
const { chromium } = require('playwright');

let browser, page, busy = false, idle;
async function close() {
  clearTimeout(idle);
  const old = browser;
  browser = page = null;
  if (old) await old.close().catch(() => {});
}
async function open() {
  browser = await chromium.launch({ chromiumSandbox: true, timeout: 30000 });
  page = await browser.newPage({
    viewport: { width: 1024, height: 768 }, hasTouch: true, serviceWorkers: 'block'
  });
  page.setDefaultTimeout(10000);
  const url = 'http://alvo:8000/';
  await page.route('**/*', route => route.request().url() === url &&
    route.request().method() === 'GET' ? route.continue() : route.abort());
  const response = await page.goto(url);
  if (response.status() !== 200) throw Error('alvo indisponível');
}
const inteiro = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
async function render(event) {
  const { type, x, y, text } = event;
  if (type === 'reset') await close();
  if (!page) await open();
  if (type === 'tap' && inteiro(x,0,1023) && inteiro(y,0,767)) {
    await page.touchscreen.tap(x,y);
  } else if (type === 'scroll' && inteiro(x,-2048,2048) && inteiro(y,-2048,2048)) {
    await page.evaluate(([dx,dy]) => window.scrollBy(dx,dy), [x,y]);
  } else if (type === 'text' && typeof text === 'string' && text.length <= 80) {
    await page.fill('#texto',text);
  } else if (type !== 'frame' && type !== 'reset') {
    return null;
  }
  return page.screenshot({ type:'jpeg', quality:60, timeout:10000 });
}

http.createServer(async (req,res) => {
  if (req.method !== 'POST' || req.url !== '/') return res.writeHead(404).end();
  if (busy) return res.writeHead(409).end();
  busy = true;
  clearTimeout(idle);
  try {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      if ((size += chunk.length) > 1024) return res.writeHead(413).end();
      chunks.push(chunk);
    }
    const jpeg = await render(JSON.parse(Buffer.concat(chunks)));
    if (!jpeg) return res.writeHead(400).end();
    res.writeHead(200, {'Content-Type':'image/jpeg'}).end(jpeg);
  } catch (error) {
    console.error('Falha na captura',error.name);
    await close();
    res.writeHead(503).end();
  } finally {
    busy = false;
    idle = setTimeout(close, 15 * 60 * 1000);
  }
}).listen(8080);
