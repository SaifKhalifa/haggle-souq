from __future__ import annotations

from pydantic import BaseModel, Field, model_validator


class ClosingSoftening(BaseModel):
    """Config for a persona that concedes faster as its closing time approaches."""

    enabled: bool = False
    closing_hour: int = Field(default=21, ge=0, le=23)
    softening_start_hours_before: float = Field(default=2.0, gt=0)
    softening_strength: float = Field(default=0.0, ge=0.0, le=1.0)


class PersonaConfig(BaseModel):
    """Data-driven negotiation personality for a single shop. See specs/001-negotiation-core."""

    id: str
    name: str
    floor_price: float = Field(gt=0)
    list_price: float
    stubbornness: float = Field(ge=0.0, le=1.0)
    max_rounds: int = Field(gt=0)
    accept_tolerance: float = Field(default=0.0, ge=0.0, le=1.0)
    closing_softening: ClosingSoftening = Field(default_factory=ClosingSoftening)
    flavor_templates: dict[str, str] = Field(default_factory=dict)

    @model_validator(mode="after")
    def _validate_prices(self) -> "PersonaConfig":
        if self.list_price <= self.floor_price:
            raise ValueError("list_price must be greater than floor_price")
        return self

    def stubbornness_exponent(self) -> float:
        # s in [0,1] -> exponent in [1,4]; higher exponent concedes more slowly.
        return 1.0 + 3.0 * self.stubbornness
