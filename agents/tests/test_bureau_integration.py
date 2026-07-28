"""Secondary confidence check: exercises real uagents message-passing plumbing
through a Bureau. This is treated as secondary to test_shop_agent_handler.py
(direct, pure-function calls) per specs/001-negotiation-core/spec.md, since
uagents networking/event-loop behavior is less predictable across platforms
than the pure decision logic.
"""

from __future__ import annotations

import asyncio

import pytest
from uagents import Agent, Bureau, Context

from bureau_runner import load_personas
from shop_agent import IncomingMessage, OutgoingMessage, ShopAgent


@pytest.mark.skip(
    reason=(
        "uagents.Bureau attempts almanac/testnet registration over the network on "
        "startup, which hangs indefinitely in offline/sandboxed environments. Run "
        "manually with network access as a secondary check; test_shop_agent_handler.py "
        "is the primary, network-free verification gate."
    )
)
async def test_bureau_message_round_trip():
    persona = next(p for p in load_personas() if p.id == "the-fair-broker")
    shop_agent = ShopAgent(persona, seed="test-shop-fair-broker-seed")

    replies: list[OutgoingMessage] = []
    done = asyncio.Event()

    buyer = Agent(name="test-buyer", seed="test-buyer-seed", port=8801, endpoint="http://127.0.0.1:8801/submit")

    @buyer.on_event("startup")
    async def send_offer(ctx: Context) -> None:
        await ctx.send(
            shop_agent.agent.address,
            IncomingMessage(
                text=str(persona.list_price), sender_id="test-buyer", session_id="bureau-test"
            ),
        )

    @buyer.on_message(model=OutgoingMessage)
    async def receive_reply(ctx: Context, sender: str, msg: OutgoingMessage) -> None:
        replies.append(msg)
        done.set()

    bureau = Bureau(port=8800, endpoint="http://127.0.0.1:8800/submit")
    bureau.add(shop_agent.agent)
    bureau.add(buyer)

    run_task = asyncio.create_task(bureau.run_async())
    try:
        await asyncio.wait_for(done.wait(), timeout=20)
    except asyncio.TimeoutError:
        pytest.fail("shop agent did not reply through the Bureau within the timeout")
    finally:
        run_task.cancel()
        with pytest.raises(asyncio.CancelledError):
            await run_task

    assert len(replies) == 1
    assert replies[0].outcome == "ACCEPTED"
