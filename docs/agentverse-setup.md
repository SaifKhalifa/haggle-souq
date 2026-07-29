# Agentverse & ASI:One Setup

The negotiation agents are fully built and tested (`agents/negotiation_core`, `agents/shop_agent.py`, four personas), but going live on Fetch.ai's Agentverse and wiring real natural-language understanding through ASI:One requires accounts that don't exist yet. This is a step-by-step manual guide to get from "no accounts" to "four shop agents live on Agentverse, reachable via ASI:One" — no code changes should be needed beyond what's already in this repo.

## What's already built vs. what this guide does

| Already built (code) | This guide (manual) |
|---|---|
| `agents/asi1_offer_extractor.py` — reads the buyer's numeric offer via ASI:One, needs `ASI1_API_KEY` | Create an ASI:One account and get that key |
| `agents/asi1_response_renderer.py` — writes the shop's reply via ASI:One: natural, in-character, and in whichever language the buyer wrote in (Arabic, English, or a mix) — replaces the canned `flavor_templates` string-formatting entirely for this path | Same `ASI1_API_KEY` covers this too |
| `agents/chat_protocol_adapter.py` — speaks Agent Chat Protocol | Register each agent on Agentverse so it's reachable at all |
| `agents/agentverse_runner.py` — runs one shop agent wired for all of the above | Actually run the four processes (see below) |
| `frontend/src/lib/negotiation/agentverseTransport.ts` — calls a live agent from the browser | Get real agent addresses/endpoint and configure the frontend's env vars |

Everything in the left column has been verified against mocks (`agents/tests/test_asi1_offer_extractor.py`, `agents/tests/test_asi1_response_renderer.py`, `agents/tests/test_chat_protocol_adapter.py`) but never against the real services, since no account existed while building it. Treat your first run as the actual smoke test.

**Note on `agents/local_bridge.py` (local dev)**: it uses the deterministic `TemplateResponseRenderer` (canned `flavor_templates`, English only) *by default* — natural, bilingual replies aren't automatic here, so this repo's test suite and local development stay network-free without needing any account. To actually try the bilingual, natural-sounding replies locally — no Agentverse account needed for this part, only ASI:One — set two env vars before starting the bridge:

```bash
export ASI1_API_KEY=your-asi-one-key
export RESPONSE_RENDERER=asi1   # optional: OFFER_EXTRACTOR=asi1 too, if you want Arabic offers
                                 # like "اعطيك ٢٠٠" to parse correctly (the default regex
                                 # extractor only recognizes Western digits: 200, $200, etc.)
uvicorn local_bridge:app --reload --port 8000
```

Then talk to any shop in Arabic through the normal frontend chat — replies should now come back in Arabic (or whatever language you wrote in), in that shop's voice. Without `RESPONSE_RENDERER=asi1` set, every reply stays in English regardless of what language you write in — that's expected, not a bug, since the default renderer never calls an LLM at all.

## 1. Create an ASI:One account and API key

1. Sign up at [asi1.ai](https://asi1.ai).
2. Generate an API key from your account/developer settings.
3. Export it wherever you'll run the agents:
   ```bash
   export ASI1_API_KEY=your-key-here
   ```

## 2. Create an Agentverse account

1. Sign up at [agentverse.ai](https://agentverse.ai) (a Fetch.ai account).
2. You don't need to pre-register agent addresses — `agents/agentverse_runner.py` uses a **mailbox** connection, which registers the agent with Agentverse the first time it runs (no public endpoint/hosting required to get started).

## 3. Run each shop agent

One process per shop, each with its own `SHOP_ID` (matching a file in `agents/personas/`):

```bash
cd agents
python -m venv .venv && .venv/Scripts/activate  # or source .venv/bin/activate on macOS/Linux
pip install -r requirements.txt

ASI1_API_KEY=your-key SHOP_ID=the-stubborn-merchant python agentverse_runner.py
ASI1_API_KEY=your-key SHOP_ID=the-generous-trader python agentverse_runner.py
ASI1_API_KEY=your-key SHOP_ID=the-closing-time-softy python agentverse_runner.py
ASI1_API_KEY=your-key SHOP_ID=the-fair-broker python agentverse_runner.py
```

Each prints its agent address on startup (`Starting <name> (<id>) — address: agent1q...`). Note all four addresses — the frontend needs them (step 5). Check the Agentverse dashboard to confirm each agent shows up as connected via mailbox.

For anything beyond local testing, these four processes need to actually stay running (a small VM, a container, etc.) — that's infrastructure choice, not something this repo prescribes.

## 4. Smoke-test one agent before wiring the frontend

Agentverse's dashboard lets you message a connected agent directly. Send a plain-text offer (e.g. "I'll give you 700 for it" to `the-stubborn-merchant`, whose floor is 650) and confirm you get back an in-character reply. This exercises the full path this guide built toward: ASI:One extracts the number → `negotiation_core.decide()` evaluates it → ASI:One phrases the reply (in the same language you wrote in — try the same message in Arabic) → `chat_protocol_adapter.py` wraps it → Agentverse delivers it back.

If this doesn't work, check first: is `ASI1_API_KEY` actually set in the environment the agent process is running in (not just your shell), and does the Agentverse dashboard show the agent as connected (not just started)?

## 5. Point the frontend at the live agents

In `frontend/.env` (create it if it doesn't exist — gitignored, never commit real keys/addresses):

```bash
VITE_AGENTVERSE_ENDPOINT=<the Agentverse HTTP submit endpoint your account uses>
VITE_AGENTVERSE_AGENT_ADDRESSES={"the-stubborn-merchant":"agent1q...","the-generous-trader":"agent1q...","the-closing-time-softy":"agent1q...","the-fair-broker":"agent1q..."}
```

`AgentverseTransport` (`frontend/src/lib/negotiation/agentverseTransport.ts`) reads both. It implements the same `NegotiationTransport` interface as the local bridge — the wire format was built to mirror `chat_protocol_adapter.py`'s envelope, but exercise it for real here, since it's the one piece of this repo that couldn't be tested without a live deployment.

## 6. Cut the frontend over from the local bridge

Today, `frontend/src/components/NegotiationChat.tsx` always constructs a `LocalBridgeTransport`. Once step 5 is verified working, change that one construction to `new AgentverseTransport()` (or add a small `VITE_NEGOTIATION_MODE` switch between the two, per spec 003, if you want to keep both available) and redeploy per [`docs/deployment.md`](deployment.md).

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| Agent process starts but never shows "connected" on Agentverse | Mailbox registration needs outbound network access; check firewall/proxy |
| ASI:One extractor errors immediately | `ASI1_API_KEY` not set in that process's environment — `Asi1ConfigurationError` message says exactly this |
| Agent replies with the "what price did you have in mind" clarify message to normal offers | ASI:One returned something the parser didn't recognize as a number or `null` — check the raw response, `Asi1OfferExtractor._parse_response` has a regex fallback but not a fully open-ended one |
| Frontend shows "the shop is unavailable right now" | `VITE_AGENTVERSE_ENDPOINT`/`VITE_AGENTVERSE_AGENT_ADDRESSES` misconfigured, or the corresponding agent process isn't running |
