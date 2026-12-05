# Security

## Reporting a problem

Please do not open a public issue for a security problem. Open a private
[security advisory](../../security/advisories/new) on this repository instead.

## How the War Room protects data

- **Runs on your laptop.** The backend listens on 127.0.0.1 only. The phone reaches it over USB (`adb reverse`) or
  through a Cloudflare tunnel; every request through the tunnel needs the War Room key (`WAR_ROOM_API_KEY`), and the
  key is only handed out over USB, never through the tunnel.
- **Login.** Google or email sign-in through Firebase. The backend checks each Firebase ID token against Google's
  public keys (RS256, audience and issuer checked) before it uses the user id.
- **User data.** Each user's data is stored in Supabase with row-level security on and no public policies: only the
  laptop's secret key can read or write it. Screenshots never leave the laptop.
- **CORS.** Only the local website origins, and only the methods and headers the apps send.
- **Uploads.** Image type and size are checked before a screenshot is saved.
- **Secrets.** `.env`, `frontend/.env.local` and `mobile/android/app/google-services.json` are git-ignored; CI runs
  gitleaks on every push.
