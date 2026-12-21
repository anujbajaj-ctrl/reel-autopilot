# Reel Autopilot

One command in, one finished Instagram Reel out. Built for **[@anuj_bajaj17](https://www.instagram.com/anuj_bajaj17/)**: one AI workflow you can copy today, in Hinglish, in about 30 seconds.

```
python make.py "AI ko ek example do, answer better ho jata hai"

topic -> script -> voice -> visuals -> captions -> output/<slug>.mp4 -> (--post) Instagram
```

**Watch a finished reel:** [`output/ai-ko-5-sawaal.mp4`](output/ai-ko-5-sawaal.mp4)  
**Live on Instagram:** https://www.instagram.com/anuj_bajaj17/reel/DhATvtGhohZ/ (this first one was uploaded through the browser; `--post` uses Meta's API once a token is set)

## The page

- **Who it is for:** Indian creators, students, founders and small D2C sellers who already use AI but get generic answers.
- **Reason to follow:** every reel ends with one line or habit you can copy into ChatGPT, Claude or Gemini right away.
- **Look:** a pale page with a plus grid, the spoken sentence as a headline that fills in word by word (Inter + Playfair Display italic), numbered tickets, one big animated object per idea (phone chat, checklist, copy card, before/after), and the cartoon presenter with his gesturing hand on the hook, the copy card and the end card. `"accent"` in `config.json` switches the colour: `blue` or `orange`. The first reel used an older charcoal look, still in `engine/src/faceless/studio/`.

## How it works

| Step | What happens | Where |
|---|---|---|
| 1. Script | `claude -p` (your own Claude plan, no API key) writes 8 scenes: hook, pain, reason, fix, line to copy, result, payoff, follow. A validator checks length, structure, that every text fits its slot, caption and banned promises, and asks for one rewrite if needed. | `autopilot/writer.py` |
| 2. Voice | ElevenLabs free tier. Hindi words are sent in Devanagari so they are pronounced properly. The API returns the time of every character. | `engine/scripts/faceless/elevenlabs.mjs` |
| 3. Captions | Those times put each word on screen when it is spoken. An `.srt` is written too. | `engine/scripts/faceless/make.mjs` |
| 4. Visuals | Remotion draws the scenes in code (no stock video): 1080x1920, 30 fps. | `engine/src/` |
| 5. Music | Synthesised by a Python script, ducked under the voice, mixed to -14 LUFS. No samples and no copyrighted music. | `engine/scripts/sound_design.py` |
| 6. Checks | Size, codec, audio, length and black frames. A reel that fails is never posted. | `make.py` |
| 7. Post | Meta's official API, with Instagram's AI-generated label on. Refuses to post the same reel twice, or to a different account than `config.json` names. | `autopilot/instagram.py` |

## Setup

You need Python 3.10+, Node 20+, FFmpeg on PATH, and Claude Code logged in.

```
python -m venv .venv
.venv\Scripts\python -m pip install numpy scipy      (macOS/Linux: .venv/bin/python)
cd engine && npm ci && cd ..
copy .env.example .env        (macOS/Linux: cp .env.example .env)
```

Put your ElevenLabs key in `.env`. Windows on ARM: Remotion needs an x64 Node, so also set `NODE_X64`.

## Use

```
python make.py "your topic"                             write, voice, render
python make.py --next                                   same, with the next line of topics.txt
python make.py --next --post                            post the oldest finished reel; if none is waiting, make one and post it
python make.py --script scripts/ai-ko-ek-example.json   re-render an existing script (no Claude needed)
python -m autopilot.instagram output/<slug>.mp4         post a reel you have reviewed
```

Run it on a schedule (Windows; default Mon, Wed, Fri at 5 pm):

```
powershell -ExecutionPolicy Bypass -File schedule.ps1          make only, you review and post
powershell -ExecutionPolicy Bypass -File schedule.ps1 -Post    make and post
powershell -ExecutionPolicy Bypass -File schedule.ps1 -Remove  stop
```

Reels can also be scheduled inside Instagram (Meta Business Suite, up to about 29 days ahead), so they post with the PC off. Record each one in `history.json` with `"status": "scheduled"` and `"scheduled_for"`: the queue then skips it and `--next` will not remake its topic.

## Connect Instagram

Needed once, only for `--post`:

1. The Instagram account must be Business or Creator. No Facebook Page is needed.
2. At [developers.facebook.com](https://developers.facebook.com/apps) create an app with the use case **Manage messaging & content on Instagram** and connect it to a business portfolio.
3. Open the use case, **API setup with Unified login**, **Generate access tokens**: add your account as an Instagram tester, accept the invite on Instagram, then click **Generate token**.
4. Put the token in `.env` as `INSTAGRAM_ACCESS_TOKEN` and run `python -m autopilot.instagram --check`. It posts nothing. `--test output/<slug>.mp4` also uploads and processes a video without publishing it.

## Limits

- The ElevenLabs free plan has 10,000 characters a month and one reel uses about 400. Free audio is for non-commercial use with credit, so captions carry "Voice: ElevenLabs (AI)".
- A render takes 2-5 minutes on a Snapdragon laptop, where Node runs under emulation. The PC must be on; it is kept awake during a run.

## Secrets

Keys live only in `.env`, which is git-ignored. The Instagram token is never written to a log.
