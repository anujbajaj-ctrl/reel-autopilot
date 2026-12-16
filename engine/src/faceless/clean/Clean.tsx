// "Clean" style (default since 16 Dec 2026): a pale page with a plus grid, the spoken phrase as a headline that fills in
// word by word (bold sans + serif italic key words), a numbered ticket per step, one big UI object that slides up, and a
// line that sweeps across between sections.
import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import type { CleanCard, Scene, Timeline, Word } from "../types";
import { Presenter, PRESENTER_TOP } from "./Presenter";
import { Backdrop, CORAL, ease, hexA, MUTED, Pal, palette, pop, PulseLine, sans, serif } from "./ui";
import { EndSign, StampView, Visual, Wordmark } from "./Visuals";

/** The current phrase: all its words are there in pale, each one fills with colour as it is spoken. */
const Headline: React.FC<{ words: Word[]; frame: number; top: number }> = ({ words, frame, top }) => {
  const pal = React.useContext(Pal);
  let cur = -1;
  for (let i = 0; i < words.length; i++) if (words[i].f - 3 <= frame) cur = i;
  if (cur < 0) return null;
  const phrase = words.filter((w) => w.chunk === words[cur].chunk);
  const len = phrase.reduce((n, w) => n + w.text.length + 1, 0);
  const size = len <= 15 ? 98 : len <= 20 ? 86 : 74;
  const inn = ease(frame, phrase[0].f - 3, 6);
  // two lines: break where both halves are closest in length, so no word sits alone on the second line
  let breakAt = -1;
  if (len * size * 0.52 > 940) {
    let best = Infinity, run = 0;
    phrase.slice(0, -1).forEach((w, i) => {
      run += w.text.length + 1;
      const diff = Math.abs(len - 2 * run);
      if (diff < best && !phrase[i + 1].glue) (best = diff), (breakAt = i);
    });
  }
  return (
    <div
      style={{
        position: "absolute", top, left: 60, right: 60, height: 200, display: "flex", flexWrap: "wrap", justifyContent: "center",
        alignContent: "center", alignItems: "baseline", columnGap: size * 0.27, opacity: inn, transform: `translateY(${(1 - inn) * 14}px)`,
      }}
    >
      {phrase.map((w, i) => {
        const key = w.style === "accent" || w.style === "pop";
        return (
          <React.Fragment key={i}>
          <span
            style={{
              fontFamily: key ? serif : sans, fontStyle: key ? "italic" : "normal", fontWeight: key ? 500 : 800, fontSize: key ? size * 1.1 : size,
              letterSpacing: key ? -0.5 : -size * 0.038, lineHeight: 1.14, whiteSpace: "nowrap",
              color: w.style === "pop" ? CORAL : key ? pal.main : pal.deep, opacity: 0.2 + 0.8 * ease(frame, w.f, 6),
            }}
          >
            {w.text}
          </span>
          {i === breakAt ? <span style={{ flexBasis: "100%" }} /> : null}
          </React.Fragment>
        );
      })}
    </div>
  );
};

const ORDINAL = ["", "PEHLA", "DOOSRA", "TEESRA", "CHAUTHA", "PAANCHVA"];
type Step = NonNullable<Scene["ticket"]>;
/** Torn-ticket badge: number on colour, perforation, name on white. */
const Ticket: React.FC<{ step: Step; frame: number; f: number; outF: number }> = ({ step, frame, f, outF }) => {
  const pal = React.useContext(Pal);
  const k = pop(frame, f + 2);
  const notch = (side: "0%" | "100%"): React.CSSProperties => {
    const g = `radial-gradient(circle 13px at ${side} 50%, transparent 97%, black 100%)`;
    return { maskImage: g, WebkitMaskImage: g };
  };
  const half: React.CSSProperties = { height: 104, boxSizing: "border-box", display: "flex", flexDirection: "column", justifyContent: "center", fontFamily: sans };
  return (
    <div
      style={{
        position: "absolute", top: 268, left: 0, right: 0, display: "flex", justifyContent: "center", opacity: Math.min(1, k * 2) * (1 - ease(frame, outF, 6)),
        transform: `translateY(${(1 - k) * -40}px) rotate(${(1 - k) * -5}deg)`, filter: `drop-shadow(0 12px 18px ${hexA(pal.deep, 0.14)})`,
      }}
    >
      <div style={{ ...half, ...notch("0%"), width: 122, alignItems: "center", borderRadius: "18px 0 0 18px", background: pal.main, color: "#fff", fontWeight: 800, fontSize: 48 }}>
        {String(step.n).padStart(2, "0")}
      </div>
      <div style={{ ...half, ...notch("100%"), padding: "0 44px 0 28px", borderRadius: "0 18px 18px 0", background: "#fff", borderLeft: `5px dotted ${pal.main}` }}>
        <div style={{ fontWeight: 700, fontSize: 20, letterSpacing: 4, color: MUTED }}>{ORDINAL[step.n] ?? `STEP ${step.n}`}</div>
        <div style={{ fontWeight: 800, fontSize: 37, letterSpacing: -1, color: pal.deep }}>{step.name}</div>
      </div>
    </div>
  );
};

