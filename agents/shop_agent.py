from __future__ import annotations

from datetime import datetime
from typing import Callable

from uagents import Agent, Context, Model

from negotiation_core import NegotiationSession, PersonaConfig, decide
from offer_extraction import OfferExtractor, RegexOfferExtractor
from pricing_format import format_price, round_price
from response_rendering import ResponseRenderer, TemplateResponseRenderer

# Re-exported for backward compatibility (agents/local_bridge.py and the test
# suite import round_price/format_price from here); definitions now live in
# pricing_format.py so response_rendering.py can use them without a circular
# import back into this module.
__all__ = [
    "IncomingMessage",
    "OutgoingMessage",
    "ShopAgent",
    "format_price",
    "round_price",
]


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


class ShopAgent:
    """Wraps a uagents.Agent around the shared negotiation core.

    The only Fetch.ai-specific code is Agent construction and the on_message
    registration; the decision itself always flows through
    negotiation_core.decide() (Spec 001) regardless of `extractor`/`renderer`.
    `extractor` turns free text into a numeric offer; `renderer` turns the
    already-decided outcome into an in-character reply — neither ever
    influences the decision itself (Spec 004 / bilingual-natural-replies).
    """

    def __init__(
        self,
        persona: PersonaConfig,
        extractor: OfferExtractor | None = None,
        renderer: ResponseRenderer | None = None,
        seed: str | None = None,
        now_fn: Callable[[], datetime] | None = None,
        **agent_kwargs,
    ) -> None:
        self.persona = persona
        self.extractor = extractor or RegexOfferExtractor()
        # TemplateResponseRenderer (deterministic, network-free) is the default
        # here so local dev (local_bridge.py) and every test in this repo stay
        # offline — production (agents/agentverse_runner.py) explicitly passes
        # Asi1ResponseRenderer for natural, bilingual, in-character replies.
        self.renderer = renderer or TemplateResponseRenderer()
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
            agent_message = self.renderer.render(self.persona, "clarify", None, msg.text)
            return OutgoingMessage(
                outcome="CLARIFY",
                agent_message=agent_message,
                current_ask=None,
                round=session.round,
            )

        decision = decide(session, offer, self.persona, now=self.now_fn())
        rounded_ask = round_price(decision.agent_ask)
        agent_message = self.renderer.render(self.persona, decision.message_key, rounded_ask, msg.text)
        return OutgoingMessage(
            outcome=decision.outcome.value,
            agent_message=agent_message,
            current_ask=rounded_ask,
            round=decision.round,
        )
