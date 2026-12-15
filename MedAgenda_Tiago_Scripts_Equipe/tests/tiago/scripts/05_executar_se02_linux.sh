#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
mkdir -p "$ROOT_DIR/logs"

export TZ="America/Sao_Paulo"
export API_URL="${API_URL:-http://127.0.0.1:3000/api}"
export WEB_URL="${WEB_URL:-http://127.0.0.1:8080}"
export BASE_URL="${WEB_URL}"
export MONGO_URL="${MONGO_URL:-mongodb://127.0.0.1:27017}"
export MONGO_DB="${MONGO_DB:-medagenda_se02_ci}"

echo "Executando automacao SE-02 (Relatorios, PDFs e apoios CT-092/093/097)..."
cd "$ROOT_DIR/automacao"
set +e
node se02.cjs 2>&1 | tee "$ROOT_DIR/logs/executar_se02.log"
EXIT_CODE=${PIPESTATUS[0]}
set -e

exit "$EXIT_CODE"
