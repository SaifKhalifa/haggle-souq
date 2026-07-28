import type { AgentResponse, NegotiationTransport, StartSessionResult } from "./transport";

const BASE_URL = (import.meta.env.VITE_LOCAL_BRIDGE_URL as string | undefined) ?? "http://localhost:8000";

async function fetchJson<T>(url: string, action: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    throw new Error(`The shop is unavailable right now — couldn't ${action}.`);
  }
  if (!response.ok) {
    throw new Error(`The shop is unavailable right now — couldn't ${action}.`);
  }
  return (await response.json()) as T;
}

/**
 * Talks to the local dev bridge (agents/local_bridge.py), which runs the real
 * negotiation_core engine and persona data over plain HTTP (Spec 003). One
 * instance is scoped to a single (shopId, listingId) negotiation.
 */
export class LocalBridgeTransport implements NegotiationTransport {
  private shopId: string | null = null;
  private readonly buyerId?: string;

  constructor(buyerId?: string) {
    this.buyerId = buyerId;
  }

  /** Lets a resumed session (rehydrated from localStorage) skip re-calling startSession. */
  setShopId(shopId: string): void {
    this.shopId = shopId;
  }

  async startSession(shopId: string, _listingId: string): Promise<StartSessionResult> {
    this.shopId = shopId;
    return fetchJson<StartSessionResult>(`${BASE_URL}/shops/${shopId}/sessions`, "start the negotiation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ buyerId: this.buyerId }),
    });
  }

  async sendOffer(sessionId: string, message: string): Promise<AgentResponse> {
    if (!this.shopId) {
      throw new Error("The shop is unavailable right now — no active session.");
    }
    return fetchJson<AgentResponse>(
      `${BASE_URL}/shops/${this.shopId}/sessions/${sessionId}/offers`,
      "send the offer",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: message, buyerId: this.buyerId }),
      },
    );
  }
}
