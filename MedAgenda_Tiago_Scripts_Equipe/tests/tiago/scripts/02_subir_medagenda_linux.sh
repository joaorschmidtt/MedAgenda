#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
mkdir -p "$ROOT_DIR/logs"

export TZ="${TZ:-America/Sao_Paulo}"
export PORT="${PORT:-3000}"
export MONGO_URL="${MONGO_URL_API:-mongodb://127.0.0.1:27017/medagenda_tiago_ci}"
export SEED_AO_INICIAR="false"

echo "Iniciando MedAgenda API na porta $PORT (TZ=$TZ, DB=$MONGO_URL)..."
nohup node "$ROOT_DIR/medagenda/api/src/server.js" > "$ROOT_DIR/logs/api.log" 2>&1 &
echo $! > "$ROOT_DIR/logs/api.pid"

echo "Iniciando MedAgenda Web (Vite) na porta 8080..."
(
  cd "$ROOT_DIR/medagenda/web"
  API_URL="http://127.0.0.1:${PORT}" nohup npx vite --port 8080 --host 127.0.0.1 > "$ROOT_DIR/logs/web.log" 2>&1 &
  echo $! > "$ROOT_DIR/logs/web.pid"
)

echo "Aguardando API (http://127.0.0.1:${PORT}/api/saude)..."
for i in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:${PORT}/api/saude" >/dev/null 2>&1; then
    echo "API online!"
    break
  fi
  sleep 2
done
curl -fsS "http://127.0.0.1:${PORT}/api/saude"

echo ""
echo "Aguardando Frontend (http://127.0.0.1:8080)..."
for i in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:8080" >/dev/null 2>&1; then
    echo "Frontend online!"
    break
  fi
  sleep 2
done
curl -fsS -o /dev/null -w "HTTP %{http_code}\n" "http://127.0.0.1:8080"
