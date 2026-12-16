const test = require('node:test');
const assert = require('node:assert/strict');
const processo = require('../browser/processo');

test('preparação e primeiro acesso compartilham o processo, inclusive após inatividade', async () => {
  let count = 0, closes = 0;
  const runtime = processo(async () => {
    count++;
    return {isConnected:()=>true,close:async()=>{closes++;}};
  });
  const [warm,first] = await Promise.all([runtime.get(),runtime.get()]);
  assert.equal(first,warm);
  assert.equal(await runtime.get(),first);
  assert.equal(count,1);
  await runtime.stop();
  assert.equal(closes,1);
  assert.notEqual(await runtime.get(),first);
  assert.equal(count,2);
});

test('falha de preparação ou processo desconectado não bloqueia a próxima abertura',async () => {
  let count = 0;
  const runtime = processo(async()=>{
    if (++count === 1) throw Error('indisponível');
    return {isConnected:()=>false};
  });
  await assert.rejects(runtime.get(),/indisponível/);
  assert.notEqual(await runtime.get(),await runtime.get());
  assert.equal(count,3);
});
