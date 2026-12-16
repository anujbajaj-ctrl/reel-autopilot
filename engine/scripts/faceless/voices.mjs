// Lists ElevenLabs voices so you can pick a voiceId for script.json.
//   node scripts/faceless/voices.mjs            voices already in your ElevenLabs account ("My Voices" + default voices)
//   node scripts/faceless/voices.mjs --library  Hindi voices from the public Voice Library (add one to your account on
//                                               elevenlabs.io before using it, or ask Claude to)
// Read-only: this never changes anything in the account.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { api, apiKey } from "./elevenlabs.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const key = apiKey(ROOT);
if (!key) {
  console.error("No ElevenLabs API key: add ELEVENLABS_API_KEY=<key> to reel-studio/.env");
  process.exit(1);
}

const sub = await api(key, "GET", "/v1/user/subscription").catch(() => null);
if (sub) console.log(`plan: ${sub.tier}, characters used ${sub.character_count} / ${sub.character_limit}\n`);

if (process.argv.includes("--library")) {
  const gender = process.argv.includes("--female") ? "female" : "male";
  const res = await api(key, "GET", `/v1/shared-voices?page_size=30&language=hi&gender=${gender}&sort=usage_character_count_1y`);
  for (const v of res.voices) {
    console.log(`${v.voice_id}  ${v.name.padEnd(28)} ${[v.accent, v.age, v.use_case].filter(Boolean).join(", ")}  | ${(v.description ?? "").slice(0, 70).replace(/\s+/g, " ")}`);
    console.log(`    preview: ${v.preview_url}`);
  }
} else {
  const res = await api(key, "GET", "/v2/voices?page_size=100");
  for (const v of res.voices) {
    const l = v.labels ?? {};
    console.log(`${v.voice_id}  ${v.name.padEnd(28)} ${[v.category, l.accent, l.gender, l.age, l.language].filter(Boolean).join(", ")}`);
  }
}
