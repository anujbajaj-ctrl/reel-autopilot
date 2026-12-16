"""Original score + sound effects for the Reel, synthesised from scratch (no samples, no third-party music).

Called by scripts/render4k.py. Everything is placed from analysis/edit.resolved.json (the `sound` block of
src/edit/editConfig.ts), so re-cutting the edit re-times the music and every effect automatically.

Music: a warm A-minor groove (Am9 - Fmaj7 - Cmaj7 - G6). The tempo (~112 BPM) is fitted so the beat DROPS exactly on
the problem -> offer transition and the final chord lands exactly on the end card. Intro = filtered pads and a soft
kick (so the hook stays about the voice); from the drop = full groove; last bars = small lift for the CTA.
Ducking: the music dips under every phrase (look-ahead, fast attack, slow release) and breathes back in the gaps.
Levels are set relative to the measured speaking level of the dialogue, then the mix is loudness-normalised.
"""
import json
import os
import shutil
import subprocess

import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 48000
FFMPEG = os.environ.get("FFMPEG_BIN") or shutil.which("ffmpeg") or "ffmpeg"
RNG = np.random.default_rng(2026)


# ----------------------------------------------------------------------------------------------- helpers
def gain(db):
    return 10 ** (db / 20)


def _sos(kind, f, order=4):
    return signal.butter(order, f, kind, fs=SR, output="sos")


def lp(x, f, order=4):
    return signal.sosfilt(_sos("lowpass", f, order), x, axis=0)


def hp(x, f, order=4):
    return signal.sosfilt(_sos("highpass", f, order), x, axis=0)


def bp(x, f1, f2, order=4):
    return signal.sosfilt(_sos("bandpass", [f1, f2], order), x, axis=0)


def stereo(x):
    return x if x.ndim == 2 else np.stack([x, x], 1)


def place(buf, sig, t, amp=1.0):
    sig = stereo(sig) * amp
    i = int(round(t * SR))
    if i < 0:
        sig, i = sig[-i:], 0
    n = min(len(sig), len(buf) - i)
    if n > 0:
        buf[i:i + n] += sig[:n]


def midi(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def tvec(dur):
    return np.arange(int(dur * SR)) / SR


def reverb(x, decay=1.6):
    t = tvec(decay)
    ir = RNG.standard_normal((len(t), 2)) * np.exp(-t / (decay / 6.9))[:, None]
    ir = lp(ir, 5500)
    ir[: int(0.018 * SR)] = 0  # pre-delay
    ir /= np.sqrt((ir ** 2).sum(axis=0))
    return np.stack([signal.fftconvolve(x[:, c], ir[:, c])[: len(x)] for c in range(2)], 1)


# ----------------------------------------------------------------------------------------------- instruments
def pad_chord(notes, dur, attack=0.35, release=0.9):
    t = tvec(dur + release)
    env = np.minimum(1, t / attack) * np.where(t < dur, 1.0, np.exp(-(t - dur) / (release / 4)))
    left, right = np.zeros(len(t)), np.zeros(len(t))
    for m in notes:
        f = midi(m)
        for cents, side, a in ((-9, 0, 1.0), (4, 0, 0.8), (-3, 1, 0.8), (10, 1, 1.0)):
            v = a * signal.sawtooth(2 * np.pi * f * 2 ** (cents / 1200) * t + RNG.uniform(0, 2 * np.pi))
            if side == 0:
                left += v
            else:
                right += v
    return np.stack([left, right], 1) * env[:, None] / (2 * len(notes))


def pluck(f, vel=1.0):
    t = tvec(0.6)
    env = np.minimum(1, t / 0.004) * np.exp(-t / 0.16)
    x = (np.sin(2 * np.pi * f * t) + 0.45 * np.sin(4 * np.pi * f * t) * np.exp(-t / 0.06)
         + 0.2 * np.sin(6 * np.pi * f * t) * np.exp(-t / 0.04))
    return x * env * vel


def kick(vel=1.0):
    t = tvec(0.5)
    f = 48 + 90 * np.exp(-t / 0.03)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.22)
    click = hp(RNG.standard_normal(len(t)) * np.exp(-t / 0.0025), 2000) * 0.25
    return vel * np.tanh(1.8 * (body + click)) / np.tanh(1.8)


