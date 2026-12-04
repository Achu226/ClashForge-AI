# ClashForge War Room: Android bubble app

A floating ⚔ bubble over Clash of Clans. One tap captures the screen and the War Room backend on the laptop
decides what to do with it:

| Screen | Answer | Time (RTX 4050) |
|---|---|---|
| Enemy base (war or multiplayer) | Attack plan: draft from the Tactician, then the Critic and Chief's checked version | ~10 s draft, ~15 s checked |
| Your home village | Free builders and resources (the official API has neither) + next upgrades | ~3.5 s |
| Attack result screen | Review vs. the last plan: good points, mistakes, what to do next time | ~4–5 s |
| Anything else | "Open an enemy base, your village or an attack result" | ~3 s |

The bubble only shows inside Clash of Clans (with Usage access), and turns red with a "Game disconnected"
panel when the phone loses internet.

Android 8+ only. iPhone does not allow apps to draw over other apps or capture their screen.

## How it connects

The phone reaches the laptop backend **over USB**, not Wi-Fi: `adb reverse` forwards the phone's
`127.0.0.1:8000` to the laptop's `127.0.0.1:8000`. The backend stays on localhost, and the app only allows plain
HTTP to `127.0.0.1` / `localhost` (`res/xml/network_security_config.xml`).

## Run (laptop, PowerShell, from the repo root)

1. Start the backend and Ollama as usual (see the main README).
2. Plug in the phone with USB debugging on, then:

```powershell
& "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" reverse tcp:8000 tcp:8000
```

3. Install the app: `cd mobile; flutter install` (or copy `build\app\outputs\flutter-apk\app-release.apk` to the phone).
4. In the app, **Bubble** tab: allow **Display over other apps** and **Only inside Clash of Clans** (Usage access),
   tap **Start the bubble**, accept the screen-capture prompt. Town Hall and heroes come from your linked account.
   Usage access can also be granted over USB:
   `adb shell appops set com.clashforge.clashforge_mobile GET_USAGE_STATS allow`
5. Open Clash of Clans and tap the bubble on an enemy base, your village or an attack result.

`adb reverse` is lost when the cable is unplugged: run it again after reconnecting.

## Account link and reminders

The app can show your own account (Town Hall, heroes, troop/spell/pet/siege/equipment progress, clan, war stars),
fill in your Town Hall and heroes for the bubble, and colour its trim by your Town Hall level. It reads the
**official Clash of Clans API** through the laptop backend (`GET /api/v1/player/{tag}` and `/{tag}/war`).

1. Make a free key at developer.clashofclans.com → My Account → Create New Key. Allowed IP = the laptop's
   public IP (`curl https://api.ipify.org`). The key stops working if that IP changes (other Wi-Fi, hotspot).
2. Put it in the repo's `.env` as `COC_API_TOKEN=...` and restart the backend.
3. In the app: enter a player tag (in-game profile, starts with #) → **Link account**. Any account works; link
   several with **Add account** and switch with one tap. They are saved on the phone.
4. **Turn on reminders**: every hour the phone asks the backend about clan war (attacks left, preparation day)
   and sends builder / lab / pet tasks at most every 12 h. Tapping a reminder opens Clash of Clans.

Progress % compares your levels with the highest level in the game, not your Town Hall's cap. The API does not
expose builders, resources or your attack log: builders and resources come from the bubble reading your village
screen, and the **Attacks** tab lists the bubble's plans, its reviews of your attacks, and your attacks in the
current clan war (the only attacks the API gives).
Reminders only work while the laptop backend runs and the phone is on USB with `adb reverse`.

## Build and test

```powershell
cd mobile; flutter test; flutter build apk --release
```

If Gradle downloads time out on this network, set `$env:GRADLE_OPTS="-Djava.net.preferIPv4Stack=true"` first.

## Code

- `lib/main.dart`: settings screen (Flutter, war-room theme, backend online check); talks to native code over the `warroom` method channel.
- `assets/fonts/LilitaOne-Regular.ttf`: display font (SIL Open Font License, `assets/fonts/OFL.txt`), used by the Flutter screen and the native result panel. No Supercell art or fonts are used.
- `android/.../MainActivity.kt`: stores settings, asks for screen-capture consent, starts the service.
- `android/.../BubbleService.kt`: overlay bubble, MediaProjection capture (follows rotation), result panel,
  in-game-only check (UsageStatsManager), internet watch (ConnectivityManager).
- `android/.../WarRoomApi.kt`: upload, then the streamed analyze; formats plan, draft, village and review.
- `android/.../Reminders.kt`: hourly AlarmManager check, clan-war and builder-task notifications.
- Backend side of the bubble: `POST /api/v1/battle/analyze?stream=true` (NDJSON stages, `battle_service.bubble_steps`),
  `backend/app/ai/screen.py` (screen type by pixels, HUD crops), `GET /api/v1/battle/reviews`.
- Backend side: `backend/app/api/routes/player.py` (tests: `tests/backend/test_player_link.py`).

## Known limits

- Use it during war scouting, before you tap Attack: the draft plan takes ~10 s and the battle clock is 2:30.
- No auto-scout: the bubble works on a tap (analysing every frame would keep the laptop GPU busy).
- Attack-result detection was written without a real result-screen capture: the backend treats a screen with
  fewer than 5 detected defenses as a possible result and asks the vision model. If a result screen still shows
  enough of the base, you get a plan instead of a review.
- Screen boxes for the village HUD were measured on a 20:9 phone; other aspect ratios may need new boxes
  (`backend/app/ai/screen.py`).
- Anything else using the laptop GPU (e.g. detector training) makes runs several minutes long; the phone gives up after 5 minutes.
- The screen-capture permission must be granted again each time the bubble starts (Android rule).
- Clash of Clans' terms restrict third-party tools. This app only reads the screen and never touches the game, but use it at your own risk.
