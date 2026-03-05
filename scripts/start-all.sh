#!/usr/bin/env bash
# Swadesi — Start All Services
# Run from the swadesi/ directory: bash scripts/start-all.sh

set -e
cd "$(dirname "$0")/.."

echo "Starting Swadesi platform..."

# ─── Environment ──────────────────────────────────────────────────────────────
export DATABASE_URL_CONTENT="postgresql://deployer@127.0.0.1:5432/content_db"
export DATABASE_URL_DATA="postgresql://deployer@127.0.0.1:5432/data_db"
export DATABASE_URL_IDENTITY="postgresql://deployer@127.0.0.1:5432/identity_db"
export REDIS_URL="redis://127.0.0.1:6379"
export NODE_ENV="development"
export PORT="4000"
export PORT_CONTENT="4001"
export PORT_DATA="4002"
export PORT_IDENTITY="4003"
export SERVICE_CONTENT_URL="http://localhost:4001"
export SERVICE_DATA_URL="http://localhost:4002"
export SERVICE_IDENTITY_URL="http://localhost:4003"
export INTERNAL_SECRET="dev-secret-change-in-prod"
export INDICTRANS2_API_URL="${INDICTRANS2_API_URL:-http://localhost:5000}"
export WHISPER_API_URL="${WHISPER_API_URL:-http://localhost:9000}"
export INDICTTS_API_URL="${INDICTTS_API_URL:-http://localhost:5001}"

# ─── PostgreSQL ───────────────────────────────────────────────────────────────
PG_BIN=/tmp/node_modules/@embedded-postgres/linux-x64/native/bin
PG_DATA="$(pwd)/infrastructure/pgdata"

if [ ! -f "$PG_DATA/PG_VERSION" ]; then
  echo "[pg] Initializing PostgreSQL cluster..."
  $PG_BIN/initdb -D "$PG_DATA" -U deployer --no-locale --encoding=UTF8
fi

if ! pg_isready -h 127.0.0.1 -p 5432 -U deployer -q 2>/dev/null; then
  echo "[pg] Starting PostgreSQL..."
  $PG_BIN/pg_ctl -D "$PG_DATA" -o "-p 5432" -l "$PG_DATA/pg.log" start
  sleep 2
  # Create databases if they don't exist
  psql -h 127.0.0.1 -p 5432 -U deployer -d postgres -tc "SELECT 1 FROM pg_database WHERE datname='content_db'" | grep -q 1 || psql -h 127.0.0.1 -p 5432 -U deployer -d postgres -c "CREATE DATABASE content_db"
  psql -h 127.0.0.1 -p 5432 -U deployer -d postgres -tc "SELECT 1 FROM pg_database WHERE datname='data_db'" | grep -q 1 || psql -h 127.0.0.1 -p 5432 -U deployer -d postgres -c "CREATE DATABASE data_db"
  psql -h 127.0.0.1 -p 5432 -U deployer -d postgres -tc "SELECT 1 FROM pg_database WHERE datname='identity_db'" | grep -q 1 || psql -h 127.0.0.1 -p 5432 -U deployer -d postgres -c "CREATE DATABASE identity_db"
  # Push schemas
  pnpm --filter=@swadesi/db-content exec prisma db push --schema=schema.prisma --skip-generate
  pnpm --filter=@swadesi/db-data exec prisma db push --schema=schema.prisma --skip-generate
  pnpm --filter=@swadesi/db-identity exec prisma db push --schema=schema.prisma --skip-generate
  echo "[pg] PostgreSQL ready with all schemas"
fi

# ─── Redis ────────────────────────────────────────────────────────────────────
if redis-cli -h 127.0.0.1 ping > /dev/null 2>&1; then
  echo "[redis] Redis is running ✓"
else
  echo "[redis] ERROR: Redis is not running. Start Redis first."
  exit 1
fi

# ─── Kill existing services ───────────────────────────────────────────────────
for port in 4000 4001 4002 4003 5173; do
  pid=$(lsof -ti:$port 2>/dev/null || true)
  if [ -n "$pid" ]; then
    echo "[cleanup] Killing process on port $port (pid $pid)"
    kill "$pid" 2>/dev/null || true
  fi
done
sleep 1

# ─── Start services ───────────────────────────────────────────────────────────
echo "[service-data] Starting on port 4002..."
pnpm --filter=@swadesi/service-data exec tsx src/index.ts > /tmp/service-data.log 2>&1 &

echo "[service-content] Starting on port 4001..."
pnpm --filter=@swadesi/service-content exec tsx src/index.ts > /tmp/service-content.log 2>&1 &

echo "[service-identity] Starting on port 4003..."
pnpm --filter=@swadesi/service-identity exec tsx src/index.ts > /tmp/service-identity.log 2>&1 &

echo "[api-gateway] Starting on port 4000..."
pnpm --filter=@swadesi/api-gateway exec tsx src/index.ts > /tmp/api-gateway.log 2>&1 &

# Wait for services
echo "Waiting for services to start..."
sleep 4

# ─── Health check ─────────────────────────────────────────────────────────────
FAILED=0
for port in 4001 4002 4003 4000; do
  if curl -sf "http://localhost:$port/health" > /dev/null 2>&1; then
    echo "  ✓ Port $port healthy"
  else
    echo "  ✗ Port $port not responding"
    FAILED=1
  fi
done

if [ $FAILED -eq 1 ]; then
  echo "Some services failed to start. Check logs in /tmp/service-*.log"
  exit 1
fi

echo ""
echo "Swadesi is running!"
echo "  API Gateway:      http://localhost:4000"
echo "  Content Service:  http://localhost:4001"
echo "  Data Service:     http://localhost:4002"
echo "  Identity Service: http://localhost:4003"
echo ""
echo "To start the web frontend:"
echo "  pnpm --filter=@swadesi/web dev"
echo ""
echo "Logs: tail -f /tmp/service-data.log"