def clap(vel=1.0):
    t = tvec(0.35)
    env = np.zeros(len(t))
    for k, o in enumerate((0.0, 0.009, 0.018)):
        env += np.where(t >= o, np.exp(-np.clip(t - o, 0, None) / 0.006), 0) * (0.8 if k < 2 else 1.0)
    env += np.where(t >= 0.018, np.exp(-np.clip(t - 0.018, 0, None) / 0.09), 0) * 0.6
    return vel * bp(RNG.standard_normal(len(t)) * env, 900, 4500)


def hat(vel=1.0, open_=False):
    t = tvec(0.25 if open_ else 0.06)
    return vel * hp(RNG.standard_normal(len(t)), 7500) * np.exp(-t / (0.09 if open_ else 0.018))


def bass(f, dur, vel=1.0):
    t = tvec(dur + 0.06)
    env = np.minimum(1, t / 0.006) * (0.6 + 0.4 * np.exp(-t / 0.25)) * np.where(t < dur, 1.0, np.exp(-(t - dur) / 0.02))
    x = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t)
    return vel * np.tanh(1.5 * x * env)


def crash(vel=1.0):
    t = tvec(1.6)
    return vel * hp(RNG.standard_normal((len(t), 2)), 4000) * np.exp(-t / 0.45)[:, None]


# A minor: Am9 - Fmaj7 - Cmaj7 - G6, voice-led pads, bass roots kept in the range phone speakers can play.
CHORDS = [
    {"pad": [57, 60, 64, 67, 71], "bass": 45, "arp": [69, 72, 76, 79, 83]},  # Am9
    {"pad": [57, 60, 64, 65], "bass": 41, "arp": [65, 69, 72, 76, 77]},      # Fmaj7
    {"pad": [55, 59, 60, 64], "bass": 48, "arp": [67, 71, 72, 76, 79]},      # Cmaj7
    {"pad": [55, 59, 62, 64], "bass": 43, "arp": [67, 71, 74, 76, 79]},      # G6
]


