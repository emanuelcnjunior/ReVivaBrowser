#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
compor() {
  docker compose -f docker-compose.yml -f compose.ipad.yml --profile benchmark "$@"
}
export REVIVA_HASH=desligado
case "${1:-iniciar}" in
  parar) compor down; exit ;;
  logs) compor logs --tail=35; exit ;;
  iniciar) ;;
  *) echo 'Use iniciar, parar ou logs'; exit 1 ;;
esac
codigo=$(od -An -N6 -tx1 /dev/urandom | tr -d ' \n')
test "${#codigo}" = 12
REVIVA_HASH=$(printf %s "$codigo" | sha256sum | cut -d' ' -f1)
compor up -d --build --wait --force-recreate gateway
printf 'Abra http://192.168.0.10:8787 na LAN de teste. Código temporário (não compartilhe): %s\n' "$codigo"
