from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime

from .persona import PersonaConfig
from .session import NegotiationSession, NegotiationStatus, RoundRecord


@dataclass
class Decision:
    outcome: NegotiationStatus
    agent_ask: float | None
    round: int
    message_key: str  # keys into PersonaConfig.flavor_templates


def base_ask(persona: PersonaConfig, round_: int) -> float:
    """The persona's ask at `round_`, before any closing-time softening.

    `concession = progress ** exponent`: a higher exponent (more stubborn) keeps
    concession small until `progress` nears 1, so the price holds firm for most of
    the round budget and only drops sharply near `max_rounds`. A lower exponent
    (more generous) concedes quickly from round 1. Both converge to a concession of
    exactly 1 (ask == floor_price) at `round_ == max_rounds`, regardless of exponent.
    """
    progress = min(max(round_ / persona.max_rounds, 0.0), 1.0)
    concession = progress ** persona.stubbornness_exponent()
    gap = persona.list_price - persona.floor_price
    return persona.list_price - gap * concession


def _hours_to_close(now: datetime, closing_hour: int) -> float:
    current_hour = now.hour + now.minute / 60.0 + now.second / 3600.0
    delta = closing_hour - current_hour
    if delta < 0:
        delta += 24.0
    return delta


def effective_ask(persona: PersonaConfig, round_: int, now: datetime) -> float:
    """The persona's ask at `round_`, including closing-time softening if applicable."""
    ask = base_ask(persona, round_)
    softening = persona.closing_softening
    if not softening.enabled:
        return ask

    hours_to_close = _hours_to_close(now, softening.closing_hour)
    if hours_to_close > softening.softening_start_hours_before:
        return ask

    softening_factor = softening.softening_strength * (
        1.0 - hours_to_close / softening.softening_start_hours_before
    )
    return ask - (ask - persona.floor_price) * softening_factor


def decide(
    session: NegotiationSession,
    buyer_offer: float,
    persona: PersonaConfig,
    now: datetime | None = None,
) -> Decision:
    """Evaluate a buyer's offer for the current round and advance `session` in place.

    An offer is sufficient only if it clears both the floor and the current ask's
    tolerance band. Every non-accepted turn consumes round budget regardless of why
    it was insufficient — this is what makes WALKED_AWAY reachable at all: once `ask`
    fully concedes to `floor_price` at `max_rounds`, any offer >= floor_price is always
    sufficient, so only offers that never once clear the floor can walk away.
    """
    now = now or datetime.now()
    round_ = session.round
    ask_now = effective_ask(persona, round_, now)
    below_floor = buyer_offer < persona.floor_price
    sufficient = (not below_floor) and buyer_offer >= ask_now * (1.0 - persona.accept_tolerance)

    if sufficient:
        decision = Decision(
            outcome=NegotiationStatus.ACCEPTED,
            agent_ask=buyer_offer,
            round=round_,
            message_key="accept",
        )
    else:
        next_round = round_ + 1
        if next_round > persona.max_rounds:
            decision = Decision(
                outcome=NegotiationStatus.WALKED_AWAY,
                agent_ask=None,
                round=round_,
                message_key="walk_away",
            )
        elif below_floor:
            decision = Decision(
                outcome=NegotiationStatus.REJECTED,
                agent_ask=effective_ask(persona, next_round, now),
                round=next_round,
                message_key="reject_below_floor",
            )
        else:
            decision = Decision(
                outcome=NegotiationStatus.COUNTERED,
                agent_ask=effective_ask(persona, next_round, now),
                round=next_round,
                message_key="counter",
            )

    session.history.append(
        RoundRecord(
            round=round_,
            buyer_offer=buyer_offer,
            agent_ask=decision.agent_ask,
            outcome=decision.outcome,
        )
    )
    session.status = decision.outcome
    if decision.outcome in (NegotiationStatus.COUNTERED, NegotiationStatus.REJECTED):
        session.round = decision.round

    return decision
