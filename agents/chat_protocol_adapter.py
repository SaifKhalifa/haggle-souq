"""Agent Chat Protocol adapter (Spec 004).

This is the *only* Agentverse/protocol-envelope-specific module in the codebase.
It unwraps an inbound `ChatMessage` into `shop_agent.IncomingMessage`, drives the
existing `ShopAgent.handle_incoming()` (unchanged, transport-agnostic), and wraps
the resulting `OutgoingMessage` back into a `ChatMessage` reply.

Built against `uagents_core.contrib.protocols.chat`, the real Agent Chat Protocol
types shipped with the installed `uagents==0.25.3` (`ChatMessage`,
`ChatAcknowledgement`, `TextContent`, `chat_protocol_spec`) — this matches the
publicly documented envelope shape (msg_id, timestamp, typed content blocks) and
is not a hand-rolled guess. It has not been smoke-tested against a live Agentverse
deployment, since no Agentverse account exists yet; that verification step belongs
in docs/agentverse-setup.md once one does.
"""

from __future__ import annotations

from uagents import Context, Protocol
from uagents_core.contrib.protocols.chat import (
    ChatAcknowledgement,
    ChatMessage,
    EndSessionContent,
    TextContent,
    chat_protocol_spec,
)

from shop_agent import IncomingMessage, OutgoingMessage, ShopAgent

_TERMINAL_OUTCOMES = {"ACCEPTED", "REJECTED", "WALKED_AWAY"}


def chat_message_to_incoming(msg: ChatMessage, sender_id: str, session_id: str) -> IncomingMessage:
    """Unwrap a ChatMessage's text content into the transport-agnostic contract.

    `sender_id`/`session_id` aren't part of the chat envelope itself — Agentverse
    supplies the sender's agent address and a per-conversation session at the
    network layer (a uagents Context's `sender` and `ctx.session`), so callers
    pass those through explicitly rather than this function inferring them.
    """
    return IncomingMessage(text=msg.text().strip(), sender_id=sender_id, session_id=session_id)


def outgoing_to_chat_message(outgoing: OutgoingMessage) -> ChatMessage:
    """Wrap a ShopAgent reply back into the Agent Chat Protocol envelope."""
    content: list = [TextContent(text=outgoing.agent_message)]
    if outgoing.outcome in _TERMINAL_OUTCOMES:
        content.append(EndSessionContent())
    return ChatMessage(content=content)


def build_acknowledgement(msg: ChatMessage) -> ChatAcknowledgement:
    return ChatAcknowledgement(acknowledged_msg_id=msg.msg_id)


class ChatProtocolAdapter:
    """Drives a ShopAgent's existing handler via Agent Chat Protocol envelopes.

    No negotiation logic lives here — it only converts envelopes at the boundary,
    per Spec 004's isolation requirement.
    """

    def __init__(self, shop_agent: ShopAgent) -> None:
        self.shop_agent = shop_agent

    def handle_chat_message(self, msg: ChatMessage, sender_id: str, session_id: str) -> ChatMessage:
        incoming = chat_message_to_incoming(msg, sender_id=sender_id, session_id=session_id)
        outgoing = self.shop_agent.handle_incoming(incoming)
        return outgoing_to_chat_message(outgoing)


def build_chat_protocol(shop_agent: ShopAgent) -> Protocol:
    """Builds a uagents Protocol speaking Agent Chat Protocol for the given shop.

    Additive only: this constructs a standalone Protocol object; it does not
    modify ShopAgent or shop_agent.py's own IncomingMessage/OutgoingMessage
    on_message registration (the local dev path), which keeps working unchanged.
    """
    adapter = ChatProtocolAdapter(shop_agent)
    protocol = Protocol(spec=chat_protocol_spec)

    # replies is left unspecified: chat_protocol_spec already pins ChatMessage's
    # only allowed reply to ChatAcknowledgement, and the protocol is locked to
    # that spec, so passing a mismatching `replies` here would raise at
    # registration time.
    @protocol.on_message(model=ChatMessage)
    async def _handle_chat_message(ctx: Context, sender: str, msg: ChatMessage) -> None:
        await ctx.send(sender, build_acknowledgement(msg))
        reply = adapter.handle_chat_message(msg, sender_id=sender, session_id=str(ctx.session))
        await ctx.send(sender, reply)

    @protocol.on_message(model=ChatAcknowledgement)
    async def _handle_ack(ctx: Context, sender: str, msg: ChatAcknowledgement) -> None:
        ctx.logger.debug(f"Got chat ack from {sender} for {msg.acknowledged_msg_id}")

    return protocol


def register_chat_protocol(shop_agent: ShopAgent) -> Protocol:
    """Wires the Agent Chat Protocol onto a ShopAgent's underlying uagents.Agent.

    This is the seam Spec 004 describes: once the user has an Agentverse account,
    calling this alongside the existing ShopAgent construction (in bureau_runner.py
    or an Agentverse-specific entrypoint) is the only extra step needed — no change
    to shop_agent.py, negotiation_core, or personas.
    """
    protocol = build_chat_protocol(shop_agent)
    shop_agent.agent.include(protocol)
    return protocol
