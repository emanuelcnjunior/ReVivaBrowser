'use strict';
const http = require('node:http');
const net = require('node:net');
const dns = require('node:dns').promises;
const { publicIP } = require('./biblioteca');

// O executor não tem rota externa. O destino é resolvido aqui uma vez por conexão.
async function destination(authority, resolve = dns.resolve4) {
  const match = /^([a-z0-9.-]{1,253}):443$/i.exec(authority);
  if (!match) return null;
  const host = match[1].toLowerCase();
  const labels = host.split('.');
  if (labels.length < 2 || !/^[a-z]{2,63}$/.test(labels.at(-1)) ||
      labels.some(label => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)) ||
      /(^|\.)(localhost|local|internal|lan|home|onion|duckdns\.org)$/.test(host)) return null;
  const addresses = await resolve(host);
  if (!addresses.length || !addresses.every(publicIP)) return null;
  return addresses[0];
}

function proxy() {
  const server = http.createServer((req,res) => res.writeHead(403).end());
  server.maxConnections = 96;
  server.on('connect',async (req,client,head) => {
    let remote;
    const fail = () => client.destroy();
    client.on('error', fail);
    client.on('close', () => remote?.destroy());
    client.setTimeout(60000,fail);
    try {
      const ip = await destination(req.url);
      if (client.destroyed) return;
      if (!ip) return client.end('HTTP/1.1 403 Forbidden\r\n\r\n');
      remote = net.connect({host:ip,port:443,family:4}, () => {
        client.write('HTTP/1.1 200 Connection Established\r\n\r\n');
        if (head.length) remote.write(head);
        client.pipe(remote).pipe(client);
      });
      remote.setTimeout(60000,fail);
      remote.on('error',fail);
      remote.on('close',()=>client.end());
    } catch { fail(); }
  });
  return server;
}
if (require.main === module) proxy().listen(3128);
module.exports = { destination, proxy };
