'use strict';

// Uma única inicialização atende ao aquecimento e à primeira requisição simultânea.
function processo(launch) {
  let starting, active;
  async function get() {
    if (active?.isConnected()) return active;
    if (!starting) {
      starting = launch().then(browser => {
        active = browser;
        return browser;
      }).finally(() => { starting = null; });
    }
    return starting;
  }
  async function stop() {
    const old = active;
    active = null;
    if (old) await old.close().catch(() => {});
  }
  return { get, stop };
}
module.exports = processo;