def compose(total_s, drop_s, end_s, cta_s):
    """Returns (music stereo array, info). Bar 5 starts on the drop; the bar after the last starts on the end card."""
    beats_between = max(8, round((end_s - drop_s) / (60 / 112)))
    beat = (end_s - drop_s) / beats_between
    intro_beats = 16
    while drop_s - intro_beats * beat < 0:
        intro_beats -= 4
    first = drop_s - intro_beats * beat
    n_bars = (intro_beats + beats_between) // 4
    drop_bar = intro_beats // 4
    n = int(total_s * SR) + SR
    pads, plucks, drums, basses, sends = (np.zeros((n, 2)) for _ in range(5))

    for b in range(n_bars):
        t0 = first + 4 * b * beat
        ch = CHORDS[b % 4]
        intro = b < drop_bar
        lift = t0 + 4 * beat > cta_s and not intro  # bars that overlap the CTA
        p = pad_chord(ch["pad"], 4 * beat)
        place(pads, p, t0)
        place(sends, p, t0, 0.25)
        # drums
        if intro:
            for k in (0, 2):
                if b == drop_bar - 1 and k == 2:
                    continue  # drop-out on the last half bar before the drop
                place(drums, kick(0.55), t0 + k * beat)
                place(basses, bass(midi(ch["bass"]), 1.6 * beat, 0.5), t0 + k * beat)
        else:
            kicks = (0, 1.5, 2)
            for i, k in enumerate(kicks):
                place(drums, kick(1.0 if k == 0 else 0.8), t0 + k * beat)
                nxt = kicks[i + 1] if i + 1 < len(kicks) else 4
                place(basses, bass(midi(ch["bass"]), (nxt - k) * beat * 0.92, 0.9), t0 + k * beat)
            for k in (1, 3):
                c = clap(0.9)
                place(drums, c, t0 + k * beat)
                place(sends, c, t0 + k * beat, 0.3)
            for e in range(8):
                swing = 0.06 * beat if e % 2 else 0.0
                place(drums, hat(0.55 if e % 2 else 0.35), t0 + e * 0.5 * beat + swing)
                if lift and e % 2:
                    place(drums, hat(0.25, open_=True), t0 + e * 0.5 * beat + swing)
            # sparse pluck on quarters; eighths in the CTA lift
            step = 0.5 if lift else 1.0
            for k, s in enumerate(np.arange(0, 4, step)):
                f = midi(ch["arp"][(k * 2) % len(ch["arp"])] + (12 if lift and k % 4 == 3 else 0))
                pl = pluck(f, 0.7 if k % 2 == 0 else 0.5)
                place(plucks, pl, t0 + s * beat)
                place(sends, pl, t0 + s * beat, 0.35)

    # final hit on the end card: chord, kick, bass, soft crash, all ringing out
    fin = pad_chord(CHORDS[0]["pad"], 0.12, attack=0.01, release=2.2)
    place(pads, fin, end_s, 1.2)
    place(sends, fin, end_s, 0.5)
    place(drums, kick(1.0), end_s)
    place(basses, bass(midi(CHORDS[0]["bass"]), 0.9, 1.0), end_s)
    cr = crash(0.35)
    place(drums, cr, end_s)
    place(sends, cr, end_s, 0.4)

    # pads: dark in the intro, opening up toward the drop, full after it
    dark, bright = lp(pads, 900), lp(pads, 3200)
    tt = np.arange(n) / SR
    w = np.clip((tt - first) / max(1e-3, drop_s - first), 0, 1) * 0.5
    w = np.where(tt >= drop_s, 1.0, w)[:, None]
    pad_bus = hp(dark * (1 - w) + bright * w, 150)
    pluck_bus = hp(lp(plucks, 6000), 300)
    # Balanced for phone speakers (they barely play below ~200 Hz): sub trimmed, harmonics and mids carry the groove.
    drum_bus = hp(drums, 50)
    bass_bus = hp(basses, 70)
    music = 1.6 * pad_bus + 0.55 * pluck_bus + 0.5 * drum_bus + 0.22 * bass_bus
    music += 0.5 * reverb(lp(sends, 6000))
    # intro is quieter so the hook is about the voice
    music *= np.where(tt < drop_s, 0.7, 1.0)[:, None]
    music = np.tanh(1.1 * music) / 1.1
    music = music[: int(total_s * SR)]
    fade = int(0.25 * SR)
    music[-fade:] *= np.linspace(1, 0, fade)[:, None]
    return music, {"bpm": 60 / beat, "first_beat": first, "bars": n_bars, "drop_bar": drop_bar + 1}


# ----------------------------------------------------------------------------------------------- SFX
def _swept_noise(dur, peak, f0, f1, f2, pan, sharp):
    n = int(dur * SR)
    x = RNG.standard_normal(n + 2048)
    f, tt, z = signal.stft(x, fs=SR, nperseg=1024, noverlap=768)
    tp = np.clip(tt / dur, 0, 1)
    fc = np.where(tp < peak, f0 * (f1 / f0) ** (tp / peak), f1 * (f2 / f1) ** ((tp - peak) / (1 - peak)))
    mask = np.exp(-0.5 * ((np.log2(np.maximum(f, 1))[:, None] - np.log2(fc)[None, :]) / 0.7) ** 2)
    _, y = signal.istft(z * mask, fs=SR, nperseg=1024, noverlap=768)
    y = y[:n]
    t = np.arange(n) / SR
    tpk = peak * dur
    env = np.where(t < tpk, (t / tpk) ** sharp, np.exp(-(t - tpk) / (0.25 * (dur - tpk))))
    y = y * env
    y /= np.abs(y).max() + 1e-9
    p = np.linspace(pan[0], pan[1], n)
    return np.stack([y * np.sqrt((1 - p) / 2), y * np.sqrt((1 + p) / 2)], 1) * np.sqrt(2)


