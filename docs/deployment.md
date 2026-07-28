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

Note that in production there is no server-side proxy for either transport — Firebase Hosting is static (Spark plan, no Cloud Functions) — so the browser calls the negotiation backend directly.

**Important limitation, verified while deploying this project:** the deployed Hosting URL is served over HTTPS, and Chrome (and other modern browsers) block an HTTPS page from calling a plain `http://localhost` endpoint at all — the request never even leaves the browser, regardless of CORS configuration. That means **the public `https://haggle-souq.web.app` URL cannot negotiate against a bridge running on your own machine**, even with `agents/local_bridge.py` running locally. This isn't a CORS misconfiguration to fix; it's a browser security policy (mixed content / Private Network Access).

What actually works today, and what doesn't:

| Scenario | Browsing (landing/shops) | Negotiating |
|---|---|---|
| Local dev (`npm run dev` + local bridge, both on your machine) | ✅ | ✅ |
| Public Hosting URL, visited from your own machine, with the local bridge running | ✅ | ❌ (blocked by the browser, not by the app) |
| Public Hosting URL, once Agentverse is deployed and `AgentverseTransport` is wired in (both over HTTPS) | ✅ | ✅ |

So the local-bridge transport is genuinely a **local development tool**, not a way to make the public deployment negotiable — reaching the full Definition of Done on the public URL requires either completing Agentverse setup (`docs/agentverse-setup.md`) and cutting over per the section above, or deploying the Python bridge itself somewhere reachable over HTTPS (a small VM/container host of your choice — out of this repo's scope, since it requires an account this project doesn't have).

## Verifying a deployment

1. `firebase deploy --only hosting` completes and prints a hosting URL.
2. Visit the URL: landing page loads, `/shops` shows all four shops, a shop detail page shows its listing(s) — this works today, no further setup needed.
3. For the negotiation flow specifically: verify it locally (`npm run dev` + local bridge, both on your machine, per "Local development" above) until Agentverse is live — the public URL alone won't negotiate until the cutover above is done, for the HTTPS/localhost reason explained there.
4. Confirm at least one persona can be negotiated to a confirmed deal, and at least one can be walked away from with a sustained lowball offer (Definition of Done) — using local dev today, or the public URL once Agentverse is wired in.
