# Local agent models (Ollama)

One model per agent, sized for a 6 GB GPU. Only one ~3 GB model fits in VRAM, so the three battle agents share
one base (qwen3.5:4b, same context size): Ollama keeps that runner loaded and switching costs 0 s instead of ~5 s.

| Agent | Model | Base |
|---|---|---|
| Scout | `coc-scout` | qwen3.5:4b (vision) |
| Battle Tactician | `coc-tactician` | qwen3.5:4b |
| Critic | `coc-critic` | qwen3.5:4b |
| Economy | `coc-economy` | qwen3:4b |
| War Scheduler | `coc-war-scheduler` | llama3.2:3b |
| Chief Reviewer | Python rules in `agents/graphs/*` | none |
| Scout defense counts | `models/coc_defenses.onnx` (YOLO11s, trained in `E:\coc-detector`) | onnxruntime, CPU |

## Setup (Windows PowerShell, from the repo root)

```powershell
ollama pull qwen3.5:4b; ollama pull gemma3:4b; ollama pull phi4-mini; ollama pull qwen3:4b; ollama pull llama3.2:3b
backend\.venv\Scripts\python.exe ollama\make_dataset.py   # few-shot examples, checked against the Pydantic schemas
.\ollama\build.ps1                                       # creates the coc-* models
```

Then set `COC_AI_MODE=ollama` and the `OLLAMA_*_MODEL` lines in `.env` (see `.env.example`).
`GET /api/v1/ai/status` reports each agent's model and whether it is installed.

Ollama server settings for speed (Windows user variables, then restart the Ollama tray app):

```powershell
[Environment]::SetEnvironmentVariable('OLLAMA_NUM_PARALLEL','2','User')      # bubble village reads while a plan runs
[Environment]::SetEnvironmentVariable('OLLAMA_FLASH_ATTENTION','1','User')
[Environment]::SetEnvironmentVariable('OLLAMA_KEEP_ALIVE','2h','User')       # no 5 s reload after 15 idle minutes
```

## How it is wired

- `backend/app/ai/ollama_service.py` picks the model per agent, sends the agent's Pydantic JSON schema as
  Ollama `format` (structured output, so responses always validate), passes the graph's `context` data to the
  model, and turns off thinking for the Qwen models.
- Instructions live in `agents/prompts/system_prompts.py`; the Modelfiles only set base model, context
  (8192) and temperature. Examples come from `make_dataset.py`.

## Known limits (measured on a laptop RTX 4050)

- Village run ~15-20 s. Battle run ~15 s end to end on a TH17 base from the phone (warm, 2 runs): detector
  0.7 s, Tactician ~9 s, Critic ~4.6 s. The phone gets the Tactician's plan at ~10 s (`/analyze?stream=true`) and
  the checked result at ~15 s. Was 21-24 s; what changed: per-field length caps plus "telegraph style" prompts
  (Tactician ~400 -> ~350 tokens, Critic ~300 -> ~150), shorter lists (army 4 slots, fit_army fills the camps),
  and no vision LLM description when the detector works: the Scout report is the detector's defenses plus
  code-counted weak sectors. The vision description, run alongside the Tactician, cost ~2.5 s (shared GPU) and
  its Town Hall guess was wrong (TH17 base read as TH8 when told the attacker's TH, TH13 without). Output is ~50 tok/s on this GPU (4-bit 4B model), so the floor is
  the number of tokens written. The first run after a cold start adds ~5 s.
- Home village screen (bubble): builders and resources read from two HUD crops in ~3 s (12/12 correct on phone
  captures; the full screen gave wrong builder counts). The screen type is decided by pixels
  (`backend/app/ai/screen.py`), because the vision LLM "read" resources off the Supercell loading screen.
- Alternatives, slower because each switch reloads the GPU (~5 s each): `coc-scout-gemma3` (gemma3:4b) and
  `coc-critic-phi4` (phi4-mini); set them in `.env` with `OLLAMA_SCOUT_MODEL` / `OLLAMA_CRITIC_MODEL`.
- Small models make factual mistakes (wrong affordability, invented lab conflicts, over-capacity armies).
  The village Chief recomputes conflicts and affordability in Python. The battle graph checks every
  Tactician army against game data (`agents/graphs/army_rules.py`: housing, spell space, real unit names,
  Town Hall unlock levels, available heroes). The LLM picks units and roles; code (`fit_army`) recomputes the
  counts so the army is legal and fills the camps, with no second LLM call. The Chief rejects whatever is
  still wrong. Every correction is logged in `claim_audit`.
- The Scout's defense list comes from the trained detector, not from the vision LLM (which listed troops
  and traps as defenses). The detector knows 16 classes (no Archer Tower, Hidden Tesla, Monolith, Spell
  Tower, Firespitter, Multi-Archer, Ricochet Cannon) and was trained on TH13 + a few TH16/17 bases only.
- Every LLM text field is capped at 500 characters and each call at 1,500 output tokens: a live Critic once
  looped inside a string until the context was full (187 s, then invalid JSON).
- Super troops are treated as unlocked from TH11 (the real rule also needs a base-troop level).
- When the chosen spells cannot fill the last spell slot exactly (e.g. only 2-space spells), one slot stays empty.
