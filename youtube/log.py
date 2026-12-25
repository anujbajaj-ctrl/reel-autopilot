"""Record a Short scheduled in YouTube Studio: python youtube/log.py <slug> <video_id>."""
import json, sys
from pathlib import Path
here = Path(__file__).parent
meta = {r["slug"]: r for r in json.loads((here / "shorts.json").read_text(encoding="utf-8"))}
log_path = here / "scheduled.json"
log = json.loads(log_path.read_text(encoding="utf-8")) if log_path.exists() else []
slug, vid = sys.argv[1], sys.argv[2]
log = [r for r in log if r["slug"] != slug] + [{"slug": slug, "video_id": vid, "url": f"https://youtube.com/shorts/{vid}", "publish_ist": meta[slug]["publish"], "title": meta[slug]["title"]}]
log_path.write_text(json.dumps(log, ensure_ascii=False, indent=2), encoding="utf-8")
print(len(log), "logged:", slug, vid, meta[slug]["publish"])
