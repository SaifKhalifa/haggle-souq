# Haggle Souq — Frontend

React + TypeScript (Vite) + Tailwind CSS. See the [root README](../README.md) and [`specs/003-frontend-ux-flows`](../specs/003-frontend-ux-flows/spec.md) for the product context.

## Development

```bash
npm install
npm run dev
```

## Build

```bash
npm run build   # tsc -b && vite build, output in dist/
npm run lint
```

## Structure

```
src/data/            Static shop/listing data (shops.json) — the single source of
                      truth shared with agents/personas/*.json via personaId
src/lib/negotiation/  NegotiationTransport interface + implementations
src/components/       Shared UI (NavBar, ShopCard, ListingCard, ...)
src/pages/             Landing, Browse, ShopDetail
```
