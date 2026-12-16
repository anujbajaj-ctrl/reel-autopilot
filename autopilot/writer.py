"""Topic -> script JSON, written by Claude Code in print mode (`claude -p`, your own Claude plan, no API key)."""
import json
import re
import shutil
import subprocess

from .common import CONFIG, ROOT, log

CARDS = {  # card type -> fields it must have
    "ai": ["title", "lines"], "list": ["title", "items"], "prompt": ["title", "text"], "tool": ["name", "tagline"],
    "compare": ["a", "b", "bAt"], "chat": ["name", "text"],
}
BACKGROUNDS = {"dark", "light", "brand"}

PROMPT = """You write short Instagram Reels for {handle}.
Niche: {niche}. Audience: {audience}.

TOPIC: {topic}

Return ONE JSON object and nothing else (no markdown fence). Follow the structure of this finished example exactly:
{example}

Story rules
- One idea only. 8 scenes, 60-95 spoken words in total, one or two short sentences per scene, Roman Hinglish.
- Scene "hook": the strongest claim or question, understandable in 2 seconds, no greeting. It must have a card.
- Then: the pain, why it happens, the fix, exactly what to copy or do, what changes, and a one-line payoff ("Matlab ...").
- Last scene has id "end", text "Save karo, aur follow karo." and the same "end" block as the example.
- The viewer must leave with something they can copy or do today.

Truth rules (important)
- Only well-known, stable facts about AI tools. No invented features, prices, statistics, results, income or time savings.
- Never claim that Anuj did, tested, earned or built something. Example content inside a card is labelled "(example)".
- No promise to send a DM and no comment-keyword ask: nobody is there to answer automatically.

Format rules
- "slug": short kebab-case. "title" per scene: at most 22 characters, *one part* in asterisks. "ghost": one word, at most 8 letters.
- [ ] around the one or two key words of each scene's text. "at", "itemsAt", "bAt", "winAt", "followAt" are word numbers inside that scene's text.
- Card types: {cards}. At most 3 list items. Each card line at most 26 characters.
- "bg": dark for hook, reveal and payoff; light for explaining; brand for the one line to copy.
- "say": every Hindi word used in the spoken text (lower case, no punctuation) mapped to Devanagari; digits mapped to Hindi words; leave English words out.
- "caption": the first line works on its own, one ask (save), ends with the follow line, "Voice: ElevenLabs (AI)" and exactly 3 specific hashtags.
"""


def words(text):
    return [w for w in re.sub(r"[\[\]{}<>]", "", text).split() if re.search(r"\w", w)]


def problems(s):
    """Everything that would make a bad or broken reel. An empty list means it may be rendered."""
    out = []
    if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", s.get("slug", "")):
        out.append("slug must be kebab-case")
    scenes = s.get("scenes") or []
    if not 7 <= len(scenes) <= 11:
        out.append(f"{len(scenes)} scenes, need 7-11")
    total = sum(len(words(x.get("text", ""))) for x in scenes)
    if not 50 <= total <= 105:
        out.append(f"{total} spoken words, need 50-105")
    if scenes and (scenes[0].get("id") != "hook" or not scenes[0].get("card")):
        out.append('the first scene must have id "hook" and a card')
    if scenes and not scenes[-1].get("end"):
        out.append('the last scene needs the "end" block')
    ids = [x.get("id") for x in scenes]
    if len(set(ids)) != len(ids):
        out.append("scene ids must be unique")
    for x in scenes:
        name, n = x.get("id"), len(words(x.get("text", "")))
        if not 3 <= n <= 18:
            out.append(f"{name}: {n} words, need 3-18")
        if x.get("bg") not in BACKGROUNDS:
            out.append(f"{name}: bg must be dark, light or brand")
        if len(x.get("title", "").replace("*", "")) > 26:
            out.append(f"{name}: title is too long")
        if len(x.get("ghost", "")) > 9:
            out.append(f"{name}: ghost is too long")
        card = x.get("card")
        if card:
            missing = [f for f in CARDS.get(card.get("type"), ["(unknown card type)"]) if f not in card]
            if missing:
                out.append(f"{name}: card {card.get('type')} is missing {', '.join(missing)}")
            numbers = [card.get("at"), card.get("bAt"), card.get("winAt"), *card.get("itemsAt", [])]
            if any(k is not None and not (isinstance(k, int) and 1 <= k <= n) for k in numbers):
                out.append(f"{name}: a word number is outside 1-{n}")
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
    example = (ROOT / "scripts" / "ai-ko-5-sawaal.json").read_text(encoding="utf-8")
    prompt = PROMPT.format(topic=topic, example=example, cards=", ".join(CARDS), **{k: CONFIG[k] for k in ("handle", "niche", "audience")})
    found = []
    for attempt in range(2):
        extra = f"\n\nYour last version had these problems, fix all of them:\n- " + "\n- ".join(found) if found else ""
        try:
            script = ask_claude(prompt + extra)
            found = problems(script)
        except ValueError as err:
            script, found = None, [f"the reply was not valid JSON ({err})"]
        if not found:
            return {**script, "topic": topic, "style": "studio", "handle": CONFIG["handle"], "language": "hi"}
        log(f"script attempt {attempt + 1}: {'; '.join(found)}")
    raise SystemExit("Claude did not produce a usable script after 2 tries. Nothing was rendered or posted.")
