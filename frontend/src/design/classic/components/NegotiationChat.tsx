import { useEffect, useRef, useState } from "react";
import type { Listing, Shop } from "../../../data/types";
import { ACCENT_CLASSES } from "../../../lib/accent";
import { getBuyerId } from "../../../lib/buyerId";
import { LocalBridgeTransport } from "../../../lib/negotiation/localBridgeTransport";
import type { NegotiationOutcome } from "../../../lib/negotiation/transport";

interface ChatMessage {
  id: string;
  sender: "buyer" | "agent";
  text: string;
}

type ChatStatus = "negotiating" | "accepted" | "walked_away";

interface StoredChatState {
  sessionId: string;
  round: number;
  currentAsk: number | null;
  status: ChatStatus;
  messages: ChatMessage[];
}

interface NegotiationChatProps {
  shop: Shop;
  listing: Listing;
  onClose: () => void;
}

function storageKey(shopId: string, listingId: string): string {
  return `haggle-souq:negotiation:${shopId}:${listingId}`;
}

function loadStoredState(shopId: string, listingId: string): StoredChatState | null {
  try {
    const raw = window.localStorage.getItem(storageKey(shopId, listingId));
    return raw ? (JSON.parse(raw) as StoredChatState) : null;
  } catch {
    return null;
  }
}

function saveStoredState(shopId: string, listingId: string, state: StoredChatState): void {
  try {
    window.localStorage.setItem(storageKey(shopId, listingId), JSON.stringify(state));
  } catch {
    // localStorage can fail (private browsing, quota) — resume just won't work, which is fine.
  }
}

function nextId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random()}`;
}

export function NegotiationChat({ shop, listing, onClose }: NegotiationChatProps) {
  const accent = ACCENT_CLASSES[shop.accent];
  const transportRef = useRef(new LocalBridgeTransport());

  const [initializing, setInitializing] = useState(true);
  const [startupError, setStartupError] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  const [currentAsk, setCurrentAsk] = useState<number | null>(null);
  const [status, setStatus] = useState<ChatStatus>("negotiating");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState(false);
  const threadEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      const buyerId = await getBuyerId();
      if (cancelled) return;
      transportRef.current = new LocalBridgeTransport(buyerId);

      const saved = loadStoredState(shop.id, listing.id);
      if (saved) {
        transportRef.current.setShopId(shop.id);
        setSessionId(saved.sessionId);
        setRound(saved.round);
        setCurrentAsk(saved.currentAsk);
        setStatus(saved.status);
        setMessages(saved.messages);
        setInitializing(false);
        return;
      }

      try {
        const started = await transportRef.current.startSession(shop.id, listing.id);
        if (cancelled) return;
        const greetingMessage: ChatMessage = {
          id: nextId(),
          sender: "agent",
          text: started.greeting,
        };
        setSessionId(started.sessionId);
        setRound(0);
        setCurrentAsk(started.openingAsk);
        setStatus("negotiating");
        setMessages([greetingMessage]);
        saveStoredState(shop.id, listing.id, {
          sessionId: started.sessionId,
          round: 0,
          currentAsk: started.openingAsk,
          status: "negotiating",
          messages: [greetingMessage],
        });
      } catch {
        if (!cancelled) setStartupError(true);
      } finally {
        if (!cancelled) setInitializing(false);
      }
    }

    init();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shop.id, listing.id]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function persist(next: Partial<StoredChatState> & { messages: ChatMessage[] }) {
    if (!sessionId) return;
    saveStoredState(shop.id, listing.id, {
      sessionId,
      round: next.round ?? round,
      currentAsk: next.currentAsk ?? currentAsk,
      status: next.status ?? status,
      messages: next.messages,
    });
  }

  function outcomeToStatus(outcome: NegotiationOutcome): ChatStatus {
    if (outcome === "ACCEPTED") return "accepted";
    if (outcome === "WALKED_AWAY") return "walked_away";
    return "negotiating";
  }

  async function handleSend(event: React.FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !sessionId || sending || status !== "negotiating") return;

    const buyerMessage: ChatMessage = { id: nextId(), sender: "buyer", text };
    const withBuyerMessage = [...messages, buyerMessage];
    setMessages(withBuyerMessage);
    setDraft("");
    setSending(true);
    setSendError(false);

    try {
      const reply = await transportRef.current.sendOffer(sessionId, text);
      const agentMessage: ChatMessage = {
        id: nextId(),
        sender: "agent",
        text: reply.agentMessage,
      };
      const withAgentMessage = [...withBuyerMessage, agentMessage];
      const nextStatus = outcomeToStatus(reply.outcome);
      const nextAsk = reply.currentAsk ?? currentAsk;

      setMessages(withAgentMessage);
      setRound(reply.round);
      setCurrentAsk(nextAsk);
      setStatus(nextStatus);
      persist({
        round: reply.round,
        currentAsk: nextAsk,
        status: nextStatus,
        messages: withAgentMessage,
      });
    } catch {
      setSendError(true);
      persist({ messages: withBuyerMessage });
    } finally {
      setSending(false);
    }
  }

  const disabled = initializing || startupError || status !== "negotiating" || sending;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between border-b border-souq-sand-200 px-4 py-3 dark:border-souq-sand-900 sm:px-6">
        <div>
          <h2 className="font-display text-lg font-semibold">Negotiating for {listing.title}</h2>
          <p className={`text-xs font-medium ${accent.text}`}>{shop.name}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close negotiation chat"
          className="rounded-full p-2 text-souq-sand-900/60 hover:bg-souq-sand-100 dark:text-souq-sand-100/60 dark:hover:bg-souq-sand-100/10"
        >
          &#10005;
        </button>
      </div>

      <StatusBanner
        status={status}
        round={round}
        currentAsk={currentAsk}
        accent={accent}
        initializing={initializing}
        startupError={startupError}
      />

      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 sm:px-6">
        {initializing ? (
          <p className="text-sm text-souq-sand-900/60 dark:text-souq-sand-100/60">
            Connecting to the shop...
          </p>
        ) : startupError ? null : (
          <div className="flex flex-col gap-3">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm ${
                  message.sender === "buyer"
                    ? `ml-auto text-white ${accent.bg}`
                    : "mr-auto bg-souq-sand-100 text-souq-sand-900 dark:bg-souq-sand-100/10 dark:text-souq-sand-100"
                }`}
              >
                {message.text}
              </div>
            ))}
            <div ref={threadEndRef} />
          </div>
        )}
      </div>

      {sendError && (
        <p className="px-4 pb-2 text-sm text-red-600 dark:text-red-400 sm:px-6">
          The shop is unavailable right now. Please try sending that again.
        </p>
      )}

      {status === "negotiating" && !startupError && (
        <form onSubmit={handleSend} className="flex gap-2 border-t border-souq-sand-200 p-4 dark:border-souq-sand-900 sm:px-6">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            disabled={disabled}
            placeholder="Name your price..."
            className="flex-1 rounded-full border border-souq-sand-200 bg-white px-4 py-2 text-sm text-souq-sand-900 outline-none focus:ring-2 dark:border-souq-sand-900 dark:bg-souq-sand-950 dark:text-souq-sand-100"
          />
          <button
            type="submit"
            disabled={disabled || !draft.trim()}
            className={`rounded-full px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 ${accent.bg}`}
          >
            Send
          </button>
        </form>
      )}

      {(status === "accepted" || status === "walked_away") && (
        <div className="border-t border-souq-sand-200 p-4 dark:border-souq-sand-900 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className={`w-full rounded-full px-4 py-2 text-sm font-semibold text-white ${accent.bg}`}
          >
            Back to browsing
          </button>
        </div>
      )}

      {startupError && (
        <div className="border-t border-souq-sand-200 p-4 dark:border-souq-sand-900 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-full border border-souq-sand-200 px-4 py-2 text-sm font-semibold dark:border-souq-sand-900"
          >
            Close
          </button>
        </div>
      )}
    </div>
  );
}

