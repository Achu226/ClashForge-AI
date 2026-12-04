# Clash of Clans AI War Room — System Architecture & 24-Hour Execution Plan

## 1. Mission & Architectural Principles

**Clash of Clans AI War Room** is a multi-agent tactical command center split into two core intelligence modules:
1. **Battle Intelligence** — Enemy war base screenshot ingestion, defense scouting, tactical army planning, adversarial critique, Chief Reviewer claim verification, and final attack blueprint with explicit confidence/uncertainty reporting.
2. **Village Intelligence** — Player village profile management (heroes, troops/spells, builders, laboratory, resources, war schedule), economy & war-schedule conflict analysis, Chief Reviewer verification, and prioritized upgrade roadmap.

### Core Engineering Rules
- **Strict Frontend / Backend Separation:** React components render UI state and call typed services (`frontend/src/services/*`) only; all validation, persistence, agent orchestration, and calculations live in FastAPI (`backend/app/*`).
- **Configurable AI Service Interface:** Real local inference (Ollama) and deterministic demo inference (`mock`) implement the same abstract `AIService` protocol. Model names are **never hardcoded** — they come strictly from environment configuration (`COC_AI_MODE`, `OLLAMA_BASE_URL`, `OLLAMA_VISION_MODEL`, `OLLAMA_REASONING_MODEL`).
- **Transparent Mock/Demo Labeling:** Every response includes `mode: "ollama" | "mock"`, `is_mock: bool`, and `demo_banner: str | None` so mock output is never misrepresented as live AI output.
- **Schema-Driven Contracts:** All REST and WebSocket payloads use Pydantic v2 models (`backend/app/schemas/`) mirrored 1:1 in TypeScript (`frontend/src/types/contracts.ts`).
- **Windows-First & Hackathon-Ready:** Uses local SQLite (`data/war_room.db`), local disk storage (`data/uploads/`), and zero external cloud dependencies.

---

## 2. High-Level System Architecture

```mermaid
flowchart LR
  UI["React + Vite + Tailwind + shadcn/ui"] -->|"REST (Axios)"| API["FastAPI API Layer"]
  UI <-->|"WebSocket /ws/runs/{run_id}"| WS["Agent Trace Stream"]
  API --> Services["Domain Services (Battle / Village)"]
  Services --> DB["SQLite Repository"]
  Services --> Graphs["LangGraph Orchestrators"]
  Graphs --> WS
  Graphs --> AISvc["AIService Interface"]
  AISvc -->|"mode=ollama (Teammate)"| Ollama["Local Ollama Server"]
  AISvc -->|"mode=mock (Demo)"| MockAI["Deterministic Mock Provider"]
```

---

## 3. Directory Structure

```text
coc-ai-war-room/
├── docs/
│   └── ARCHITECTURE.md                # System design, contracts, schemas, roadmap
├── agents/
│   ├── prompts/                       # Role prompts for the 5 agents + Chief Reviewer
│   └── graphs/                        # LangGraph state definitions & graph builders
├── backend/
│   ├── app/
│   │   ├── main.py                    # FastAPI app, CORS, lifespan, router mounting
│   │   ├── core/                      # Settings (pydantic-settings), logging, error handlers
│   │   ├── api/routes/                # health, battle, village, ws endpoints
│   │   ├── schemas/                   # Pydantic v2 contracts (common, ai_provider, battle, village)
│   │   ├── services/                  # Business logic & LangGraph invocation
│   │   ├── ai/                        # AIService interface, MockAIService, OllamaAIService hook
│   │   ├── db/                        # SQLite connection, migrations, repositories
│   │   └── utils/                     # Image validation (Pillow, MIME/size checks)
│   ├── requirements.txt
│   └── .venv/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── layout/                # Command-center shell, compact sidebar, top status bar
│   │   │   ├── ui/                    # shadcn/ui primitives (Button, Card, Badge, Tabs, etc.)
│   │   │   ├── battle/                # Upload dropzone, Scout table, Debate timeline, Blueprint
│   │   │   ├── village/               # Profile editor, Builder/Lab gauges, Conflicts, Upgrade queue
│   │   │   └── shared/                # DemoModeBadge, ConfidenceMeter, AgentStatusPill, ErrorAlert
│   │   ├── pages/                     # WarRoomOverview, BattleIntelligencePage, VillageIntelligencePage
│   │   ├── services/                  # Axios client, battleApi, villageApi, wsClient
│   │   ├── hooks/                     # useHealth, useAgentStream, useBattleAnalysis, useVillagePlan
│   │   ├── types/contracts.ts         # TypeScript mirror of Pydantic schemas
│   │   └── lib/utils.ts               # clsx + tailwind-merge helpers
│   ├── package.json
│   └── vite.config.ts
├── data/
│   ├── samples/                       # Sample base screenshots & demo village profile JSON
│   └── uploads/                       # Validated uploaded screenshots (gitignored/runtime)
└── tests/
    ├── backend/                       # FastAPI endpoint, upload validation, DB tests
    └── agents/                        # LangGraph flow, Chief Reviewer & schema tests
```

