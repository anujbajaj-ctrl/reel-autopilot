// "Studio" style for faceless reels, modelled on the vanturexmedia reel (see faceless/reference-analysis-studio.md):
// sectioned backgrounds (dark glow + dust / light grid + soft colour blobs / brand colour + rays), a fixed header
// with a progress meter, a sans + serif-italic title, a giant outline word behind the visual, UI cards with
// strike-throughs and stamps, word-by-word captions with a chip on the word being said, and a follow end card.
import React from "react";
import { AbsoluteFill, Audio, interpolate, random, staticFile, useCurrentFrame } from "remotion";
import { loadFont as loadSerif } from "@remotion/google-fonts/InstrumentSerif";
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";
import { enter, exit } from "../anim";
import { CardView, clock } from "../Cards";
import { Img } from "remotion";
import { Icon } from "../icons";
import { fontFamily as sans, THEMES } from "../theme";
import type { Card, Scene, Timeline, Word } from "../types";

const { fontFamily: serif } = loadSerif("italic", { weights: ["400"], subsets: ["latin"] });
const { fontFamily: mono } = loadMono("normal", { weights: ["500", "700"], subsets: ["latin"] });

const BRAND = "#F5A623";
const BRAND_DEEP = "#D9780A";
const INK = "#161514";
const SIDE = 90;
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

type Bg = NonNullable<Scene["bg"]>;
const isDark = (bg: Bg) => bg !== "light";
const textOn = (bg: Bg) => (bg === "light" ? INK : "#FFFFFF");

