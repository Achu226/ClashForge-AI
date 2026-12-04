"""Local Ollama AI service adapter (configured strictly via environment variables)."""

import asyncio
import base64
import logging
import io
import json
import time
from urllib.parse import urlparse

import anthropic
import httpx
from PIL import Image
from pydantic import BaseModel, Field

from app.ai.base import BaseAIService
from app.ai.claude_service import ClaudeUnusable, claude_structured
from app.ai.detector import _load as _load_detector
from app.ai.detector import detect, summary, to_defenses
from app.ai.screen import BUILDER_COUNTER, RESOURCE_BARS, crop_jpeg
from app.core.errors import AppError
from app.schemas.ai_provider import (
    AIConfig,
    AIProviderStatus,
    AIResponseEnvelope,
    TextPromptRequest,
    VisionPromptRequest,
)
from app.schemas.battle import CritiqueReport, DefenseDetection, ScoutReport, TacticianPlan
from app.schemas.screen import AttackReview, VillageHud
from app.schemas.village import EconomyRecommendation, ScheduleRecommendation

# Ollama structured outputs: the JSON schema is sent as `format`, so the model can only
# produce JSON with exactly the fields the LangGraph nodes validate against.
RESPONSE_SCHEMAS: dict[str, type[BaseModel]] = {
    "ScoutReport": ScoutReport,
    "TacticianPlan": TacticianPlan,
    "CritiqueReport": CritiqueReport,
    "EconomyRecommendation": EconomyRecommendation,
    "ScheduleRecommendation": ScheduleRecommendation,
}


class ScoutNarrative(BaseModel):
    """What the vision LLM writes when the detector supplies the defenses (fewer tokens = faster Scout)."""

    estimated_town_hall: int | None = Field(default=None, ge=1, le=17)
    layout_archetype: str
    key_vulnerabilities: list[str] = Field(default_factory=list, max_length=3)
    blind_spots: list[str] = Field(default_factory=list, max_length=3)


# Speed: cap list lengths in the battle schemas the LLM must fill (Ollama enforces maxItems while generating).
# A 2:30 attack needs the plan in ~30 s; the Chief and UI only use the first few items anyway.
# army 4: fit_army fills the camps from whatever units are listed, so more slots only cost tokens.
_MAX_ITEMS = {"phases": 3, "army_composition": 4, "spells": 3, "hero_roles": 4, "target_priorities": 3,
              "critiques": 2, "risks": 2, "unsupported_assumptions": 1, "recommended_adjustments": 2, "units_used": 3,
              "key_vulnerabilities": 2, "blind_spots": 2, "good_points": 2, "mistakes": 2, "next_time": 2}
_MIN_ITEMS = {"army_composition": 1, "spells": 1, "phases": 1, "hero_roles": 1}  # live runs: empty army, no hero roles
_CAPPED_SCHEMAS = {"TacticianPlan", "CritiqueReport"}


_claude_off_until = 0.0  # module-level: a service is built per request; set after an account error (no credits)
_MAX_CHARS = 500  # longest good field seen live: 439 chars; a live Critic once looped in a string until the context ran out
_MAX_TOKENS = 1500  # backstop: good runs use at most ~700 output tokens (~14 s)
_log = logging.getLogger("uvicorn.error")  # shows in the uvicorn console/log
_HUD_PROMPT = ("Two crops of a Clash of Clans home screen. Image 1: the resource bars, top to bottom: gold, elixir (pink), "
               "dark elixir (black), gems (green); spaces separate thousands. Image 2: the builder counter under the smiling "
               "brown-haired builder's face, written free/total, e.g. 5/6 means builders_free 5, builders_total 6. "
               "A second counter may sit to its right (a blond builder with a potion, the apprentice): ignore it; "
               "both builder numbers come from the left counter. Copy the digits exactly.")