---

## 4. Multi-Agent & Chief Reviewer Architecture

### A. Battle Intelligence LangGraph Pipeline
1. **Scout Agent (`scout`)** — Inspects the validated enemy base screenshot (`VisionPromptRequest`) and emits `ScoutReport` (estimated TH, layout archetype, detected defenses with sectors & confidence, vulnerabilities, and explicit `blind_spots`).
2. **Battle Tactician Agent (`battle_tactician`)** — Takes `ScoutReport` + attacker context (`attacker_town_hall`, `available_heroes`, `preferred_playstyle`) and produces `TacticianPlan` (primary & optional backup `AttackStrategy` with troops, spells, siege, phases).
3. **Critic Agent (`critic`)** — Stress-tests `TacticianPlan` against `ScoutReport`, identifying trap risks, pathing failures, unsupported assumptions, and adjustments (`CritiqueReport`).
4. **Chief Reviewer (`chief_reviewer`)** — Audits claims from Scout, Tactician, and Critic (`ClaimVerification` verdicts: `verified | revised | rejected`), enforces consistency (e.g., rejects strategies relying on heroes the player marked unavailable, caps confidence when `blind_spots` are high), and outputs `FinalAttackBlueprint`.

### B. Village Intelligence LangGraph Pipeline
1. **Economy Agent (`economy`)** — Evaluates `ResourceInventory` vs `UpgradeCandidate` costs, identifies resource bottlenecks, storage overflow risks, and farming targets (`EconomyRecommendation`).
2. **War Scheduler Agent (`war_scheduler`)** — Evaluates `WarScheduleEntry`, `BuilderSlot`, `LabStatus`, and `HeroStatus` to compute `war_readiness_score` and flag conflicts (`hero_down_for_war`, `builder_unavailable`, `lab_busy`, `resource_shortfall`) (`ScheduleRecommendation`).
3. **Chief Reviewer (`chief_reviewer`)** — Cross-checks Economy and War Scheduler claims (e.g., rejects recommending a hero upgrade during CWL prep/war window or recommending a lab upgrade while Lab is busy without wait time) and produces ranked `UpgradePriorityItem[]` + `VillagePlanResponse`.

### C. Teammate Ollama Integration Contract (`backend/app/ai/`)
To keep teammate work 100% decoupled:
- Define an abstract base class / Protocol `BaseAIService`:
  - `async def health_check() -> AIProviderStatus`
  - `async def analyze_image(req: VisionPromptRequest) -> AIResponseEnvelope`
  - `async def generate_structured(req: TextPromptRequest) -> AIResponseEnvelope`
- `MockAIService` implements `BaseAIService` for deterministic demo runs (`is_mock=True`).
- `OllamaAIService` (owned by teammate) implements `BaseAIService` using `httpx.AsyncClient` against `settings.ollama_base_url` with `settings.ollama_vision_model` and `settings.ollama_reasoning_model` (failing gracefully with clear `AIProviderStatus` if models are unset or server is unreachable).

---

## 5. Frontend & Backend Contracts

