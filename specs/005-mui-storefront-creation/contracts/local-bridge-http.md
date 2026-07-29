# Contract: local dev negotiation bridge (`agents/local_bridge.py`) additions

Existing routes (unchanged, still serve the 4 static shops exactly as today):

```
POST /shops/{shop_id}/sessions
POST /shops/{shop_id}/sessions/{session_id}/offers
```

## New behavior for dynamic (Firestore-backed) shops

Both routes above gain a fallback: when `shop_id` is not found in the statically-built `shop_agents` dict, the bridge:

1. Fetches the shop document from Firestore (`{personaId, listings[0].listPrice, name}` — MVP scope negotiates the store's first/primary listing).
2. Loads the matching template `PersonaConfig` from `agents/personas/{personaId}.json` (same loader as today, `bureau_runner.load_personas()`).
3. Calls the new `derive_persona_for_listing(...)` helper (research.md §5) to build a listing-specific `PersonaConfig`.
4. Builds a `ShopAgent` from the derived config and caches it in `shop_agents[shop_id]` for the lifetime of the process, exactly like the static ones.
5. Proceeds identically to the existing static-shop code path from here on — response shape (`StartSessionResponse`, `AgentResponsePayload`) is unchanged.

If the shop ID is not found in Firestore either, the existing `404 Unknown shop: {shop_id}` behavior is preserved.

## No frontend transport contract change

`NegotiationTransport`, `LocalBridgeTransport`, and `NegotiationChat.tsx` are unaffected — they already just pass `shop.id` (whatever its origin) to these same two routes. This is the reason MVP scope negotiates only a store's first listing: the existing transport contract only ever sends `shopId` on the URL path, not `listingId` (see `frontend/src/lib/negotiation/localBridgeTransport.ts:36`, which already discards `_listingId`). Extending this to a specific listing within a multi-listing store is out of scope for this feature and would require a transport contract change, noted here as a known limitation rather than silently worked around.
