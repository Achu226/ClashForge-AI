"""Claude (Anthropic API) for the planning agents: Tactician, Critic, Economy, War Scheduler.

The Scout stays local (trained detector + local vision model). OllamaAIService calls this first when an
ANTHROPIC_API_KEY is configured and falls back to the local model on any failure.
"""

import time

import anthropic
from pydantic import BaseModel

from app.schemas.ai_provider import AIResponseEnvelope


class ClaudeUnusable(Exception):
    """Claude answered but the answer cannot be used (refusal, cut off, or failed schema validation)."""


async def claude_structured(
    client: anthropic.AsyncAnthropic,
    model: str,
    effort: str,
    schema: type[BaseModel],
    system_prompt: str,
    user_content: str,
) -> AIResponseEnvelope:
    started = time.perf_counter()
    response = await client.messages.parse(
        model=model,
        max_tokens=16000,
        system=system_prompt,
        messages=[{"role": "user", "content": user_content}],
        output_format=schema,
        output_config={"effort": effort},  # "low": these are short JSON answers, speed matters
    )
    if response.stop_reason != "end_turn" or response.parsed_output is None:
        raise ClaudeUnusable(f"stop_reason={response.stop_reason}")
    return AIResponseEnvelope(
        mode="ollama",  # the app's inference mode is unchanged; model_used says which model answered
        is_mock=False,
        model_used=model,
        raw_text=next((b.text for b in response.content if b.type == "text"), None),
        structured_data=response.parsed_output.model_dump(mode="json"),
        latency_ms=int((time.perf_counter() - started) * 1000),
    )
