from __future__ import annotations

from dataclasses import dataclass, field
from enum import Enum


class NegotiationStatus(str, Enum):
    OPENED = "OPENED"
    BUYER_OFFER = "BUYER_OFFER"
    COUNTERED = "COUNTERED"
    ACCEPTED = "ACCEPTED"
    REJECTED = "REJECTED"
    WALKED_AWAY = "WALKED_AWAY"
    EXPIRED = "EXPIRED"

    @property
    def is_terminal(self) -> bool:
        return self in (
            NegotiationStatus.ACCEPTED,
            NegotiationStatus.WALKED_AWAY,
            NegotiationStatus.EXPIRED,
        )


@dataclass
class RoundRecord:
    round: int
    buyer_offer: float
    agent_ask: float | None
    outcome: NegotiationStatus


@dataclass
class NegotiationSession:
    session_id: str
    shop_id: str
    listing_id: str
    buyer_id: str
    round: int = 0
    status: NegotiationStatus = NegotiationStatus.OPENED
    history: list[RoundRecord] = field(default_factory=list)

    @property
    def is_terminal(self) -> bool:
        return self.status.is_terminal
