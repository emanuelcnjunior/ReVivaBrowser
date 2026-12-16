const http = require('node:http');
const fs = require('node:fs');
const crypto = require('node:crypto');
const host = '192.168.0.10:8787';
const assets = new Map([['/', ['text/html', 'index.html']], ['/app.js', ['text/javascript','app.js']]]);
function gateway(hash, target = 'http://captura:8080/') {
  if (!/^[a-f0-9]{64}$/.test(hash)) throw Error('Código ausente');
  let errors = 0, until = 0;
  return http.createServer(async (req,res) => {
    const reject = status => res.writeHead(status).end();
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' blob: data:; style-src 'unsafe-inline'; frame-ancestors 'none'");
    if (req.headers.host !== host) return reject(403);
    if (req.method === 'GET' && assets.has(req.url)) {
      const [type,file] = assets.get(req.url);
      return res.writeHead(200,{'Content-Type':type+'; charset=utf-8'}).end(fs.readFileSync(__dirname+'/'+file));
    }
    if (req.method !== 'POST' || !['/quadro','/entrar'].includes(req.url)) return reject(404);
    if (req.headers.origin && req.headers.origin !== 'http://'+host) return reject(403);
    if (Date.now() >= until) { errors = 0; until = Date.now()+60000; }
    if (errors >= 10) return reject(429);
    const digest = crypto.createHash('sha256').update(req.headers['x-reviva'] || '').digest();
    if (!crypto.timingSafeEqual(digest,Buffer.from(hash,'hex'))) {
      errors++; return reject(401);
    }
    if (req.url === '/entrar') {
      fetch(new URL('/preparar',target),{method:'POST',redirect:'error',signal:AbortSignal.timeout(3000)})
        .then(r => r.body?.cancel()).catch(()=>{});
      return res.writeHead(204).end();
    }
    if (!(Number(req.headers['content-length']) <= 8192)) return reject(413);
    try {
      const start = performance.now();
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const r = await fetch(target,{method:'POST',body:Buffer.concat(chunks),redirect:'error',signal:AbortSignal.timeout(55000)});
      if (!r.ok) return reject(r.status);
      for (const header of ['x-scroll','x-pending','x-capture-ms','x-prepare-ms','x-navigate-ms']) {
        const value = r.headers.get(header);
        if (value && /^[0-9,]+$/.test(value)) res.setHeader(header,value);
      }
      const address = r.headers.get('x-address');
      if (address && address.length < 7000) res.setHeader('X-Address',address);
      const jpeg = Buffer.from(await r.arrayBuffer());
      res.setHeader('X-Server-Ms',Math.round(performance.now()-start));
      res.writeHead(200,{'Content-Type':'image/jpeg'}).end(jpeg);
    } catch { reject(503); }
  });
}
if (require.main === module) gateway(process.env.REVIVA_HASH).listen(8787);
module.exports = gateway;
