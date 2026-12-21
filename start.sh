#!/usr/bin/env bash
# One-command start for macOS / Linux:  ./start.sh
# Creates .env with strong random secrets on first run, then builds and starts everything with Docker.
# Use --no-start to only create .env.
set -eu

cd "$(dirname "$0")"

random() { LC_ALL=C tr -dc 'A-Za-z0-9' < /dev/urandom | head -c "$1"; }

if [ ! -f .env ]; then
  echo "Creating .env with fresh random secrets..."
  OWNER_PASSWORD_GENERATED="$(random 16)"
  sed \
    -e "s|^DB_PASSWORD=.*|DB_PASSWORD=$(random 24)|" \
    -e "s|^DB_ROOT_PASSWORD=.*|DB_ROOT_PASSWORD=$(random 24)|" \
    -e "s|^JWT_KEY=.*|JWT_KEY=$(random 64)|" \
    -e "s|^OWNER_PASSWORD=.*|OWNER_PASSWORD=${OWNER_PASSWORD_GENERATED}|" \
    .env.example > .env
  chmod 600 .env
  echo
  echo "  Admin e-mail   : $(grep '^OWNER_EMAIL=' .env | cut -d= -f2-)"
  echo "  Admin password : ${OWNER_PASSWORD_GENERATED}"
  echo "  (also saved in .env - change it after the first login)"
  echo
fi

if [ "${1:-}" = "--no-start" ]; then
  exit 0
fi

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker is not installed. Get it from https://docs.docker.com/get-docker/ and run this script again." >&2
  exit 1
fi

docker compose up -d --build

PORT="$(grep '^WEB_PORT=' .env | cut -d= -f2-)"
echo
echo "CLARITY HR is starting at http://localhost:${PORT:-8080}"
echo "Stop it with: docker compose down      (add -v to also delete the database)"
