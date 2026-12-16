"""Publishes a finished MP4 as an Instagram Reel through Meta's official API (Instagram Login, no Facebook Page needed).

Instagram fetches the video from a public link, so the file is first pushed to this repo on GitHub.
Needs a Business/Creator account and INSTAGRAM_ACCESS_TOKEN in .env.

    python -m autopilot.instagram --check                          checks the login, posts nothing
    python -m autopilot.instagram --test output/<slug>.mp4         uploads and processes the video, but does not publish it
    python -m autopilot.instagram output/<slug>.mp4                posts a finished reel with output/<slug>.caption.txt
"""
import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from .common import CONFIG, ROOT, env, history, log, replace_env, save_history

VERSION = CONFIG["instagram"]["apiVersion"]
GRAPH = f"https://graph.instagram.com/{VERSION}"


def connected():
    return bool(env("INSTAGRAM_ACCESS_TOKEN"))


def get_token():
    token = env("INSTAGRAM_ACCESS_TOKEN")
    if not token:
        raise SystemExit('Instagram is not connected yet: fill INSTAGRAM_ACCESS_TOKEN in .env (README, "Connect Instagram"). '
                         "The finished video is in output/.")
    return token


def renew(token):
    """A token lives 60 days. Every posting run asks for a fresh one, so it never runs out while the schedule is on."""
    try:
        new = call("GET", "https://graph.instagram.com/refresh_access_token", token, {"grant_type": "ig_refresh_token", "access_token": token})
    except (SystemExit, OSError, ValueError) as err:  # for example: the token is less than a day old
        log(f"key not renewed this time, using the current one ({str(err)[:200]})")
        return token
    if new["access_token"] != token:
        replace_env("INSTAGRAM_ACCESS_TOKEN", new["access_token"])
    log(f"key renewed for {new.get('expires_in', 0) // 86400} days")
    return new["access_token"]


def call(method, url, token, params=None, data=None, headers=None):
    """The token travels in a header (only the renewal call needs it in the URL) and is removed from error messages."""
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
    me = call("GET", f"{GRAPH}/me", token, {"fields": "user_id,username"})
    if me["username"] != CONFIG["handle"].lstrip("@"):
        raise SystemExit(f"This login is for @{me['username']}, but config.json says {CONFIG['handle']}. Stopped.")
    return me["user_id"], token


def git(*args):
    r = subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=600,
                       env={**os.environ, "GIT_TERMINAL_PROMPT": "0", "GCM_INTERACTIVE": "never"})
    if r.returncode:
        raise SystemExit(f"git {args[0]} failed, so the video has no public link: {(r.stderr or r.stdout).strip()[:400]}")
    return r.stdout.strip()


def public_link(video):
    """Puts this one file on GitHub and returns a link Instagram can fetch. Other local changes are left alone."""
    path = video.resolve().relative_to(ROOT).as_posix()
    git("add", "--", path)
    if git("status", "--porcelain", "--", path):
        git("commit", "-m", f"Add reel {video.stem}", "--", path)
    git("push", "origin", "HEAD")
    repo = re.search(r"github\.com[:/](.+?)(?:\.git)?$", git("remote", "get-url", "origin")).group(1)
    url = f"https://raw.githubusercontent.com/{repo}/{git('rev-parse', 'HEAD')}/{path}"
    for _ in range(12):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, method="HEAD"), timeout=30) as r:
                if int(r.headers["Content-Length"]) == video.stat().st_size:
                    return url
        except OSError:
            pass
        time.sleep(5)
    raise SystemExit(f"The video is not reachable at {url}. Is the GitHub repo public?")


def prepare(video, caption, cover_at):
    """Everything up to the publish button: returns the user, token and the id of the processed video."""
    user, token = check()
    token = renew(token)
    box = call("POST", f"{GRAPH}/{user}/media", token, {
        "media_type": "REELS", "video_url": public_link(video), "caption": caption,
        "share_to_feed": str(CONFIG["instagram"]["shareToFeed"]).lower(),
        "thumb_offset": str(int(cover_at * 1000)),  # cover = the finished hook; the very first frame is still empty
        "is_ai_generated": "true",  # the voice and script are AI, so the post carries Instagram's AI label
    })
    for _ in range(40):
        status = call("GET", f"{GRAPH}/{box['id']}", token, {"fields": "status_code,status"})
        if status["status_code"] == "FINISHED":
            return user, token, box["id"]
        if status["status_code"] in ("ERROR", "EXPIRED"):
            raise SystemExit(f"Instagram could not process the video: {status.get('status')}")
        time.sleep(15)
    raise SystemExit("Instagram was still processing after 10 minutes. Nothing was published.")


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
