'use strict';
const http = require('node:http');
const https = require('node:https');
const dns = require('node:dns');
const net = require('node:net');
const { pipeline } = require('node:stream');
const host = 'books2.emanuell.duckdns.org';
const blocked = new net.BlockList();
for (const cidr of ['0.0.0.0/8','10.0.0.0/8','100.64.0.0/10','127.0.0.0/8',
  '169.254.0.0/16','172.16.0.0/12','192.0.0.0/24','192.0.2.0/24','192.88.99.0/24',
  '192.168.0.0/16','198.18.0.0/15','198.51.100.0/24','203.0.113.0/24','224.0.0.0/3']) {
  const [ip,bits] = cidr.split('/');
  blocked.addSubnet(ip, Number(bits));
}
function publicIP(ip) { return net.isIPv4(ip) && !blocked.check(ip); }
function lookup(name, options, done) {
  dns.lookup(host,{family:4,all:true},(error,records) => {
    if (error || !records.length || !records.every(r=>publicIP(r.address))) return done(Error('Destino recusado'));
    done(null,records[0].address,4);
  });
}
const routes = new Map([
  ['/',''],['/style.css','v'],['/app.js','v'],
  ['/api/browse','path'],['/api/book','path'],['/api/next','path'],
  ['/api/overview','path refresh'],['/api/cover','path v'],['/api/page','path v number'],
  ['/api/continue',''],['/api/favorites',''],['/api/search','q offset'],
  ['/api/by-status','status path search offset refresh']
]);
function allowed(method, raw) {
  if (method !== 'GET' || raw.length>4096 || !routes.has(raw.split('?')[0]) || raw.includes('#')) return false;
  const url = new URL(raw,'https://'+host);
  const keys = routes.get(url.pathname).split(' ');
  const seen = new Set();
  for (const [key,value] of url.searchParams) {
    if (!key || !keys.includes(key) || seen.has(key) || /[\x00-\x1f]/.test(value)) return false;
    if (key === 'refresh' && value !== 'false') return false;
    if (key === 'path' && (/^[\\/]/.test(value) || value.split(/[\\/]/).includes('..'))) return false;
    seen.add(key);
  }
  return true;
}
function serve(req,res) {
  if (!allowed(req.method,req.url)) return res.writeHead(403).end();
  const fail = () => { if (!res.headersSent) res.writeHead(502).end(); else res.destroy(); };
  // A conexão TLS usa o IP validado pelo lookup. Não repassa cabeçalhos ou redirecionamentos.
  const upstream = https.get({hostname:host, family:4, lookup, path:req.url,
    signal:AbortSignal.timeout(40000)}, response => {
    if (response.statusCode !== 200) { response.destroy(); return fail(); }
    res.writeHead(200,{'Content-Type':response.headers['content-type'] || 'application/octet-stream',
      'Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-src 'none'; object-src 'none'; form-action 'none'"});
    pipeline(response,res,()=>{});
  });
  upstream.on('error',fail);
  res.on('close',()=>upstream.destroy());
}
if (require.main === module) http.createServer(serve).listen(8081);
module.exports = { allowed, publicIP, serve };