// ------------------------------------------------------------------ backgrounds
// Default palette = brand orange + cool blue + sage. A reel can pass its own (e.g. strawberry pinks for a pink product).
const DEFAULT_PALETTE = ["#F5A623", "#8FB3D9", "#B7D3B0"];
const hexA = (hex: string, a: number) => {
  const n = parseInt(hex.replace("#", ""), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

/** Animated film grain: one tiled noise PNG, jumped to a new offset every 2 frames. */
const Grain: React.FC<{ frame: number; strength: number }> = ({ frame, strength }) => {
  const k = Math.floor(frame / 2);
  return (
    <AbsoluteFill
      style={{
        backgroundImage: `url(${staticFile("faceless/grain.png")})`,
        backgroundSize: "256px 256px",
        backgroundPosition: `${Math.round(random(`gx${k}`) * 256)}px ${Math.round(random(`gy${k}`) * 256)}px`,
        opacity: strength,
        mixBlendMode: "overlay",
      }}
    />
  );
};

/** Big soft colour blobs drifting slowly: the "mesh gradient" look. */
const Mesh: React.FC<{ frame: number; colors: string[]; alpha: number; blend?: React.CSSProperties["mixBlendMode"] }> = ({ frame, colors, alpha, blend }) => {
  const spots = [
    { x: 160, y: 380, r: 640, c: colors[0], s: 1 },
    { x: 940, y: 820, r: 700, c: colors[1] ?? colors[0], s: 2 },
    { x: 260, y: 1560, r: 760, c: colors[2] ?? colors[0], s: 3 },
    { x: 900, y: 1720, r: 620, c: colors[0], s: 4 },
  ];
  return (
    <AbsoluteFill
      style={{
        mixBlendMode: blend,
        background: spots
          .map((p) => {
            const dx = Math.sin(frame / 70 + p.s * 1.7) * 70;
            const dy = Math.cos(frame / 85 + p.s) * 60;
            return `radial-gradient(${p.r}px ${p.r}px at ${p.x + dx}px ${p.y + dy}px, ${hexA(p.c, alpha)}, transparent 68%)`;
          })
          .join(","),
      }}
    />
  );
};

const BgLayer: React.FC<{ bg: Bg; frame: number; opacity: number; palette?: string[] }> = ({ bg, frame, opacity, palette }) => {
  if (opacity <= 0) return null;
  const pal = palette && palette.length ? palette : DEFAULT_PALETTE;
  if (bg === "light") {
    return (
      <AbsoluteFill style={{ opacity, background: "linear-gradient(180deg, #F8F5F1 0%, #EEE8E1 100%)" }}>
        <Mesh frame={frame} colors={pal} alpha={0.42} />
        {/* soft white spotlight behind the centre card so it lifts off the page */}
        <AbsoluteFill style={{ background: "radial-gradient(620px 560px at 50% 50%, rgba(255,255,255,0.9), rgba(255,255,255,0) 72%)" }} />
        {/* refined dot grid, strongest in the middle, fading out to the edges */}
        <AbsoluteFill
          style={{
            backgroundImage: "radial-gradient(circle, rgba(40,30,20,0.16) 1.7px, transparent 2px)",
            backgroundSize: "38px 38px",
            backgroundPosition: `0px ${(frame * 0.25) % 38}px`,
            maskImage: "radial-gradient(700px 900px at 50% 50%, black 0%, transparent 85%)",
            WebkitMaskImage: "radial-gradient(700px 900px at 50% 50%, black 0%, transparent 85%)",
          }}
        />
        <AbsoluteFill style={{ background: "radial-gradient(1100px 1500px at 50% 48%, transparent 55%, rgba(70,45,30,0.13) 100%)" }} />
        <Grain frame={frame} strength={0.22} />
      </AbsoluteFill>
    );
  }
  if (bg === "brand") {
    return (
      <AbsoluteFill style={{ opacity, background: `radial-gradient(900px 1100px at 50% 45%, #FFC25A 0%, ${BRAND} 40%, ${BRAND_DEEP} 100%)` }}>
        <AbsoluteFill
          style={{
            background: `repeating-conic-gradient(from ${frame * 0.15}deg at 50% 45%, rgba(255,255,255,0.13) 0deg 0.8deg, transparent 0.8deg 11deg)`,
            maskImage: "radial-gradient(520px 520px at 50% 45%, black 0%, transparent 100%)",
            WebkitMaskImage: "radial-gradient(520px 520px at 50% 45%, black 0%, transparent 100%)",
          }}
        />
        <AbsoluteFill style={{ background: "radial-gradient(1100px 1500px at 50% 45%, transparent 55%, rgba(90,40,0,0.25) 100%)" }} />
        <Grain frame={frame} strength={0.25} />
      </AbsoluteFill>
    );
  }
  // dark: deep warm charcoal, coloured aurora, spotlight, perspective floor grid, bokeh, grain
  return (
    <AbsoluteFill style={{ opacity, background: "radial-gradient(1000px 1300px at 50% 40%, #2B2520 0%, #15130F 55%, #0A0908 100%)" }}>
      <Mesh frame={frame} colors={pal} alpha={0.3} blend="screen" />
      <AbsoluteFill style={{ background: "radial-gradient(560px 520px at 50% 50%, rgba(255,240,225,0.10), transparent 70%)" }} />
      {/* perspective floor grid under the content */}
      <div
        style={{
          position: "absolute",
          left: -540,
          right: -540,
          top: 1180,
          height: 1100,
          backgroundImage: `linear-gradient(${hexA(pal[0], 0.32)} 2px, transparent 2px), linear-gradient(90deg, ${hexA(pal[0], 0.32)} 2px, transparent 2px)`,
          backgroundSize: "90px 90px",
          backgroundPosition: `0px ${(frame * 1.2) % 90}px`,
          transform: "perspective(700px) rotateX(62deg)",
          transformOrigin: "50% 0%",
          maskImage: "linear-gradient(to bottom, transparent 0%, black 30%, black 60%, transparent 100%)",
          WebkitMaskImage: "linear-gradient(to bottom, transparent 0%, black 30%, black 60%, transparent 100%)",
          opacity: 0.55,
        }}
      />
      {/* bokeh: a few large soft lights drifting up */}
      {Array.from({ length: 14 }, (_, i) => {
        const x = random(`bx${i}`) * 1080;
        const y = (random(`by${i}`) * 2100 - frame * (0.3 + random(`bs${i}`) * 0.5) + 2100 * 4) % 2100 - 90;
        const sz = 24 + random(`bz${i}`) * 70;
        const c = pal[i % pal.length];
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: sz,
              height: sz,
              borderRadius: sz,
              background: `radial-gradient(circle, ${hexA(c, 0.55)} 0%, ${hexA(c, 0.15)} 60%, transparent 72%)`,
              filter: "blur(2px)",
              opacity: 0.35 + 0.35 * Math.abs(Math.sin(frame / 40 + i)),
            }}
          />
        );
      })}
      <AbsoluteFill style={{ background: "radial-gradient(1100px 1500px at 50% 45%, transparent 50%, rgba(0,0,0,0.55) 100%)" }} />
      <Grain frame={frame} strength={0.3} />
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ header
const Header: React.FC<{ tl: Timeline; bg: Bg; frame: number; opacity: number }> = ({ tl, bg, frame, opacity }) => {
  const dark = isDark(bg);
  const m = tl.meter;
  // keys = [[frame, value], ...] lets the meter hold, then drop at a chosen moment; otherwise it runs linearly
  const val = !m
    ? 0
    : m.keys && m.keys.length > 1
      ? interpolate(frame, m.keys.map((k) => k[0]), m.keys.map((k) => k[1]), { ...clamp, easing: (x) => 1 - Math.pow(1 - x, 3) })
      : interpolate(frame, [0, tl.durationInFrames - 30], [m.from, m.to], clamp);
  const pct = m ? (m.format === "clock" ? (val / Math.max(m.from, m.to)) * 100 : Math.round(val)) : 0;
  const shown = m ? (m.format === "clock" ? clock(val) : `${Math.round(val)}%`) : "";
  const pill: React.CSSProperties =
    bg === "light"
      ? { background: "#fff", boxShadow: "0 6px 18px rgba(0,0,0,0.08)" }
      : bg === "brand"
        ? { background: "rgba(255,255,255,0.22)" }
        : { background: "rgba(255,255,255,0.08)", border: "1.5px solid rgba(255,255,255,0.12)" };
  return (
    <div style={{ position: "absolute", top: 268, left: SIDE, right: SIDE, display: "flex", alignItems: "center", justifyContent: "space-between", opacity }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14, fontFamily: mono, fontWeight: 700, fontSize: 26, letterSpacing: 3, color: dark ? "rgba(255,255,255,0.82)" : "#3A3835" }}>
        <div style={{ width: 12, height: 12, borderRadius: 6, background: bg === "brand" ? "#fff" : BRAND }} />
        {(tl.handle ?? "@anuj_bajaj17").toUpperCase()}
      </div>
      {m ? (
        <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 20px", borderRadius: 999, fontFamily: mono, fontWeight: 700, fontSize: 22, letterSpacing: 2, color: dark ? "#fff" : INK, ...pill }}>
          <Icon name={m.icon ?? "doc"} size={26} color={dark ? "#fff" : INK} />
          {m.label.toUpperCase()}
          <div style={{ width: 110, height: 8, borderRadius: 4, background: dark ? "rgba(255,255,255,0.22)" : "rgba(0,0,0,0.1)", overflow: "hidden" }}>
            <div style={{ width: `${pct}%`, height: "100%", borderRadius: 4, background: bg === "brand" ? "#fff" : BRAND }} />
          </div>
          {shown}
        </div>
      ) : null}
    </div>
  );
};