/** The presenter joins the hook sign and every copy card; those visuals are short enough to sit above him. */
const hasPresenter = (s: Scene, i: number) => {
  const c = s.card as CleanCard | undefined;
  return c?.type === "copy" || (i === 0 && c?.type === "board");
};
const fit = (c?: CleanCard) => (c?.type === "copy" ? (c.text.length > 60 ? 0.62 : 0.7) : 0.84);

const OUT = 9; // a visual keeps leaving for this many frames after its scene ends, while the next one slides in
const Stage: React.FC<{ s: Scene; frame: number; tl: Timeline; last: boolean; presenter: boolean }> = ({ s, frame, tl, last, presenter }) => {
  const inn = s.startF ? pop(frame, s.startF, 16) : 1;
  const out = last ? 0 : ease(frame, s.endF - 1, OUT);
  const card = s.card as CleanCard | undefined;
  const top = presenter ? (s.ticket ? 590 : 440) : 600;
  return (
    <div
      style={{
        position: "absolute", top, left: 0, right: 0, height: presenter ? PRESENTER_TOP - 30 - top : 980, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
        gap: 46, opacity: 1 - out, transform: `translateY(${(1 - inn) * 620 - out * 70 + Math.sin(frame / 24) * 4}px) scale(${(1 - out * 0.05) * (presenter ? fit(card) : 1)})`,
      }}
    >
      {card ? <Visual card={card} frame={frame} /> : null}
      {s.end ? <EndSign handle={tl.handle ?? ""} note={s.end.note ?? "Agle prompt mein kaam aayega"} f={s.startF} followF={s.end.followF} frame={frame} /> : null}
      {/* under a board the ribbon has its own slot; on other visuals it lands across the lower part */}
      {s.stamp ? (
        <div style={card?.type === "board" ? { minHeight: 140 } : { position: "absolute", bottom: 60 }}>
          <StampView s={s.stamp} frame={frame} />
        </div>
      ) : null}
    </div>
  );
};

export const CleanReel: React.FC<{ tl: Timeline }> = ({ tl }) => {
  const frame = useCurrentFrame();
  const pal = palette(tl.accent);
  const scenes = tl.scenes;
  const last = scenes[scenes.length - 1];
  const markF = last.end ? Math.max(...last.words.map((w) => w.f)) + 24 : Infinity;
  // neighbouring scenes of the same step share one ticket
  const tickets: { step: Step; f: number; outF: number }[] = [];
  for (const s of scenes) {
    if (!s.ticket) continue;
    const prev = tickets[tickets.length - 1];
    if (prev && prev.step.n === s.ticket.n && prev.outF === s.startF) prev.outF = s.endF;
    else tickets.push({ step: s.ticket, f: s.startF, outF: s.endF });
  }
  return (
    <Pal.Provider value={pal}>
      <AbsoluteFill>
        <Backdrop frame={frame} />
        <div style={{ position: "absolute", top: 150, left: 62, fontFamily: sans, fontWeight: 800, fontSize: 32, letterSpacing: -0.6, color: hexA(pal.deep, 0.3) }}>{tl.handle}</div>
        {scenes.map((s, i) => (i ? <PulseLine key={s.id} frame={frame} f={s.startF} /> : null))}
        {scenes.map((s, i) => (frame >= s.startF && frame < s.endF + OUT ? <Stage key={s.id} s={s} frame={frame} tl={tl} last={i === scenes.length - 1} presenter={hasPresenter(s, i)} /> : null))}
        {scenes.map((s, i) => (hasPresenter(s, i) ? <Presenter key={s.id} frame={frame} f={s.startF + (i ? 4 : 2)} outF={s.endF} flip={i > 0} /> : null))}
        {tickets.map((t) => (frame >= t.f && frame < t.outF + 8 ? <Ticket key={t.f} {...t} frame={frame} /> : null))}
        {scenes.map((s, i) => (frame >= s.startF && frame < s.endF ? <Headline key={s.id} words={s.words} frame={frame} top={s.ticket ? 392 : hasPresenter(s, i) ? 232 : 350} /> : null))}
        {last.end && frame >= markF ? <Wordmark name={last.end.name} tagline={last.end.tagline} f={markF} frame={frame} /> : null}
        {last.end ? <Presenter frame={frame} f={markF + 3} outF={tl.durationInFrames + 30} /> : null}
        {tl.audio ? <Audio src={staticFile(tl.audio)} /> : null}
      </AbsoluteFill>
    </Pal.Provider>
  );
};
