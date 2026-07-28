from __future__ import annotations

from datetime import datetime

from uagents_core.contrib.protocols.chat import ChatMessage, EndSessionContent, TextContent

from bureau_runner import load_personas
from chat_protocol_adapter import (
    ChatProtocolAdapter,
    build_acknowledgement,
    build_chat_protocol,
    chat_message_to_incoming,
    outgoing_to_chat_message,
)
from shop_agent import OutgoingMessage, ShopAgent

# Fixed clock outside every persona's closing-softening window (mirrors
# test_shop_agent_handler.py), so behavior is deterministic regardless of wall clock.
_FIXED_NOW = datetime(2024, 1, 1, 10, 0, 0)


def _persona():
    return load_personas()[0]


def _chat_message(text: str) -> ChatMessage:
    return ChatMessage(content=[TextContent(text=text)])


def test_chat_message_to_incoming_extracts_text_and_supplied_ids():
    msg = _chat_message("I'll give you 220")
    incoming = chat_message_to_incoming(msg, sender_id="agent1qbuyer", session_id="session-1")

    assert incoming.text == "I'll give you 220"
    assert incoming.sender_id == "agent1qbuyer"
    assert incoming.session_id == "session-1"


def test_outgoing_to_chat_message_wraps_plain_text_for_non_terminal_outcome():
    outgoing = OutgoingMessage(
        outcome="COUNTERED", agent_message="Let's meet at 250.", current_ask=250.0, round=1
    )
    chat_msg = outgoing_to_chat_message(outgoing)

    assert chat_msg.text() == "Let's meet at 250."
    assert not any(isinstance(c, EndSessionContent) for c in chat_msg.content)


def test_outgoing_to_chat_message_ends_session_on_terminal_outcomes():
    for outcome in ("ACCEPTED", "REJECTED", "WALKED_AWAY"):
        outgoing = OutgoingMessage(
            outcome=outcome, agent_message="Deal, or not.", current_ask=None, round=3
        )
        chat_msg = outgoing_to_chat_message(outgoing)
        assert any(isinstance(c, EndSessionContent) for c in chat_msg.content)


def test_build_acknowledgement_references_original_message_id():
    msg = _chat_message("hello")
    ack = build_acknowledgement(msg)
    assert ack.acknowledged_msg_id == msg.msg_id


def test_adapter_round_trips_an_accepted_offer_through_shop_agent():
    persona = _persona()
    agent = ShopAgent(persona, now_fn=lambda: _FIXED_NOW)
    adapter = ChatProtocolAdapter(agent)

    msg = _chat_message(str(persona.list_price))
    reply = adapter.handle_chat_message(msg, sender_id="buyer-1", session_id="s1")

    assert isinstance(reply, ChatMessage)
    assert reply.text()
    assert any(isinstance(c, EndSessionContent) for c in reply.content)
    assert agent.sessions["s1"].round == 0


def test_adapter_handles_unparseable_text_without_crashing():
    persona = _persona()
    agent = ShopAgent(persona, now_fn=lambda: _FIXED_NOW)
    adapter = ChatProtocolAdapter(agent)

    msg = _chat_message("what's a fair price for this?")
    reply = adapter.handle_chat_message(msg, sender_id="buyer-1", session_id="s1")

    assert isinstance(reply, ChatMessage)
    assert reply.text()
    assert not any(isinstance(c, EndSessionContent) for c in reply.content)
    assert agent.sessions["s1"].round == 0


def test_build_chat_protocol_registers_chat_message_and_acknowledgement():
    persona = _persona()
    agent = ShopAgent(persona, now_fn=lambda: _FIXED_NOW)

    protocol = build_chat_protocol(agent)
    model_names = {model.__name__ for model in protocol.models.values()}

    assert "ChatMessage" in model_names
    assert "ChatAcknowledgement" in model_names