// ------------------------------------------------------------------ section content
const Title: React.FC<{ text: string; bg: Bg; frame: number; start: number }> = ({ text, bg, frame, start }) => (
  <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "baseline", columnGap: 22, padding: `0 ${SIDE}px` }}>
    {(() => {
      // *one or more words* = serif italic; the marker can span several tokens
      let on = false;
      return text.split(/\s+/).map((tok) => {
        const opens = tok.startsWith("*");
        if (opens) on = true;
        const italic = on;
        if (tok.endsWith("*")) on = false;
        return { tok, italic };
      });
    })().map(({ tok, italic }, i) => {
      const p = enter(frame, start + i * 3, 8);
      return (
        <span
          key={i}
          style={{
            fontFamily: italic ? serif : sans,
            fontStyle: italic ? "italic" : "normal",
            fontWeight: italic ? 400 : 800,
            fontSize: italic ? 100 : 84,
            letterSpacing: italic ? -1 : -2.5,
            lineHeight: 1.05,
            color: textOn(bg),
            opacity: p,
            filter: p < 1 ? `blur(${(1 - p) * 10}px)` : undefined,
            transform: `translateY(${(1 - p) * 12}px)`,
          }}
        >
          {tok.replace(/^\*|\*$/g, "")}
        </span>
      );
    })}
  </div>
);

