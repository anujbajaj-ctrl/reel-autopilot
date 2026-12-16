// Anuj's cartoon presenter with the open hand. It is on the hook, on every "copy" scene and on the end card, so it is in
// every reel without the script having to ask for it. The hand is a separate layer that turns at the wrist.
import React from "react";
import { Img, staticFile } from "remotion";
import { ease, hexA, Pal, pop } from "./ui";

const SRC = staticFile("faceless/character/anuj-presenter.png"); // 1254 x 1254, hand on the left, arm cut off at the right edge
const SIZE = 860;
export const PRESENTER_TOP = 955;
const pct = (points: number[][]) => points.map(([x, y]) => `${(x / 12.54).toFixed(2)}% ${(y / 12.54).toFixed(2)}%`).join(", ");
// hand + a piece of the cuff (drawn behind the body, so a turn never opens a gap), and the body without the hand
const HAND = `polygon(${pct([[0, 690], [290, 690], [281, 800], [275, 900], [272, 935], [266, 1000], [225, 1085], [185, 1000], [0, 900]])})`;
const BODY = `polygon(${pct([[0, 0], [1254, 0], [1254, 1254], [0, 1254], [0, 1010], [188, 985], [215, 1020], [270, 985], [273, 932], [279, 890], [284, 800], [292, 690], [0, 690]])})`;
const FADE = "linear-gradient(to bottom, black 76%, transparent 99%)";

export const Presenter: React.FC<{ frame: number; f: number; outF: number; flip?: boolean }> = ({ frame, f, outF, flip }) => {
  const pal = React.useContext(Pal);
  if (frame < f || frame > outF + 9) return null;
  const t = frame - f;
  const k = pop(frame, f, 14);
  const out = ease(frame, outF - 1, 9);
  // two clear beats of the hand on arrival, then a slow talking movement
  const turn = Math.sin(t / 3.4) * 11 * Math.exp(-t / 16) + Math.sin(t / 11) * 4.5;
  const layer: React.CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%" };
  return (
    <div style={{ position: "absolute", top: PRESENTER_TOP, [flip ? "left" : "right"]: -6, width: SIZE, height: SIZE, opacity: Math.min(1, k * 2) * (1 - out), transform: `translateY(${(1 - k) * 420 + out * 160}px)` }}>
      <div style={{ position: "absolute", left: "16%", top: "6%", width: "72%", height: "72%", borderRadius: "50%", background: `radial-gradient(circle, ${hexA(pal.main, 0.2)}, ${hexA(pal.main, 0.07)} 68%, transparent 70%)`, transform: `scale(${0.6 + 0.4 * k})` }} />
      <div style={{ ...layer, transform: `${flip ? "scaleX(-1) " : ""}rotate(${Math.sin(t / 19) * 0.7}deg)`, transformOrigin: "60% 100%", maskImage: FADE, WebkitMaskImage: FADE }}>
        <Img src={SRC} style={{ ...layer, clipPath: HAND, transform: `rotate(${turn}deg)`, transformOrigin: pct([[238, 1000]]) }} />
        <Img src={SRC} style={{ ...layer, clipPath: BODY }} />
      </div>
    </div>
  );
};
