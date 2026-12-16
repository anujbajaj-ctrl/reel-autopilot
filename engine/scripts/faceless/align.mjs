// Aligns the script's words to whisper's word timestamps.
// whisper.cpp in Hindi mode writes Hindi words in Devanagari and English words in Latin, while the script is Roman
// Hinglish, so both sides are reduced to a rough phonetic key before matching. Words that do not match are placed
// between their matched neighbours in proportion to their length, so every script word always gets a time.

const CONS = {
  क: "k", ख: "kh", ग: "g", घ: "gh", ङ: "n", च: "ch", छ: "chh", ज: "j", झ: "jh", ञ: "n", ट: "t", ठ: "th", ड: "d",
  ढ: "dh", ण: "n", त: "t", थ: "th", द: "d", ध: "dh", न: "n", प: "p", फ: "ph", ब: "b", भ: "bh", म: "m", य: "y",
  र: "r", ल: "l", व: "v", श: "sh", ष: "sh", स: "s", ह: "h", ळ: "l",
};
const VOW = { अ: "a", आ: "aa", इ: "i", ई: "ee", उ: "u", ऊ: "oo", ऋ: "ri", ए: "e", ऐ: "ai", ओ: "o", औ: "au", ऑ: "o" };
const MATRA = { "ा": "aa", "ि": "i", "ी": "ee", "ु": "u", "ू": "oo", "ृ": "ri", "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ॉ": "o" };
const NASAL = { "ं": "n", "ँ": "n", "ः": "h" };
const NUKTA = { क: "q", ख: "kh", ग: "g", ज: "z", फ: "f", ड: "r", ढ: "rh" };

export function translit(s) {
  let out = "";
  const ch = [...s];
  for (let i = 0; i < ch.length; i++) {
    const c = ch[i];
    if (CONS[c]) {
      let base = CONS[c];
      if (ch[i + 1] === "़") {
        base = NUKTA[c] ?? base;
        i++;
      }
      const nx = ch[i + 1];
      if (nx === "्") {
        out += base;
        i++;
      } else if (MATRA[nx]) {
        out += base + MATRA[nx];
        i++;
      } else {
        // inherent "a", dropped at the end of a word (schwa deletion)
        const atEnd = !nx || !/[ऀ-ॿ]/.test(nx);
        out += base + (atEnd ? "" : "a");
      }
    } else if (VOW[c]) out += VOW[c];
    else if (NASAL[c]) out += NASAL[c];
    else if (c >= "०" && c <= "९") out += String(c.charCodeAt(0) - 0x0966);
    else if (!/[ऀ-ॿ]/.test(c)) out += c;
  }
  return out;
}

export const norm = (s) => translit(s).toLowerCase().replace(/[^a-z0-9]/g, "");

const key = (s) =>
  s.replace(/ph/g, "f").replace(/h/g, "").replace(/w/g, "v").replace(/z/g, "j").replace(/q/g, "k").replace(/c/g, "k").replace(/(.)\1+/g, "$1");
const skel = (s) => key(s).replace(/[aeiouy]/g, "");

function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
const sim = (a, b) => (a.length + b.length === 0 ? 0 : 1 - lev(a, b) / Math.max(a.length, b.length));

export function similarity(a, b) {
  const ka = key(a), kb = key(b);
  let s = sim(ka, kb);
  const sa = skel(a), sb = skel(b);
  if (sa.length >= 2 && sb.length >= 2) s = Math.max(s, 0.9 * sim(sa, sb));
  return s;
}

/**
 * @param script  [{ n: normalized text, chars }]  spoken script words in order
 * @param asr     [{ n: normalized text, t: seconds }]
 * @returns { times: number[] (seconds, one per script word), matched: number }
 */
export function align(script, asr, { threshold = 0.55, wordSec = 0.3 } = {}) {
  const N = script.length, M = asr.length;
  const S = Array.from({ length: N + 1 }, () => new Float64Array(M + 1));
  const B = Array.from({ length: N + 1 }, () => new Uint8Array(M + 1)); // 0 diag, 1 up (skip script), 2 left (skip asr)
  for (let i = 1; i <= N; i++)
    for (let j = 1; j <= M; j++) {
      const m = similarity(script[i - 1].n, asr[j - 1].n);
      const diag = m >= threshold ? S[i - 1][j - 1] + m : -1;
      const up = S[i - 1][j], left = S[i][j - 1];
      if (diag >= up && diag >= left) (S[i][j] = diag), (B[i][j] = 0);
      else if (up >= left) (S[i][j] = up), (B[i][j] = 1);
      else (S[i][j] = left), (B[i][j] = 2);
    }
  const anchor = new Array(N).fill(null);
  for (let i = N, j = M; i > 0 && j > 0; ) {
    if (B[i][j] === 0) (anchor[i - 1] = asr[j - 1].t), i--, j--;
    else if (B[i][j] === 1) i--;
    else j--;
  }
  const matched = anchor.filter((a) => a !== null).length;
  const times = anchor.slice();
  const idx = anchor.map((a, i) => (a === null ? -1 : i)).filter((i) => i >= 0);
  if (idx.length === 0) return { times: null, matched: 0 };
  // before the first anchor / after the last: step at the average word length
  for (let i = idx[0] - 1; i >= 0; i--) times[i] = Math.max(0, times[i + 1] - wordSec);
  for (let i = idx[idx.length - 1] + 1; i < N; i++) times[i] = times[i - 1] + wordSec;
  // between anchors: proportional to the length of the words in between
  for (let k = 0; k < idx.length - 1; k++) {
    const a = idx[k], b = idx[k + 1];
    if (b - a < 2) continue;
    const w = script.slice(a, b).map((s) => s.chars + 2);
    const tot = w.reduce((x, y) => x + y, 0);
    let acc = 0;
    for (let i = a + 1; i < b; i++) {
      acc += w[i - 1 - a];
      times[i] = anchor[a] + (anchor[b] - anchor[a]) * (acc / tot);
    }
  }
  // monotonic
  for (let i = 1; i < N; i++) times[i] = Math.max(times[i], times[i - 1]);
  // whisper.cpp 1.5.5 sometimes stamps a whole run of words with one segment-boundary time; spread such runs
  // towards the next distinct time (at most wordSec apart) so the words still land one after another
  for (let i = 0; i < N; ) {
    let j = i;
    while (j + 1 < N && times[j + 1] - times[i] < 0.02) j++;
    if (j - i >= 2) {
      const next = j + 1 < N ? times[j + 1] : times[i] + (j - i + 1) * wordSec;
      const step = Math.min(wordSec, (next - times[i]) / (j - i + 1));
      for (let k = i + 1; k <= j; k++) times[k] = times[i] + step * (k - i);
    }
    i = j + 1;
  }
  return { times, matched };
}
