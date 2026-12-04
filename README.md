# ClashForge AI War Room

A multi-agent Clash of Clans assistant that runs on your own laptop (local Ollama models on the GPU) and talks to an
Android bubble app over USB. Tap the floating ⚔ bubble inside Clash of Clans and the War Room looks at your screen.

## Features

**In the game (floating bubble, Android)**
- **Enemy base → attack plan.** A trained defense detector marks the base in ~1 s: a green START HERE arrow on the
  weakest side and red rings on the defenses to kill or spell first (on/off switch in the app). The Tactician's plan
  arrives in ~10 s, checked by the Critic and Chief Reviewer in ~15 s: army, spells, heroes, phases, weak point.
- **Home village → builders and resources.** Free builders, gold, elixir, dark elixir and gems read from the screen
  in ~3 s, plus your account's main upgrades.
- **Attack result → review.** Stars, destruction, what went well, mistakes, what to do next time, compared with the
  plan you used.
- Only inside Clash of Clans: the bubble hides when you leave the game. Turns red and says so when the phone loses
  internet (the game disconnects).

**In the app**
- Several Clash of Clans accounts (player tag), one tap to switch; Town Hall and heroes come from the account.
- Builders and resource tiles, Town Hall progress, main upgrades (heroes, lab, pets, equipment).
- Base layout links: save links, tap to open them in Clash of Clans and copy the layout.
- Attack history: every plan and reviewed attack; clan war attacks from the official API.
- Clan war and upgrade reminders (hourly notifications).

**Agents** (LangGraph, `agents/graphs`): Scout (YOLO defense detector), Battle Tactician, Critic, Chief Reviewer
(rules in code: legal armies, Town Hall unlocks), Economy and War Scheduler for village planning.

## Quick start (Windows)

Double-click **`start.bat`**. It installs what is missing (uv, Ollama, Android platform-tools via winget), downloads
the local models (~8 GB the first time), builds the `coc-*` agent models, sets up the Python backend, links a phone
on USB (`adb reverse tcp:8000 tcp:8000`) and starts the War Room on http://127.0.0.1:8000. Run it again any time: it
skips what is done.

Then put your Clash of Clans API key in `.env` (`COC_API_TOKEN`, from developer.clashofclans.com, allowed IP = your
public IP) for the account link.

Needs: Windows 10/11 with winget, an NVIDIA GPU with 6 GB+ (tested on an RTX 4050 laptop), 16 GB RAM, ~15 GB disk.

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

## Known limits

- The detector was trained on TH13 and a few TH16/17 bases and knows 16 defense types.
- Marks are drawn where the base was when you tapped: panning or zooming the game moves the base, not the marks.
- The official API has no building levels, so building and wall upgrades are not listed.
- The backend is reached over USB only (`adb reverse`), never exposed on Wi-Fi.
