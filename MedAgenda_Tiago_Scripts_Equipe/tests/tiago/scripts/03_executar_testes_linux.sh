#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
mkdir -p "$ROOT_DIR/logs"

export TZ="America/Sao_Paulo"
export API_URL="${API_URL:-http://127.0.0.1:3000/api}"
export WEB_URL="${WEB_URL:-http://127.0.0.1:8080}"
export BASE_URL="${WEB_URL}"
export MONGO_URL="${MONGO_URL:-mongodb://127.0.0.1:27017}"
export MONGO_DB="${MONGO_DB:-medagenda_tiago_ci}"
export MEDAGENDA_API_DIR="$ROOT_DIR/medagenda/api"

ARGS=("--local-ficticio")
if [[ "${FORCAR_DIA_UTIL:-true}" == "true" ]]; then
  ARGS+=("--todos")
fi

echo "Executando suite de 37 casos com argumentos: ${ARGS[*]}"
cd "$ROOT_DIR/automacao"
set +e
node executar.cjs "${ARGS[@]}" 2>&1 | tee "$ROOT_DIR/logs/executar_testes.log"
EXIT_CODE=${PIPESTATUS[0]}
set -e

if [[ "${RODAR_EXPLORATORIOS:-false}" == "true" ]]; then
  echo "Executando apoio exploratorio SE-01 e SE-02..."
  node explorar.cjs SE-01 2>&1 | tee "$ROOT_DIR/logs/se01.log" || true
  node explorar.cjs SE-02 2>&1 | tee "$ROOT_DIR/logs/se02.log" || true
fi

exit "$EXIT_CODE"
