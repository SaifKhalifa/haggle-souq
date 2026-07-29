#!/usr/bin/env bash
# Pulls the latest code and restarts all 4 shop agent services so they pick it
# up — a running Python process never hot-reloads code changes on its own,
# this is the "did you restart it?" step. Run from the agents/ directory:
#   cd ~/haggle-souq/agents && ../scripts/deploy-oracle/redeploy.sh
set -euo pipefail

SHOPS="the-stubborn-merchant the-generous-trader the-closing-time-softy the-fair-broker"

if [ ! -f "agentverse_runner.py" ]; then
  echo "Run this from the agents/ directory of your haggle-souq checkout (found no agentverse_runner.py here)." >&2
  exit 1
fi

REPO_ROOT="$(git rev-parse --show-toplevel)"
echo "==> Pulling latest code in $REPO_ROOT..."
git -C "$REPO_ROOT" pull

echo "==> Updating Python dependencies..."
.venv/bin/pip install -r requirements.txt

echo "==> Restarting all 4 shop agents..."
for shop in $SHOPS; do
  sudo systemctl restart "haggle-souq-agent@${shop}.service"
done

echo "Done. Restarted all 4 shop agents with the latest code."
echo "Check status with: systemctl status 'haggle-souq-agent@*'"
