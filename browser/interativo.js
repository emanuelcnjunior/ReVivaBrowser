const http = require('node:http');
const { chromium } = require('playwright');

const {viewport,publicURL} = require('./viewport');
const runtime = require('./processo')(() => chromium.launch({
  chromiumSandbox:true, timeout:30000, args:['--disable-quic']
}));
let loading, width, height, current, view, browser, page, cdp, busy = false, idle;
const idleMs = 15 * 60 * 1000;
async function close() {
  clearTimeout(idle);
  browser = page = cdp = current = loading = null;
  await runtime.stop();
}
function warm() {
  if (busy || page) return;
  clearTimeout(idle);
  idle = setTimeout(close,idleMs);
  runtime.get().catch(() => console.error('Chromium indisponível durante a preparação'));
}
async function open(site, address, times) {
  const start = performance.now();
  if (page) await page.context().close().catch(()=>{});
  current = site;
  const books = site === 'books';
  const web = site === 'web';
  browser = await runtime.get();
  page = await browser.newPage({
    ...(web ? {proxy:{server:'http://internet:3128',bypass:'<-loopback>'}} : {}),
    viewport: screenSize(), deviceScaleFactor:web ? 0.8 : 1, hasTouch:true, serviceWorkers:'block', acceptDownloads:false, locale:'pt-BR'
  });
  page.setDefaultTimeout(10000);
  const resources = new Set();
  loading = resources;
  page.on('request', request => {
    if (['document','script','stylesheet','image','xhr','fetch'].includes(request.resourceType())) resources.add(request);
  });
  page.on('requestfinished', request => resources.delete(request));
  page.on('requestfailed', request => resources.delete(request));
  const url = web ? address : books ? 'http://biblioteca:8081/' : 'http://alvo:8000/';
  await page.context().route('**/*', route => {
    const request = route.request();
    if (web && request.resourceType() === 'media') return route.abort();
    if (web) return publicURL(request.url()) && ['GET','HEAD','OPTIONS'].includes(request.method())
      ? route.continue() : route.abort();
    const valid = request.method() === 'GET' &&
      (request.url() === url || (books && request.url().startsWith(url) && !request.isNavigationRequest()));
    return valid ? route.continue() : route.abort();
  });
  await page.context().routeWebSocket('**/*', socket => socket.close());
  cdp = await page.context().newCDPSession(page);
  const ready = performance.now();
  times.prepare = Math.round(ready-start);
  if (web) {
    page.on('popup', popup => popup.close().catch(()=>{}));
    await navigate(address,times);
    return;
  }
  const response = await page.goto(url,{waitUntil:'domcontentloaded',timeout:20000});
  times.navigate = Math.round(performance.now()-ready);
  if (response.status() !== 200) throw Error('alvo indisponível');
  if (books) {
    await page.addStyleTag({content:'#fav,[data-status],#status,#end,#refresh,#autoLabel {display:none!important}'});
    return;
  }
  await layoutFixture(0,0);
}
async function navigate(address,times) {
  const start = performance.now();
  await page.goto(address,{waitUntil:'commit',timeout:18000});
  // Mostra o primeiro conteúdo sem aguardar todos os scripts da página.
  await page.waitForFunction(() => performance.getEntriesByName('first-contentful-paint').length > 0,
    null, {timeout:350, polling:50}).catch(()=>{});
  times.navigate = Math.round(performance.now()-start);
  if (!publicURL(page.url())) throw Error('destino inválido');
}
function screenSize() {
  return current === 'test' ? {width:width+256,height:height+384} : {width,height};
}
async function layoutFixture(x,y) {
  await page.evaluate(w=>{
    document.body.style.width = (w-16)+'px';
    document.body.style.marginTop = '0';
  },width);
  view = await position(x,y);
}
function position(x,y) {
  return page.evaluate(([left,top,w,h]) => {
    const root = document.scrollingElement;
    const maxX = Math.max(0,root.scrollWidth-w);
    const maxY = Math.max(0,root.scrollHeight-h);
    const tx = Math.min(left,maxX), ty = Math.min(top,maxY);
    window.scrollTo(Math.max(0,tx-128),Math.max(0,ty-192));
    const header = Math.min(h-1,Math.ceil(document.querySelector('header').getBoundingClientRect().bottom));
    return [tx,ty,maxX,maxY,header,scrollX,scrollY];
  },[x,y,width,height]);
}
const inteiro = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
async function remote(event) {
  const {type,x,y,text} = event;
  if (current === 'web' && type === 'reload') {
    await page.reload({waitUntil:'commit',timeout:18000});
  } else if (current === 'web' && type === 'enter') {
    await page.keyboard.press('Enter');
  } else if (type === 'tap' && inteiro(x,0,width-1) && inteiro(y,0,height-1)) {
    await page.touchscreen.tap(x,y);
  } else if (type === 'scroll' && inteiro(x,0,100000) && inteiro(y,0,100000)) {
    await page.evaluate(([left,top,books]) => {
      const reader = books && document.querySelector('#reader');
      const root = reader && !reader.hidden ? document.querySelector('#scroll') : document.scrollingElement;
      root.scrollTo(left,top);
    },[x,y,current === 'books']);
  } else if (type === 'text' && typeof text === 'string' && text.length <= 80) {
    if (current === 'web') {
      await page.keyboard.insertText(text);
    } else {
      if (!await page.locator('#search').isVisible()) return null;
      await page.fill('#search',text,{timeout:2000});
    }
    if (current === 'books') await page.waitForTimeout(300);
  } else if (type !== 'frame' && type !== 'reset') return null;
  if (type === 'tap' || type === 'enter') await page.waitForTimeout(35);
  return page.evaluate(books => {
    const reader = books && document.querySelector('#reader');
    const root = reader && !reader.hidden ? document.querySelector('#scroll') : document.scrollingElement;
    if (!root) return [0,0,0,0,0,0,0];
    return [root.scrollLeft,root.scrollTop,root.scrollWidth-root.clientWidth,root.scrollHeight-root.clientHeight,0,0,0].map(n=>Math.max(0,Math.round(n)));
  },current === 'books');
}
async function render(event,times) {
  const site = event.site || 'test';
  const size = viewport(event);
  if (!size || !['test','books','web'].includes(site)) return null;
  if (site === 'web' && !publicURL(event.address)) return null;
  const changed = size.width !== width || size.height !== height;
  ({width,height} = size);
  if (!page || !browser?.isConnected() || page.isClosed() || event.type === 'reset' || current !== site) {
    await open(site,event.address,times);
  }
  else {
    if (changed) {
      await page.setViewportSize(screenSize());
      if (site === 'test') await layoutFixture(view[0],view[1]);
    }
    if (site === 'web' && event.navigate) await navigate(event.address,times);
  }
  let bounds;
  try {
    bounds = site === 'test' ? await fixture(event) : await remote(event);
  } catch (error) {
    // Uma navegação iniciada por toque pode substituir o documento durante a leitura.
    if (site !== 'web' || !/Execution context was destroyed|because of a navigation/.test(error.message)) throw error;
    await page.waitForLoadState('domcontentloaded',{timeout:1500}).catch(()=>{});
    bounds = await remote({type:'frame'});
  }
  if (!bounds) return null;
  const pending = loading.size;
  const frame = await capture(bounds,event.type === 'scroll' || (site !== 'test' && !!event.navigate));
  frame.pending = pending || loading.size;
  return frame;
}
async function fixture(event) {
  const { type, x, y, text } = event;
  if (['tap','text','frame'].includes(type) && (event.left !== undefined || event.top !== undefined)) {
    if (!inteiro(event.left,0,100000) || !inteiro(event.top,0,100000)) return null;
    if (event.left !== view[0] || event.top !== view[1]) view = await position(event.left,event.top);
  }
  if (type === 'tap' && inteiro(x,0,width-1) && inteiro(y,0,height-1)) {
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
  return view;
}
async function capture(bounds, moving) {
  const start = performance.now();
  let timer;
  try {
    const { data } = await Promise.race([
      cdp.send('Page.captureScreenshot', {format:'jpeg', quality:moving ? 45 : 60, optimizeForSpeed:true, captureBeyondViewport:false}),
      new Promise((_, reject) => { timer = setTimeout(() => reject(Error('timeout')),10000); })
    ]);
    return { jpeg:Buffer.from(data,'base64'), bounds, ms:Math.round(performance.now()-start) };
  } finally { clearTimeout(timer); }
}

http.createServer(async (req,res) => {
  if (req.method === 'POST' && req.url === '/preparar') {
    warm();
    return res.writeHead(204).end();
  }
  if (req.method !== 'POST' || req.url !== '/') return res.writeHead(404).end();
  if (busy) return res.writeHead(409).end();
  busy = true;
  clearTimeout(idle);
  try {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      if ((size += chunk.length) > 8192) return res.writeHead(413).end();
      chunks.push(chunk);
    }
    const event = JSON.parse(Buffer.concat(chunks));
    // Se o renderer parar de responder, fechar o navegador interrompe a operação
    // pendente antes de admitir o próximo comando da sessão.
    const limit = !page || current !== (event.site || 'test') || event.type === 'reset' ? 48000 :
      event.navigate || event.type === 'reload' ? 25000 : 12000;
    const watchdog = setTimeout(() => { if (browser) browser.close().catch(()=>{}); },limit);
    let frame;
    const times = {prepare:0,navigate:0};
    try { frame = await render(event,times); }
    finally { clearTimeout(watchdog); }
    if (!frame) return res.writeHead(400).end();
    if (current === 'web' && publicURL(page.url())) res.setHeader('X-Address',encodeURIComponent(page.url()));
    res.writeHead(200, {
      'X-Pending':frame.pending, 'X-Prepare-Ms':times.prepare, 'X-Navigate-Ms':times.navigate,
      'Content-Type':'image/jpeg', 'X-Scroll':frame.bounds.join(','), 'X-Capture-Ms':frame.ms
    }).end(frame.jpeg);
  } catch (error) {
    console.error('Falha na captura',current,error.name,error.message === 'alvo indisponível' ? 'HTTP indisponível' : '');
    await close();
    res.writeHead(503).end();
  } finally {
    busy = false;
    idle = setTimeout(close,idleMs);
  }
}).listen(8080,warm);
