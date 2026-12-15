const { test } = require('node:test');
const assert = require('node:assert/strict');
const perfil = require('../config/seccomp-chromium.json');

test('perfil da captura permite namespaces e preserva negação por padrão', () => {
  assert.equal(perfil.defaultAction, 'SCMP_ACT_ERRNO');
  const permitidas = perfil.syscalls.filter(r => r.action === 'SCMP_ACT_ALLOW' &&
    !r.includes && !r.excludes && !r.args?.length).flatMap(r => r.names);
  for (const nome of ['clone', 'unshare', 'setns', 'chroot']) assert.ok(permitidas.includes(nome));
  for (const nome of ['mount', 'ptrace', 'clone3']) assert.ok(!permitidas.includes(nome));
});
