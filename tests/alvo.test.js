const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('node:fs').readFileSync(__dirname + '/fixture/index.html','utf8');
test('alvo remoto conta toques, ecoa texto literal e gera linhas', () => {
  const linhas = [];
  const elementos = {'#tap':{style:{}}, '#texto':{}, '#eco':{}, main:{appendChild:p=>linhas.push(p)}};
  const document = {querySelector:s=>elementos[s], createElement:()=>({})};
  vm.runInNewContext(html.split('<script>')[1].split('</script>')[0], {document});
  elementos['#tap'].onclick();
  elementos['#tap'].onclick();
  assert.equal(elementos['#tap'].textContent,'Toques 2');
  elementos['#texto'].oninput({target:{value:'ação <b>'}});
  assert.equal(elementos['#eco'].textContent,'ação <b>');
  assert.equal(linhas.length,80);
});
