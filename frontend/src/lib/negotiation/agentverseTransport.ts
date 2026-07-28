import type { AgentResponse, NegotiationTransport, StartSessionResult } from "./transport";

/**
 * Talks directly to deployed Agentverse/ASI:One shop agents from the browser —
 * there is no server-side proxy in this project (Firebase Hosting is static, no
 * Cloud Functions), so this is the only hop between the chat UI and a shop agent.
 *
 * Configuration (Vite env vars, read at build/runtime via `import.meta.env`):
 * - `VITE_AGENTVERSE_ENDPOINT`: base URL of the HTTP submit endpoint agents are
 *   reachable at (Agentverse exposes each hosted agent at its own endpoint;
 *   how exactly a browser reaches that per Spec 004 depends on the mailbox/proxy
 *   setup documented in docs/agentverse-setup.md, a separate branch's concern).
 * - `VITE_AGENTVERSE_AGENT_ADDRESSES`: a JSON object string mapping shopId to
 *   that shop's agent address, e.g.
 *   '{"the-stubborn-merchant":"agent1qw...","the-generous-trader":"agent1qx..."}'.
 *   Falls back to the empty `AGENT_ADDRESSES` map below, which can also just be
 *   edited directly once addresses exist (either approach is fine for this demo).
 *
 * The wire format below (a JSON envelope shaped like the Agent Chat Protocol's
 * ChatMessage — content blocks such as {type:"text"} / {type:"start-session"} —
 * posted to `${endpoint}/submit`) mirrors agents/chat_protocol_adapter.py's
 * Python-side envelope, but it is this project's best-effort guess at the actual
 * HTTP contract, not a verified one: no Agentverse/ASI:One account exists yet, so
 * none of this has been exercised against a live deployment. Code-complete only;
 * requires a live smoke test once a deployment exists.
 */

interface ChatEnvelopeContent {
  type: "text" | "start-session";
  text?: string;
}

interface ChatEnvelope {
  destination: string;
  session_id: string;
  content: ChatEnvelopeContent[];
}

interface AgentverseChatReply {
  outcome: AgentResponse["outcome"];
  agent_message: string;
  current_ask?: number;
  round: number;
}

function parseAgentAddresses(raw: string | undefined): Record<string, string> {
  if (!raw) {
    return {};
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      return parsed as Record<string, string>;
    }
  } catch {
    // A malformed env var should not crash the app; fall through to the empty map.
  }
  return {};
}

/** shopId -> Agentverse agent address. Populate via VITE_AGENTVERSE_AGENT_ADDRESSES,
 * or edit this map directly once real addresses exist. */
export const AGENT_ADDRESSES: Record<string, string> = parseAgentAddresses(
  import.meta.env.VITE_AGENTVERSE_AGENT_ADDRESSES as string | undefined,
);

export class AgentverseConfigError extends Error {}

function resolveEndpoint(): string {
  const endpoint = import.meta.env.VITE_AGENTVERSE_ENDPOINT as string | undefined;
  if (!endpoint) {
    throw new AgentverseConfigError(
      "VITE_AGENTVERSE_ENDPOINT is not set. Configure it once an Agentverse deployment exists.",
    );
  }
  return endpoint;
}

function resolveAgentAddress(shopId: string): string {
  const address = AGENT_ADDRESSES[shopId];
  if (!address) {
    throw new AgentverseConfigError(
      `No Agentverse agent address configured for shop "${shopId}". Populate ` +
        "VITE_AGENTVERSE_AGENT_ADDRESSES or agentverseTransport.AGENT_ADDRESSES.",
    );
  }
  return address;
}

async function postChatMessage(envelope: ChatEnvelope): Promise<AgentverseChatReply> {
  const endpoint = resolveEndpoint();
  const response = await fetch(`${endpoint}/submit`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(envelope),
  });

  if (!response.ok) {
    throw new Error(`Agentverse request failed (${response.status}): ${response.statusText}`);
  }

  return (await response.json()) as AgentverseChatReply;
}

/**
 * AgentverseTransport implements NegotiationTransport (frontend/src/lib/negotiation/transport.ts)
 * against a live Agentverse/ASI:One deployment. See the module docstring above for
 * what remains unverified.
 */
export class AgentverseTransport implements NegotiationTransport {
  private readonly sessionAddresses = new Map<string, string>();

  async startSession(shopId: string, _listingId: string): Promise<StartSessionResult> {
    const destination = resolveAgentAddress(shopId);
    const sessionId = crypto.randomUUID();

    const reply = await postChatMessage({
      destination,
      session_id: sessionId,
      content: [{ type: "start-session" }],
    });

    this.sessionAddresses.set(sessionId, destination);

    return {
      sessionId,
      openingAsk: reply.current_ask ?? 0,
      greeting: reply.agent_message,
    };
  }

  async sendOffer(sessionId: string, message: string): Promise<AgentResponse> {
    const destination = this.sessionAddresses.get(sessionId);
    if (!destination) {
      throw new Error(`Unknown negotiation session "${sessionId}" — call startSession first.`);
    }

    const reply = await postChatMessage({
      destination,
      session_id: sessionId,
      content: [{ type: "text", text: message }],
    });

    return {
      outcome: reply.outcome,
      agentMessage: reply.agent_message,
      currentAsk: reply.current_ask,
      round: reply.round,
    };
  }
}
