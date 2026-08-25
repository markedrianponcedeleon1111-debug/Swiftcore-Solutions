#!/usr/bin/env bash
# Creates a timestamped, compressed backup of the Swiftcore database.
#
# Usage:
#   ./scripts/backup-db.sh
#
# Requires DATABASE_URL to be set (reads it from backend/.env if present).
# Requires the `pg_dump` command-line tool (comes with PostgreSQL).

set -euo pipefail
cd "$(dirname "$0")/.."

if [ -f .env ]; then
  export $(grep -v '^#' .env | grep DATABASE_URL | xargs)
fi

if [ -z "${DATABASE_URL:-}" ]; then
  echo "DATABASE_URL is not set. Add it to backend/.env or export it first." >&2
  exit 1
fi

mkdir -p backups
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
OUTFILE="backups/swiftcore_${TIMESTAMP}.dump"

echo "Backing up database to ${OUTFILE}..."
pg_dump "$DATABASE_URL" --format=custom --file="$OUTFILE"
echo "Done. To restore: pg_restore --clean --if-exists -d \$DATABASE_URL ${OUTFILE}"
