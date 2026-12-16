const {test} = require('node:test');
const assert = require('node:assert/strict');
const {viewport,publicURL} = require('../browser/viewport');
const {destination} = require('../gateway/saida');

test('limita pixels e mantém retrato, paisagem e tela inteira', () => {
  for (const size of [{width:768,height:972},{width:1024,height:716},{width:768,height:1024}]) {
    assert.deepEqual(viewport(size),size);
  }
  for(const size of [{width:0},{height:2.1},{width:1280,height:1280},{height:2048}]) assert.equal(viewport(size),null);
});
test('web aceita HTTPS e separa destinos privados e a Biblioteca',async () => {
  assert.equal(publicURL('https://www.globo.com/'),true);
  for(const value of ['http://example.org','https://a:b@example.org','https://books2.emanuell.duckdns.org/',
    'https://localhost','https://10.0.0.1','file:///index','https://example.org:8443','https://[::1]']) {
    assert.equal(publicURL(value),false);
  }
  for (const host of ['localhost:443','example.org:80','192.168.0.10:443','books2.emanuell.duckdns.org:443','user@example.org:443']) {
    assert.equal(await destination(host,()=>assert.fail('DNS inesperado')),null);
  }
  assert.equal(await destination('example.org:443',async()=>['1.1.1.1','127.0.0.1']),null);
  assert.equal(await destination('www.globo.com:443',async()=>['1.1.1.1']),'1.1.1.1');
});
