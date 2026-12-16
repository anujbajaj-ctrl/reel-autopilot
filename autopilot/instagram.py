"""Publishes a local MP4 as an Instagram Reel through Meta's official API (resumable upload).

Needs a Business/Creator account linked to a Facebook Page, and INSTAGRAM_USER_ID + INSTAGRAM_ACCESS_TOKEN in .env.

    python -m autopilot.instagram --check                          checks the login, posts nothing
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


def credentials():
    user, token = env("INSTAGRAM_USER_ID"), env("INSTAGRAM_ACCESS_TOKEN")
    if not (user and token):
        raise SystemExit('Instagram is not connected yet: fill INSTAGRAM_USER_ID and INSTAGRAM_ACCESS_TOKEN in .env (README, "Connect Instagram"). '
                         "The finished video is in output/.")
    return user, token


def call(method, url, token, params=None, data=None, headers=None):
    """The token travels in a header, never in the URL, so it cannot end up in a log."""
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
        raise SystemExit(f"Instagram said no ({err.code}): {detail[:600]}")


def check():
    user, token = credentials()
    me = call("GET", f"{GRAPH}/{user}", token, {"fields": "username"})
    if me["username"] != CONFIG["handle"].lstrip("@"):
        raise SystemExit(f"This login is for @{me['username']}, but config.json says {CONFIG['handle']}. Stopped.")
    return user, token


def publish_reel(video, caption):
    """Uploads, waits for processing, publishes. Returns the link of the live reel."""
    if any(r["status"] == "posted" and r["slug"] == video.stem for r in history()):
        raise SystemExit(f"{video.stem} was already posted. Not posting it twice.")
    user, token = check()
    box = call("POST", f"{GRAPH}/{user}/media", token, {
        "media_type": "REELS", "upload_type": "resumable", "caption": caption,
        "share_to_feed": str(CONFIG["instagram"]["shareToFeed"]).lower(),
        "thumb_offset": "2300",  # cover = the finished hook; the very first frame is still empty
        "is_ai_generated": "true",  # the voice and script are AI, so the post carries Instagram's AI label
    })
    data = video.read_bytes()
    call("POST", f"https://rupload.facebook.com/ig-api-upload/{VERSION}/{box['id']}", token, data=data,
         headers={"Authorization": f"OAuth {token}", "offset": "0", "file_size": str(len(data)), "Content-Type": "application/octet-stream"})
    for _ in range(40):
        status = call("GET", f"{GRAPH}/{box['id']}", token, {"fields": "status_code,status"})
        if status["status_code"] == "FINISHED":
            break
        if status["status_code"] in ("ERROR", "EXPIRED"):
            raise SystemExit(f"Instagram could not process the video: {status.get('status')}")
        time.sleep(15)
    else:
        raise SystemExit("Instagram was still processing after 10 minutes. Nothing was published.")
    media = call("POST", f"{GRAPH}/{user}/media_publish", token, {"creation_id": box["id"]})
    link = call("GET", f"{GRAPH}/{media['id']}", token, {"fields": "permalink"}).get("permalink", media["id"])
    log(f"posted: {link}")
    return link


def main():
    if sys.argv[1:] == ["--check"]:
        check()
        log(f"Instagram login works for {CONFIG['handle']}. Nothing was posted.")
    elif len(sys.argv) == 2:
        video = Path(sys.argv[1])
        link = publish_reel(video, video.with_name(video.stem + ".caption.txt").read_text(encoding="utf-8").strip())
        topic = next((r["topic"] for r in reversed(history()) if r["slug"] == video.stem), video.stem)
        save_history(topic=topic, slug=video.stem, status="posted", link=link)
    else:
        raise SystemExit(__doc__)


if __name__ == "__main__":
    main()
