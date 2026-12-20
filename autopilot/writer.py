"""Topic -> script JSON, written by Claude Code in print mode (`claude -p`, your own Claude plan, no API key)."""
import json
import re
import shutil
import subprocess

from .common import CONFIG, ROOT, log

ICONS = "bolt calendar chat check clock copy file idea list pencil question repeat save search send spark target user".split()
TONES = {"red", "green", "brand"}
# Longest text that fits each slot of the "clean" layout. "items.text" = the text of every entry in items.
CARDS = {
    "board": {"label": 22, "title": 18, "value": 6, "items.text": 20, "items.label": 14},
    "phone": {"messages.text": 90, "pills.text": 11},
    "copy": {"title": 26, "text": 130},
    "list": {"title": 24, "items.text": 28},
    "compare": {"a.label": 14, "a.text": 34, "b.label": 14, "b.text": 34},
    "flow": {"items.text": 20},
}
COUNTS = {"board": ("items", 1, 2), "phone": ("messages", 1, 3), "list": ("items", 2, 4), "flow": ("items", 2, 3)}
OPTIONAL = {"items.label", "pills.text"}

PROMPT = """You write short Instagram Reels for {handle}.
Niche: {niche}. Audience: {audience}.

TOPIC: {topic}

Return ONE JSON object and nothing else (no markdown fence). Follow the structure and pacing of this finished example exactly (new topic, new words):
{example}

Retention rules (most important: people must watch to the last second)
- 8-9 scenes, 50-75 spoken words in total (about 22 seconds), Roman Hinglish, one idea only.
- Every scene at most 10 spoken words (about 3 seconds). Every scene adds NEW information; never repeat the hook or an earlier line.
- Scene "hook" (at most 9 words): name the pain or a surprising claim that is easy to get in 2 seconds, no greeting.
  It must NOT give away the fix: the viewer has to stay to get it. Card "board" with exactly 1 item, plus a "stamp" that teases (not the answer)
  and appears at least 2 words before the hook ends.
- Scene 2 or 3 opens a loop: promise something specific that only comes later (the line to copy, the result). Put it in
  "loop": {{"promise": "...", "payoffId": "<id of the scene that pays it off>"}}, and pay it off in that scene.
- Show, don't lecture: at most one short "why" scene, and the fix starts by about the 10th second.
- Halfway, one re-hook line that raises the stakes or turns the story (vary the words, for example "Lekin ...", "Ab dekho ...").
- The strongest proof (the before/after result) comes near the end, not early. The "payoff" scene is a new takeaway, not a summary.
- Something on screen changes every 1-2 seconds: every card except "copy" has at least 2 timed reveals ("at", "bAt", "winAt"),
  and the last reveal comes at least one word before the scene ends (scenes cut right after the last word).
- No filler openers ("Matlab", "Bas", "Toh", "So", "Dekho", "Fix simple hai", "Chalo"). Short, punchy, spoken words.
- Last scene has id "end", text "Save karo, aur [follow] karo." and the same "end" block as the example.
- The viewer must leave with something they can copy or do today.

Level (important)
- Speak to working professionals, founders and freelancers about a problem with real stakes: a job, money, a client, a deal, data.
- The hook shows the cost of getting it wrong; the line to copy is something a smart person would not have thought of.
- Legal, money, health or data-privacy topics say once (in the payoff or caption) that the final check is with an expert or the real document.

Truth rules (important)
- Only well-known, stable facts about AI tools. No invented features, prices, statistics, results, income or time savings.
- Never claim that Anuj did, tested, earned or built something. Example content inside a card is labelled "(example)".
- No promise to send a DM and no comment-keyword ask: nobody is there to answer automatically.

Format rules
- "slug": short kebab-case. The spoken text is also the big headline on screen, so keep every sentence short.
- In "text": [ ] around the key words, < > around a negative word (shown in red). About one marked word in four.
- The presenter (Anuj's cartoon) appears by himself on the hook, on "copy" cards and at the end. Every reel has exactly one "copy" card: the line the viewer should copy.
- Every scene except the last has one "card", the visual that SHOWS what the sentence says. Use at least 4 different types:
  board = dark sign with a glowing value, plus 1-2 small cards. phone = an AI chat with 1-3 messages (from "me" or "ai") and up to 2 pills at its sides.
  copy = the line to copy, with a Copy button. list = 2-4 rows that get ticked. compare = old note "a" against new card "b". flow = 2-3 steps.
- "at", "bAt", "winAt", "copyAt", "followAt" are word numbers inside that scene's own text: the moment that thing appears. Follow the order of speech.
- "tone": red for bad, green for good, or leave it out. "icon": one of {icons}.
- Longest text per slot, in characters: {limits}. All messages of one phone together: 130. "stamp" text: 16. No emoji in cards.
- "ticket": the numbered step above the headline, n from 1 to at most 5 in order, name at most 18 characters. Scenes of the same step share it. None on hook, payoff and end.
- "say": every Hindi word used in the spoken text (lower case, no punctuation) mapped to Devanagari; digits mapped to Hindi words; leave English words out.
- "caption": the first line works on its own, one ask (save), ends with the follow line, "Voice: ElevenLabs (AI)" and exactly 3 specific hashtags.
"""