_REVIEW_PROMPT = (
    "You are the Critic of the Clash of Clans War Room, reviewing a finished attack from this screenshot.\n"
    "is_attack_result: true only if the screen is the end-of-battle summary (stars earned, percent destroyed, "
    "troops used, a Return Home button). For any other screen set it false, 0 stars, 0 percent and empty lists.\n"
    "If true: read stars and destruction percent, then compare what happened with the plan. good_points: what went "
    "right; mistakes: what went wrong (troops left unused, wrong spells, heroes, timing); next_time: concrete fixes. "
    "English only, at most 2 items each, under 15 words each.")


def _capped(schema: dict) -> dict:
    _cap_arrays(schema)
    return schema


# Speed: output tokens are ~95% of plan time (~50 tok/s), so short fields = fast plans. Chars per field (or per list item).
# Backstop only: the prompts ask for shorter text, so a cap that bites cuts a word (seen live at 30 chars).
_FIELD_CHARS = {"good_points": 100, "mistakes": 100, "next_time": 100, "strategy_name": 50, "name": 30, "role": 45, "purpose": 45, "siege_machine": 25, "hero_roles": 70,
                "title": 50, "entry_sector": 30, "units_used": 20, "objective": 100, "timing_note": 60, "rationale": 160,
                "target_priorities": 40, "critiques": 130, "affected_phase": 25, "mitigation": 100,
                "unsupported_assumptions": 100, "recommended_adjustments": 100,
                "layout_archetype": 40, "key_vulnerabilities": 80, "blind_spots": 80}


def _limit_chars(prop: dict, chars: int) -> None:
    for node in [prop, prop.get("items") or {}, *(prop.get("anyOf") or [])]:  # plain, list item, or optional string
        if isinstance(node, dict) and node.get("type") == "string" and "enum" not in node:
            node["maxLength"] = chars


def _cap_arrays(node: object) -> None:
    if isinstance(node, dict):
        if node.get("type") == "string" and "enum" not in node:
            node.setdefault("maxLength", _MAX_CHARS)
        for name, prop in (node.get("properties") or {}).items():
            if isinstance(prop, dict) and name in _FIELD_CHARS:
                _limit_chars(prop, _FIELD_CHARS[name])
            if isinstance(prop, dict) and prop.get("type") == "array" and name in _MAX_ITEMS:
                prop["maxItems"] = _MAX_ITEMS[name]
            if isinstance(prop, dict) and name in _MIN_ITEMS:
                prop["minItems"] = _MIN_ITEMS[name]
                node.setdefault("required", []).append(name)
        for value in node.values():
            _cap_arrays(value)
    elif isinstance(node, list):
        for value in node:
            _cap_arrays(value)


def _image_for_llm(path: str, max_side: int = 1024) -> bytes:
    """Screenshot downscaled for the vision model (it resizes to ~900 px anyway; a 2622 px upload cost ~2 s)."""
    img = Image.open(path).convert("RGB")
    img.thumbnail((max_side, max_side))
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=90)
    return buf.getvalue()


def build_user_content(user_prompt: str, context: dict) -> str:
    """User message sent to the model: the graph's prompt plus its real data (also used by ollama/make_dataset.py)."""
    if not context:
        return user_prompt
    return user_prompt + "\n\nINPUT DATA (JSON, use only these facts):\n" + json.dumps(context, default=str)


def _ensure_local_ollama_url(base_url: str) -> None:
    """Enforce that Ollama remains local-only and is not exposed to public hosts."""
    parsed = urlparse(base_url)
    if parsed.hostname not in {"127.0.0.1", "localhost", "::1"}:
        raise AppError(
            400,
            "OLLAMA_NON_LOCAL_HOST",
            "Ollama base URL must target localhost/127.0.0.1 only.",
            {"configured_host": parsed.hostname},
        )


