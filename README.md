# Haggle Souq

![Haggle Souq landing page](docs/screenshots/hero.jpg)

**[Live site](https://haggle-souq.web.app)** · **[Demo video](https://youtu.be/FrBI1m7zFxg)**

A small online marketplace where every seller is represented by an autonomous negotiation agent instead of a fixed price tag.

Open a chat with a shop, make an offer in plain language ("I'll give you 220 for the laptop"), and the shop's agent decides in real time whether to counter, hold firm, or accept — based on a floor price and negotiation personality configured for that shop.

## Why

E-commerce today is fixed-price and impersonal. Real markets run on negotiation, and no platform lets you actually haggle with a shop online. Haggle Souq is a demo marketplace that brings that back: a handful of shops, each with its own bargaining personality, backed by a live negotiating agent.

## How it works

1. **Browse** a small set of demo shops, each with its own listings and personality — stubborn, generous, or one that softens as closing time approaches.
2. **Open a chat** with a shop from one of its listings.
3. **Negotiate** in natural language. Every offer is evaluated against that shop's floor price and concession strategy.
4. **Land a deal or walk away** — the agent will counter within its strategy, or hold its floor and turn you down.

Each shop is backed by an independent [Fetch.ai uAgent](https://fetch.ai/) that owns the actual negotiation logic (floor price, counter-offer strategy, accept/reject rules), hosted on Agentverse and reachable through ASI:One's Agent Chat Protocol for the natural-language layer.

## Screenshots

| Landing | Negotiating |
|---|---|
| ![Landing page](docs/screenshots/landing.jpg) | ![Negotiating with a shop](docs/screenshots/negotiation.jpg) |

## Tech stack

- **Frontend:** React + TypeScript (Vite), Tailwind CSS with a custom design system
- **Negotiation agents:** Python, [`uagents`](https://github.com/fetchai/uAgents), deployed on [Agentverse](https://agentverse.ai/)
- **Natural-language layer:** [ASI:One](https://asi1.ai/) + Agent Chat Protocol
- **Auth / Storage / Hosting:** Firebase (Anonymous Auth, Cloud Storage, Firebase Hosting)

## Project structure

```
agents/       Python negotiation engine + uAgents shop agents
frontend/     React app (landing page, shop browsing, negotiation chat)
specs/        Spec-driven design docs for each major piece of functionality
docs/         Setup and architecture guides
```

## Getting started

```bash
# Negotiation backend (local, no Agentverse account needed)
cd agents
python -m venv .venv && .venv/Scripts/activate  # or source .venv/bin/activate
pip install -r requirements.txt
uvicorn local_bridge:app --reload --port 8000

# Frontend, in a second terminal
cd frontend
npm install
npm run dev
```

Visit the printed Vite URL, browse to a shop, and make an offer — this runs entirely locally against the real negotiation engine, no Firebase or Fetch.ai account required.

See [`docs/architecture.md`](docs/architecture.md) for a system overview, [`docs/firebase-setup.md`](docs/firebase-setup.md) for Firebase configuration, [`docs/agentverse-setup.md`](docs/agentverse-setup.md) for deploying the negotiation agents to Agentverse/ASI:One, and [`docs/deployment.md`](docs/deployment.md) for shipping the app.

## Scope

This is an MVP demo: 3–4 mock shops with distinct listings and personalities, and a working chat-based negotiation flow. Real payments, real seller onboarding, and persistent order history are out of scope.

## License

See [`LICENSE`](LICENSE).