def words(text):
    return [w for w in re.sub(r"[\[\]{}<>]", "", text).split() if re.search(r"\w", w)]


def slot(card, path):
    """Values of "title", "a.text" or "items.text" (one per entry) in a card."""
    head, _, tail = path.partition(".")
    value = card.get(head)
    if not tail:
        return [value]
    return [x.get(tail) if isinstance(x, dict) else None for x in (value if isinstance(value, list) else [value])] if value else []


def walk(v):
    """Every (key, value) pair inside a card, however deep."""
    if isinstance(v, dict):
        for k, x in v.items():
            yield k, x
            yield from walk(x)
    elif isinstance(v, list):
        for x in v:
            yield from walk(x)


def card_problems(name, card, n):
    kind = card.get("type")
    if kind not in CARDS:
        return [f"{name}: unknown card type {kind}"]
    out = []
    for path, limit in CARDS[kind].items():
        values = slot(card, path)
        if path not in OPTIONAL and (not values or not all(isinstance(v, str) and v.strip() for v in values)):
            out.append(f"{name}: card {kind} needs {path}")
        for v in values:
            if isinstance(v, str) and len(v) > limit:
                out.append(f'{name}: {kind} {path} "{v}" is {len(v)} characters, at most {limit}')
            if isinstance(v, str) and any(len(w) > 16 for w in v.split()):
                out.append(f'{name}: a word in "{v}" is too long for the card')
    if kind in COUNTS:
        field, low, high = COUNTS[kind]
        if not low <= len(card.get(field) or []) <= high:
            out.append(f"{name}: {kind} needs {low}-{high} {field}")
    if kind == "phone" and sum(len(m.get("text", "")) for m in card.get("messages") or []) > 130:
        out.append(f"{name}: the phone messages are longer than 130 characters together")
    if len(card.get("pills") or []) > 2:
        out.append(f"{name}: at most 2 pills")
    for key, v in walk(card):
        if re.fullmatch(r"at|[a-z]+At", key) and not (isinstance(v, int) and 1 <= v <= n):
            out.append(f"{name}: {key} must be a word number from 1 to {n}")
        if key == "icon" and v not in ICONS:
            out.append(f"{name}: unknown icon {v}")
        if key == "tone" and v not in TONES:
            out.append(f"{name}: unknown tone {v}")
    if any(not isinstance(p.get("at"), int) for p in card.get("pills") or []):
        out.append(f'{name}: every pill needs "at"')
    return out