class OllamaAIService(BaseAIService):
    """
    Teammate-extensible adapter for local Ollama inference.
    Never hardcodes model names; relies strictly on AIConfig.
    """

    def __init__(self, config: AIConfig) -> None:
        super().__init__(config)
        _ensure_local_ollama_url(self.config.ollama_base_url)
        key = self.config.claude_api_key
        # max_retries=1: a slow retry chain would blow the 30 s budget; the local model is the backup.
        self._claude = anthropic.AsyncAnthropic(api_key=key.get_secret_value(), max_retries=1, timeout=45.0) if key else None

    def _model_for(self, schema_name: str, fallback: str | None) -> str | None:
        """Per-agent model from config, else the shared vision/reasoning model."""
        return self.config.agent_models.get(schema_name) or fallback

    def _all_agent_models(self) -> dict[str, str | None]:
        return {
            name: self._model_for(
                name, self.config.vision_model if name == "ScoutReport" else self.config.reasoning_model
            )
            for name in RESPONSE_SCHEMAS
        }

    async def health_check(self) -> AIProviderStatus:
        """Verify local Ollama reachability and that every agent's model is installed."""
        agent_models = self._all_agent_models()
        unset = [name for name, model in agent_models.items() if not model]
        if unset:
            return AIProviderStatus(
                mode="ollama",
                available=False,
                configured_vision_model=self.config.vision_model,
                configured_reasoning_model=self.config.reasoning_model,
                message=(
                    "Ollama mode active, but a model is not configured for: "
                    f"{', '.join(unset)}. Set OLLAMA_VISION_MODEL/OLLAMA_REASONING_MODEL "
                    "or the per-agent OLLAMA_*_MODEL variables."
                ),
            )

        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                resp = await client.get(f"{self.config.ollama_base_url}/api/tags")
                resp.raise_for_status()
                installed = {m.get("name", "") for m in resp.json().get("models", [])}
        except httpx.HTTPError as exc:
            return AIProviderStatus(
                mode="ollama",
                available=False,
                configured_vision_model=self.config.vision_model,
                configured_reasoning_model=self.config.reasoning_model,
                message=f"Local Ollama server unreachable at {self.config.ollama_base_url}: {exc}",
            )

        # Ollama lists untagged models as "<name>:latest".
        missing = sorted(
            {m for m in agent_models.values() if m and m not in installed and f"{m}:latest" not in installed}
        )
        summary = ", ".join(f"{name}={model}" for name, model in agent_models.items())
        if missing:
            return AIProviderStatus(
                mode="ollama",
                available=False,
                configured_vision_model=self.config.vision_model,
                configured_reasoning_model=self.config.reasoning_model,
                message=f"Ollama reachable, but these models are not installed: {', '.join(missing)}.",
            )
        return AIProviderStatus(
            mode="ollama",
            available=True,
            configured_vision_model=self.config.vision_model,
            configured_reasoning_model=self.config.reasoning_model,
            message=f"Connected to local Ollama. Agents: {summary}."
            + (f" Planning agents use {self.config.claude_model} first (local models as backup)." if self._claude else ""),
        )

    async def warm_up(self, schema_name: str) -> None:
        """Load the agent's model into VRAM now (a model load costs 4-6 s on a 6 GB GPU). Best effort."""
        if schema_name == "ScoutReport" and self.config.detector_path:
            await asyncio.to_thread(_load_detector, self.config.detector_path)  # ~1 s ONNX session start
        model = self._all_agent_models().get(schema_name)
        if not model:
            return
        try:
            async with httpx.AsyncClient(timeout=self.config.timeout_seconds) as client:
                await client.post(f"{self.config.ollama_base_url}/api/generate", json={"model": model, "keep_alive": "15m"})
        except httpx.HTTPError:
            pass  # only a speed-up; the real call reports Ollama errors

    async def _vision_json(self, schema: type[BaseModel], prompt: str, images: list[str]) -> dict:
        model = self._model_for("ScoutReport", self.config.vision_model)  # the Scout's model is the one with eyes
        if not model:
            raise AppError(503, "OLLAMA_MODEL_NOT_CONFIGURED", "OLLAMA_VISION_MODEL must be set when COC_AI_MODE=ollama.")
        payload = {"model": model, "stream": False, "think": False, "format": _capped(schema.model_json_schema()),
                   "messages": [{"role": "user", "content": prompt, "images": images}]}
        return (await self._post_chat(payload, model, time.perf_counter())).structured_data

    async def read_village_hud(self, image_path: str) -> VillageHud:
        # Crops, not the full screen: 12/12 right on phone captures vs. wrong builder counts (7/52) from the full screen.
        data = await self._vision_json(VillageHud, _HUD_PROMPT, [
            crop_jpeg(image_path, RESOURCE_BARS), crop_jpeg(image_path, BUILDER_COUNTER, scale=2)])
        return VillageHud.model_validate(data)

    async def review_attack(self, image_path: str, plan: dict | None) -> AttackReview:
        prompt = _REVIEW_PROMPT + (f"\nThe War Room's plan for this attack: {json.dumps(plan)}" if plan else
                                   "\nNo War Room plan was given for this attack; judge the result alone.")
        data = await self._vision_json(AttackReview, prompt, [base64.b64encode(_image_for_llm(image_path)).decode("ascii")])
        return AttackReview.model_validate(data)

    async def detect_defenses(self, image_path: str) -> list[DefenseDetection] | None:
        if not self.config.detector_path:
            return None
        t = time.perf_counter()
        found = to_defenses(await asyncio.to_thread(detect, self.config.detector_path, image_path))
        _log.info("detector: %d defenses in %.2fs", len(found), time.perf_counter() - t)
        return found

    async def analyze_image(
        self, request: VisionPromptRequest, defenses: list[DefenseDetection] | None = None
    ) -> AIResponseEnvelope:
        """Invoke the Scout's Ollama vision model on the screenshot."""
        model = self._model_for(request.response_schema_name, self.config.vision_model)
        if not model:
            raise AppError(
                503,
                "OLLAMA_MODEL_NOT_CONFIGURED",
                "OLLAMA_VISION_MODEL must be set in environment when COC_AI_MODE=ollama.",
            )

        encoded = base64.b64encode(_image_for_llm(request.image_path)).decode("ascii")
        started = time.perf_counter()

        # LLM proposes, code verifies: the trained detector counts defenses, the vision LLM only describes.
        user_prompt = request.user_prompt
        if defenses is None and request.response_schema_name == "ScoutReport":
            defenses = await self.detect_defenses(request.image_path)
        if defenses is not None:
            user_prompt += (
                f"\nA trained defense detector already found: {summary(defenses)}. Do not list defenses. "
                "Give only the Town Hall level, layout archetype, up to 3 vulnerabilities and 3 blind spots, briefly."
            )

        payload = {
            "model": model,
            "stream": False,
            "think": False,  # qwen3.5 (Scout base) thinks by default
            "format": _capped(ScoutNarrative.model_json_schema()) if defenses is not None
            else self._format_for(request.response_schema_name),
            "messages": [
                {"role": "system", "content": request.system_prompt},
                {"role": "user", "content": user_prompt, "images": [encoded]},
            ],
        }
        envelope = await self._post_chat(payload, model, started)
        if defenses is not None:
            data = envelope.structured_data
            data["defenses"] = [d.model_dump() for d in defenses]
            data["overall_confidence"] = (
                round(sum(d.confidence for d in defenses) / len(defenses), 2) if defenses else 0.3
            )
            if not defenses:
                data.setdefault("blind_spots", []).append("Detector found no defenses: not a war base screenshot?")
            envelope.warnings.append(f"Defenses from trained detector ({len(defenses)} boxes); LLM list replaced.")
        return envelope

    async def generate_structured(self, request: TextPromptRequest) -> AIResponseEnvelope:
        """Invoke the agent's Ollama reasoning model for JSON output."""
        model = self._model_for(request.response_schema_name, self.config.reasoning_model)
        if not model:
            raise AppError(
                503,
                "OLLAMA_MODEL_NOT_CONFIGURED",
                "OLLAMA_REASONING_MODEL must be set in environment when COC_AI_MODE=ollama.",
            )

        # The graph nodes put the real data (village profile, plan, scout report) in context.
        user_content = build_user_content(request.user_prompt, request.context)

        claude_warning = None
        schema = RESPONSE_SCHEMAS.get(request.response_schema_name)
        global _claude_off_until
        if self._claude and schema and time.monotonic() >= _claude_off_until:
            try:
                return await claude_structured(
                    self._claude, self.config.claude_model, self.config.claude_effort, schema,
                    request.system_prompt, user_content,
                )
            except (anthropic.APIError, ClaudeUnusable, ValueError) as exc:  # ValueError: pydantic validation
                if isinstance(exc, (anthropic.BadRequestError, anthropic.AuthenticationError,
                                    anthropic.PermissionDeniedError)):  # e.g. "credit balance is too low"
                    _claude_off_until = time.monotonic() + 300
                claude_warning = f"Claude unavailable ({type(exc).__name__}); answered by local model {model}."

        started = time.perf_counter()
        payload = {
            "model": model,
            "stream": False,
            "think": False,  # qwen3-family models otherwise reason for minutes before answering
            "format": self._format_for(request.response_schema_name),
            "messages": [
                {"role": "system", "content": request.system_prompt},
                {"role": "user", "content": user_content},
            ],
        }
        envelope = await self._post_chat(payload, model, started)
        if claude_warning:
            envelope.warnings.append(claude_warning)
        return envelope

    @staticmethod
    def _format_for(schema_name: str) -> dict | str:
        schema = RESPONSE_SCHEMAS.get(schema_name)
        if not schema:
            return "json"
        out = schema.model_json_schema()
        if schema_name in _CAPPED_SCHEMAS:
            _capped(out)
        if schema_name == "TacticianPlan":
            # Speed: a backup plan doubled the Tactician's output (~3,500 chars, 22-28 s). Primary plan only.
            out["properties"].pop("backup_strategy", None)
        return out

    async def _post_chat(
        self, payload: dict, model_name: str, started: float
    ) -> AIResponseEnvelope:
        """Execute Ollama /api/chat request and parse structured JSON."""
        payload = payload | {"options": {"num_predict": _MAX_TOKENS}}
        try:
            async with httpx.AsyncClient(timeout=self.config.timeout_seconds) as client:
                resp = await client.post(f"{self.config.ollama_base_url}/api/chat", json=payload)
                resp.raise_for_status()
                body = resp.json()
        except httpx.HTTPError as exc:
            raise AppError(
                503,
                "OLLAMA_INFERENCE_FAILED",
                f"Ollama request failed: {exc!r}",
                {"model": model_name},
            ) from exc

        ns = 1e-9
        _log.info("ollama %s: total %.1fs, prompt %d tok %.1fs, output %d tok %.1fs, load %.1fs", model_name,
                  body.get("total_duration", 0) * ns, body.get("prompt_eval_count", 0), body.get("prompt_eval_duration", 0) * ns,
                  body.get("eval_count", 0), body.get("eval_duration", 0) * ns, body.get("load_duration", 0) * ns)
        content = body.get("message", {}).get("content", "{}")
        if body.get("done_reason") == "length":
            raise AppError(
                502,
                "OLLAMA_OUTPUT_TOO_LONG",
                f"The model hit the {_MAX_TOKENS}-token output limit; run the analysis again.",
                {"model": model_name},
            )
        try:
            structured = json.loads(content)
        except json.JSONDecodeError as exc:
            raise AppError(
                502,
                "OLLAMA_INVALID_JSON",
                "Ollama returned non-JSON content for structured schema request.",
                {"model": model_name, "error": str(exc)},
            ) from exc

        elapsed_ms = int((time.perf_counter() - started) * 1000)
        return AIResponseEnvelope(
            mode="ollama",
            is_mock=False,
            model_used=model_name,
            raw_text=content,
            structured_data=structured,
            latency_ms=elapsed_ms,
        )
