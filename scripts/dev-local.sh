#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

ENV_FILE="$ROOT_DIR/.env"
SUPABASE_ENV_FILE="$ROOT_DIR/supabase/.env"

if [ ! -f "$ENV_FILE" ]; then
  cat <<'EOF'
[dev-local] Не найден .env. Создай файл со значениями:
VITE_SUPABASE_URL="http://127.0.0.1:54321"
VITE_SUPABASE_PUBLISHABLE_KEY="<anon key из supabase start>"
VITE_SUPABASE_PROJECT_ID="local"
EOF
  exit 1
fi

if [ ! -f "$SUPABASE_ENV_FILE" ]; then
  cat <<'EOF'
[dev-local] Не найден supabase/.env. Создай файл со значениями:
SUPABASE_URL="http://127.0.0.1:54321"
SUPABASE_ANON_KEY="<anon key>"
SUPABASE_SERVICE_ROLE_KEY="<secret key>"
EOF
  exit 1
fi

if ! supabase status >/dev/null 2>&1; then
  echo "[dev-local] Запускаю supabase start..."
  supabase start
else
  echo "[dev-local] Supabase уже запущен"
fi

echo "[dev-local] Применяю миграции..."
supabase db reset

echo "[dev-local] Обновляю сгенерированные типы..."
supabase gen types typescript --local > src/integrations/supabase/types.ts

echo "[dev-local] Убеждаюсь, что LM Studio слушает http://localhost:1234/v1/chat/completions"

cleanup() {
  echo "[dev-local] Останавливаю edge-функции"
  kill ${GEN_LESSON_PID:-0} ${CHECK_ANSWER_PID:-0} 2>/dev/null || true
}
trap cleanup EXIT

echo "[dev-local] Запускаю supabase functions serve generate-lesson"
supabase functions serve generate-lesson --env-file "$SUPABASE_ENV_FILE" --no-verify-jwt &
GEN_LESSON_PID=$!

sleep 2

echo "[dev-local] Запускаю supabase functions serve check-answer"
supabase functions serve check-answer --env-file "$SUPABASE_ENV_FILE" --no-verify-jwt &
CHECK_ANSWER_PID=$!

sleep 2

echo "[dev-local] Запускаю npm run dev"
npm run dev
