"""One command in, one finished Instagram Reel out.

    python make.py "AI se better answers kaise lein"     topic -> script -> voice -> visuals -> captions -> output/<slug>.mp4
    python make.py --next                                same, with the next unused line of topics.txt (used by the schedule)
    python make.py "topic" --post                        also publish it to Instagram when the checks pass
    python make.py --script scripts/<slug>.json          render a script that already exists (no writing step)
    python make.py --script scripts/<slug>.json --stills one picture per scene, to check the layout quickly

Only the Python standard library is needed here. The voice, mix and render live in engine/ (Node + Remotion + FFmpeg).
"""
import argparse
import json
import os
import platform
import shutil
import socket
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
from autopilot import instagram, writer  # noqa: E402
from autopilot.common import CONFIG, env, history, log, save_history, used_topics, waiting  # noqa: E402

ENGINE = ROOT / "engine"
OUTPUT = ROOT / "output"
SCRIPTS = ROOT / "scripts"


def keep_awake():
    """Stops Windows from going to sleep in the middle of a run (it lets go by itself when this program ends)."""
    if platform.system() == "Windows":
        import ctypes
        ctypes.windll.kernel32.SetThreadExecutionState(0x80000001)  # ES_CONTINUOUS | ES_SYSTEM_REQUIRED


def find_python():
    """The project's own .venv (it has numpy and scipy); without one, the Python running this file."""
    for p in (ROOT / ".venv" / "Scripts" / "python.exe", ROOT / ".venv" / "bin" / "python"):
        if p.exists():
            return str(p)
    return sys.executable


def find_node():
    """Remotion has no Windows-on-ARM build, so on those PCs an x64 Node is needed (set NODE_X64 in .env)."""
    if env("NODE_X64"):
        return env("NODE_X64")
    if platform.system() == "Windows" and "ARM" in (os.environ.get("PROCESSOR_ARCHITEW6432", "") + os.environ.get("PROCESSOR_ARCHITECTURE", "") + os.environ.get("PROCESSOR_IDENTIFIER", "")).upper():
        hits = sorted(ROOT.parent.glob("reel-studio/tools/node-x64/*/node.exe"))
        if hits:
            return str(hits[-1])
    node = shutil.which("node")
    if not node:
        raise SystemExit("Node.js not found. Install Node 20+ from nodejs.org.")
    return node


def next_topic():
    used = used_topics()
    for line in (ROOT / "topics.txt").read_text(encoding="utf-8").splitlines():
        topic = line.strip()
        if topic and not topic.startswith("#") and topic not in used:
            return topic
    raise SystemExit("topics.txt has no unused topic left. Add one topic per line.")


def run_engine(script, stills):
    """Writes the engine's script.json and runs voice -> timing -> mix -> Remotion render -> technical QC."""
    slug = script["slug"]
    proj = ENGINE / "faceless" / "projects" / slug
    proj.mkdir(parents=True, exist_ok=True)
    spec = {k: v for k, v in script.items() if k not in ("slug", "say", "topic")}
    spec.setdefault("accent", CONFIG.get("accent", "blue"))
    spec["voice"] = {**CONFIG["voice"], "pronounce": {**CONFIG.get("pronounce", {}), **script.get("say", {})}}
    (proj / "script.json").write_text(json.dumps(spec, ensure_ascii=False, indent=1), encoding="utf-8")
    node = find_node()
    child = {**os.environ, "PATH": str(Path(node).parent) + os.pathsep + os.environ["PATH"], "PYTHONIOENCODING": "utf-8", "PYTHON": find_python()}
    if env("ELEVENLABS_API_KEY"):
        child["ELEVENLABS_API_KEY"] = env("ELEVENLABS_API_KEY")
    cmd = [node, "scripts/faceless/make.mjs", slug] + (["--stills"] if stills else [])
    if subprocess.run(cmd, cwd=ENGINE, env=child).returncode:
        raise SystemExit("The engine stopped with an error (see above). Nothing was posted.")
    return proj


def probe(video):
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "stream=codec_type,codec_name,width,height,pix_fmt:format=duration,size", "-of", "json", str(video)],
        capture_output=True, text=True, check=True).stdout
    return json.loads(out)


def check_video(video):
    """Returns a list of problems. A reel with any problem is never posted."""
    info = probe(video)
    v = next((s for s in info["streams"] if s["codec_type"] == "video"), {})
    a = next((s for s in info["streams"] if s["codec_type"] == "audio"), None)
    seconds = float(info["format"]["duration"])
    problems = []
    if (v.get("width"), v.get("height")) != (1080, 1920):
        problems.append(f"size is {v.get('width')}x{v.get('height')}, expected 1080x1920")
    if v.get("codec_name") != "h264" or v.get("pix_fmt") != "yuv420p":
        problems.append(f"video is {v.get('codec_name')}/{v.get('pix_fmt')}, expected h264/yuv420p")
    if not a:
        problems.append("no audio track")
    if not 10 <= seconds <= 90:
        problems.append(f"length is {seconds:.1f} s, expected 10-90 s")
    black = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(video), "-vf", "blackdetect=d=0.2:pix_th=0.03", "-an", "-f", "null", "-"],
                           capture_output=True, text=True, encoding="utf-8", errors="replace").stderr
    if "black_start" in black:
        problems.append("it has black frames")
    return problems, seconds


