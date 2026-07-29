import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  IconButton,
  Paper,
  TextField,
  Typography,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import type { Listing, Shop } from "../../../data/types";
import { getBuyerId } from "../../../lib/buyerId";
import { LocalBridgeTransport } from "../../../lib/negotiation/localBridgeTransport";
import type { NegotiationOutcome } from "../../../lib/negotiation/transport";
import { ACCENT_HEX } from "../theme";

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
  const accent = ACCENT_HEX[shop.accent];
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
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      slotProps={{
        paper: { sx: { height: "85vh", maxHeight: 640, display: "flex", flexDirection: "column" } },
      }}
    >
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderBottom: 1,
          borderColor: "divider",
          px: { xs: 2, sm: 3 },
          py: 1.5,
        }}
      >
        <Box>
          <Typography variant="h6" component="h2" sx={{ fontWeight: 600 }}>
            Negotiating for {listing.title}
          </Typography>
          <Typography variant="caption" sx={{ fontWeight: 500, color: accent.dark }}>
            {shop.name}
          </Typography>
        </Box>
        <IconButton onClick={onClose} aria-label="Close negotiation chat" size="small">
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>

      <StatusBanner
        status={status}
        round={round}
        currentAsk={currentAsk}
        accentText={accent.dark}
        initializing={initializing}
        startupError={startupError}
      />

      <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", px: { xs: 2, sm: 3 }, py: 2 }}>
        {initializing ? (
          <Typography variant="body2" color="text.secondary">
            Connecting to the shop...
          </Typography>
        ) : startupError ? null : (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
            {messages.map((message) => (
              <Paper
                key={message.id}
                elevation={0}
                sx={{
                  maxWidth: "85%",
                  borderRadius: 4,
                  px: 2,
                  py: 1,
                  ...(message.sender === "buyer"
                    ? { ml: "auto", color: "#fff", backgroundColor: accent.main }
                    : { mr: "auto", backgroundColor: "action.hover", color: "text.primary" }),
                }}
              >
                <Typography variant="body2">{message.text}</Typography>
              </Paper>
            ))}
            <div ref={threadEndRef} />
          </Box>
        )}
      </Box>

      {sendError && (
        <Typography variant="body2" color="error" sx={{ px: { xs: 2, sm: 3 }, pb: 1 }}>
          The shop is unavailable right now. Please try sending that again.
        </Typography>
      )}

      {status === "negotiating" && !startupError && (
        <Box
          component="form"
          onSubmit={handleSend}
          sx={{ display: "flex", gap: 1, borderTop: 1, borderColor: "divider", p: 2, px: { xs: 2, sm: 3 } }}
        >
          <TextField
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            disabled={disabled}
            placeholder="Name your price..."
            size="small"
            fullWidth
            slotProps={{ input: { sx: { borderRadius: 999 } } }}
          />
          <Button
            type="submit"
            variant="contained"
            disableElevation
            disabled={disabled || !draft.trim()}
            sx={{
              borderRadius: 999,
              textTransform: "none",
              fontWeight: 600,
              backgroundColor: accent.main,
              "&:hover": { backgroundColor: accent.dark },
            }}
          >
            Send
          </Button>
        </Box>
      )}

      {(status === "accepted" || status === "walked_away") && (
        <Box sx={{ borderTop: 1, borderColor: "divider", p: 2, px: { xs: 2, sm: 3 } }}>
          <Button
            fullWidth
            variant="contained"
            disableElevation
            onClick={onClose}
            sx={{
              borderRadius: 999,
              textTransform: "none",
              fontWeight: 600,
              backgroundColor: accent.main,
              "&:hover": { backgroundColor: accent.dark },
            }}
          >
            Back to browsing
          </Button>
        </Box>
      )}

      {startupError && (
        <Box sx={{ borderTop: 1, borderColor: "divider", p: 2, px: { xs: 2, sm: 3 } }}>
          <Button
            fullWidth
            variant="outlined"
            color="inherit"
            onClick={onClose}
            sx={{ borderRadius: 999, textTransform: "none", fontWeight: 600 }}
          >
            Close
          </Button>
        </Box>
      )}
    </Dialog>
  );
}

interface StatusBannerProps {
  status: ChatStatus;
  round: number;
  currentAsk: number | null;
  accentText: string;
  initializing: boolean;
  startupError: boolean;
}

function StatusBanner({
  status,
  round,
  currentAsk,
  accentText,
  initializing,
  startupError,
}: StatusBannerProps) {
  if (startupError) {
    return (
      <Alert severity="error" square sx={{ borderRadius: 0 }}>
        The shop is unavailable right now. Make sure the local negotiation bridge is running and try
        again shortly.
      </Alert>
    );
  }

  if (initializing) {
    return (
      <Box sx={{ backgroundColor: "action.hover", px: { xs: 2, sm: 3 }, py: 1.5 }}>
        <Typography variant="body2" color="text.secondary">
          Opening the shop...
        </Typography>
      </Box>
    );
  }

  if (status === "accepted") {
    return (
      <Alert severity="success" square sx={{ borderRadius: 0, fontWeight: 500 }}>
        Deal confirmed at ${currentAsk?.toFixed(0)}!
      </Alert>
    );
  }

  if (status === "walked_away") {
    return (
      <Box sx={{ backgroundColor: "action.hover", px: { xs: 2, sm: 3 }, py: 1.5 }}>
        <Typography variant="body2" sx={{ fontWeight: 500 }}>
          The shop walked away from this negotiation.
        </Typography>
      </Box>
    );
  }

  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        px: { xs: 2, sm: 3 },
        py: 1.5,
        backgroundColor: "background.default",
        color: accentText,
      }}
    >
      <Typography variant="body2" sx={{ fontWeight: 500 }}>
        Round {round}
      </Typography>
      {currentAsk != null && (
        <Typography variant="body2" sx={{ fontWeight: 500 }}>
          Current ask: ${currentAsk.toFixed(0)}
        </Typography>
      )}
    </Box>
  );
}
