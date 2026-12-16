const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const crypto = require('node:crypto');
const gateway = require('../gateway/server');
test('gateway exige código e origem válida e encaminha o evento ao executor fixo',async t => {
  const key = crypto.randomBytes(6).toString('hex');
  const mock = http.createServer((req,res) => res.writeHead(200,{'X-Scroll':'0,0,500,6000,90','X-Capture-Ms':'101','X-Prepare-Ms':'312','X-Navigate-Ms':'453','X-Pending':'2'}).end('imagem'));
  await new Promise(resolve => mock.listen(0,'127.0.0.1',resolve));
  const server = gateway(crypto.createHash('sha256').update(key).digest('hex'),'http://127.0.0.1:'+mock.address().port);
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  t.after(() => { server.close(); mock.close(); });
  function post(code, origin = 'http://192.168.0.10:8787', path = '/quadro') {
    return new Promise((resolve,reject) => {
      const req = http.request({host:'127.0.0.1',port:server.address().port,path,method:'POST',
        headers:{Host:'192.168.0.10:8787',Origin:origin,'X-ReViva':code}},async res => {
        let data = '';
        for await (const chunk of res) data += chunk;
        resolve([res.statusCode,data,res.headers['x-scroll'],res.headers['x-capture-ms'],res.headers['x-prepare-ms'],res.headers['x-navigate-ms'],res.headers['x-pending']]);
      });
      req.on('error',reject);
      req.end('{"type":"frame"}');
    });
  }
  assert.equal((await post(key,undefined,'/entrar'))[0],204);
  assert.equal((await post('x',undefined,'/entrar'))[0],401);
  assert.equal((await post(key,'http://outro'))[0],403);
  assert.deepEqual(await post(key),[200,'imagem','0,0,500,6000,90','101','312','453','2']);
  for(let i=0;i<9;i++) await post('x');
  assert.equal((await post('x'))[0],429);
});
