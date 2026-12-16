"""Settings, secrets and the run history."""
import json
import os
import sys
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONFIG = json.loads((ROOT / "config.json").read_text(encoding="utf-8"))
HISTORY = ROOT / "history.json"
for stream in (sys.stdout, sys.stderr):  # Windows consoles default to a code page without Hindi or emoji
    if hasattr(stream, "reconfigure"):
        stream.reconfigure(encoding="utf-8", errors="replace")


def _read_env(path):
    values = {}
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            key, sep, value = line.partition("=")
            if sep and not key.strip().startswith("#") and value.strip():
                values[key.strip()] = value.strip().strip("\"'")
    return values


# .env in this repo wins; the neighbouring reel-studio/.env is a fallback so the ElevenLabs key is not stored twice.
_ENV = {**_read_env(ROOT.parent / "reel-studio" / ".env"), **_read_env(ROOT / ".env")}


def env(key):
    return os.environ.get(key) or _ENV.get(key)


def replace_env(key, value):
    """Updates one line of .env (a renewed key) and keeps the rest as it is."""
    path = ROOT / ".env"
    lines = path.read_text(encoding="utf-8").splitlines() if path.exists() else []
    kept = [f"{key}={value}" if line.partition("=")[0].strip() == key else line for line in lines]
    if f"{key}={value}" not in kept:
        kept.append(f"{key}={value}")
    tmp = path.with_name(".env.tmp")
    tmp.write_text("\n".join(kept) + "\n", encoding="utf-8")
    tmp.replace(path)
    _ENV[key] = value


def log(message):
    print(f"[reel-autopilot] {message}", flush=True)


def history():
    return json.loads(HISTORY.read_text(encoding="utf-8")) if HISTORY.exists() else []


def save_history(**row):
    rows = history() + [{"at": datetime.now().isoformat(timespec="seconds"), **row}]
    HISTORY.write_text(json.dumps(rows, ensure_ascii=False, indent=1), encoding="utf-8")


def waiting():
    """The oldest finished reel that is not posted yet, or None. A reel with an unclear post is never picked."""
    last = {}
    for r in history():
        last[r["slug"]] = r
    rows = [r for r in last.values() if r["status"] == "ready" and (ROOT / "output" / f"{r['slug']}.mp4").exists()]
    return min(rows, key=lambda r: r["at"]) if rows else None


def used_topics():
    return {r["topic"] for r in history() if r["status"] in ("posted", "ready", "unclear")}
