// Building blocks of the "clean" style: colours, line icons, motion helpers and the moving background.
import React from "react";
import { AbsoluteFill, interpolate, spring } from "remotion";
import { loadFont as loadSerif } from "@remotion/google-fonts/PlayfairDisplay";
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";
import { fontFamily as sans } from "../theme";
import type { Tone } from "../types";

const { fontFamily: serif } = loadSerif("italic", { weights: ["500"], subsets: ["latin"] });
const { fontFamily: mono } = loadMono("normal", { weights: ["800"], subsets: ["latin"] });
export { mono, sans, serif };

export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

// "accent" in config.json picks one of these. Blue is the reference look, orange is the older brand colour.
const PALETTES = {
  blue: { main: "#1F2DE3", deep: "#0E1860", deep2: "#16237F", tint: "#E6E9FF", bg: "#EDF0FA" },
  orange: { main: "#E8750A", deep: "#2A1B0C", deep2: "#4A2E12", tint: "#FFEBD3", bg: "#FAF5EE" },
};
export type Palette = (typeof PALETTES)["blue"];
export const palette = (name?: string): Palette => PALETTES[name as keyof typeof PALETTES] ?? PALETTES.blue;
export const Pal = React.createContext<Palette>(PALETTES.blue);
export const CORAL = "#F4564A";
export const GREEN = "#16935A";
export const MUTED = "#8086AD";
export const toneColor = (p: Palette, t?: Tone) => (t === "red" ? CORAL : t === "green" ? GREEN : p.main);

export const hexA = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};
export const shadow = (p: Palette, s = 1) =>
  `0 ${30 * s}px ${60 * s}px ${hexA(p.deep, 0.16)}, 0 ${6 * s}px ${14 * s}px ${hexA(p.deep, 0.08)}`;

/** Springy 0 -> 1 with a small overshoot: everything that lands uses this. */
export const pop = (frame: number, f: number, damping = 13) =>
  frame < f ? 0 : spring({ frame: frame - f, fps: 30, config: { damping, stiffness: 170, mass: 0.7 } });
/** 0 -> 1 without overshoot. */
export const ease = (frame: number, f: number, dur = 8) =>
  interpolate(frame, [f, f + dur], [0, 1], { ...clamp, easing: (x) => 1 - Math.pow(1 - x, 3) });

