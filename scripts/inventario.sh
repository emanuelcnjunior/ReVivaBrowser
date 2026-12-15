#!/bin/sh
# Executar no host Linux de destino. Sem alterações ou coleta de variáveis de ambiente.
set -eu
export LC_ALL=C
uname -smr
lscpu | grep -E '^(Architecture|Model name|CPU\(s\)|Thread|Core|Socket)' || :
free -h
df -h /opt /dev/shm
if command -v lspci >/dev/null; then
  lspci | grep -Ei 'vga|display|3d controller' || echo 'GPU PCI não identificada'
else
  echo 'lspci indisponível'
fi
ls -ld /dev/dri/* 2>/dev/null || echo 'Sem dispositivo DRI visível'
for f in /proc/sys/user/max_user_namespaces /proc/sys/kernel/unprivileged_userns_clone /sys/fs/cgroup/cpu.max /sys/fs/cgroup/memory.max; do
  if test -r "$f"; then printf '%s ' "$f"; cat "$f"; fi
done
if command -v docker >/dev/null; then
  docker compose version || :
  docker info --format 'Engine {{.ServerVersion}} {{.Architecture}} {{json .SecurityOptions}}' || :
else
  echo 'Docker indisponível'
fi
if command -v ss >/dev/null; then
  echo 'Listeners TCP em 8787'
  ss -ltn 'sport = :8787'
fi
