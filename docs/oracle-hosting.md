# Hosting the shop agents on Oracle Cloud

This picks up after you already have an Oracle Cloud account — it covers everything from "I have a compute instance" to "all 4 shop agents are running continuously and reachable via Agentverse." Automated by `scripts/deploy-oracle/`.

## Why this is needed at all

Agentverse's **mailbox** connection (already used by `agents/agentverse_runner.py`) relays messages to your agent process — it doesn't run your code for you. Something still has to keep that Python process alive 24/7. A free-tier VM is the simplest way to do that without paying anything.

## 0. Prerequisites (you've likely already done this)

- An Oracle Cloud account (Always Free tier).
- One Always Free compute instance, running Ubuntu, that you can reach over SSH. If you haven't created it yet: **Compute → Instances → Create Instance**, choose the **Ampere A1 (Arm)** shape (the Always Free one — 1 OCPU / 6 GB is plenty for 4 lightweight agents, no need to use your full 2 OCPU / 12 GB allowance), pick an Ubuntu image, generate or upload an SSH key pair, leave networking on the defaults, and create it. Note the instance's public IP.
- Your ASI:One API key (`docs/agentverse-setup.md` step 1) and confirmation that at least one agent has connected to Agentverse before (step 4 of that doc) — this guide assumes the code itself already works, it's only about keeping it running somewhere.

**No firewall/security list changes needed.** Mailbox mode is outbound-only (the agent calls out to Agentverse; nothing calls into your VM), and outbound HTTPS is open by default on a new OCI instance. You do not need to open any ingress ports for this.

## 1. Connect to the instance

```bash
ssh -i /path/to/your-private-key.pem ubuntu@<instance-public-ip>
```

(`ubuntu` is the default login user on Oracle's Ubuntu images; use whatever user your image's docs specify if different.)

## 2. Clone the repo

```bash
git clone https://github.com/SaifKhalifa/haggle-souq.git
cd haggle-souq/agents
```

## 3. Configure the one secret all 4 agents share

```bash
cp .env.example .env
nano .env   # set ASI1_API_KEY=your-real-key
```

## 4. Run the setup script

```bash
../scripts/deploy-oracle/setup.sh
```

This installs `python3-venv`/`git`, creates a virtualenv, installs `agents/requirements.txt`, installs a systemd **template** unit (`haggle-souq-agent@.service`) covering all 4 shops, and starts them:

```
haggle-souq-agent@the-stubborn-merchant.service
haggle-souq-agent@the-generous-trader.service
haggle-souq-agent@the-closing-time-softy.service
haggle-souq-agent@the-fair-broker.service
```

Each is `systemctl restart`-safe independently — one shop misbehaving doesn't affect the other three, and `Restart=on-failure` in the unit means a crashed agent comes back on its own.

## 5. Verify

```bash
systemctl status 'haggle-souq-agent@*'          # all 4 at a glance — look for "active (running)"
journalctl -u haggle-souq-agent@the-fair-broker -f   # tail one agent's logs; Ctrl-C to stop
```

Each should log its agent address on startup (`Starting <name> (<id>) — address: agent1q...`). Confirm all 4 show as **connected** (not just started) on your Agentverse dashboard, then message one directly there to smoke-test — same check as `docs/agentverse-setup.md` step 4, just against the always-on version now.

## 6. Point the frontend at these (if not already done)

Same as `docs/agentverse-setup.md` steps 5–6 — note each agent's address from the logs above, set `VITE_AGENTVERSE_ENDPOINT`/`VITE_AGENTVERSE_AGENT_ADDRESSES` in `frontend/.env`, and cut `NegotiationChat.tsx` over from `LocalBridgeTransport` to `AgentverseTransport`.

## Updating after a code change

**A running process never picks up new code by itself — you must redeploy.** This is exactly what caused the "still replies in English" issue: the bilingual rendering code existed in the repo, but the already-running agent process on this VM was still executing the older code from when it was started.

```bash
cd ~/haggle-souq/agents
../scripts/deploy-oracle/redeploy.sh
```

This pulls the latest commit, updates dependencies, and restarts all 4 services. Run it any time you pull new code that touches `agents/`.

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| `systemctl status` shows the service exists but isn't `active` | Check `journalctl -u haggle-souq-agent@<shop> -e` for the actual Python traceback — usually a missing/invalid `ASI1_API_KEY` in `agents/.env` |
| Agent process is running but Agentverse dashboard never shows it as connected | Outbound network is blocked — check the instance's security list/route table hasn't been customized away from the defaults, and that the VM has internet access at all (`curl -I https://agentverse.ai` from the VM) |
| Replies are still in English after redeploying | Confirm `agents/agentverse_runner.py` in your checkout actually passes `renderer=Asi1ResponseRenderer()` (`git log -p -- agents/agentverse_runner.py` or just open the file) — if it does and you still see English, re-check `ASI1_API_KEY` is valid and `journalctl` isn't showing `Asi1ConfigurationError` |
| `setup.sh` fails at `sudo apt-get` | Your image isn't Debian/Ubuntu-based (e.g. you picked an Oracle Linux image instead) — swap the two `apt-get` lines in `scripts/deploy-oracle/setup.sh` for `sudo dnf install -y python3-venv git` and re-run |
| Instance creation shows "Out of capacity" for Ampere A1 | A known, common Always Free issue — capacity is shared/limited per region; try a different Availability Domain, or fall back to one of the Always Free AMD Micro shapes (`VM.Standard.E2.1.Micro`), which is plenty for 4 lightweight agents too |

## Cost expectations

All of this fits comfortably inside Oracle's Always Free tier (as of mid-2026: up to 2 OCPU / 12 GB total for Ampere A1 instances — reduced from the previous 4/24 allowance, but still far more than 4 small `uagents` processes need). You should not be charged anything as long as you stay within Always Free limits and don't explicitly upgrade the account.
