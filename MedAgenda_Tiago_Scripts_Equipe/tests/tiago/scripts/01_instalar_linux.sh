#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
echo "[1/4] Instalando dependencias da API (medagenda/api)..."
(cd "$ROOT_DIR/medagenda/api" && npm ci --no-audit --no-fund)

echo "[2/4] Instalando dependencias do Frontend (medagenda/web)..."
(cd "$ROOT_DIR/medagenda/web" && npm ci --no-audit --no-fund)

echo "[3/4] Instalando dependencias da Automacao (automacao)..."
(cd "$ROOT_DIR/automacao" && npm install --no-audit --no-fund)

echo "[4/4] Instalando navegadores Playwright (Chromium e Firefox)..."
(cd "$ROOT_DIR/automacao" && npx playwright install --with-deps chromium firefox)


echo "Instalacao Linux concluida com sucesso."