def post(topic, slug, cover_at):
    link = instagram.publish_reel(OUTPUT / f"{slug}.mp4", (OUTPUT / f"{slug}.caption.txt").read_text(encoding="utf-8").strip(), cover_at)
    save_history(topic=topic, slug=slug, status="posted", link=link)
    return link


def wait_for_internet(minutes=15):
    """After sleep, Windows starts the task before Wi-Fi is back. Wait for it instead of failing."""
    for i in range(minutes * 4):
        try:
            socket.getaddrinfo("graph.facebook.com", 443)
            return
        except OSError:
            if i == 0:
                log("no internet yet, waiting for it")
            time.sleep(15)
    raise SystemExit(f"No internet after {minutes} minutes. The next hourly retry will try again.")


def done_today(post):
    """The schedule retries every hour; once today's reel is posted (or made, without --post) the later runs stop."""
    today = time.strftime("%Y-%m-%d")
    wanted = ("posted",) if post else ("ready", "posted")
    return any(r["at"].startswith(today) and r["status"] in wanted for r in history())


def main():
    ap = argparse.ArgumentParser(description="Topic in, finished Instagram Reel out.")
    ap.add_argument("topic", nargs="?", help='what the reel is about, e.g. "why AI gives boring answers"')
    ap.add_argument("--next", action="store_true", help="use the next unused topic in topics.txt")
    ap.add_argument("--script", type=Path, help="render this script file instead of writing a new one")
    ap.add_argument("--stills", action="store_true", help="only render one picture per scene")
    ap.add_argument("--post", action="store_true", help="publish to Instagram after the checks pass")
    args = ap.parse_args()
    start = time.time()
    keep_awake()

    if args.next:
        if done_today(args.post):
            log("today's reel is already done; nothing to do")
            return
        wait_for_internet()

    if args.next and args.post:
        row = waiting()
        if row and instagram.connected():  # one post per slot: a finished reel goes out before a new one is made
            problems, _ = check_video(OUTPUT / f"{row['slug']}.mp4")
            if problems:
                raise SystemExit("Not posted. The video failed the checks:\n- " + "\n- ".join(problems))
            log(f"posting the waiting reel {row['slug']}")
            post(row["topic"], row["slug"], row.get("coverAt", 2.3))
            return

    if args.script:
        script = json.loads(args.script.read_text(encoding="utf-8"))
        topic = script.get("topic", script["title"])
        problems = writer.problems(script)
        if problems:
            raise SystemExit("Script problems:\n- " + "\n- ".join(problems))
    else:
        topic = next_topic() if args.next else args.topic
        if not topic:
            ap.error('give a topic, for example: python make.py "why AI gives boring answers"')
        log(f"1/4 script: {topic}")
        script = writer.write(topic)
        SCRIPTS.mkdir(exist_ok=True)
        (SCRIPTS / f"{script['slug']}.json").write_text(json.dumps(script, ensure_ascii=False, indent=2), encoding="utf-8")
    slug = script["slug"]

    log("2/4 voice, captions, visuals, music and render (a few minutes)")
    proj = run_engine(script, args.stills)
    if args.stills:
        log(f"stills are in {proj / 'build' / 'stills'}")
        return

    log("3/4 checks")
    OUTPUT.mkdir(exist_ok=True)
    video = OUTPUT / f"{slug}.mp4"
    shutil.copy2(ENGINE / "out" / "faceless" / f"{slug}.mp4", video)
    shutil.copy2(ENGINE / "out" / "faceless" / f"{slug}.srt", OUTPUT / f"{slug}.srt")
    (OUTPUT / f"{slug}.caption.txt").write_text(script["caption"] + "\n", encoding="utf-8")
    # cover = the finished hook, just before it leaves (the very first frame is still empty)
    timeline = json.loads((ENGINE / "public" / "faceless" / slug / "timeline.json").read_text(encoding="utf-8"))
    cover_at = round((timeline["scenes"][0]["endF"] - 8) / timeline["fps"], 2)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", str(cover_at), "-i", str(video), "-frames:v", "1", "-q:v", "2", str(OUTPUT / f"{slug}.cover.jpg")], check=True)
    problems, seconds = check_video(video)
    if problems:
        save_history(topic=topic, slug=slug, status="failed checks", problems=problems)
        raise SystemExit("Not posted. The video failed the checks:\n- " + "\n- ".join(problems))

    link = None
    save_history(topic=topic, slug=slug, status="ready", link=None, coverAt=cover_at)  # if posting fails, the next slot tries again
    if args.post and instagram.connected():
        log("4/4 posting to Instagram")
        link = post(topic, slug, cover_at)
    elif args.post:
        log("4/4 NOT POSTED: Instagram is not connected (README, \"Connect Instagram\"). The reel waits for the next slot.")
    else:
        log("4/4 not posted (add --post to publish)")
    log(f"script ok | voice ok | visuals ok | captions ok | {seconds:.1f} s of video in {time.time() - start:.0f} s")
    log(f"-> {video.relative_to(ROOT)}" + (f"  |  {link}" if link else ""))


if __name__ == "__main__":
    main()
