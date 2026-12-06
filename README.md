<div align="center">

<img src="frontend/public/assets/brand/clashforge-logo.png" alt="ClashForge AI" width="560">

### ⚔️ Your personal War Room for Clash of Clans: five AI agents, one tap ⚔️

[![CI](https://github.com/Achu226/ClashForge-AI/actions/workflows/ci.yml/badge.svg)](https://github.com/Achu226/ClashForge-AI/actions/workflows/ci.yml)
![Local AI](https://img.shields.io/badge/AI-100%25%20local%20(Ollama)-F7C548?style=for-the-badge&labelColor=6B4226)
![Agents](https://img.shields.io/badge/LangGraph-5%20agents-E85CE8?style=for-the-badge&labelColor=6B4226)
![Detector](https://img.shields.io/badge/YOLO11-defense%20detector-D9342B?style=for-the-badge&labelColor=6B4226)
<br>
![Python](https://img.shields.io/badge/Python-3.13-6DBE2F?style=for-the-badge&logo=python&logoColor=white&labelColor=3B7A10)
![FastAPI](https://img.shields.io/badge/FastAPI-backend-6DBE2F?style=for-the-badge&logo=fastapi&logoColor=white&labelColor=3B7A10)
![Flutter](https://img.shields.io/badge/Flutter-Android%20app-9A8CFF?style=for-the-badge&logo=flutter&logoColor=white&labelColor=4B3F99)
![React](https://img.shields.io/badge/React-war%20room%20site-9A8CFF?style=for-the-badge&logo=react&logoColor=white&labelColor=4B3F99)

**[⚔️ Attack](#attack)** · **[🏰 Village](#village)** ·
**[🧙 Agents](#agents)** · **[🛠️ Quick start](#quick-start-windows)** ·
**[📱 Phone app](#phone-app)** · **[🔒 Security](SECURITY.md)**

</div>

---

ClashForge runs on **your own laptop** (local Ollama models on the GPU, nothing sent to a cloud AI) and talks to an
Android bubble app, over USB or, away from the laptop, through a private internet tunnel. Tap the floating **⚔
bubble** inside Clash of Clans and the War Room looks at your screen: an enemy base, your village or an attack result.

## 🗺️ One tap, three jobs

```mermaid
flowchart LR
    T(["⚔ Bubble tap<br/>in Clash of Clans"]) --> S{"What is<br/>on screen?"}
    S -->|Enemy base| D["🎯 Scout<br/>YOLO detector, ~1 s"]
    D --> M["🟢 START HERE arrow<br/>🔴 threat rings"]
    D --> TA["🧠 Tactician<br/>plan, ~10 s"]
    TA --> C["🛡️ Critic + 👑 Chief<br/>checked plan, ~15 s"]
    S -->|Home village| V["🏰 Builders and<br/>resources, ~3 s"]
    S -->|Attack result| R["📜 Review: good,<br/>mistakes, next time"]
```

<a id="attack"></a>

## ⚔️ Attack: enemy base → plan in ~10 s

- A trained defense detector marks the base in **~1 s**: a green **START HERE** arrow on the weakest side and red
  rings on the defenses to kill or spell first (on/off switch in the app).
- The Tactician's plan arrives in **~10 s**, checked by the Critic and Chief Reviewer in **~15 s**: army, spells,
  heroes, phases and the weak point.
- After the attack, tap on the result screen: stars, destruction, what went well, mistakes and what to do next
  time, compared with the plan you used.

<a id="village"></a>

## 🏰 Home village → builders and resources

- Free builders, gold, elixir, dark elixir and gems read from the screen in **~3 s**, plus your account's main
  upgrades.
- The bubble only lives inside Clash of Clans: it hides when you leave the game, and turns red when the phone loses
  internet (the game disconnects).

## 📱 In the app

| | |
|---|---|
| 👥 **Accounts** | Several Clash of Clans accounts (player tag), one tap to switch; Town Hall and heroes come from the account. |
| 💰 **Village** | Builders and resource tiles, Town Hall progress, main upgrades (heroes, lab, pets, equipment). |
| 🛡️ **Bases** | War, farming and hybrid layouts for Town Hall 5-19 with pictures. COPY BASE opens the layout in Clash of Clans; SAVE puts the picture in Pictures/ClashForge. TH9-17 layouts get an AI score with pros and cons (weak side, big defenses deep or not, Air Defense cover, Town Hall placement) and a BEST badge per Town Hall. |
| 🔗 **Your layouts** | Save layout links, tap to open them in Clash of Clans and copy the layout. |
| 🧙 **Agents** | The 5 agents, their job, and how long each took (last run, average of the last 20). |
| 📜 **History** | Every plan and reviewed attack; clan war attacks from the official API. |
| 🔔 **Reminders** | Clan war and upgrade reminders (hourly notifications). |

<a id="agents"></a>

## 🧙 The war council (agents)

LangGraph graphs in [`agents/graphs`](agents/graphs); models in [`ollama/`](ollama/README.md).

| Agent | Job | Runs on |
|---|---|---|
| 🎯 **Scout** | Finds and places every defense; reads your village HUD | YOLO11 detector (`models/coc_defenses.onnx`) + `coc-scout` (qwen3.5:4b vision) |
| 🧠 **Battle Tactician** | Army, spells, heroes, entry point, attack phases | `coc-tactician` (qwen3.5:4b) |
| 🛡️ **Critic** | Stress-tests the plan: traps, risks, wrong assumptions; reviews finished attacks | `coc-critic` (qwen3.5:4b) |
| 👑 **Chief Reviewer** | Final word: legal armies, Town Hall unlocks, available heroes | Rules in Python |
| 💰 **Economy** | Village upgrade order for your resources | `coc-economy` (qwen3:4b) |
| 📅 **War Scheduler** | When to attack and upgrade around clan wars | `coc-war-scheduler` (llama3.2:3b) |

## Quick start (Windows)

Double-click **`start.bat`**. It installs what is missing (uv, Ollama, Android platform-tools via winget), downloads
the local models (~8 GB the first time), builds the `coc-*` agent models, sets up the Python backend, links a phone
on USB (`adb reverse tcp:8000 tcp:8000`) and starts the War Room on http://127.0.0.1:8000. Run it again any time: it
skips what is done.

Then put your Clash of Clans API key in `.env` (`COC_API_TOKEN`, from developer.clashofclans.com, allowed IP = your
public IP) for the account link.

Needs: Windows 10/11 with winget, an NVIDIA GPU with 6 GB+ (tested on an RTX 4050 laptop), 16 GB RAM, ~15 GB disk.

## Phone away from the laptop (internet tunnel)

`start.bat` also opens a Cloudflare quick tunnel (`cloudflared`, installed with winget) in its own window. Pair once:
phone on USB, open the app; it saves the tunnel address and a secret key. Unplugged, the bubble, widget and reminders
reach the War Room through the tunnel. Every request from outside the laptop needs the key (`WAR_ROOM_API_KEY`,
created in `.env` on first run), and pairing only works over USB. The quick-tunnel address changes when the tunnel
restarts: the laptop posts the new one, signed with the key, to a private ntfy.sh topic the phone reads. The laptop
must be on with `start.bat` running.

## Google login and user data (Firebase + Supabase)

The app signs in with Google through Firebase and sends the Firebase ID token with every War Room call (also from the
bubble). The laptop checks the token against Google's keys and keeps that user's data in Supabase: profile, linked
accounts with their fetched player data, village readings, battle plans, attack reviews, village plans (tables in
`backend/supabase/schema.sql`, row-level security on, only the laptop's secret key can read them). Screenshots stay on
the laptop. Set `FIREBASE_PROJECT_ID`, `SUPABASE_URL` and `SUPABASE_SECRET_KEY` in `.env` and put the Firebase
`google-services.json` in `mobile/android/app/`. With them unset, there is no login and data stays in the local SQLite
file. Through the tunnel, a signed-in user is required; the laptop's own website works without one (user `local`).

## Base layouts

`backend\.venv\Scripts\python.exe backend\scripts\fetch_layouts.py` downloads one war, farming and hybrid base per
Town Hall (5-19) from [clashofclans-layouts.com](https://clashofclans-layouts.com) into `data/layouts/`, then
`backend\scripts\rate_layouts.py` scores them. The layouts and pictures belong to that site and the players who built
them; each entry keeps its source page.

## Phone app

Flutter + Kotlin in `mobile/`. Build and install with the phone on USB (USB debugging on):

```powershell
cd mobile
flutter build apk --release
adb install -r build\app\outputs\flutter-apk\app-release.apk
```

In the app: Bubble tab → START THE BUBBLE → allow "Share entire screen". Details: [mobile/README.md](mobile/README.md).

## Development

```powershell
backend\.venv\Scripts\python.exe -m pytest tests -q     # backend + agent tests
cd mobile; flutter test                                  # app tests
```

- Architecture and API: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Local models, timings, known limits: [ollama/README.md](ollama/README.md)
- `COC_AI_MODE=mock` in `.env` runs scripted answers without a GPU (tests, offline demo).
- The web dashboard in `frontend/` (React + Vite): `npm install`, then `npm run dev`.

## Accessibility

- The website passes an axe-core audit with 0 violations on all 9 pages (login, signup, password reset, home, War
  Camp, Builder's Forge, Agent War Room, Chief's Hall, monitor): labelled inputs, one `h1` and ordered headings per
  page, `main` landmarks, readable contrast, keyboard-reachable scroll areas, alt text on images.
- `npm run lint` enforces this with `eslint-plugin-jsx-a11y` (strict rules), and CI runs it on every push.
- The phone app uses large text and chunky touch targets, and its custom buttons and toggles carry Flutter
  `Semantics` (button, enabled, selected) for TalkBack.

## Continuous integration

`.github/workflows/ci.yml` runs on every push: backend and agent tests (pytest, mock AI), website lint
(accessibility included), typecheck, build and tests, phone app `flutter analyze` and tests, and a gitleaks secret
scan. Security notes: [SECURITY.md](SECURITY.md).

## Known limits

- The detector was trained on TH13 and a few TH16/17 bases and knows 16 defense types.
- Marks follow the base when you pan or zoom (image tracking about 6 times a second); they fade out if the screen
  changes to something else and come back when the base does.
- The detector misreads TH5-8 and TH18-19 bases, so those layouts get no AI score. Attack plans go up to TH17.
- The official API has no building levels, so building and wall upgrades are not listed.
- The backend listens on 127.0.0.1 only; the phone reaches it over USB (`adb reverse`) or the keyed tunnel.

This material is unofficial and is not endorsed by Supercell. For more information see Supercell's Fan Content
Policy: www.supercell.com/fan-content-policy.
