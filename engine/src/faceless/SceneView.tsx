import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { enter, exit, revealStyle } from "./anim";
import { CardView } from "./Cards";
import { Icon } from "./icons";
import { fontFamily, SAFE, wordCss, type Theme } from "./theme";
import type { Card, Scene, Word } from "./types";

const BIG = 108; // px, emphasis words at 1080 wide
const SMALL = 60; // px, connecting words
const MAX_W = 1080 - SAFE.side * 2;

// Rough rendered width: Inter Black capitals ~0.72 em, ExtraBold lower case ~0.56 em, plus the word margins.
const estWidth = (w: Word, scale: number) =>
  w.text.length * (w.style === "plain" ? SMALL : BIG) * scale * (w.style === "plain" ? 0.56 : 0.72) + 22 * scale;

/** Shrink factor for a group of glued words ("WHITE BACKGROUND,") so the whole group fits one line. */
const groupFit = (g: Word[], scale: number, avail: number) => {
  const est = g.reduce((a, w) => a + estWidth(w, scale), 0);
  return est > avail ? avail / est : 1;
};

/** Words are split into lines at every `br`; a line itself still wraps if it is too wide. */
const toLines = (words: Word[]) => {
  const lines: Word[][] = [];
  for (const w of words) {
    if (w.br || lines.length === 0) lines.push([]);
    lines[lines.length - 1].push(w);
  }
  return lines;
};

/** Glued words (one multi-word bracket) are wrapped together so balanced wrapping never splits them. */
const toGroups = (line: Word[]) => {
  const groups: Word[][] = [];
  for (const w of line) {
    if (w.glue && groups.length) groups[groups.length - 1].push(w);
    else groups.push([w]);
  }
  return groups;
};

const WordView: React.FC<{ w: Word; t: Theme; frame: number; scale: number; fit: number }> = ({ w, t, frame, scale, fit }) => {
  const p = enter(frame, w.f, 7);
  const big = w.style !== "plain";
  const size = Math.floor((big ? BIG : SMALL) * scale * fit);
  // Words that have not started are not rendered at all, so the line re-centres as it grows (the reference look).
  if (frame < w.f) return null;
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "baseline",
        gap: size * 0.12,
        margin: `0 ${11 * scale}px`,
        verticalAlign: "baseline",
        ...revealStyle(p, big),
        transformOrigin: "50% 60%",
      }}
    >
      {w.icon ? <Icon name={w.icon} size={size * 0.62} color={t.brand} /> : null}
      <span
        style={{
          fontSize: size,
          fontWeight: big ? 900 : 800,
          letterSpacing: big ? -1.5 : -0.5,
          lineHeight: 1.04,
          whiteSpace: "nowrap",
          ...wordCss(t, w.style),
        }}
      >
        {w.text}
      </span>
    </span>
  );
};

export const SceneView: React.FC<{ scene: Scene; t: Theme }> = ({ scene, t }) => {
  const frame = useCurrentFrame();
  const scale = scene.size ?? 1;
  const out = exit(frame, scene.endF, 6);
  // slow push-in across the scene keeps a static layout alive
  const push = interpolate(frame, [scene.startF, scene.endF], [1, 1.035], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const boxP = enter(frame, scene.startF, 9);
  // room for one line: the text column, minus the hook box padding, minus the push-in growth
  const avail = (scene.boxed ? MAX_W + 40 - 112 : MAX_W) * 0.95;

  const text = (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 * scale }}>
      {toLines(scene.words).map((line, i) => (
        // Block + text-wrap: balance so a long line splits evenly instead of leaving one orphan word on its own row.
        <div key={i} style={{ maxWidth: MAX_W, textAlign: "center", textWrap: "balance", lineHeight: 1.12 } as React.CSSProperties}>
          {toGroups(line).map((g, j) => {
            const fit = groupFit(g, scale, avail);
            return (
              <span key={j} style={{ whiteSpace: "nowrap", display: "inline-block" }}>
                {g.map((w, k) => (
                  <WordView key={k} w={w} t={t} frame={frame} scale={scale} fit={fit} />
                ))}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: SAFE.top,
        height: SAFE.bottom - SAFE.top,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 56,
        fontFamily,
        opacity: out,
        filter: out < 1 ? `blur(${(1 - out) * 10}px)` : undefined,
        transform: `scale(${push * (0.97 + 0.03 * out)})`,
      }}
    >
      {scene.boxed ? (
        <div
          style={{
            background: t.card,
            borderRadius: 40,
            border: `2px solid ${t.cardBorder}`,
            boxShadow: t.cardShadow,
            padding: "40px 56px",
            maxWidth: MAX_W + 40,
            opacity: boxP,
            transform: `scale(${0.85 + 0.15 * boxP})`,
          }}
        >
          {text}
        </div>
      ) : (
        text
      )}
      {scene.card && frame >= scene.card.f ? <CardView card={scene.card as Card} t={t} /> : null}
    </div>
  );
};