interface StatusBannerProps {
  status: ChatStatus;
  round: number;
  currentAsk: number | null;
  accent: { bg: string; text: string };
  initializing: boolean;
  startupError: boolean;
}

function StatusBanner({ status, round, currentAsk, accent, initializing, startupError }: StatusBannerProps) {
  if (startupError) {
    return (
      <div className="bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300 sm:px-6">
        The shop is unavailable right now. Make sure the local negotiation bridge is
        running and try again shortly.
      </div>
    );
  }

  if (initializing) {
    return (
      <div className="bg-souq-sand-100 px-4 py-3 text-sm text-souq-sand-900/70 dark:bg-souq-sand-100/10 dark:text-souq-sand-100/70 sm:px-6">
        Opening the shop...
      </div>
    );
  }

  if (status === "accepted") {
    return (
      <div className="bg-green-50 px-4 py-3 text-sm font-medium text-green-800 dark:bg-green-950/40 dark:text-green-300 sm:px-6">
        Deal confirmed at ${currentAsk?.toFixed(0)}!
      </div>
    );
  }

  if (status === "walked_away") {
    return (
      <div className="bg-souq-sand-100 px-4 py-3 text-sm font-medium text-souq-sand-900/80 dark:bg-souq-sand-100/10 dark:text-souq-sand-100/80 sm:px-6">
        The shop walked away from this negotiation.
      </div>
    );
  }

  return (
    <div className={`flex items-center justify-between px-4 py-3 text-sm font-medium ${accent.text} bg-souq-sand-50 dark:bg-souq-sand-950 sm:px-6`}>
      <span>Round {round}</span>
      {currentAsk != null && <span>Current ask: ${currentAsk.toFixed(0)}</span>}
    </div>
  );
}
