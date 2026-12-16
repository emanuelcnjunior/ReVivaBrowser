const { test } = require('node:test');
const assert = require('node:assert/strict');
const { publicIP, allowed } = require('../gateway/biblioteca');

test('Biblioteca aceita somente consultas de leitura conhecidas', () => {
  for (const path of ['/','/app.js?v=29.2','/style.css?v=29.2','/api/browse?path=',
    '/api/overview?path=A&refresh=false','/api/search?q=A&offset=0',
    '/api/page?path=A%2FB&v=7&number=2']) {
    assert.ok(allowed('GET',path));
    assert.ok(!allowed('POST',path));
  }
  for (const path of ['//outro/','https://outro/','/api/state','/api/preload','/api/folder-state',
    '/api/overview?refresh=true','/api/book?path=..%2FA','/api/browse?url=http://outro',
    '/api/browse?path=x&path=y']) assert.equal(allowed('GET',path),false);
});
test('saída rejeita endereços internos e famílias indisponíveis', () => {
  for (const ip of ['127.0.0.1','192.168.0.10','172.17.0.2','10.0.0.1','169.254.169.254','::1','::ffff:127.0.0.1','100.64.0.1']) {
    assert.equal(publicIP(ip),false);
  }
  assert.ok(publicIP('1.1.1.1'));
});
