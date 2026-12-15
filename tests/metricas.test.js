const { test } = require('node:test');
const assert = require('node:assert/strict');
const { resumo } = require('../browser/metricas');
test('percentis por ordem numérica e tamanho médio', () => {
  const lista = Array.from({ length: 20 }, (_, i) => ({ ms: 20 - i, bytes: i * 2 }));
  assert.deepEqual(resumo(lista), { capturas: 20, p50_ms: 10, p95_ms: 19, bytes_medios: 19 });
  assert.throws(() => resumo([]), /Sem capturas/);
});
