// ElevenLabs voiceover for faceless reels.
// Uses the /with-timestamps endpoint: it returns the audio AND the start time of every character, so each script
// word gets its exact time (no whisper needed). The result is cached by a hash of text + voice + settings, so
// re-running make.mjs does not spend credits again unless the script or voice changed.
//
// API key: ELEVENLABS_API_KEY in the environment, or in reel-studio/.env (git-ignored) as ELEVENLABS_API_KEY=...
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const API = "https://api.elevenlabs.io";
const ACRONYMS = new Set(["AI", "DM", "CTA", "API", "CRM", "UI", "UX", "PDF", "SEO", "GST", "URL", "SaaS", "ROI", "B2B", "D2C"]);

export function apiKey(root) {
  if (process.env.ELEVENLABS_API_KEY) return process.env.ELEVENLABS_API_KEY.trim();
  const envFile = path.join(root, ".env");
  if (fs.existsSync(envFile)) {
    const m = fs.readFileSync(envFile, "utf8").match(/^\s*ELEVENLABS_API_KEY\s*=\s*"?([^"\r\n]+)"?\s*$/m);
    if (m) return m[1].trim();
  }
  return null;
}

export async function api(key, method, url, body) {
  const res = await fetch(API + url, {
    method,
    headers: { "xi-api-key": key, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`ElevenLabs ${method} ${url.split("?")[0]} -> ${res.status}: ${txt.slice(0, 400)}`);
  }
  return res.json();
}

/**
 * Builds the text sent to ElevenLabs from the scenes, remembering which characters belong to which script word.
 * - `pronounce` maps a word (case-insensitive, punctuation ignored) to how it should be said, e.g. {"AI": "A.I."}.
 * - Each scene ends with sentence punctuation so the voice takes a short breath between scenes.
 */
export function buildText(scenes, pronounce = {}) {
  const dict = Object.fromEntries(Object.entries(pronounce).map(([k, v]) => [k.toLowerCase(), v]));
  let text = "";
  const ranges = []; // one per spoken word, in order: [start, end) in text
  for (const s of scenes) {
    const spoken = s.words.filter((w) => w.spoken);
    spoken.forEach((w, i) => {
      const bare = w.text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
      const trail = w.text.slice(w.text.indexOf(bare) + bare.length);
      const say = dict[bare.toLowerCase()] ?? w.text.replace(/'/g, "");
      // ALL-CAPS display words ("CAMERA", "APP") are sent in lower case so the voice reads them as words instead of
      // spelling them out; real acronyms stay in caps
      const isCaps = /\p{Lu}/u.test(bare) && bare === bare.toUpperCase();
      const spokenForm = dict[bare.toLowerCase()] ? say + trail : isCaps && !ACRONYMS.has(bare) ? say.toLowerCase().replace(/^\p{L}/u, (c) => c.toUpperCase()) : say;
      if (text) text += " ";
      ranges.push([text.length, text.length + spokenForm.length]);
      text += spokenForm;
      if (i === spoken.length - 1 && !/[.!?…]$/.test(text)) text = text.replace(/[,:;]?$/, ".");
    });
  }
  return { text, ranges };
}

/**
 * Returns { mp3Path, times: number[] (start second of each spoken word), duration, cached }.
 */
export async function voiceover({ root, buildDir, scenes, voice }) {
  const { text, ranges } = buildText(scenes, voice.pronounce);
  const body = {
    text,
    model_id: voice.model ?? "eleven_multilingual_v2",
    voice_settings: {
      stability: 0.45,
      similarity_boost: 0.8,
      style: 0.35,
      use_speaker_boost: true,
      speed: 1.0,
      ...(voice.settings ?? {}),
    },
    ...(voice.languageCode ? { language_code: voice.languageCode } : {}),
  };
  const hash = crypto.createHash("sha1").update(JSON.stringify([voice.voiceId, body])).digest("hex").slice(0, 12);
  const mp3Path = path.join(buildDir, `vo-elevenlabs-${hash}.mp3`);
  const jsonPath = path.join(buildDir, `vo-elevenlabs-${hash}.json`);
  fs.writeFileSync(path.join(buildDir, "elevenlabs-text.txt"), text + "\n");

  let cached = true;
  if (!fs.existsSync(mp3Path) || !fs.existsSync(jsonPath)) {
    cached = false;
    const key = apiKey(root);
    if (!key) {
      throw new Error(
        "No ElevenLabs API key. Create reel-studio/.env with the line ELEVENLABS_API_KEY=<your key> " +
          "(get it at elevenlabs.io -> Developers -> API keys). The file is git-ignored.",
      );
    }
    if (!voice.voiceId) throw new Error('script.json "voice.voiceId" is empty. List voices: node scripts/faceless/voices.mjs');
    const res = await api(key, "POST", `/v1/text-to-speech/${voice.voiceId}/with-timestamps?output_format=${voice.outputFormat ?? "mp3_44100_128"}`, body);
    fs.writeFileSync(mp3Path, Buffer.from(res.audio_base64, "base64"));
    fs.writeFileSync(jsonPath, JSON.stringify({ text, voiceId: voice.voiceId, body, alignment: res.alignment }, null, 1));
  }
  const { alignment } = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
  const starts = alignment.character_start_times_seconds;
  const ends = alignment.character_end_times_seconds;
  // first non-space character of each word's range
  const times = ranges.map(([a, b]) => {
    for (let i = a; i < b; i++) if (alignment.characters[i]?.trim()) return starts[i];
    return starts[a];
  });
  return { mp3Path, times, duration: ends.at(-1), cached, chars: text.length };
}