def sfx_whoosh():
    return _swept_noise(0.6, 0.5, 250, 3800, 900, (-0.6, 0.6), 2.0)


def sfx_whip():
    return _swept_noise(0.32, 0.47, 600, 6000, 1500, (0.7, -0.7), 2.5)


def _boom(dur, decay, harm, snap):
    t = tvec(dur)
    f = 38 + 70 * np.exp(-t / 0.06)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) * np.exp(-t / decay) + harm * np.sin(2 * ph) * np.exp(-t / (decay * 0.45))
    x += lp(RNG.standard_normal(len(t)) * np.exp(-t / 0.01), 900) * 0.5
    if snap:
        x += bp(RNG.standard_normal(len(t)), 1500, 5000) * np.exp(-t / 0.012) * snap
    x = stereo(np.tanh(1.6 * x))
    return x + 0.25 * reverb(x, 1.0)


def sfx_impact():
    return _boom(1.4, 0.45, 0.35, 0.0)


def sfx_hit():
    return _boom(0.8, 0.25, 0.4, 0.35)


def sfx_pop():
    t = tvec(0.12)
    f = 520 + 600 * np.exp(-t / 0.012)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.minimum(1, t / 0.0015) * np.exp(-t / 0.03)


def sfx_ding():
    t = tvec(2.2)
    out = np.zeros((len(t), 2))
    f0 = midi(88)  # E6: the fifth of the final A-minor chord
    for k, a, tau in ((1.0, 1.0, 1.6), (2.0, 0.25, 0.7), (2.76, 0.18, 0.45), (5.4, 0.06, 0.2)):
        for c, det in ((0, 1.0), (1, 1.002)):
            out[:, c] += a * np.sin(2 * np.pi * f0 * k * det * t) * np.exp(-t / tau)
    out *= np.minimum(1, t / 0.002)[:, None]
    return out + 0.3 * reverb(out, 1.4)


SFX = {"impact": sfx_impact, "hit": sfx_hit, "whoosh": sfx_whoosh, "whip": sfx_whip, "pop": sfx_pop, "ding": sfx_ding}


# ----------------------------------------------------------------------------------------------- mixing
def _short_rms(x, win=0.02):
    m = x.mean(axis=1) if x.ndim == 2 else x
    w = int(win * SR)
    n = len(m) // w
    return np.sqrt((m[: n * w].reshape(n, w) ** 2).mean(axis=1) + 1e-12)


def speech_profile(dialogue):
    r = _short_rms(dialogue, 0.01)
    db = 20 * np.log10(r)
    floor = np.percentile(db, 10)
    speech = db > floor + 12
    level = np.sqrt((r[speech] ** 2).mean())
    return speech, level


def duck_curve(speech, n_samples, duck_db, lookahead=0.05, attack=0.04, release=0.25):
    k = int(lookahead / 0.01)
    s = np.concatenate([speech[k:], np.zeros(k, bool)]) | speech  # dip slightly before each word
    target = np.where(s, gain(-duck_db), 1.0)
    g = np.empty_like(target)
    cur = 1.0
    a_dn, a_up = np.exp(-0.01 / attack), np.exp(-0.01 / release)
    for i, v in enumerate(target):
        a = a_dn if v < cur else a_up
        cur = a * cur + (1 - a) * v
        g[i] = cur
    return np.interp(np.arange(n_samples), np.arange(len(g)) * 0.01 * SR, g)


