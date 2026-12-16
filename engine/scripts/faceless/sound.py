"""Sound for faceless reels: voiceover + original music bed + a few SFX, ducked and loudness-normalised.

    python scripts/faceless/sound.py <sound-plan.json> <vo48.wav | -> <mix.wav> <mix-no-music.wav>

Called by scripts/faceless/make.mjs. Re-uses the synthesiser in scripts/sound_design.py (everything is generated,
no samples and no third-party music), so there is nothing to license. Run WITHOUT python -I: numpy/scipy live in
the user site-packages.

Design (from the reference reel): a steady low-key groove under a dense voiceover, quieter during the hook, with
soft ticks on the big emphasis words, a short swish when a UI card lands and a ding on the CTA button.
"""
import json
import os
import sys

import numpy as np
from scipy.io import wavfile

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import sound_design as sd  # noqa: E402

SR = sd.SR


def sfx_tick():
    """Short, bright, soft click: a high sine blip with a touch of noise (sits above the voice, not on top of it)."""
    t = sd.tvec(0.06)
    f = 2400 + 1800 * np.exp(-t / 0.004)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.012)
    x += sd.hp(sd.RNG.standard_normal(len(t)), 5000) * np.exp(-t / 0.004) * 0.25
    return sd.stereo(x * np.minimum(1, t / 0.0008))


def sfx_swish():
    return sd._swept_noise(0.34, 0.45, 500, 5200, 1400, (-0.4, 0.4), 2.2)


SFX = {**sd.SFX, "tick": sfx_tick, "swish": sfx_swish}


def main(plan_path, vo_path, out_mix, out_nomusic):
    plan = json.load(open(plan_path, encoding="utf-8"))
    n = int(plan["totalSeconds"] * SR)
    if vo_path != "-":
        sr, d = wavfile.read(vo_path)
        assert sr == SR, f"voiceover must be {SR} Hz, got {sr}"
        dlg = d.astype(np.float64) / 32768.0
        dlg = sd.stereo(dlg)[:n]
        dlg = np.vstack([dlg, np.zeros((n - len(dlg), 2))]) if len(dlg) < n else dlg
        speech, level = sd.speech_profile(dlg)
    else:
        dlg = np.zeros((n, 2))
        speech, level = np.zeros(n // int(0.01 * SR), bool), sd.gain(-20)

    music = np.zeros((n, 2))
    info = None
    if plan["music"]:
        music, info = sd.compose(plan["totalSeconds"], max(0.0, plan["dropSeconds"]), plan["endSeconds"], plan["ctaSeconds"])
        music = music[:n] if len(music) >= n else np.vstack([music, np.zeros((n - len(music), 2))])
        mr = sd._short_rms(music, 0.4)
        music *= level * sd.gain(plan["musicLevelDb"]) / np.sqrt((mr[mr > 1e-4] ** 2).mean())
        music *= sd.duck_curve(speech, n, plan["duckDb"])[:, None]

    sfx = np.zeros((n, 2))
    for e in plan["sfx"]:
        s = sd.stereo(SFX[e["kind"]]())
        sd.place(sfx, s, e["t"], level * sd.gain(e["gainDb"]) / sd._short_rms(s, 0.02).max())

    tmp_m, tmp_n = out_mix + ".raw.wav", out_nomusic + ".raw.wav"
    wavfile.write(tmp_m, SR, (dlg + music + sfx).astype(np.float32))
    wavfile.write(tmp_n, SR, (dlg + sfx).astype(np.float32))
    sd.loudnorm(tmp_m, out_mix, plan["targetLufs"])
    sd.loudnorm(tmp_n, out_nomusic, plan["targetLufs"])
    os.remove(tmp_m)
    os.remove(tmp_n)

    def rel(x, mask):
        r = sd._short_rms(x, 0.01)[: len(mask)]
        m = mask[: len(r)]
        return 20 * np.log10(np.sqrt((r[m] ** 2).mean() + 1e-12) / level) if m.any() else float("nan")

    kinds = {}
    for e in plan["sfx"]:
        kinds[e["kind"]] = kinds.get(e["kind"], 0) + 1
    msg = "sound: " + (f"music {info['bpm']:.0f} BPM, drop {plan['dropSeconds']:.2f}s, " if info else "no music, ")
    if vo_path != "-" and plan["music"]:
        msg += f"music {rel(music, speech):.1f} dB under speech / {rel(music, ~speech):.1f} dB in gaps, "
    msg += "sfx " + ", ".join(f"{k} x{v}" for k, v in kinds.items()) + f", normalised to {plan['targetLufs']} LUFS"
    print(msg)


if __name__ == "__main__":
    main(*sys.argv[1:5])