### REST Endpoints (`/api/v1`)
| Method | Path | Request Body / Params | Response Schema | Notes |
|---|---|---|---|---|
| `GET` | `/health` | — | `HealthResponse` | Also exposed at `/health`; reports DB & AI provider status |
| `GET` | `/api/v1/ai/status` | — | `AIProviderStatus` | Exposes active mode (`ollama` / `mock`) & model config state |
| `POST` | `/api/v1/battle/upload` | `multipart/form-data` (`file`) | `BaseScreenshotMeta` | Validates PNG/JPEG/WEBP, `<= 10 MB`, Pillow image integrity & dimensions |
| `POST` | `/api/v1/battle/analyze` | `BattleAnalysisRequest` | `BattleAnalysisResponse` | Runs Scout → Tactician → Critic → Chief Reviewer graph; saves run |
| `GET` | `/api/v1/battle/history` | `?limit=20` | `BattleHistoryItem[]` | Lists recent Battle Intelligence runs from SQLite |
| `GET` | `/api/v1/battle/runs/{run_id}` | — | `BattleAnalysisResponse` | Fetches full saved Battle Intelligence run |
| `GET` | `/api/v1/village/profile` | `?profile_id=default` | `VillageProfile` | Returns current profile (seeds default sample if empty) |
| `PUT` | `/api/v1/village/profile` | `VillageProfile` | `VillageProfile` | Validates & persists player village state |
| `POST` | `/api/v1/village/analyze` | `?profile_id=default` | `VillagePlanResponse` | Runs Economy → War Scheduler → Chief Reviewer graph |
| `GET` | `/api/v1/village/history` | `?profile_id=default&limit=10` | `VillagePlanResponse[]` | Fetches past Village upgrade plans |

### WebSocket Endpoint
- `WS /ws/runs/{run_id}` — Streams `AgentTraceEvent` JSON messages in real time as each LangGraph node starts, completes, or fails (`scout` → `battle_tactician` → `critic` → `chief_reviewer`, or `economy` → `war_scheduler` → `chief_reviewer`).

### Standardized Error Envelope & Input Validation
- All 4xx/5xx errors return `ApiError`: `{ "code": "...", "message": "...", "details": {...} }`.
- Image upload constraints:
  - Allowed MIME types: `image/png`, `image/jpeg`, `image/webp`.
  - Max file size: `10 MB` (`10 * 1024 * 1024` bytes).
  - Verified via `Pillow` (`Image.verify()`) to reject corrupted or spoofed files.

---

## 6. Pydantic Data Schemas

