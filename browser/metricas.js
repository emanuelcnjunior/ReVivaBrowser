function resumo(amostras) {
  if (!amostras.length) throw new Error('Sem capturas');
  const tempos = amostras.map(a => a.ms).sort((a, b) => a - b);
  const percentil = p => Math.round(tempos[Math.ceil(p * tempos.length) - 1]);
  return {
    capturas: tempos.length,
    p50_ms: percentil(0.50),
    p95_ms: percentil(0.95),
    bytes_medios: Math.round(amostras.reduce((s, a) => s + a.bytes, 0) / tempos.length)
  };
}
module.exports = { resumo };
