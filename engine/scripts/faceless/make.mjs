// Faceless reel pipeline: script.json (+ optional voiceover) -> timeline.json -> sound -> Remotion render -> QC.
//
//   . .\scripts\use-x64.ps1                       (x64 Node + FFmpeg on PATH; Remotion needs x64 on this PC)
//   node scripts/faceless/make.mjs <slug>          full run
//   node scripts/faceless/make.mjs <slug> --stills only timeline + sound + one review still per scene (fast)
//   node scripts/faceless/make.mjs <slug> --no-render
//
// Inputs live in faceless/projects/<slug>/ (script.json, and the voiceover file it names).
// Outputs: public/faceless/<slug>/{timeline.json, mix.wav}, out/faceless/<slug>.mp4 (+ -no-music.mp4, .srt),
//          faceless/projects/<slug>/build/ (transcript cache, stills, contact sheet, qc.md).
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { align, norm } from "./align.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const args = process.argv.slice(2);
const slug = args.find((a) => !a.startsWith("--"));
const flag = (f) => args.includes(f);
if (!slug) {
  console.error("Usage: node scripts/faceless/make.mjs <slug> [--stills] [--no-render]");
  process.exit(1);
}
if (process.platform === "win32" && process.arch !== "x64") {
  console.error(`Remotion needs an x64 Node on Windows (got ${process.arch}). Set NODE_X64 in .env to the full path of an x64 node.exe.`);
  process.exit(1);
}

const PROJ = path.join(ROOT, "faceless", "projects", slug);
const BUILD = path.join(PROJ, "build");
const PUB = path.join(ROOT, "public", "faceless", slug);
const OUT = path.join(ROOT, "out", "faceless");
for (const d of [BUILD, PUB, OUT]) fs.mkdirSync(d, { recursive: true });
const spec = JSON.parse(fs.readFileSync(path.join(PROJ, "script.json"), "utf8"));
const FPS = spec.fps ?? 30;
const log = (...a) => console.log("[faceless]", ...a);

const run = (cmd, argv, opts = {}) => {
  const r = spawnSync(cmd, argv, { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 26, ...opts });
  if (r.status !== 0) throw new Error(`${path.basename(cmd)} failed:\n${r.stderr || r.stdout}`);
  return r;
};

// ------------------------------------------------------------------ 1. parse the script markup
// [WORD] accent  {WORD} ink  <WORD> pop  -- a bracket may hold several words.  "/" = line break.
// @icon before a word draws a built-in icon (e.g. @chat[WHATSAPP]). Words with no letters/digits (emoji) are not spoken.
function parseText(text) {
  const words = [];
  let style = "plain", br = false;
  for (let raw of text.trim().split(/\s+/)) {
    if (raw === "/") {
      br = true;
      continue;
    }
    let icon;
    const im = raw.match(/^@([a-z]+)(.*)$/);
    if (im) (icon = im[1]), (raw = im[2]);
    let open = null;
    if (/^[[{<]/.test(raw)) (open = raw[0]), (raw = raw.slice(1));
    if (open) style = { "[": "accent", "{": "ink", "<": "pop" }[open];
    let close = false;
    const cm = raw.match(/^(.*?)[\]}>]([^\]}>]*)$/);
    if (cm) (raw = cm[1] + cm[2]), (close = true);
    if (raw) {
      const spoken = /[\p{L}\p{N}]/u.test(raw);
      // glue: later words of the same bracket stay on one line with the first ("3 STEPS", "DAY 06!")
      const glue = !open && style !== "plain" && words.length > 0 && words.at(-1).style === style && !br ? true : undefined;
      words.push({ text: raw, style, br, icon, spoken, glue });
      br = false;
    }
    if (close) style = "plain";
  }
  return words;
}

const scenes = spec.scenes.map((s, i) => ({ ...s, id: s.id ?? `s${i + 1}`, words: parseText(s.text) }));
const spokenList = scenes.flatMap((s) => s.words.filter((w) => w.spoken));
log(`${scenes.length} scenes, ${spokenList.length} spoken words`);
// The text to read aloud when recording the voiceover: one scene per line, no markup, no emoji.
fs.writeFileSync(
  path.join(PROJ, "read-this.txt"),
  scenes.map((s) => s.words.filter((w) => w.spoken).map((w) => w.text).join(" ")).join("\n") + "\n",
);

