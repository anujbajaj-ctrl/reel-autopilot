"""Publishes a finished local MP4 as an Instagram Reel through Meta's official API (Unified Login, no Facebook Page needed).

Needs a Business/Creator account and INSTAGRAM_ACCESS_TOKEN in .env.

    python -m autopilot.instagram --check                          checks the login, posts nothing
    python -m autopilot.instagram --test output/<slug>.mp4         uploads and processes the video, but does not publish it
    python -m autopilot.instagram output/<slug>.mp4                posts a finished reel with output/<slug>.caption.txt
"""
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from .common import CONFIG, env, history, log, save_history

VERSION = CONFIG["instagram"]["apiVersion"]
GRAPH = f"https://graph.facebook.com/{VERSION}"


def connected():
    return bool(env("INSTAGRAM_ACCESS_TOKEN"))


def get_token():
    token = env("INSTAGRAM_ACCESS_TOKEN")
    if not token:
        raise SystemExit('Instagram is not connected yet: fill INSTAGRAM_ACCESS_TOKEN in .env (README, "Connect Instagram"). '
                         "The finished video is in output/.")
    return token


def call(method, url, token, params=None, data=None, headers=None):
    """The token travels in a header, never in the URL, and is removed from error messages."""
    if params and method == "GET":
        url += "?" + urllib.parse.urlencode(params)
    elif params:
        data = urllib.parse.urlencode(params).encode()
    req = urllib.request.Request(url, data=data, method=method, headers={"Authorization": f"Bearer {token}", **(headers or {})})
    try:
        with urllib.request.urlopen(req, timeout=300) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as err:
        detail = err.read().decode("utf-8", "replace").replace(token, "***")
        # 5xx is no clear answer, so callers must not read it as "nothing happened"
        raise (ConnectionError if err.code >= 500 else SystemExit)(f"Instagram said no ({err.code}): {detail[:600]}")


def check():
    token = get_token()
    accounts = call("GET", f"{GRAPH}/me/assigned_instagram_accounts", token, {"fields": "id,username"})["data"]
    handle = CONFIG["handle"].lstrip("@")
    user = next((a["id"] for a in accounts if a.get("username") == handle), None)
    if not user:
        raise SystemExit(f"This key is for {[a.get('username') for a in accounts]}, but config.json says {CONFIG['handle']}. Stopped.")
    return user, token


def prepare(video, caption, cover_at):
    """Everything up to the publish button: returns the user, token and the id of the processed video."""
    user, token = check()
    data = video.read_bytes()
    for attempt in range(1, 5):  # nothing is live before media_publish, so a failed upload is safe to redo
        try:
            box = call("POST", f"{GRAPH}/{user}/media", token, {
                "media_type": "REELS", "upload_type": "resumable", "caption": caption,
                "share_to_feed": str(CONFIG["instagram"]["shareToFeed"]).lower(),
                "thumb_offset": str(int(cover_at * 1000)),  # cover = the finished hook; the very first frame is still empty
                "is_ai_generated": "true",  # the voice and script are AI, so the post carries Instagram's AI label
            })
            # Instagram's upload server now and then answers "ProcessingFailedError" and takes the same file a minute later
            call("POST", f"https://rupload.facebook.com/ig-api-upload/{VERSION}/{box['id']}", token, data=data,
                 headers={"Authorization": f"OAuth {token}", "offset": "0", "file_size": str(len(data)), "Content-Type": "application/octet-stream"})
            for _ in range(40):
                status = call("GET", f"{GRAPH}/{box['id']}", token, {"fields": "status_code,status"})
                if status["status_code"] == "FINISHED":
                    return user, token, box["id"]
                if status["status_code"] in ("ERROR", "EXPIRED"):
                    raise SystemExit(f"Instagram could not process the video: {status.get('status')}")
                time.sleep(15)
            raise SystemExit("Instagram was still processing after 10 minutes.")
        except (SystemExit, OSError, ValueError) as err:
            if attempt == 4:
                raise SystemExit(f"Upload failed 4 times, nothing was published. Last answer: {err}")
            log(f"upload try {attempt} failed ({str(err)[:160]}); trying again in a minute")
            time.sleep(60)


def publish_reel(video, caption, cover_at=2.3):
    """Uploads, waits for processing, publishes. Returns the link of the live reel."""
    if any(r["status"] == "posted" and r["slug"] == video.stem for r in history()):
        raise SystemExit(f"{video.stem} was already posted. Not posting it twice.")
    user, token, box = prepare(video, caption, cover_at)
    try:
        media = call("POST", f"{GRAPH}/{user}/media_publish", token, {"creation_id": box})
    except (OSError, ValueError) as err:  # no clear answer: it may be live, so never retry this one automatically
        topic = next((r["topic"] for r in reversed(history()) if r["slug"] == video.stem), video.stem)
        save_history(topic=topic, slug=video.stem, status="unclear", link=None)
        raise SystemExit(f"The connection broke while publishing ({err}). Look at the profile before posting {video.stem} again.")
    try:
        link = call("GET", f"{GRAPH}/{media['id']}", token, {"fields": "permalink"}).get("permalink", media["id"])
    except (SystemExit, OSError, ValueError):  # it is live; only the link could not be read
        link = media["id"]
    log(f"posted: {link}")
    return link


def main():
    if sys.argv[1:] == ["--check"]:
        check()
        log(f"Instagram login works for {CONFIG['handle']}. Nothing was posted.")
    elif len(sys.argv) == 3 and sys.argv[1] == "--test":
        video = Path(sys.argv[2])
        prepare(video, video.with_name(video.stem + ".caption.txt").read_text(encoding="utf-8").strip(), 2.3)
        log("Instagram accepted and processed the video. It was NOT published.")
    elif len(sys.argv) == 2:
        video = Path(sys.argv[1])
        link = publish_reel(video, video.with_name(video.stem + ".caption.txt").read_text(encoding="utf-8").strip())
        topic = next((r["topic"] for r in reversed(history()) if r["slug"] == video.stem), video.stem)
        save_history(topic=topic, slug=video.stem, status="posted", link=link)
    else:
        raise SystemExit(__doc__)


if __name__ == "__main__":
    main()
