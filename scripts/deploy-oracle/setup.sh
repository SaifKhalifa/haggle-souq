#!/usr/bin/env bash
# One-time setup: installs dependencies and registers all 4 shop agents as
# systemd services on an Oracle Cloud (or any systemd-based Ubuntu/Debian)
# instance. See docs/oracle-hosting.md for the full walkthrough this automates.
#
# Run from the agents/ directory of a haggle-souq checkout on the host that
# will run the agents:
#   cd ~/haggle-souq/agents && ../scripts/deploy-oracle/setup.sh
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
AGENTS_DIR="$(pwd)"
SHOPS="the-stubborn-merchant the-generous-trader the-closing-time-softy the-fair-broker"

if [ ! -f "agentverse_runner.py" ]; then
  echo "Run this from the agents/ directory of your haggle-souq checkout (found no agentverse_runner.py here)." >&2
  exit 1
fi

if [ ! -f ".env" ]; then
  echo "agents/.env is missing. Copy .env.example to .env and set ASI1_API_KEY first, then re-run this script." >&2
  exit 1
fi

echo "==> Installing system packages (python3-venv, git)..."
sudo apt-get update -y
sudo apt-get install -y python3-venv git

echo "==> Creating virtualenv and installing Python dependencies..."
python3 -m venv .venv
.venv/bin/pip install --upgrade pip
.venv/bin/pip install -r requirements.txt

echo "==> Installing the systemd service template..."
RUN_USER="$(whoami)"
sed -e "s|__RUN_USER__|$RUN_USER|g" -e "s|__AGENTS_DIR__|$AGENTS_DIR|g" \
  "$SCRIPT_DIR/haggle-souq-agent@.service.template" \
  | sudo tee /etc/systemd/system/haggle-souq-agent@.service > /dev/null

sudo systemctl daemon-reload

echo "==> Enabling and starting all 4 shop agents..."
for shop in $SHOPS; do
  sudo systemctl enable --now "haggle-souq-agent@${shop}.service"
done

echo
echo "Done. Useful commands:"
echo "  systemctl status 'haggle-souq-agent@*'          # all 4 at a glance"
echo "  journalctl -u haggle-souq-agent@the-fair-broker -f   # tail one agent's logs"
echo "  ../scripts/deploy-oracle/redeploy.sh              # pull latest code + restart"