// ---------------------------------------------------------------- icons (line icons on a 24 px grid)
const I: Record<string, React.ReactNode> = {
  check: <path d="m5 12.5 4.6 4.6L19 7.5" />,
  x: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />,
  chat: <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4A2.5 2.5 0 0 1 4 13.5zM8.5 10h.01M12 10h.01M15.5 10h.01" />,
  spark: <path d="M12 3.5c.7 5 3 7.6 8.5 8.5-5.5.9-7.8 3.5-8.5 8.5-.7-5-3-7.6-8.5-8.5 5.5-.9 7.8-3.5 8.5-8.5z" />,
  copy: <path d="M9 10.5A1.5 1.5 0 0 1 10.5 9h8a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5h-8A1.5 1.5 0 0 1 9 18.5zM15 9V5.5A1.5 1.5 0 0 0 13.5 4h-8A1.5 1.5 0 0 0 4 5.5v8A1.5 1.5 0 0 0 5.5 15H9" />,
  save: <path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4.2L6 20V5a1 1 0 0 1 1-1z" />,
  send: <path d="M20 4 10.5 13.5M20 4l-6 16-3.5-6.5L4 10z" />,
  pencil: <path d="m4 20 1-4.5L16 4.5a1.8 1.8 0 0 1 2.5 0l1 1a1.8 1.8 0 0 1 0 2.5L8.5 19zM14 6.5l3.5 3.5" />,
  user: <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20c.8-3.7 3.8-5.5 7.5-5.5s6.7 1.8 7.5 5.5" />,
  target: <path d="M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01" />,
  file: <path d="M7 3.5h7L18.5 8v11a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 19V5A1.5 1.5 0 0 1 7 3.5zM13.5 3.5v5h5M9 13h6M9 16.5h4" />,
  search: <path d="M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5 20 20" />,
  idea: <path d="M9 17.5h6M10 20.5h4M8.5 14.5a6 6 0 1 1 7 0c-.6.5-.8 1.5-.8 3H9.3c0-1.5-.2-2.5-.8-3z" />,
  list: <path d="M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01" />,
  clock: <path d="M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 7.5V12l3 2" />,
  question: <path d="M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM9.7 9.7a2.4 2.4 0 1 1 3.5 2.1c-.8.4-1.2.9-1.2 1.7M12 16.5h.01" />,
  calendar: <path d="M4 7a1.5 1.5 0 0 1 1.5-1.5h13A1.5 1.5 0 0 1 20 7v11.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5zM4 10h16M8 3.5v4M16 3.5v4" />,
  bolt: <path d="M13 3 5 13.5h6L10.5 21 19 10.5h-6z" />,
  repeat: <path d="M5 11V9.5A3.5 3.5 0 0 1 8.5 6H19M16 3l3 3-3 3M19 13v1.5a3.5 3.5 0 0 1-3.5 3.5H5M8 21l-3-3 3-3" />,
};
export const Ico: React.FC<{ name?: string; size: number; color: string; w?: number }> = ({ name, size, color, w = 2.2 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
    {I[name ?? "spark"] ?? I.spark}
  </svg>
);

/** Small four-point star used around a stamp. */
export const Star: React.FC<{ size: number; color: string }> = ({ size, color }) => (
  <svg width={size} height={size} viewBox="0 0 24 24">
    <path fill={color} d="M12 0c1 7.5 4 11 12 12-8 1-11 4.5-12 12-1-7.5-4-11-12-12C8 11 11 7.5 12 0z" />
  </svg>
);

/** Pale page with a drifting grid of plus signs and a soft white glow behind the visual. */
export const Backdrop: React.FC<{ frame: number }> = ({ frame }) => {
  const p = React.useContext(Pal);
  const g = 90;
  const r = 720 + Math.sin(frame / 40) * 40;
  return (
    <AbsoluteFill style={{ backgroundColor: p.bg }}>
      <svg width="1080" height="1920" style={{ position: "absolute" }}>
        <defs>
          <pattern id="plus" width={g} height={g} patternUnits="userSpaceOnUse" patternTransform={`translate(${(frame * 0.18) % g} ${-((frame * 0.28) % g)})`}>
            <path d={`M${g / 2 - 9} ${g / 2}h18M${g / 2} ${g / 2 - 9}v18`} stroke={hexA(p.main, 0.15)} strokeWidth="2.4" strokeLinecap="round" />
          </pattern>
        </defs>
        <rect width="1080" height="1920" fill="url(#plus)" />
      </svg>
      <AbsoluteFill style={{ background: `radial-gradient(${r}px ${r}px at 50% 54%, rgba(255,255,255,0.85), rgba(255,255,255,0) 78%)` }} />
    </AbsoluteFill>
  );
};

/** The line that draws itself across the screen between two sections, with a spark-shaped pulse in the middle. */
export const PulseLine: React.FC<{ frame: number; f: number }> = ({ frame, f }) => {
  const p = React.useContext(Pal);
  if (frame < f - 7 || frame > f + 14) return null;
  const draw = interpolate(frame, [f - 7, f + 5], [0, 1], clamp);
  const out = interpolate(frame, [f + 5, f + 14], [1, 0], clamp);
  return (
    <svg width="1080" height="1920" style={{ position: "absolute", opacity: out, filter: `drop-shadow(0 0 12px ${hexA(p.main, 0.45)})` }}>
      <path
        d="M0 960H400C470 960 492 930 500 800C508 930 518 960 540 960C562 960 572 990 580 1120C588 990 610 960 680 960H1080"
        fill="none"
        stroke={p.main}
        strokeWidth="8"
        strokeLinejoin="round"
        pathLength={1}
        strokeDasharray="1 1"
        strokeDashoffset={1 - draw}
      />
    </svg>
  );
};