// ------------------------------------------------------------------ 2. word times (seconds)
let voDur = null, timingNote;
let voPath = spec.voiceover ? path.join(PROJ, spec.voiceover) : null;
let useEleven = spec.voice?.provider === "elevenlabs" && !(voPath && fs.existsSync(voPath));
let vo = null;
if (spec.voice?.provider === "elevenlabs") {
  // Always write the exact text for ElevenLabs (with pronunciations applied), so it can be pasted on the website.
  const { buildText } = await import("./elevenlabs.mjs");
  fs.writeFileSync(path.join(BUILD, "elevenlabs-text.txt"), buildText(scenes, spec.voice.pronounce).text + "\n");
}
if (useEleven && spec.voice.api === false) {
  // Free plan: library voices only work on the website. Generate there, then fetch-history.mjs -> vo.mp3.
  log(`voice is generated on elevenlabs.io (api: false): paste build/elevenlabs-text.txt, then run fetch-history.mjs ${slug}`);
  if (!flag("--stills") && !flag("--no-render")) throw new Error(`No ${spec.voiceover ?? "voiceover"} yet. Run: node scripts/faceless/fetch-history.mjs ${slug}`);
  useEleven = false;
}
if (useEleven) {
  const { voiceover, apiKey } = await import("./elevenlabs.mjs");
  if (flag("--stills") && (!spec.voice.voiceId || !apiKey(ROOT))) {
    // a layout preview must work before the voice is set up: fall back to estimated timing
    log("ElevenLabs key or voiceId not set yet: preview uses estimated timing, no credits used");
    useEleven = false;
  } else {
    vo = await voiceover({ root: ROOT, buildDir: BUILD, scenes, voice: spec.voice });
  }
}
if (useEleven) {
  // AI voiceover: exact word times come straight from ElevenLabs' character alignment
  spokenList.forEach((w, i) => (w.t = vo.times[i]));
  const wav48 = path.join(BUILD, "vo48.wav");
  run("ffmpeg", ["-y", "-v", "error", "-i", vo.mp3Path, "-af", "highpass=f=60", "-ac", "2", "-ar", "48000", "-c:a", "pcm_s16le", wav48]);
  voDur = Number(run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", wav48]).stdout.trim());
  timingNote = `ElevenLabs voiceover (${spec.voice.model ?? "eleven_multilingual_v2"}, voice ${spec.voice.voiceId}, ${vo.chars} characters${vo.cached ? ", cached: no credits used this run" : ""}), ${voDur.toFixed(2)} s, word times from ElevenLabs alignment`;
} else if (voPath && fs.existsSync(voPath)) {
  const wav16 = path.join(BUILD, "vo16k.wav");
  const wav48 = path.join(BUILD, "vo48.wav");
  // light clean-up: high-pass rumble, gentle de-noise; levels are handled in the mix
  run("ffmpeg", ["-y", "-v", "error", "-i", voPath, "-af", "highpass=f=70,afftdn=nf=-30", "-ac", "2", "-ar", "48000", "-c:a", "pcm_s16le", wav48]);
  run("ffmpeg", ["-y", "-v", "error", "-i", wav48, "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", wav16]);
  voDur = Number(run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", wav48]).stdout.trim());

  const st = fs.statSync(voPath);
  const cacheKey = `${st.size}-${Math.round(st.mtimeMs)}-${spec.language ?? "hi"}`;
  const cachePath = path.join(BUILD, "transcript.json");
  let tr = fs.existsSync(cachePath) ? JSON.parse(fs.readFileSync(cachePath, "utf8")) : null;
  if (!tr || tr.cacheKey !== cacheKey) {
    log("transcribing voiceover with whisper.cpp (slow under emulation, cached afterwards)...");
    const { transcribe } = await import("@remotion/install-whisper-cpp");
    const whisperPath = path.join(ROOT, "tools", "whisper.cpp");
    const res = await transcribe({
      inputPath: wav16,
      whisperPath,
      whisperCppVersion: "1.5.5",
      model: "medium",
      modelFolder: whisperPath,
      tokenLevelTimestamps: true,
      splitOnWord: true,
      printOutput: false,
      additionalArgs: [["-l", spec.language ?? "hi"], ["-mc", "0"]],
    });
    tr = { cacheKey, items: res.transcription.map((x) => ({ text: x.text, from: x.offsets.from / 1000, to: x.offsets.to / 1000 })) };
    fs.writeFileSync(cachePath, JSON.stringify(tr, null, 1));
  }
  const asr = tr.items.map((x) => ({ n: norm(x.text), t: x.from, raw: x.text.trim() })).filter((x) => x.n && !x.raw.startsWith("["));
  const { times, matched } = align(spokenList.map((w) => ({ n: norm(w.text), chars: w.text.length })), asr);
  if (!times) throw new Error("Could not match any script word to the voiceover. Is it the right file / language?");
  spokenList.forEach((w, i) => (w.t = times[i]));
  const rate = matched / spokenList.length;
  timingNote = `voiceover ${path.basename(voPath)} (${voDur.toFixed(2)} s), ${matched}/${spokenList.length} script words matched to whisper (${Math.round(rate * 100)}%), the rest interpolated`;
  if (rate < 0.4) log("WARNING: low match rate. Check the voiceover follows the script; timings may drift.");
} else {
  // No voiceover yet: estimate a natural Hinglish pace so the edit can be previewed and timed.
  let t = 0.35;
  for (const s of scenes) {
    for (const w of s.words.filter((x) => x.spoken)) {
      w.t = t;
      t += 0.1 + 0.052 * w.text.length + (/[,.!?:]$/.test(w.text) ? 0.12 : 0);
    }
    t += 0.3;
  }
  timingNote = `NO voiceover: timings estimated at a reading pace (${(spokenList.length / t).toFixed(1)} words/s)`;
}
log(timingNote);

// Pace: the voice leaves ~0.5-1 s of air after each sentence. Keep at most spec.maxPause (default 0.18 s) of every
// pause and shift the word times to match, so scenes follow each other at speaking speed. "maxPause": 0 turns it off.
if (voDur && spec.maxPause !== 0) {
  const keep = spec.maxPause ?? 0.18;
  const wav48 = path.join(BUILD, "vo48.wav");
  const det = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", wav48, "-af", "silencedetect=noise=-38dB:d=0.25", "-f", "null", "-"], { encoding: "utf8" }).stderr;
  const starts = [...det.matchAll(/silence_start: ([\d.]+)/g)].map((m) => +m[1]);
  const ends = [...det.matchAll(/silence_end: ([\d.]+)/g)].map((m) => +m[1]);
  const cuts = starts.map((s, i) => [s + keep / 2, (ends[i] ?? voDur) - keep / 2]).filter(([a, b]) => b - a > 0.04);
  if (cuts.length) {
    const tight = path.join(BUILD, "vo48-tight.wav");
    const expr = cuts.map(([a, b]) => `between(t,${a.toFixed(3)},${b.toFixed(3)})`).join("+");
    run("ffmpeg", ["-y", "-v", "error", "-i", wav48, "-af", `aselect='not(${expr})',asetpts=N/SR/TB`, "-c:a", "pcm_s16le", tight]);
    fs.renameSync(tight, wav48);
    const shift = (t) => cuts.reduce((d, [a, b]) => d + (t >= b ? b - a : t > a ? t - a : 0), 0);
    for (const w of spokenList) w.t -= shift(w.t);
    const before = voDur;
    voDur = Number(run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", wav48]).stdout.trim());
    log(`pauses tightened: ${cuts.length} cut, ${before.toFixed(2)} s -> ${voDur.toFixed(2)} s`);
  }
}

// ------------------------------------------------------------------ 3. frames
const LEAD = 2; // text lands a hair before the voice
for (const s of scenes) {
  let last = null;
  for (const w of s.words) {
    if (w.spoken) last = w.t;
    else w.t = (last ?? s.words.find((x) => x.spoken)?.t ?? 0) + 0.12; // emoji follow the word before them
    w.f = Math.max(0, Math.round(w.t * FPS) - LEAD);
  }
  for (let i = 1; i < s.words.length; i++) s.words[i].f = Math.max(s.words[i].f, s.words[i - 1].f);
}
scenes.forEach((s, i) => {
  s.startF = i === 0 ? 0 : Math.max(0, s.words[0].f - (s.boxed ? 8 : 3));
});
const lastWordF = Math.max(...scenes.at(-1).words.map((w) => w.f));
const tailF = Math.round((spec.endHoldSeconds ?? 1.6) * FPS);
const total = Math.max(lastWordF + tailF, voDur ? Math.round((voDur + 0.6) * FPS) : 0);
scenes.forEach((s, i) => {
  s.endF = i < scenes.length - 1 ? Math.max(scenes[i + 1].startF, s.words.at(-1).f + 8) : total;
});

const cardOf = (s) => {
  if (!s.card) return undefined;
  if (clean) return { ...atToFrame(s.card, s), f: s.card.at ? wordF(s, s.card.at) : s.startF + 2 };
  const { at, itemsAt, ...c } = s.card;
  const wf = (n) => s.words[Math.min(s.words.length, Math.max(1, n)) - 1].f;
  const f = at ? wf(at) : s.words[0].f + 4;
  if (c.type === "list" && itemsAt) c.itemFrames = itemsAt.map(wf);
  if (c.type === "poll" && itemsAt) c.optionFrames = itemsAt.map(wf);
  if (c.type === "timer") (c.rollF = wf(c.rollAt ?? 1)), delete c.rollAt;
  if (c.type === "wipe") (c.wipeF = wf(c.wipeAt ?? 1)), delete c.wipeAt;
  if (c.type === "compare") {
    c.bF = wf(c.bAt ?? 1);
    if (c.winAt) c.winF = wf(c.winAt);
    delete c.bAt, delete c.winAt;
  }
  return { ...c, f };
};

const clean = spec.style === "clean";
const wordF = (s, n) => s.words[Math.min(s.words.length, Math.max(1, n)) - 1].f;
// Clean style: word numbers can sit anywhere inside a card: at -> f, bAt -> bF, copyAt -> copyF, winAt -> winF.
const atToFrame = (v, s) =>
  Array.isArray(v)
    ? v.map((x) => atToFrame(x, s))
    : v && typeof v === "object"
      ? Object.fromEntries(Object.entries(v).map(([k, x]) => (k === "at" ? ["f", wordF(s, x)] : /^[a-z]+At$/.test(k) ? [k.slice(0, -2) + "F", wordF(s, x)] : [k, atToFrame(x, s)])))
      : v;

// Clean style: the headline shows one phrase at a time. A phrase ends at punctuation; long ones are split evenly into
// parts of at most 5 words, so no word is left alone on screen.
if (clean) {
  let chunk = -1;
  for (const s of scenes) {
    const phrases = [[]];
    for (const w of s.words) {
      phrases.at(-1).push(w);
      if (/[,.:;!?]$/.test(w.text)) phrases.push([]);
    }
    for (const p of phrases.filter((x) => x.length)) {
      const size = Math.ceil(p.length / Math.ceil(p.length / 5));
      let n = size; // start a new part when the last one is full, but never inside a [two word] bracket
      for (const w of p) {
        if (n >= size && !w.glue) (chunk++, (n = 0));
        w.chunk = chunk;
        n++;
      }
    }
  }
}

// Studio style: spoken words are shown as captions in chunks of up to 3 words, cut at punctuation and line breaks.
const studio = spec.style === "studio";
if (studio) {
  let chunk = -1, n = 99;
  for (const s of scenes) {
    n = 99; // a new section always starts a new chunk
    for (const w of s.words) {
      if (!w.spoken) continue;
      if (n >= 3 || w.br) (chunk++, (n = 0));
      w.chunk = chunk;
      n++;
      if (/[,.:;!?]$/.test(w.text)) n = 99;
    }
  }
}
const timeline = {
  slug,
  fps: FPS,
  width: 1080,
  height: 1920,
  durationInFrames: total,
  theme: spec.theme ?? "paper",
  style: spec.style ?? "kinetic",
  handle: spec.handle ?? "@anuj_bajaj17",
  accent: spec.accent,
  palette: spec.palette,
  meter: spec.meter && {
    ...spec.meter,
    keys: spec.meter.keys?.map(([id, v]) => {
      const sc = scenes.find((x) => x.id === id);
      return [sc ? sc.startF + 4 : 0, v];
    }),
  },
  audio: null,
  scenes: scenes.map((s) => ({
    id: s.id,
    startF: s.startF,
    endF: s.endF,
    boxed: s.boxed || undefined,
    size: s.size,
    words: s.words.map(({ text, style, f, br, icon, glue, chunk }) => ({ text, style, f, br: br || undefined, icon, glue, chunk })),
    card: cardOf(s),
    bg: s.bg,
    title: s.title,
    ghost: s.ghost,
    step: s.step,
    ticket: s.ticket,
    stamp: s.stamp ? { text: s.stamp.text, tone: s.stamp.tone, f: wordF(s, s.stamp.at ?? s.words.length) + 2 } : undefined,
    strike: s.strike ? { f: wordF(s, s.strike.at ?? 1) } : undefined,
    hero: s.hero,
    character: s.character ? { src: s.character.src ?? "anuj-presenter.png", side: s.character.side, f: wordF(s, s.character.at ?? 1) - 2 } : undefined,
    end: s.end ? { name: s.end.name ?? "Anuj Bajaj", tagline: s.end.tagline, note: s.end.note, followF: wordF(s, s.end.followAt ?? 1) } : undefined,
  })),
};

// ------------------------------------------------------------------ 4. sound plan (only on meaningful moments)
const sec = (f) => +(f / FPS).toFixed(3);
const sfx = [];
let lastPop = -99;
for (const s of timeline.scenes) {
  for (const w of s.words) {
    const t = sec(w.f + LEAD);
    if (w.style !== "plain" && t - lastPop > 0.45) sfx.push({ kind: "tick", t, gainDb: -17 }), (lastPop = t);
  }
  if (s.card) sfx.push({ kind: s.card.type === "comment" || s.card.type === "follow" ? "ding" : "swish", t: sec(s.card.f), gainDb: s.card.type === "comment" || s.card.type === "follow" ? -16 : -21 });
}
if (clean) {
  // a soft whoosh on each section change, a tick on each object that lands, a ding on the follow button
  const landed = (v, out = []) => (v && typeof v === "object" && Object.entries(v).forEach(([k, x]) => (typeof x === "number" && /^(f|[a-z]+F)$/.test(k) ? out.push(x) : landed(x, out))), out);
  (sfx.length = 0), (lastPop = -99);
  for (const [i, s] of timeline.scenes.entries()) {
    if (i) sfx.push({ kind: "swish", t: Math.max(0, sec(s.startF) - 0.1), gainDb: -19 });
    for (const f of [...new Set(landed(s.card))].sort((a, b) => a - b)) if (sec(f) - lastPop > 0.3) sfx.push({ kind: "tick", t: sec(f), gainDb: -16 }), (lastPop = sec(f));
    if (s.stamp) sfx.push({ kind: "ding", t: sec(s.stamp.f), gainDb: -20 });
    if (s.end) sfx.push({ kind: "ding", t: sec(s.end.followF), gainDb: -16 });
  }
}
const ctaScene = timeline.scenes.find((s) => s.card?.type === "comment" || s.card?.type === "follow") ?? timeline.scenes.at(-1);
const plan = {
  totalSeconds: sec(total),
  dropSeconds: sec(timeline.scenes[1]?.startF ?? 0),
  ctaSeconds: sec(ctaScene.startF),
  endSeconds: Math.max(sec(lastWordF + LEAD) + 0.4, sec(total) - 1.2),
  music: spec.music ?? true,
  musicLevelDb: spec.musicLevelDb ?? -13,
  duckDb: 7,
  targetLufs: -14,
  sfx: spec.sfx === false ? [] : sfx,
};
fs.writeFileSync(path.join(BUILD, "sound-plan.json"), JSON.stringify(plan, null, 1));

// ------------------------------------------------------------------ 5. mix (dialogue + original music + SFX)
const mixArgs = [path.join(ROOT, "scripts", "faceless", "sound.py"), path.join(BUILD, "sound-plan.json"), voDur ? path.join(BUILD, "vo48.wav") : "-", path.join(PUB, "mix.wav"), path.join(BUILD, "mix-no-music.wav")];
const py = run(process.env.PYTHON ?? "python", mixArgs);
log(py.stdout.trim());
timeline.audio = `faceless/${slug}/mix.wav`;
fs.writeFileSync(path.join(PUB, "timeline.json"), JSON.stringify(timeline, null, 1));

// SRT: one cue per scene (useful for accessibility / IG captions upload)
const ts = (f) => {
  const ms = Math.round((f / FPS) * 1000);
  const p = (n, l = 2) => String(n).padStart(l, "0");
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
};
const srt = timeline.scenes.map((s, i) => `${i + 1}\n${ts(s.words[0].f + LEAD)} --> ${ts(s.endF)}\n${s.words.map((w) => w.text).join(" ")}\n`).join("\n");
fs.writeFileSync(path.join(OUT, `${slug}.srt`), srt);
log(`timeline: ${timeline.scenes.length} scenes, ${(total / FPS).toFixed(2)} s -> public/faceless/${slug}/timeline.json`);

// ------------------------------------------------------------------ 6. render
const remotion = path.join(ROOT, "node_modules", "@remotion", "cli", "remotion-cli.js");
const props = JSON.stringify({ slug });
if (flag("--stills")) {
  const sd = path.join(BUILD, "stills");
  fs.mkdirSync(sd, { recursive: true });
  for (const s of timeline.scenes) {
    // the moment the scene is complete: last word settled and the card's content in
    const f = Math.min(s.endF - 7, Math.max(Math.max(...s.words.map((w) => w.f)) + 10, (s.card?.f ?? 0) + 30));
    run(process.execPath, [remotion, "still", "src/index.ts", "Faceless", path.join(sd, `${s.id}.png`), `--frame=${f}`, `--props=${props}`, "--log=error"], { stdio: "inherit" });
  }
  log(`stills -> ${path.relative(ROOT, sd)}`);
} else if (!flag("--no-render")) {
  const mp4 = path.join(OUT, `${slug}.mp4`);
  const raw = path.join(BUILD, "remotion-raw.mp4");
  log("rendering with Remotion...");
  run(process.execPath, [remotion, "render", "src/index.ts", "Faceless", raw, `--props=${props}`, "--codec=h264", "--crf=12", "--audio-codec=aac", "--audio-bitrate=320k", `--concurrency=${process.env.FACELESS_CONCURRENCY ?? 4}`, "--log=error"], { stdio: "inherit" });
  // Remotion's JPEG frames come out tagged full-range (yuvj420p). Instagram wants standard limited-range yuv420p,
  // BT.709, so convert the range properly (not just re-tag) and put the index at the front for fast start.
  run("ffmpeg", ["-y", "-v", "error", "-i", raw, "-vf", "scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p",
    "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-maxrate", "8M", "-bufsize", "16M", "-profile:v", "high", "-colorspace", "bt709", "-color_primaries", "bt709",
    "-color_trc", "bt709", "-color_range", "tv", "-c:a", "copy", "-movflags", "+faststart", mp4]);
  // second file with dialogue + SFX only, for posting with Instagram's own trending audio
  run("ffmpeg", ["-y", "-v", "error", "-i", mp4, "-i", path.join(BUILD, "mix-no-music.wav"), "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "320k", "-ar", "48000", "-shortest", path.join(OUT, `${slug}-no-music.mp4`)]);

  // ---------------------------------------------------------------- 7. QC
  const probe = run("ffprobe", ["-v", "error", "-show_entries", "stream=codec_name,width,height,r_frame_rate,pix_fmt,sample_rate:format=duration", "-of", "default=nw=1", mp4]).stdout.trim();
  const loudAll = run("ffmpeg", ["-hide_banner", "-nostats", "-i", mp4, "-af", "ebur128=peak=true", "-f", "null", "-"]).stderr;
  const loud = loudAll.slice(loudAll.lastIndexOf("Summary:")); // the per-100 ms meter lines come first
  const I = loud.match(/I:\s+(-?[\d.]+) LUFS/)?.[1], TP = loud.match(/Peak:\s+(-?[\d.]+) dBFS/)?.[1];
  const black = run("ffmpeg", ["-hide_banner", "-nostats", "-i", mp4, "-vf", "blackdetect=d=0.2:pix_th=0.08", "-an", "-f", "null", "-"]).stderr.match(/black_start[^\n]*/g) ?? [];
  run("ffmpeg", ["-y", "-v", "error", "-i", mp4, "-vf", `fps=2,scale=270:-1,tile=8x${Math.ceil((total / FPS) * 2 / 8)}:padding=4`, "-frames:v", "1", path.join(BUILD, "contact.jpg")]).stdout;
  const qc = [
    `# QC: ${slug}`,
    "",
    `- ${timingNote}`,
    `- ${probe.replace(/\n/g, ", ")}`,
    `- loudness: ${I} LUFS integrated, true peak ${TP} dBFS (target -14 LUFS, <= -1.5 dBTP)`,
    `- black frames (>0.2 s): ${black.length ? black.join("; ") : "none"}`,
    `- contact sheet (2 fps): build/contact.jpg. Look at it before calling the reel done.`,
    "",
  ].join("\n");
  fs.writeFileSync(path.join(BUILD, "qc.md"), qc);
  log(`done -> out/faceless/${slug}.mp4\n${qc}`);
}
