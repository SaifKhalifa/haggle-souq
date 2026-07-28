export type NegotiationOutcome = "COUNTERED" | "ACCEPTED" | "REJECTED" | "WALKED_AWAY";

export interface AgentResponse {
  outcome: NegotiationOutcome;
  agentMessage: string;
  currentAsk?: number;
  round: number;
}

export interface StartSessionResult {
  sessionId: string;
  openingAsk: number;
  greeting: string;
}

/**
 * Transport-agnostic negotiation client (Spec 003). Two implementations exist:
 * LocalBridgeTransport (feature/negotiation-chat-ui) talks to a local dev bridge
 * that runs negotiation_core directly; AgentverseTransport (feature/agentverse-adapter)
 * talks to deployed Agentverse/ASI:One agents. The chat UI only ever depends on
 * this interface, never on which implementation is active.
 */
export interface NegotiationTransport {
  startSession(shopId: string, listingId: string): Promise<StartSessionResult>;
  sendOffer(sessionId: string, message: string): Promise<AgentResponse>;
}
