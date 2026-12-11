#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js 20.19+ is required: https://nodejs.org" >&2
  exit 1
fi
if ! node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||(a===22&&b>=12)||(a===20&&b>=19)?0:1)'; then
  echo "DineSync needs Node.js 20.19+ or 22.12+ (found $(node -v))." >&2
  exit 1
fi

for dir in backend frontend; do
  if [ ! -d "$dir/node_modules" ]; then
    echo "Installing $dir dependencies..."
    npm --prefix "$dir" ci --no-audit --no-fund
  fi
done

if [ ! -f backend/.env ]; then
  cp backend/.env.example backend/.env
  echo "Created backend/.env from .env.example"
fi

if [ "${1:-}" = "--reset" ]; then
  npm --prefix backend run reset
fi

set -m
npm --prefix backend run dev &
BACKEND=$!
npm --prefix frontend run dev -- --strictPort &
FRONTEND=$!

cleanup() {
  trap - INT TERM EXIT
  kill -TERM -- "-$BACKEND" "-$FRONTEND" 2>/dev/null || true
  wait 2>/dev/null || true
}
trap cleanup INT TERM EXIT

for _ in $(seq 1 60); do
  if node -e 'fetch("http://localhost:4000/api/health").then(r=>process.exit(r.ok?0:1),()=>process.exit(1))' 2>/dev/null; then
    break
  fi
  sleep 0.5
done

echo ""
echo "  DineSync is running → http://localhost:5173"
echo "  Demo login: kundansing@yopmail.com / 123456 (host) · Ctrl+C stops both servers"
echo ""

wait -n
