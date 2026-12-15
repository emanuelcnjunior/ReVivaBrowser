#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
docker compose --profile benchmark ps -a
id=$(docker compose ps -aq alvo)
if [ -n "$id" ]; then
  docker inspect --format '{{if .State.Health}}{{range .State.Health.Log}}{{println .End "exit=" .ExitCode .Output}}{{end}}{{end}}' "$id"
fi
docker compose --profile benchmark logs --no-color --tail=30 alvo captura
