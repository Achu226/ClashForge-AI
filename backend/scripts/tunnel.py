"""Phone away from USB: put the War Room on the internet through a Cloudflare quick tunnel (no account needed).

- First run adds a random WAR_ROOM_API_KEY and WAR_ROOM_RELAY_TOPIC to .env (every remote request needs the key).
- The tunnel address changes each start: it is saved for pairing (data/tunnel_url.txt) and published, signed with
  the key, to a private ntfy.sh topic. The phone reads it there when the old address stops answering, and only
  trusts it when the signature matches its key, so nobody who learns the topic can send it elsewhere.
- Pair once: phone on USB, open the app (it reads the key and topic from /api/v1/connect).

Run: backend\\.venv\\Scripts\\python.exe backend\\scripts\\tunnel.py   (start.bat does it)
"""

import hashlib
import hmac
import re
import secrets
import shutil
import subprocess
import sys
import threading
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ENV = ROOT / ".env"
URL_FILE = ROOT / "data" / "tunnel_url.txt"
TUNNEL_URL = re.compile(r"https://[-a-z0-9]+\.trycloudflare\.com")
REPUBLISH_S = 6 * 3600  # ntfy.sh keeps a message 12 h


def env_value(name: str) -> str | None:
    if not ENV.exists():
        return None
    for line in ENV.read_text(encoding="utf-8").splitlines():
        if line.startswith(name + "="):
            return line.split("=", 1)[1].strip() or None
    return None


def ensure_secrets() -> tuple[str, str]:
    """Key and topic from .env; created once (appended, nothing else in .env changes)."""
    add = {}
    if not env_value("WAR_ROOM_API_KEY"):
        add["WAR_ROOM_API_KEY"] = secrets.token_urlsafe(32)
    if not env_value("WAR_ROOM_RELAY_TOPIC"):
        add["WAR_ROOM_RELAY_TOPIC"] = "clashforge-" + secrets.token_hex(12)
    if add:
        text = ENV.read_text(encoding="utf-8") if ENV.exists() else ""
        nl = "\r\n" if "\r\n" in text else "\n"
        lines = "".join(f"{k}={v}{nl}" for k, v in add.items())
        ENV.write_text(text + ("" if not text or text.endswith("\n") else nl) + lines, encoding="utf-8", newline="")
        print("Added", ", ".join(add), "to .env (restart the backend so it reads them).")
    return env_value("WAR_ROOM_API_KEY"), env_value("WAR_ROOM_RELAY_TOPIC")  # type: ignore[return-value]


def signed(url: str, key: str) -> str:
    return f"{url} {hmac.new(key.encode(), url.encode(), hashlib.sha256).hexdigest()}"


def publish(url: str, key: str, topic: str) -> None:
    req = urllib.request.Request(f"https://ntfy.sh/{topic}", data=signed(url, key).encode(), method="POST",
                                 headers={"Title": "ClashForge War Room address", "Priority": "min"})
    try:
        urllib.request.urlopen(req, timeout=15).close()
        print("Address sent to the phone relay.")
    except OSError as e:  # the tunnel still works; the phone just cannot learn a changed address until paired
        print("Could not reach ntfy.sh:", e)


def cloudflared() -> str:
    exe = shutil.which("cloudflared")
    if exe:
        return exe
    for p in (Path(r"C:\Program Files (x86)\cloudflared\cloudflared.exe"), Path(r"C:\Program Files\cloudflared\cloudflared.exe")):
        if p.exists():
            return str(p)
    sys.exit("cloudflared is missing: run  winget install -e --id Cloudflare.cloudflared")


def main() -> None:
    key, topic = ensure_secrets()
    exe = cloudflared()
    while True:  # cloudflared stops (network gone, laptop slept too long): start again with a new address
        proc = subprocess.Popen([exe, "tunnel", "--no-autoupdate", "--url", "http://127.0.0.1:8000"],
                                stderr=subprocess.PIPE, text=True, encoding="utf-8", errors="replace")
        url = None
        for line in proc.stderr:  # type: ignore[union-attr]
            m = TUNNEL_URL.search(line)
            if m and not url:
                url = m.group(0)
                URL_FILE.parent.mkdir(parents=True, exist_ok=True)
                URL_FILE.write_text(url, encoding="utf-8")
                print("War Room on the internet:", url)
                publish(url, key, topic)

                def republish(u: str = url) -> None:
                    while proc.poll() is None:
                        time.sleep(REPUBLISH_S)
                        if proc.poll() is None:
                            publish(u, key, topic)

                threading.Thread(target=republish, daemon=True).start()
        proc.wait()
        URL_FILE.unlink(missing_ok=True)
        print("Tunnel stopped; restarting in 10 s.")
        time.sleep(10)


if __name__ == "__main__":
    main()
