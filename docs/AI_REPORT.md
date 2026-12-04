# AI War Room: status report (2026-12-04)

## 1. Speed: battle result in 19–27 s

Times measured on the laptop (RTX 4050, 6 GB), using a real upload through the API, with a TH12 enemy base:

| Run | Attacker | Time | Plan |
|---|---|---|---|
| 1 | TH12, air, 3 heroes | 27.4 s | Ice Hound / Electro Dragon push |
| 2 | TH12, ground, 2 heroes | 24.9 s | Super Giant / Miner / Bowler push |
| 3 | TH9, ground, King | 19.3 s | Barbarian / Lava Hound rush |

At the start of the work a run took about 75 s. Changes that cut the time:
- **One shared model.** Scout, Tactician and Critic now all run on `qwen3.5:4b` with the same context size. Ollama keeps that one model in VRAM, so switching agents costs 0 s instead of about 5 s. Only one 3 GB model fits in 6 GB.
- **Pre-loading.** Uploading a screenshot already loads the model and the defense detector, while the user fills in the form.
- **Shorter, capped outputs.** At most 3 phases and 2 critiques. The plan has no backup strategy. Thinking is off. The image sent to the model is shrunk to 1024 px.
- **Army counts done by code.** The LLM picks the units and roles. `fit_army` computes legal counts that fill the army camps, so no second LLM call is needed.

The per-agent split in a typical run: Scout ~5 s, Tactician 9–13 s, Critic 6–8 s. The first run after a cold start adds ~5 s. The slower alternatives `coc-scout-gemma3` and `coc-critic-phi4` are still built and can be switched on in `.env`.

## 2. Fake data removed

- **Mock mode.** The AI mode now defaults to `ollama`. Mock mode stays only for tests.
- **Village profile.** It now starts empty: "My village", TH1, no resources. The old made-up TH15 profile is still there, labelled "Example village (made-up data)", and only loads through `POST /api/v1/village/profile/example`.
- The Battle page has its own Attacker Town Hall dropdown, but it only offers TH12–17.
- **Kept, as you chose:** the sample war-base image, plus old runs and uploads.

## 3. Defense detector ("all town halls trained")

The trained YOLO11s detector (`models/coc_defenses.onnx`) gives the Scout its defense list. It replaces the vision LLM, which had been listing troops and traps as defenses.

| Town Hall | Result |
|---|---|
| TH13 | mAP50 0.996 |
| TH16 / TH17 | mAP50 0.94, recall 0.79 (was 0.52 / 0.38 before retraining) |
| TH12 (not in training data) | Mixed: found 4 of 7 Cannons and 5 X-Bows (the real maximum is 4), and missed the Town Hall |
| TH1–11, 14, 15, 18 | **Not trained.** No free labelled screenshots exist for these levels |

So **not every Town Hall is trained**. To get there:
- buy the full labelled dataset (about $50), or
- label your own screenshots in a tool like Roboflow, which needs your account.

That is your call. The detector also does not know 7 buildings: Archer Tower, Hidden Tesla, Monolith, Spell Tower, Firespitter, Multi-Archer and Ricochet Cannon.

## 4. Army rules (from game data)

`agents/graphs/army_rules.py` holds army camp space and spell space per Town Hall, housing for every troop and spell, and the Town Hall that unlocks each unit. The Chief Reviewer checks every plan against these rules and records every correction in the claim audit.

Corrections seen in live runs:
- 378 → 280 housing.
- Invented units removed (e.g. "Knight", "Lava Hound Summon").
- Locked units dropped (e.g. Electro Titan at TH12).
- Unavailable heroes removed.
- Fixed today: the plan now always includes hero roles. One live run had returned none.

## 5. Checks run

- Backend tests: 15 passed.
- Frontend lint: clean.
- Frontend build: OK (only the usual chunk-size warning).
- `/api/v1/ai/status`: all 5 agents connected.
- 3 live battle runs through the API: the results above.
- Full browser test: upload a screenshot, pick TH12 / Air / 3 heroes, press Start. The plan appeared in 27.5 s.
  4 more API runs then took 22–30 s, with no failures.
- **Bug found and fixed in the browser test.** The Critic got stuck repeating text until the model ran out of
  room, and the run failed after 187 s. Every text field is now capped at 500 characters (the longest good one
  seen was 439), and each model call stops at 1,500 tokens. A stuck model now stops in about 30 s instead of
  minutes, and a cut-off answer shows a clear "run it again" error.

## 6. Known limits

- **Plan quality.** Armies are always legal, but the 4B model sometimes picks odd mixes. For example, a "ground" plan included Lava Hounds, and one army had 1 Giant and 1 Hog Rider. Treat a plan as a draft.
- **Super troops** are treated as unlocked from TH11. The real game also requires a base-troop level.
- **Spells:** if the chosen spells take 2 slots each, one spell slot can stay empty.
- **Heroes and upgrades** cannot be edited in the frontend yet.
- **Nothing is committed.** `data/war_room.db` and `data/uploads/` were changed by test runs and should not be committed.
