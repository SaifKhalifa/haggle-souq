from __future__ import annotations

from datetime import datetime
from typing import Callable

from uagents import Agent, Context, Model

from negotiation_core import NegotiationSession, PersonaConfig, decide
from offer_extraction import OfferExtractor, RegexOfferExtractor


class IncomingMessage(Model):
    """Transport-agnostic buyer message (Spec 004). Whatever delivers this —
    local dev bridge today, Agent Chat Protocol later — the handler below
    never changes."""

    text: str
    sender_id: str
    session_id: str


class OutgoingMessage(Model):
    outcome: str
    agent_message: str
    current_ask: float | None
    round: int


def round_price(value: float | None) -> float | None:
    """Rounds a price to the nearest cent for display.

    The concession curve produces long floats (e.g. 212.55815385667682);
    negotiation_core keeps full precision internally since each round's ask is
    computed independently from persona params, not from a prior displayed
    value, so rounding here only affects presentation, never the math.
    """
    return value if value is None else round(value, 2)


def format_price(value: float) -> str:
    """Formats a display price without a spurious trailing '.0' (e.g. 220.0 -> '220',
    212.56 -> '212.56'). `g` trims trailing zeros; 6 significant digits comfortably
    covers this marketplace's price range."""
    return f"{value:g}"


def render_message(persona: PersonaConfig, message_key: str, ask: float | None) -> str:
    template = persona.flavor_templates.get(message_key, "")
    if ask is None:
        return template
    try:
        formatted = format_price(ask)
        return template.format(ask=formatted, price=formatted)
    except (KeyError, IndexError, ValueError):
        return template


class ShopAgent:
    """Wraps a uagents.Agent around the shared negotiation core.

    The only Fetch.ai-specific code is Agent construction and the on_message
    registration; the decision itself always flows through
    negotiation_core.decide() (Spec 001), identically to how it will once
    Agent Chat Protocol replaces `extractor` with an ASI:One-backed one (Spec 004).
    """

    def __init__(
        self,
        persona: PersonaConfig,
        extractor: OfferExtractor | None = None,
        seed: str | None = None,
        now_fn: Callable[[], datetime] | None = None,
        **agent_kwargs,
    ) -> None:
        self.persona = persona
        self.extractor = extractor or RegexOfferExtractor()
        self.now_fn = now_fn or datetime.now
        self.sessions: dict[str, NegotiationSession] = {}
        # agent_kwargs lets an Agentverse-specific entrypoint pass e.g. mailbox=True
        # without changing local/dev construction (agents/agentverse_runner.py).
        self.agent = Agent(name=persona.id, seed=seed or f"{persona.id}-seed", **agent_kwargs)
        self._register_handlers()

    def _register_handlers(self) -> None:
        @self.agent.on_message(model=IncomingMessage, replies=OutgoingMessage)
        async def handle_message(ctx: Context, sender: str, msg: IncomingMessage) -> None:
            reply = self.handle_incoming(msg)
            await ctx.send(sender, reply)

    def _get_or_create_session(self, session_id: str, sender_id: str) -> NegotiationSession:
        session = self.sessions.get(session_id)
        if session is None:
            session = NegotiationSession(
                session_id=session_id,
                shop_id=self.persona.id,
                listing_id=self.persona.id,
                buyer_id=sender_id,
            )
            self.sessions[session_id] = session
        return session

    def handle_incoming(self, msg: IncomingMessage) -> OutgoingMessage:
        session = self._get_or_create_session(msg.session_id, msg.sender_id)

        offer = self.extractor.extract(msg.text)
        if offer is None:
            return OutgoingMessage(
                outcome="CLARIFY",
                agent_message="What price did you have in mind? Name a number and let's talk.",
                current_ask=None,
                round=session.round,
            )

        decision = decide(session, offer, self.persona, now=self.now_fn())
        rounded_ask = round_price(decision.agent_ask)
        agent_message = render_message(self.persona, decision.message_key, rounded_ask)
        return OutgoingMessage(
            outcome=decision.outcome.value,
            agent_message=agent_message,
            current_ask=rounded_ask,
            round=decision.round,
        )
