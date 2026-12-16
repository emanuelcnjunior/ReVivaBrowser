const http = require('node:http');
const { chromium } = require('playwright');

let view, browser, page, cdp, busy = false, idle;
async function close() {
  clearTimeout(idle);
  const old = browser;
  browser = page = cdp = null;
  if (old) await old.close().catch(() => {});
}
async function open() {
  browser = await chromium.launch({ chromiumSandbox: true, timeout: 30000 });
  page = await browser.newPage({
    viewport: { width: 1280, height: 1152 }, hasTouch: true, serviceWorkers: 'block'
  });
  page.setDefaultTimeout(10000);
  const url = 'http://alvo:8000/';
  await page.route('**/*', route => route.request().url() === url &&
    route.request().method() === 'GET' ? route.continue() : route.abort());
  cdp = await page.context().newCDPSession(page);
  const response = await page.goto(url);
  if (response.status() !== 200) throw Error('alvo indisponível');
  // A página sintética mantém o layout original dentro da área de captura ampliada.
  await page.addStyleTag({content:'body{width:1008px;margin-top:0}'});
  view = await position(0,0);
}
function position(x,y) {
  return page.evaluate(([left,top]) => {
    const root = document.scrollingElement;
    const maxX = Math.max(0,root.scrollWidth-1024);
    const maxY = Math.max(0,root.scrollHeight-768);
    const tx = Math.min(left,maxX), ty = Math.min(top,maxY);
    window.scrollTo(Math.max(0,tx-128),Math.max(0,ty-192));
    const h = Math.ceil(document.querySelector('header').getBoundingClientRect().bottom);
    return [tx,ty,maxX,maxY,h,scrollX,scrollY];
  },[x,y]);
}
const inteiro = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
async function render(event) {
  const { type, x, y, text } = event;
  if (type === 'reset') await close();
  if (!page) await open();
  if (['tap','text','frame'].includes(type) && (event.left !== undefined || event.top !== undefined)) {
    if (!inteiro(event.left,0,100000) || !inteiro(event.top,0,100000)) return null;
    if (event.left !== view[0] || event.top !== view[1]) view = await position(event.left,event.top);
  }
  if (type === 'tap' && inteiro(x,0,1023) && inteiro(y,0,767)) {
    const [left,top,,,header,originX,originY] = view;
    await page.touchscreen.tap(x+left-originX,y<header ? y : y+top-originY);
  } else if (type === 'scroll' && inteiro(x,0,100000) && inteiro(y,0,100000)) {
    view = await position(x,y);
  } else if (type === 'text' && typeof text === 'string' && text.length <= 80) {
    await page.fill('#texto',text);
  } else if (type !== 'frame' && type !== 'reset') {
    return null;
  }
  if (type === 'tap' || type === 'text') view = await position(view[0],view[1]);
  const bounds = view;
  const start = performance.now();
  let timer;
  try {
    const { data } = await Promise.race([
      cdp.send('Page.captureScreenshot', {format:'jpeg', quality:60, captureBeyondViewport:false}),
      new Promise((_, reject) => { timer = setTimeout(() => reject(Error('timeout')),10000); })
    ]);
    return { jpeg:Buffer.from(data,'base64'), bounds, ms:Math.round(performance.now()-start) };
  } finally { clearTimeout(timer); }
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
    const frame = await render(JSON.parse(Buffer.concat(chunks)));
    if (!frame) return res.writeHead(400).end();
    res.writeHead(200, {
      'Content-Type':'image/jpeg', 'X-Scroll':frame.bounds.join(','), 'X-Capture-Ms':frame.ms
    }).end(frame.jpeg);
  } catch (error) {
    console.error('Falha na captura',error.name);
    await close();
    res.writeHead(503).end();
  } finally {
    busy = false;
    idle = setTimeout(close, 15 * 60 * 1000);
  }
}).listen(8080);