Implemented in `backend/app/schemas/`:
- [common.py](file:///F:/vit%20hack/coc-ai-war-room/backend/app/schemas/common.py) — `ApiError`, `HealthResponse`, `AgentTraceEvent`, shared `Literal` types.
- [ai_provider.py](file:///F:/vit%20hack/coc-ai-war-room/backend/app/schemas/ai_provider.py) — `AIConfig`, `AIProviderStatus`, `VisionPromptRequest`, `TextPromptRequest`, `AIResponseEnvelope`.
- [battle.py](file:///F:/vit%20hack/coc-ai-war-room/backend/app/schemas/battle.py) — `BaseScreenshotMeta`, `DefenseDetection`, `ScoutReport`, `AttackStrategy`, `TacticianPlan`, `CritiqueReport`, `ClaimVerification`, `ConfidenceReport`, `FinalAttackBlueprint`, `BattleAnalysisRequest`, `BattleAnalysisResponse`, `BattleHistoryItem`.
- [village.py](file:///F:/vit%20hack/coc-ai-war-room/backend/app/schemas/village.py) — `HeroStatus`, `TroopSpellLevel`, `BuilderSlot`, `LabStatus`, `ResourceInventory`, `WarScheduleEntry`, `UpgradeCandidate`, `VillageProfile`, `EconomyRecommendation`, `ScheduleConflict`, `ScheduleRecommendation`, `UpgradePriorityItem`, `VillageClaimVerification`, `VillagePlanResponse`.

Mirrored 1:1 in [contracts.ts](file:///F:/vit%20hack/coc-ai-war-room/frontend/src/types/contracts.ts).

---

## 7. Cross-Module Dependencies

| Producer | Consumer | Dependency Contract |
|---|---|---|
| `backend/app/schemas/*` | `routes`, `services`, `agents`, `frontend/src/types/contracts.ts` | Single source of truth for all data shapes |
| `backend/app/ai/BaseAIService` | `agents/graphs/*` | Agents call `analyze_image()` / `generate_structured()` without knowing Ollama vs Mock |
| `Teammate Ollama Module` | `backend/app/ai/ollama_service.py` | Implements `BaseAIService`; reads `AIConfig` from `.env` |
| `backend/app/utils/image_validator` | `api/routes/battle.py` | Validates uploaded images before saving or invoking `Scout Agent` |
| `backend/app/db/sqlite.py` | `battle_service`, `village_service` | Stores upload metadata, village profiles, and analysis run history |
| `WebSocket ConnectionManager` | `LangGraph callbacks` & `Frontend useAgentStream` | Broadcasts `AgentTraceEvent` updates per `run_id` |
| `VillageProfile` | `BattleAnalysisRequest` (optional UX link) | Frontend can pre-fill `attacker_town_hall` and `available_heroes` from saved Village Profile |

---

## 8. 24-Hour Hackathon Development Roadmap

| Phase | Time Window | Milestones | Exit Criteria |
|---|---|---|---|
| **Phase 1: Core Backend & AI Interface** | Hours 0–4 | Config (`pydantic-settings`), SQLite DB + repositories, image upload validation, `BaseAIService` + `MockAIService`, `OllamaAIService` stub for teammate, `/health` & `/ai/status` | Upload endpoint rejects invalid/oversized files; `/health` reports DB & AI mode |
| **Phase 2: LangGraph Multi-Agent Pipelines** | Hours 4–9 | Implement `agents/prompts/*`, Battle LangGraph (Scout → Tactician → Critic → Chief Reviewer), Village LangGraph (Economy → War Scheduler → Chief Reviewer), deterministic Chief Reviewer rule checks, WebSocket trace broadcaster | Both graphs run end-to-end in `mock` mode and return valid Pydantic responses |
| **Phase 3: Tactical Command-Center Frontend** | Hours 9–16 | Initialize `shadcn/ui` components, dark military command-center theme (`#070B12` near-black, `#38BDF8`/`#2563EB` electric blue, emerald status, amber warnings), compact sidebar, Battle Intelligence workspace (dropzone, defense breakdown, agent debate view, confidence gauge, blueprint), Village Intelligence workspace (profile form, resource/builder Recharts charts, conflict alerts, upgrade priority table) | Full UI wired to live FastAPI + WebSocket backend with clear `DEMO MODE` banner when `is_mock=true` |
| **Phase 4: Teammate Ollama Integration & Sample Data** | Hours 16–20 | Plug in teammate's `OllamaAIService`, test with local Ollama models, refine prompts & JSON repair fallback, add realistic Clash of Clans sample base & village presets in `data/samples/` | Switching `COC_AI_MODE=ollama` executes live multi-agent inference cleanly |
| **Phase 5: Automated Tests & Demo Hardening** | Hours 20–24 | `pytest` suite (`tests/backend`, `tests/agents`), frontend `npm run build` + `lint`, Windows startup scripts, dry-run live demo rehearsal | All tests pass; clean startup on Windows; zero console or API errors |

---

## 9. UI Design Direction (Command-Center Aesthetic)

- **Palette:** Near-black obsidian canvas (`#06090F` / `#0B111B`), tactical slate panels (`#111827` with `1px` `#1E293B` borders), **Electric Blue** (`#38BDF8` / `#2563EB`) primary actions & telemetry highlights, **Emerald** (`#10B981`) verified/ready badges, **Amber** (`#F59E0B`) caution/demo-mode/conflict alerts, **Rose** (`#F43F5E`) critical blockers/rejected claims.
- **Layout:** Compact icon+label left rail (`War Room`, `Battle Intel`, `Village Intel`), persistent top telemetry bar showing Backend Health, Active AI Mode (`OLLAMA` vs `DEMO MOCK`), and TH Level.
- **Visualizations (Recharts + Framer Motion):** Defense Threat Radar/Bar breakdown, Confidence & Evidence Coverage ring, Resource Capacity vs Upgrade Cost bars, and live animated Agent Debate feed.
