#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
docker compose --profile benchmark ps -a
id=$(docker compose ps -aq alvo)
if [ -n "$id" ]; then
  docker inspect --format '{{if .State.Health}}{{range .State.Health.Log}}{{println .End "exit=" .ExitCode .Output}}{{end}}{{end}}' "$id"
fi
docker compose --profile benchmark logs --no-color --tail=30 alvo captura
for f in /proc/sys/user/max_user_namespaces /proc/sys/kernel/unprivileged_userns_clone /proc/sys/kernel/apparmor_restrict_unprivileged_userns; do
  if test -r "$f"; then printf '%s ' "$f"; cat "$f"; fi
done
for id in $(docker compose --profile benchmark ps -aq); do
  docker inspect --format '{{.Name}} exit={{.State.ExitCode}} OOM={{.State.OOMKilled}} AppArmor={{.AppArmorProfile}}' "$id"
done
if command -v journalctl >/dev/null; then
  journalctl -k --since '10 minutes ago' --no-pager 2>/dev/null | grep -Ei 'apparmor="DENIED".*(userns|chrome|chroot|capname="sys_chroot")' | tail -5 || :
fi
