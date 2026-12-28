#!/usr/bin/env bash
# Builds the website, then prepares the database (production deploys only).
set -euo pipefail
cd "$(dirname "$0")/.."

(cd frontend && VITE_API_URL=/api npm run build)

# The demo photos are served as plain static files.
mkdir -p frontend/dist/media
cp -R backend/media/. frontend/dist/media/

VENV="$(mktemp -d)/venv"
if command -v uv >/dev/null 2>&1; then
  uv venv -q "$VENV"
  uv pip install -q --python "$VENV/bin/python" -r requirements.txt
else
  python3 -m venv "$VENV"
  "$VENV/bin/pip" install -q -r requirements.txt
fi

export DJANGO_SETTINGS_MODULE=config.settings_vercel
cd backend
"$VENV/bin/python" manage.py collectstatic --noinput

if [ "${VERCEL_ENV:-}" = "production" ]; then
  # Migrations need a direct connection, not the pooled one.
  export DATABASE_URL="${DATABASE_URL_UNPOOLED:-$DATABASE_URL}"
  "$VENV/bin/python" manage.py migrate --noinput
  # Demo data goes in once; later deploys leave the database alone.
  if "$VENV/bin/python" manage.py shell -c "import sys; from accounts.models import User; sys.exit(0 if User.objects.exists() else 3)"; then
    echo "Database already has data, skipping seed."
  else
    "$VENV/bin/python" manage.py seed
  fi
fi