const Ghost: React.FC<{ text: string; bg: Bg; frame: number; s: Scene }> = ({ text, bg, frame, s }) => {
  const x = interpolate(frame, [s.startF, s.endF], [30, -30], clamp);
  return (
    <div
      style={{
        position: "absolute",
        top: 760,
        left: -400,
        right: -400,
        textAlign: "center",
        fontFamily: sans,
        fontWeight: 900,
        fontSize: 330,
        letterSpacing: 6,
        whiteSpace: "nowrap",
        color: "transparent",
        WebkitTextStroke: `2.5px ${bg === "light" ? "rgba(0,0,0,0.07)" : "rgba(255,255,255,0.09)"}`,
        transform: `translateX(${x}px)`,
      }}
    >
      {text.toUpperCase()}
    </div>
  );
};

const StepPill: React.FC<{ step: string; frame: number; start: number }> = ({ step, frame, start }) => {
  const p = enter(frame, start + 6, 8);
  return (
    <div style={{ alignSelf: "flex-start", marginLeft: SIDE, opacity: p, transform: `translateX(${(1 - p) * -20}px)` }}>
      <div style={{ display: "inline-flex", alignItems: "center", gap: 12, padding: "12px 24px", borderRadius: 999, background: INK, border: "1.5px solid rgba(255,255,255,0.12)", fontFamily: mono, fontWeight: 700, fontSize: 24, letterSpacing: 3, color: "#fff" }}>
        <div style={{ width: 11, height: 11, borderRadius: 6, background: BRAND }} />
        STEP {step}
      </div>
    </div>
  );
};

const StampView: React.FC<{ s: NonNullable<Scene["stamp"]>; frame: number }> = ({ s, frame }) => {
  if (frame < s.f) return null;
  const p = enter(frame, s.f, 6);
  const color = s.tone === "brand" ? BRAND_DEEP : s.tone === "green" ? "#1E9E57" : "#D93A2B";
  return (
    <div
      style={{
        position: "absolute",
        right: -10,
        bottom: -26,
        padding: "10px 22px",
        border: `4px solid ${color}`,
        borderRadius: 12,
        background: "rgba(255,255,255,0.92)",
        color,
        fontFamily: sans,
        fontWeight: 900,
        fontSize: 34,
        letterSpacing: 1,
        transform: `rotate(-7deg) scale(${1.6 - 0.6 * p})`,
        opacity: p,
        boxShadow: "0 8px 20px rgba(0,0,0,0.12)",
        whiteSpace: "nowrap",
      }}
    >
      {s.text}
    </div>
  );
};

const StrikeView: React.FC<{ f: number; frame: number }> = ({ f, frame }) => {
  if (frame < f) return null;
  const p = enter(frame, f, 8);
  return (
    <svg style={{ position: "absolute", inset: -30, width: "calc(100% + 60px)", height: "calc(100% + 60px)", pointerEvents: "none" }} viewBox="0 0 100 100" preserveAspectRatio="none">
      <line x1="2" y1="92" x2={2 + 96 * p} y2={92 - 84 * p} stroke="#E0442F" strokeWidth="2.2" strokeLinecap="round" vectorEffect="non-scaling-stroke" style={{ strokeWidth: 12 }} />
    </svg>
  );
};