def loudnorm(src, dst, target):
    meas = subprocess.run([FFMPEG, "-hide_banner", "-nostats", "-i", src, "-af",
                           f"loudnorm=I={target}:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"],
                          capture_output=True, text=True, encoding="utf-8", errors="replace").stderr
    js = json.loads(meas[meas.rfind("{"): meas.rfind("}") + 1])
    af = (f"loudnorm=I={target}:TP=-1.5:LRA=11:measured_I={js['input_i']}:measured_TP={js['input_tp']}"
          f":measured_LRA={js['input_lra']}:measured_thresh={js['input_thresh']}:offset={js['target_offset']}:linear=true")
    subprocess.run([FFMPEG, "-y", "-hide_banner", "-loglevel", "error", "-i", src, "-af", af,
                    "-ar", "48000", "-c:a", "pcm_s16le", dst], check=True)


def make_mixes(cfg, dialogue_path, outdir):
    """Writes music.wav / sfx.wav stems and the two finished mixes. Returns {'music': path, 'nomusic': path, 'report': str}."""
    snd = cfg["sound"]
    sr, d = wavfile.read(dialogue_path)
    assert sr == SR
    dlg = d.astype(np.float64) / 32768.0
    n = len(dlg)
    total_s = n / SR
    speech, level = speech_profile(dlg)

    cta = next((s["from"] / cfg["fps"] for s in cfg["segments"] if s["id"].startswith("cta")), total_s)
    music, info = compose(total_s, snd["music"]["dropSeconds"], snd["music"]["endSeconds"], cta)
    music = music[:n] if len(music) >= n else np.vstack([music, np.zeros((n - len(music), 2))])
    mr = _short_rms(music, 0.4)
    music *= level * gain(snd["music"]["levelDb"]) / np.sqrt((mr[mr > 1e-4] ** 2).mean())
    duck = duck_curve(speech, n, snd["music"]["duckDb"])
    music_ducked = music * duck[:, None]

    sfx_bus = np.zeros((n, 2))
    for e in snd["sfx"]:
        s = stereo(SFX[e["kind"]]())
        loudest = _short_rms(s, 0.05).max()
        place(sfx_bus, s, e["t"], level * gain(e["gainDb"]) / loudest)

    os.makedirs(outdir, exist_ok=True)
    stems = {"music_stem.wav": music, "sfx_stem.wav": sfx_bus}
    for name, arr in stems.items():
        wavfile.write(os.path.join(outdir, name), SR, arr.astype(np.float32))
    raw_m, raw_n = os.path.join(outdir, "_mix_music.wav"), os.path.join(outdir, "_mix_nomusic.wav")
    wavfile.write(raw_m, SR, (dlg + music_ducked + sfx_bus).astype(np.float32))
    wavfile.write(raw_n, SR, (dlg + sfx_bus).astype(np.float32))
    out_m, out_n = os.path.join(outdir, "final_mix.wav"), os.path.join(outdir, "final_mix_nomusic.wav")
    loudnorm(raw_m, out_m, snd["targetLufs"])
    loudnorm(raw_n, out_n, snd["targetLufs"])

    # level report (what I can measure, since I cannot listen)
    def rel(x, mask):
        r = _short_rms(x, 0.01)[: len(mask)]
        return 20 * np.log10(np.sqrt((r[mask[: len(r)]] ** 2).mean()) / level)
    gaps = ~speech
    report = (f"music: {info['bpm']:.1f} BPM, first beat {info['first_beat']:.2f}s, {info['bars']} bars, drop on bar "
              f"{info['drop_bar']} at {snd['music']['dropSeconds']:.2f}s, final chord at {snd['music']['endSeconds']:.2f}s\n"
              f"music vs speaking level: {rel(music_ducked, speech):.1f} dB under speech, {rel(music_ducked, gaps):.1f} dB in gaps\n"
              f"sfx: " + ", ".join(f"{e['kind']}@{e['t']:.2f}s" for e in snd["sfx"]))
    return {"music": out_m, "nomusic": out_n, "report": report}
