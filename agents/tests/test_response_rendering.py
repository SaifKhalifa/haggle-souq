from response_rendering import TemplateResponseRenderer


def _persona(**overrides):
    from negotiation_core import PersonaConfig

    defaults = dict(
        id="the-fair-broker",
        name="The Fair Broker",
        floor_price=300.0,
        list_price=420.0,
        stubbornness=0.45,
        max_rounds=5,
        accept_tolerance=0.03,
        flavor_templates={
            "counter": "A fair counter: {ask}.",
            "accept": "Agreed, {price}. A fair trade for both of us.",
            "reject_below_floor": "That's below a fair price for this piece.",
            "walk_away": "We couldn't find fair middle ground today.",
            "clarify": "Name a price and let's be quick about it.",
        },
    )
    defaults.update(overrides)
    return PersonaConfig(**defaults)


def test_renders_counter_template_with_formatted_ask():
    renderer = TemplateResponseRenderer()
    message = renderer.render(_persona(), "counter", 212.5, "how about 200")
    assert message == "A fair counter: 212.5."


def test_renders_accept_template_without_trailing_zero():
    renderer = TemplateResponseRenderer()
    message = renderer.render(_persona(), "accept", 420.0, "420")
    assert message == "Agreed, 420. A fair trade for both of us."


def test_renders_clarify_template_with_no_ask():
    renderer = TemplateResponseRenderer()
    message = renderer.render(_persona(), "clarify", None, "what's a fair price?")
    assert message == "Name a price and let's be quick about it."


def test_renders_walk_away_template_with_no_ask():
    renderer = TemplateResponseRenderer()
    message = renderer.render(_persona(), "walk_away", None, "10")
    assert message == "We couldn't find fair middle ground today."


def test_missing_template_key_falls_back_to_empty_string():
    renderer = TemplateResponseRenderer()
    message = renderer.render(_persona(flavor_templates={}), "counter", 100.0, "50")
    assert message == ""
