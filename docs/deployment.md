# Deployment

This covers building and deploying the frontend to Firebase Hosting, and where the negotiation transport cutover fits in. Firebase project setup (Auth/Storage) is covered separately in [`docs/firebase-setup.md`](firebase-setup.md); Agentverse/ASI:One setup in [`docs/agentverse-setup.md`](agentverse-setup.md).

## Local development

Two processes, run side by side:

```bash
# Terminal 1 — negotiation backend (local bridge, no Agentverse account needed)
cd agents
python -m venv .venv && .venv/Scripts/activate  # or source .venv/bin/activate
pip install -r requirements.txt
uvicorn local_bridge:app --reload --port 8000

# Terminal 2 — frontend
cd frontend
npm install
npm run dev
```

Visit the printed Vite URL (default `http://localhost:5173`). The chat UI talks to the bridge at `http://localhost:8000` by default (`VITE_LOCAL_BRIDGE_URL` to override).

## Building and deploying the frontend

```bash
cd frontend
npm run build        # tsc -b && vite build → frontend/dist
cd ..
firebase deploy --only hosting
```

`firebase.json` already points Hosting at `frontend/dist` with a rewrite-all-to-`index.html` rule for client-side routing. This requires the Firebase project setup in [`docs/firebase-setup.md`](firebase-setup.md) to be done first (project created, Storage bucket provisioned if you want listing images to load).

To deploy Storage rules alongside (only needed after a rules change):

```bash
firebase deploy --only hosting,storage
```

## Environment variables

All frontend env vars are optional and fall back to sensible local defaults; set them via `frontend/.env` (gitignored):

| Variable | Default | Purpose |
|---|---|---|
| `VITE_LOCAL_BRIDGE_URL` | `http://localhost:8000` | Where `LocalBridgeTransport` sends negotiation requests |
| `VITE_AGENTVERSE_ENDPOINT` | *(none)* | Agentverse submit endpoint, once deployed — see agentverse-setup.md |
| `VITE_AGENTVERSE_AGENT_ADDRESSES` | `{}` | JSON map of `shopId` → Agentverse agent address |

## Cutting over from the local bridge to Agentverse

Right now `frontend/src/components/NegotiationChat.tsx` always uses `LocalBridgeTransport` — that's what makes the deployed demo work without requiring end users' browsers to reach a live Agentverse deployment before one exists. Once agents are live (per `docs/agentverse-setup.md`), swap that one construction for `AgentverseTransport` and redeploy. Both implement the identical `NegotiationTransport` interface (`frontend/src/lib/negotiation/transport.ts`), so no other frontend code changes.

Note that in production there is no server-side proxy for either transport — Firebase Hosting is static (Spark plan, no Cloud Functions) — so the browser calls the negotiation backend directly. For a deployed local-bridge demo, that means the bridge process needs to be reachable from wherever the Hosting URL is visited (e.g. deployed alongside on a small host with CORS opened to the Hosting origin), not just `localhost`.

## Verifying a deployment

1. `firebase deploy --only hosting` completes and prints a hosting URL.
2. Visit the URL: landing page loads, `/shops` shows all four shops, a shop detail page shows its listing(s).
3. Open a negotiation chat, make an offer, and confirm you get a reply (this requires whichever negotiation backend is configured — local bridge or Agentverse — to actually be reachable from the deployed frontend, not just from your machine).
4. Confirm at least one persona can be negotiated to a confirmed deal, and at least one can be walked away from with a sustained lowball offer (Definition of Done).