def problems(s):
    """Everything that would make a bad or broken reel. An empty list means it may be rendered."""
    out = []
    if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", s.get("slug", "")):
        out.append("slug must be kebab-case")
    scenes = s.get("scenes") or []
    if not 7 <= len(scenes) <= 11:
        out.append(f"{len(scenes)} scenes, need 7-11")
    total = sum(len(words(x.get("text", ""))) for x in scenes)
    clean = s.get("style") != "studio"  # scripts in the older look were checked by the older rules
    low, high = (45, 80) if clean else (50, 105)
    if not low <= total <= high:
        out.append(f"{total} spoken words, need {low}-{high}")
    if clean:
        loop = s.get("loop") or {}
        ids = [x.get("id") for x in scenes]
        pay = loop.get("payoffId")
        if not loop.get("promise") or pay not in ids or ids.index(pay) < 3 or ids.index(pay) >= len(ids) - 1:
            out.append('needs "loop": {"promise", "payoffId"} with the payoff in a later scene (not the end)')
    if scenes and (scenes[0].get("id") != "hook" or not scenes[0].get("card")):
        out.append('the first scene must have id "hook" and a card')
    if scenes and s.get("style") != "studio":  # these two scenes carry the presenter, who must be in every reel
        hook = scenes[0].get("card") or {}
        if hook.get("type") != "board" or len(hook.get("items") or []) != 1:
            out.append('the hook card must be a "board" with exactly 1 item')
        if sum((x.get("card") or {}).get("type") == "copy" for x in scenes) != 1:
            out.append('exactly one scene needs a "copy" card')
    if scenes and not scenes[-1].get("end"):
        out.append('the last scene needs the "end" block')
    ids = [x.get("id") for x in scenes]
    if len(set(ids)) != len(ids):
        out.append("scene ids must be unique")
    step = 0
    for x in scenes:
        name, n = x.get("id"), len(words(x.get("text", "")))
        most = 10 if s.get("style") != "studio" else 18
        if name == "hook" and s.get("style") != "studio":
            most = 9
        if not 3 <= n <= most:
            out.append(f"{name}: {n} words, need 3-{most}")
        if s.get("style") != "studio" and re.match(r"\W*(matlab|bas|toh|so|dekho|chalo|fix simple)\b", x.get("text", ""), re.I):
            out.append(f"{name}: starts with a filler word")
        card = x.get("card") or {}
        reveals = sum(1 for k, v in walk(card) if re.fullmatch(r"at|[a-z]+At", k)) + bool(x.get("stamp"))
        last = max([v for k, v in walk(card) if re.fullmatch(r"at|[a-z]+At", k) and isinstance(v, int)] or [0])
        if s.get("style") != "studio" and card and name != "hook" and last >= n > 3:
            out.append(f"{name}: the last reveal is on the last word; put it at word {n - 1} or earlier so it is seen before the cut")
        stamp_at = (x.get("stamp") or {}).get("at")
        if name == "hook" and s.get("style") != "studio" and isinstance(stamp_at, int) and stamp_at > n - 2:
            out.append(f"hook: the stamp comes too late to be read; put it at word {n - 2} or earlier")
        if s.get("style") != "studio" and card and card.get("type") != "copy" and reveals < 2:
            out.append(f"{name}: the card needs at least 2 timed reveals so the screen keeps changing")
        if s.get("style") == "studio":  # scripts in the older look were checked when they were made
            continue
        if x.get("card"):
            out += card_problems(name, x["card"], n)
        elif not x.get("end"):
            out.append(f"{name}: needs a card")
        stamp = x.get("stamp")
        if stamp and not (0 < len(stamp.get("text", "")) <= 16 and isinstance(stamp.get("at"), int) and 1 <= stamp["at"] <= n and stamp.get("tone", "brand") in TONES):
            out.append(f"{name}: stamp needs text of at most 16 characters and at from 1 to {n}")
        ticket = x.get("ticket")
        if ticket:
            if ticket.get("n") not in (step, step + 1) or not 1 <= ticket["n"] <= 5 or not 0 < len(ticket.get("name", "")) <= 18:
                out.append(f"{name}: ticket needs the next number (1-5) and a name of at most 18 characters")
            step = ticket.get("n") or step
    if s.get("style") != "studio" and len({x["card"].get("type") for x in scenes if x.get("card")}) < 4:
        out.append("use at least 4 different card types")
    caption = s.get("caption", "")
    if len(re.findall(r"#\w+", caption)) != 3:
        out.append("caption needs exactly 3 hashtags")
    if len(caption) > 2200:
        out.append("caption is longer than Instagram allows")
    if re.search(r"comment\s+[\"“'\[]|\bDM\b", caption + " ".join(x.get("text", "") for x in scenes), re.I):
        out.append("no comment-keyword or DM promises")
    return out


def ask_claude(prompt):
    claude = shutil.which("claude")
    if not claude:
        raise SystemExit("Claude Code is not installed or not on PATH. Install it, log in once, then try again.")
    # The prompt goes in on stdin; --tools "" means Claude can only answer with text, not touch any files.
    r = subprocess.run([claude, "-p", "--output-format", "json", "--tools", ""], input=prompt,
                       capture_output=True, text=True, encoding="utf-8", timeout=600)
    if r.returncode:
        raise SystemExit(f"claude -p failed: {(r.stderr or r.stdout)[:500]}")
    reply = json.loads(r.stdout)["result"]
    return json.loads(reply[reply.index("{"): reply.rindex("}") + 1])


def write(topic):
    example = (ROOT / "scripts" / "ai-idea-todwao.json").read_text(encoding="utf-8")
    limits = "; ".join(f"{kind}: " + ", ".join(f"{k} {v}" for k, v in slots.items()) for kind, slots in CARDS.items())
    prompt = PROMPT.format(topic=topic, example=example, icons=", ".join(ICONS), limits=limits, **{k: CONFIG[k] for k in ("handle", "niche", "audience")})
    found = []
    for attempt in range(2):
        extra = f"\n\nYour last version had these problems, fix all of them:\n- " + "\n- ".join(found) if found else ""
        try:
            script = ask_claude(prompt + extra)
            found = problems(script)
        except ValueError as err:
            script, found = None, [f"the reply was not valid JSON ({err})"]
        if not found:
            return {**script, "topic": topic, "style": "clean", "endHoldSeconds": 1.8, "handle": CONFIG["handle"], "language": "hi"}
        log(f"script attempt {attempt + 1}: {'; '.join(found)}")
    raise SystemExit("Claude did not produce a usable script after 2 tries. Nothing was rendered or posted.")