const EndCard: React.FC<{ e: NonNullable<Scene["end"]>; tl: Timeline; frame: number; start: number }> = ({ e, tl, frame, start }) => {
  const [first, ...rest] = e.name.split(" ");
  const p1 = enter(frame, start + 2, 10);
  const p2 = enter(frame, start + 10, 10);
  const p3 = enter(frame, start + 16, 10);
  const followed = frame >= e.followF;
  const pop = followed ? 1 + 0.08 * Math.max(0, 1 - (frame - e.followF) / 6) : 1;
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 36 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 10, opacity: p1, filter: p1 < 1 ? `blur(${(1 - p1) * 12}px)` : undefined, color: "#fff" }}>
        <span style={{ fontFamily: sans, fontWeight: 800, fontSize: 126, letterSpacing: -4 }}>{first}</span>
        <span style={{ fontFamily: serif, fontStyle: "italic", fontSize: 140 }}>{rest.join(" ")}</span>
      </div>
      {e.tagline ? (
        <div style={{ fontFamily: mono, fontWeight: 700, fontSize: 30, letterSpacing: 12, color: BRAND, opacity: p2 }}>{e.tagline.toUpperCase()}</div>
      ) : null}
      <div style={{ opacity: p3, transform: `translateY(${(1 - p3) * 20}px) scale(${pop})` }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 18,
            padding: "26px 44px",
            borderRadius: 999,
            background: followed ? BRAND : "#fff",
            color: INK,
            fontFamily: sans,
            fontWeight: 800,
            fontSize: 44,
          }}
        >
          {followed ? "Following ✓" : "Follow"}
          <span style={{ fontFamily: mono, fontWeight: 700, fontSize: 32, opacity: 0.85 }}>{tl.handle ?? "@anuj_bajaj17"}</span>
        </div>
      </div>
      {/* sparkles */}
      {Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2 + 0.4;
        const tw = Math.max(0, Math.sin((frame - start) / 7 + i * 1.3));
        return (
          <div key={i} style={{ position: "absolute", left: 540 + Math.cos(a) * (330 + (i % 2) * 60), top: 1010 + Math.sin(a) * 200, opacity: tw * p3, transform: `scale(${0.6 + tw * 0.6})` }}>
            <Icon name="sparkle" size={34} color={i % 2 ? BRAND : "rgba(255,255,255,0.7)"} />
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

const Character: React.FC<{ c: NonNullable<Scene["character"]>; frame: number }> = ({ c, frame }) => {
  if (frame < c.f) return null;
  const p = enter(frame, c.f, 10);
  // small overshoot on entry, then a slow idle bob so the presenter feels alive
  const over = p < 1 ? Math.sin(p * Math.PI) * 30 : 0;
  const bob = Math.sin((frame - c.f) / 16) * 6;
  const right = c.side !== "left";
  return (
    <div
      style={{
        position: "absolute",
        top: 700,
        width: 700,
        [right ? "right" : "left"]: -70,
        opacity: Math.min(1, p * 1.5),
        transform: `translateX(${(right ? 1 : -1) * ((1 - p) * 420 - over)}px) translateY(${bob}px) scaleX(${right ? 1 : -1})`,
        WebkitMaskImage: "linear-gradient(to bottom, black 78%, transparent 100%)",
        maskImage: "linear-gradient(to bottom, black 78%, transparent 100%)",
        filter: "drop-shadow(0 24px 40px rgba(0,0,0,0.35))",
      }}
    >
      <Img src={staticFile(`faceless/character/${c.src}`)} style={{ width: "100%", display: "block" }} />
    </div>
  );
};

const Section: React.FC<{ s: Scene; tl: Timeline; frame: number }> = ({ s, tl, frame }) => {
  const bg = s.bg ?? "dark";
  const pin = enter(frame, s.startF, 9);
  const pout = exit(frame, s.endF, 7);
  const v = pin * pout;
  const blur = (1 - pin) * 14 + (1 - pout) * 12;
  if (s.end) return <EndCard e={s.end} tl={tl} frame={frame} start={s.startF} />;
  return (
    <AbsoluteFill style={{ opacity: v, filter: blur > 0.1 ? `blur(${blur}px)` : undefined }}>
      {s.hero ? (
        <AbsoluteFill>
          <Img
            src={staticFile(s.hero.src)}
            style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${interpolate(frame, [s.startF, s.endF], [1.02, 1.1], clamp)})` }}
          />
          {/* darken top and bottom so the header, title and captions stay readable over the photo */}
          <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.62) 0%, rgba(0,0,0,0.05) 34%, rgba(0,0,0,0.05) 62%, rgba(0,0,0,0.7) 100%)" }} />
        </AbsoluteFill>
      ) : null}
      {s.ghost ? <Ghost text={s.ghost} bg={bg} frame={frame} s={s} /> : null}
      {s.character ? <Character c={s.character} frame={frame} /> : null}
      <div style={{ position: "absolute", top: 368, left: 0, right: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 46 }}>
        {s.title ? <Title text={s.title} bg={bg} frame={frame} start={s.startF} /> : null}
        {s.step ? <StepPill step={s.step} frame={frame} start={s.startF} /> : null}
      </div>
      {s.card && frame >= s.card.f ? (
        <div
          style={{
            position: "absolute",
            top: s.step ? 640 : 590,
            bottom: s.character ? 1000 : 560,
            left: 0,
            right: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: s.character ? (s.character.side === "left" ? "flex-end" : "flex-start") : "center",
            padding: s.character ? "0 50px" : undefined,
          }}
        >
          <div
            style={{
              position: "relative",
              transition: "none",
              transform: s.character ? "scale(0.74)" : undefined,
              transformOrigin: s.character ? (s.character.side === "left" ? "right center" : "left center") : undefined,
              filter: s.strike && frame >= s.strike.f + 8 ? "grayscale(0.85) opacity(0.75)" : undefined,
            }}
          >
            <CardView card={s.card as Card} t={THEMES.paper} />
          </div>
          {s.strike ? (
            <div style={{ position: "absolute", left: 160, right: 160, top: "38%", bottom: "38%" }}>
              <StrikeView f={s.strike.f} frame={frame} />
            </div>
          ) : null}
          {s.stamp ? (
            <div style={{ position: "absolute", left: "50%", top: "50%", width: 0, height: 0 }}>
              <div style={{ position: "absolute", left: 60, top: 120 }}>
                <StampView s={s.stamp} frame={frame} />
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ captions (global, run across sections)
const Captions: React.FC<{ words: Word[]; bg: Bg; frame: number; endF: number }> = ({ words, bg, frame, endF }) => {
  let cur = -1;
  for (let i = 0; i < words.length; i++) if (words[i].f <= frame) cur = i;
  if (cur < 0 || frame >= endF) return null;
  const chunk = words[cur].chunk;
  const inChunk = words.map((w, i) => ({ w, i })).filter((x) => x.w.chunk === chunk);
  const first = inChunk[0];
  const pIn = enter(frame, first.w.f, 5);
  const dark = isDark(bg);
  return (
    <div
      style={{
        position: "absolute",
        top: 1372,
        left: SIDE - 20,
        right: SIDE - 20,
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        alignItems: "center",
        columnGap: 4,
        rowGap: 8,
        opacity: pIn,
        transform: `translateY(${(1 - pIn) * 10}px)`,
      }}
    >
      {inChunk.map(({ w, i }) => {
        const isCur = i === cur;
        const emph = w.style !== "plain";
        const chipBg = emph ? (bg === "brand" ? "#fff" : BRAND) : dark && bg !== "brand" ? "#fff" : INK;
        const chipFg = emph ? INK : dark && bg !== "brand" ? INK : "#fff";
        const pop = isCur ? 1 + 0.06 * Math.max(0, 1 - (frame - w.f) / 4) : 1;
        return (
          <span
            key={i}
            style={{
              fontFamily: sans,
              fontWeight: 700,
              fontSize: 64,
              letterSpacing: -1,
              lineHeight: 1.15,
              padding: "2px 14px 6px",
              borderRadius: 14,
              background: isCur ? chipBg : "transparent",
              color: isCur ? chipFg : textOn(bg),
              opacity: i > cur ? 0.3 : 1,
              transform: `scale(${pop})`,
              whiteSpace: "nowrap",
            }}
          >
            {w.text.replace(/[,.:;!?]+$/, "")}
          </span>
        );
      })}
    </div>
  );
};

// ------------------------------------------------------------------ composition
export const StudioReel: React.FC<{ tl: Timeline }> = ({ tl }) => {
  const frame = useCurrentFrame();
  const scenes = tl.scenes;
  let idx = 0;
  for (let i = 0; i < scenes.length; i++) if (frame >= scenes[i].startF) idx = i;
  const s = scenes[idx];
  const prev = idx > 0 ? scenes[idx - 1] : s;
  const bg = s.bg ?? "dark";
  const fade = idx > 0 ? enter(frame, s.startF, 9) : 1;
  const words = scenes.flatMap((x) => x.words.filter((w) => w.chunk !== undefined));
  const lastEnd = scenes[scenes.length - 1];
  const headerOpacity = lastEnd.end ? exit(frame, lastEnd.startF + 6, 8) : 1;
  return (
    <AbsoluteFill style={{ backgroundColor: "#121110" }}>
      <BgLayer bg={prev.bg ?? "dark"} frame={frame} opacity={1} palette={tl.palette} />
      {idx > 0 ? <BgLayer bg={bg} frame={frame} opacity={fade} palette={tl.palette} /> : null}
      {scenes.map((x) => (frame >= x.startF && frame < x.endF ? <Section key={x.id} s={x} tl={tl} frame={frame} /> : null))}
      <Header tl={tl} bg={fade > 0.5 ? bg : (prev.bg ?? "dark")} frame={frame} opacity={headerOpacity} />
      <Captions words={words} bg={fade > 0.5 ? bg : (prev.bg ?? "dark")} frame={frame} endF={lastEnd.end ? lastEnd.startF : tl.durationInFrames} />
      {tl.audio ? <Audio src={staticFile(tl.audio)} /> : null}
    </AbsoluteFill>
  );
};
