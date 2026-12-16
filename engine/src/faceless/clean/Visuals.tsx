// The centre visual of a scene. Every frame number (`f`, `copyF`, `winF`...) was resolved from a word number by make.mjs.
import React from "react";
import { Img, interpolate, staticFile } from "remotion";
import type { CleanCard, Pill, Stamp } from "../types";
import { clamp, CORAL, ease, GREEN, hexA, Ico, mono, MUTED, Pal, pop, sans, serif, shadow, Star, toneColor } from "./ui";

type Of<T extends CleanCard["type"]> = Extract<CleanCard, { type: T }>;
/** Standard landing: fade, rise and settle. */
const land = (p: number, from = 40): React.CSSProperties => ({
  opacity: Math.min(1, p * 1.6),
  transform: `translateY(${(1 - p) * from}px) scale(${0.86 + 0.14 * p})`,
});
const row: React.CSSProperties = { display: "flex", alignItems: "center" };
const center: React.CSSProperties = { ...row, justifyContent: "center" };

const Tile: React.FC<{ icon?: string; color: string; size?: number }> = ({ icon, color, size = 84 }) => (
  <div style={{ ...center, width: size, height: size, borderRadius: size * 0.27, background: color, flexShrink: 0 }}>
    <Ico name={icon} size={size * 0.56} color="#fff" />
  </div>
);

const PillView: React.FC<{ p: Pill; frame: number; style?: React.CSSProperties }> = ({ p, frame, style }) => {
  const pal = React.useContext(Pal);
  if (frame < p.f) return null;
  const k = pop(frame, p.f, 11);
  const solid = p.tone === "red";
  const c = toneColor(pal, p.tone);
  return (
    <div
      style={{
        ...row, position: "absolute", gap: 12, padding: "14px 24px", borderRadius: 999,
        background: solid ? c : "#fff", color: solid ? "#fff" : c, boxShadow: shadow(pal, 0.5),
        fontFamily: sans, fontWeight: 800, fontSize: 33, letterSpacing: -0.5, whiteSpace: "nowrap",
        opacity: Math.min(1, k * 2), transform: `rotate(${(1 - k) * -14}deg) scale(${0.5 + 0.5 * k})`, ...style,
      }}
    >
      {p.icon ? <Ico name={p.icon} size={34} color={solid ? "#fff" : c} w={2.6} /> : null}
      {p.text}
    </div>
  );
};

/** Big tilted ribbon with sparks: the verdict of a scene. */
export const StampView: React.FC<{ s: Stamp; frame: number }> = ({ s, frame }) => {
  const pal = React.useContext(Pal);
  if (frame < s.f) return null;
  const k = pop(frame, s.f, 11);
  const c = toneColor(pal, s.tone === "brand" ? undefined : s.tone);
  const size = s.text.length > 12 ? 66 : 84;
  const stars = [[-6, -46, 30], [96, -38, 34], [104, 30, 22], [28, 126, 26], [12, 138, 38]];
  return (
    <div style={{ position: "relative", transform: `rotate(-4deg) scale(${1.5 - 0.5 * k})`, opacity: Math.min(1, k * 2) }}>
      <div
        style={{
          ...row, gap: 24, padding: "24px 46px", borderRadius: 30, background: c, boxShadow: `0 26px 50px ${hexA(c, 0.35)}`,
          color: "#fff", fontFamily: sans, fontWeight: 900, fontSize: size, letterSpacing: -3, wordSpacing: 12, lineHeight: 1.05, whiteSpace: "nowrap",
        }}
      >
        <Ico name={s.tone === "red" ? "x" : "check"} size={size * 0.95} color="#fff" w={3} />
        {s.text}
      </div>
      {stars.map(([x, y, z], i) => {
        const q = ease(frame, s.f + 2 + i, 12);
        return (
          <div key={i} style={{ position: "absolute", left: `${x}%`, top: `${y}%`, opacity: q, transform: `translateY(${(1 - q) * 30}px) rotate(${q * 40}deg)` }}>
            <Star size={z} color={i % 2 ? c : hexA(c, 0.4)} />
          </div>
        );
      })}
    </div>
  );
};

// ------------------------------------------------------------------ board: a dark sign with a glowing value + white cards under it
const Board: React.FC<{ c: Of<"board">; frame: number }> = ({ c, frame }) => {
  const pal = React.useContext(Pal);
  const flick = frame - c.f < 14 && Math.floor((frame - c.f) / 2) % 2 ? 0.45 : 1; // the sign switches on
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 42 }}>
      <div
        style={{
          ...land(pop(frame, c.f), -60), ...row, justifyContent: "space-between", gap: 24, width: 860, minHeight: 200, boxSizing: "border-box",
          padding: "34px 48px", borderRadius: 36, background: `linear-gradient(120deg, ${pal.deep}, ${pal.deep2})`, boxShadow: shadow(pal, 1.2),
        }}
      >
        <div style={{ fontFamily: sans }}>
          <div style={{ fontWeight: 700, fontSize: 26, letterSpacing: 4, color: "rgba(255,255,255,0.62)" }}>{c.label.toUpperCase()}</div>
          <div style={{ fontWeight: 800, fontSize: 46, letterSpacing: -1, color: "#fff", marginTop: 8 }}>{c.title}</div>
        </div>
        <div style={{ fontFamily: mono, fontWeight: 800, fontSize: c.value.length > 4 ? 78 : 122, lineHeight: 1, color: "#FF7468", textShadow: "0 0 26px rgba(255,90,76,0.65)", opacity: flick }}>
          {c.value}
        </div>
      </div>
      {(c.items ?? []).map((it, i) => (
        <div
          key={i}
          style={{ ...land(pop(frame, it.f ?? c.f + 8 + i * 6)), ...row, gap: 28, width: 660, boxSizing: "border-box", padding: "26px 32px", borderRadius: 30, background: "#fff", boxShadow: shadow(pal) }}
        >
          <Tile icon={it.icon} color={toneColor(pal, it.tone)} size={92} />
          <div style={{ fontFamily: sans }}>
            {it.label ? <div style={{ fontWeight: 700, fontSize: 23, letterSpacing: 3, color: MUTED }}>{it.label.toUpperCase()}</div> : null}
            <div style={{ fontWeight: 800, fontSize: 44, letterSpacing: -1.2, color: pal.deep }}>{it.text}</div>
          </div>
        </div>
      ))}
    </div>
  );
};

// ------------------------------------------------------------------ phone: an AI chat where each message lands on its word
const Phone: React.FC<{ c: Of<"phone">; frame: number }> = ({ c, frame }) => {
  const pal = React.useContext(Pal);
  const W = 520, H = 940, BODY = "#0B0E1C";
  const last = Math.max(...c.messages.map((m) => m.f ?? 0));
  const ring = ease(frame, last + 4, 22);
  return (
    <div style={{ position: "relative", width: W, height: H }}>
      {ring > 0 ? <div style={{ position: "absolute", inset: -12 - ring * 46, borderRadius: 84 + ring * 40, border: `5px solid ${hexA(pal.main, 0.35 * (1 - ring))}` }} /> : null}
      {[[-7, 190, 70], [W - 1, 170, 110], [W - 1, 310, 70]].map(([x, y, h], i) => (
        <div key={i} style={{ position: "absolute", left: x, top: y, width: 8, height: h, borderRadius: 4, background: "#8A90B4" }} />
      ))}
      <div style={{ position: "absolute", inset: 0, borderRadius: 78, background: BODY, boxShadow: `${shadow(pal, 1.5)}, inset 0 0 0 3px #4C5274` }} />
      <div style={{ position: "absolute", inset: 17, borderRadius: 62, background: "#F4F5FB", overflow: "hidden", fontFamily: sans, display: "flex", flexDirection: "column" }}>
        <div style={{ ...row, justifyContent: "space-between", flexShrink: 0, height: 58, background: "#fff", padding: "6px 34px 0", fontWeight: 700, fontSize: 21, color: pal.deep }}>
          <span>9:41</span>
          <div style={{ width: 24, height: 24, borderRadius: 12, background: BODY }} />
          <svg width="52" height="20">
            <path d="M2 18v-5M8 18v-8M14 18V7M20 18V3" stroke={pal.deep} strokeWidth="4" />
            <rect x="28" y="4" width="21" height="13" rx="4" fill={pal.deep} />
          </svg>
        </div>
        <div style={{ ...row, gap: 16, background: "#fff", padding: "14px 26px 20px", borderBottom: "2px solid #E9EBF5" }}>
          <div style={{ ...center, width: 60, height: 60, borderRadius: 30, background: pal.main }}>
            <Ico name="spark" size={34} color="#fff" />
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 30, letterSpacing: -0.6, color: pal.deep }}>{c.title ?? "AI chat"}</div>
            <div style={{ fontWeight: 600, fontSize: 20, color: MUTED }}>{c.sub ?? "example"}</div>
          </div>
        </div>
        <div style={{ flex: 1, minHeight: 0, overflow: "hidden", display: "flex", flexDirection: "column", gap: 26, padding: "34px 20px" }}>
          {c.messages.map((m, i) => {
            const f = m.f ?? c.f + 6;
            const me = m.from === "me";
            const typing = !me && frame < f;
            if (frame < (me ? f : f - 14)) return null;
            const k = pop(frame, typing ? f - 14 : f);
            const n = me ? Math.ceil(interpolate(frame, [f, f + Math.min(24, m.text.length)], [0, m.text.length], clamp)) : m.text.length;
            const edge = m.tone === "red" ? CORAL : m.tone === "green" ? GREEN : null;
            return (
              <div
                key={i}
                style={{
                  alignSelf: me ? "flex-end" : "flex-start", maxWidth: "90%", boxSizing: "border-box", padding: "22px 28px", borderRadius: 32,
                  borderBottomRightRadius: me ? 8 : 32, borderBottomLeftRadius: me ? 32 : 8, whiteSpace: "pre-line",
                  background: me ? pal.main : "#fff", color: me ? "#fff" : pal.deep, border: edge && !typing ? `3px solid ${edge}` : undefined,
                  boxShadow: me ? undefined : `0 8px 20px ${hexA(pal.deep, 0.08)}`, fontWeight: 600, fontSize: 38, lineHeight: 1.26, letterSpacing: -0.8,
                  opacity: Math.min(1, k * 2), transform: `scale(${0.8 + 0.2 * k})`, transformOrigin: me ? "100% 100%" : "0 100%",
                }}
              >
                {typing ? (
                  <span style={{ display: "inline-flex", gap: 8, height: 26, alignItems: "center" }}>
                    {[0, 1, 2].map((d) => (
                      <span key={d} style={{ width: 12, height: 12, borderRadius: 6, background: MUTED, opacity: 0.35 + 0.65 * Math.abs(Math.sin(frame / 4 + d)) }} />
                    ))}
                  </span>
                ) : (
                  // the untyped rest is laid out but invisible, so the bubble keeps its final size while text is typed
                  <>
                    {m.text.slice(0, n)}
                    <span style={{ opacity: 0 }}>{m.text.slice(n)}</span>
                  </>
                )}
              </div>
            );
          })}
        </div>
        <div style={{ ...row, justifyContent: "space-between", margin: "0 18px 24px", flexShrink: 0, height: 70, borderRadius: 35, background: "#fff", border: "2px solid #E4E7F4", padding: "0 9px 0 26px", fontWeight: 600, fontSize: 24, color: MUTED }}>
          Message
          <div style={{ ...center, width: 54, height: 54, borderRadius: 27, background: pal.main }}>
            <Ico name="send" size={28} color="#fff" />
          </div>
        </div>
      </div>
      {(c.pills ?? []).map((p, i) => (
        <PillView key={i} p={p} frame={frame} style={p.side === "right" ? { left: W - 60, top: 250 + i * 110 } : { right: W - 60, top: 170 + i * 110 }} />
      ))}
    </div>
  );
};

// ------------------------------------------------------------------ copy: the line to steal, typed out, then the button is pressed
const Copy: React.FC<{ c: Of<"copy">; frame: number }> = ({ c, frame }) => {
  const pal = React.useContext(Pal);
  const typeF = c.f + 8;
  const typeLen = Math.min(45, c.text.length * 1.1);
  const n = Math.ceil(interpolate(frame, [typeF, typeF + typeLen], [0, c.text.length], clamp));
  const copyF = Math.max(c.copyF ?? 0, typeF + typeLen + 6); // never press Copy before the line is complete
  const done = frame >= copyF;
  const cur = ease(frame, copyF - 14, 13);
  const press = done ? 1 - 0.07 * Math.max(0, 1 - (frame - copyF) / 6) : 1;
  const size = c.text.length > 90 ? 48 : c.text.length > 50 ? 56 : 68;
  return (
    <div style={{ ...land(pop(frame, c.f), 80), position: "relative", width: 900, borderRadius: 44, background: "#fff", boxShadow: shadow(pal, 1.4), fontFamily: sans }}>
      <div style={{ ...row, gap: 20, padding: "28px 40px", background: pal.main, borderRadius: "44px 44px 0 0", color: "#fff", fontWeight: 800, fontSize: 36, letterSpacing: -0.6 }}>
        <Ico name="pencil" size={42} color="#fff" />
        {c.title}
      </div>
      <div style={{ padding: "52px 48px 40px", fontWeight: 800, fontSize: size, lineHeight: 1.22, letterSpacing: -1.8, color: pal.deep }}>
        {c.text.slice(0, n)}
        <span style={{ display: "inline-block", width: 5, height: size * 0.9, marginRight: -5, verticalAlign: "-12%", background: pal.main, opacity: n < c.text.length || Math.floor(frame / 12) % 2 ? 1 : 0 }} />
        <span style={{ opacity: 0 }}>{c.text.slice(n)}</span>
      </div>
      <div style={{ padding: "0 48px 46px", position: "relative" }}>
        <div style={{ ...center, gap: 18, height: 104, borderRadius: 52, background: done ? GREEN : pal.main, transform: `scale(${press})`, color: "#fff", fontWeight: 800, fontSize: 40 }}>
          <Ico name={done ? "check" : "copy"} size={44} color="#fff" w={2.6} />
          {done ? "Copied" : "Copy"}
        </div>
        {frame > copyF - 14 ? (
          <svg width="76" height="76" viewBox="0 0 24 24" style={{ position: "absolute", left: 610 + (1 - cur) * 220, top: 48 + (1 - cur) * 260, opacity: Math.min(1, cur * 3), filter: "drop-shadow(0 6px 8px rgba(0,0,0,0.3))" }}>
            <path d="M5 3l14 8-6 1.6L10 19z" fill="#0B0E1C" stroke="#fff" strokeWidth="1.4" strokeLinejoin="round" />
          </svg>
        ) : null}
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ list: rows that switch on, one per spoken item
const List: React.FC<{ c: Of<"list">; frame: number }> = ({ c, frame }) => {
  const pal = React.useContext(Pal);
  return (
    <div style={{ ...land(pop(frame, c.f), 80), width: 860, boxSizing: "border-box", padding: "40px 40px 44px", borderRadius: 44, background: "#fff", boxShadow: shadow(pal, 1.4), fontFamily: sans }}>
      <div style={{ ...row, justifyContent: "space-between", marginBottom: 30, fontWeight: 800, fontSize: 46, letterSpacing: -1.4, color: pal.deep }}>
        {c.title}
        <Tile icon={c.icon ?? "list"} color={pal.main} size={76} />
      </div>
      {c.items.map((it, i) => {
        const f = it.f ?? c.f + 10 + i * 8;
        const on = ease(frame, f, 7);
        const k = pop(frame, f, 10);
        const col = toneColor(pal, it.tone);
        return (
          <div key={i} style={{ ...row, gap: 26, marginTop: 18, padding: "24px 28px", borderRadius: 26, background: on ? hexA(col, 0.04 + 0.08 * on) : "#F5F6FC", transform: `scale(${1 + 0.1 * (k - on)})` }}>
            <div style={{ ...center, width: 62, height: 62, borderRadius: 31, background: on ? col : "#DCDFEF", transform: `scale(${on ? 0.6 + 0.4 * k : 1})` }}>
              {on ? <Ico name={it.tone === "red" ? "x" : "check"} size={38} color="#fff" w={3.2} /> : null}
            </div>
            <div style={{ fontWeight: 700, fontSize: 43, letterSpacing: -1.1, color: pal.deep, opacity: 0.3 + 0.7 * on }}>{it.text}</div>
          </div>
        );
      })}
    </div>
  );
};

// ------------------------------------------------------------------ compare: an old paper note against a clean card
const Compare: React.FC<{ c: Of<"compare">; frame: number }> = ({ c, frame }) => {
  const pal = React.useContext(Pal);
  const bF = c.bF ?? c.f + 20;
  const k = pop(frame, bF);
  const fall = c.winF ? ease(frame, c.winF, 16) : 0;
  const box: React.CSSProperties = {
    position: "relative", width: 470, height: 560, boxSizing: "border-box", padding: "92px 44px 40px",
    fontFamily: sans, fontWeight: 800, fontSize: 52, lineHeight: 1.16, letterSpacing: -1.6, color: pal.deep,
  };
  const bars = (color: string) =>
    [88, 64, 80].map((w, i) => <div key={i} style={{ height: 9, width: `${w}%`, borderRadius: 5, background: color, marginTop: i ? 26 : 44 }} />);
  return (
    <div style={{ position: "relative", width: 960, height: 720 }}>
      <div style={{ position: "absolute", left: 10, top: 60, transform: `translateY(${fall * 110}px) rotate(${-6 - fall * 8}deg)`, opacity: 1 - fall * 0.55 }}>
        <div style={land(pop(frame, c.f), 80)}>
          <div style={{ ...box, background: "linear-gradient(160deg,#FFFDF4,#F6F0DC)", borderRadius: 14, boxShadow: shadow(pal, 1.1) }}>
            {c.a.text}
            {bars("rgba(110,105,150,0.26)")}
          </div>
          <PillView p={{ text: c.a.label, tone: "red", f: c.f + 8 }} frame={frame} style={{ left: 40, top: -34 }} />
        </div>
      </div>
      <div style={{ position: "absolute", left: 480, top: 40, opacity: Math.min(1, k * 1.6), transform: `translateY(${(1 - k) * 140}px) rotate(${3 - 3 * fall}deg) scale(${0.86 + 0.14 * k + 0.05 * fall})` }}>
        <div style={{ ...box, background: "#fff", borderRadius: 44, boxShadow: `${shadow(pal, 1.6)}, 0 0 0 5px ${hexA(pal.main, fall)}` }}>
          {c.b.text}
          {bars(hexA(pal.main, 0.2))}
          {fall ? (
            <div style={{ ...center, position: "absolute", right: 34, bottom: 34, transform: `scale(${pop(frame, c.winF ?? 0, 9)})`, width: 96, height: 96, borderRadius: 48, background: GREEN }}>
              <Ico name="check" size={60} color="#fff" w={3.2} />
            </div>
          ) : null}
        </div>
        <PillView p={{ text: c.b.label, icon: "spark", f: bF + 6 }} frame={frame} style={{ left: 40, top: -34 }} />
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ flow: 2-3 stops, a line runs from one to the next
const Flow: React.FC<{ c: Of<"flow">; frame: number }> = ({ c, frame }) => {
  const pal = React.useContext(Pal);
  const n = c.items.length, H = 220;
  const fs = c.items.map((it, i) => it.f ?? c.f + 8 + i * 14);
  const y = fs.slice(1).reduce((sum, f) => sum + ease(frame, f - 10, 10) * H, 0);
  const line: React.CSSProperties = { position: "absolute", left: 112, top: 110 };
  return (
    <div style={{ ...land(pop(frame, c.f), 80), position: "relative", width: 860, boxSizing: "border-box", padding: "46px 48px", borderRadius: 44, background: "#fff", boxShadow: shadow(pal, 1.4), fontFamily: sans }}>
      <div style={{ ...line, height: (n - 1) * H, borderLeft: `6px dashed ${hexA(pal.main, 0.22)}` }} />
      <div style={{ ...line, height: y, borderLeft: `6px solid ${pal.main}` }} />
      {c.items.map((it, i) => {
        const on = ease(frame, fs[i], 6);
        const k = pop(frame, fs[i], 10);
        return (
          <div key={i} style={{ position: "relative", height: i === n - 1 ? 134 : H, display: "flex", alignItems: "flex-start", gap: 38 }}>
            <div style={{ transform: `scale(${0.8 + 0.2 * k})` }}>
              <Tile icon={it.icon} color={on ? toneColor(pal, it.tone) : "#C9CDE4"} size={134} />
            </div>
            <div style={{ paddingTop: 18, opacity: 0.25 + 0.75 * on }}>
              <div style={{ fontWeight: 700, fontSize: 24, letterSpacing: 4, color: MUTED }}>{(it.label ?? `STEP ${i + 1}`).toUpperCase()}</div>
              <div style={{ fontWeight: 800, fontSize: 50, letterSpacing: -1.6, color: pal.deep, marginTop: 6 }}>{it.text}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const Visual: React.FC<{ card: CleanCard; frame: number }> = ({ card, frame }) => {
  if (frame < card.f) return null;
  switch (card.type) {
    case "board": return <Board c={card} frame={frame} />;
    case "phone": return <Phone c={card} frame={frame} />;
    case "copy": return <Copy c={card} frame={frame} />;
    case "list": return <List c={card} frame={frame} />;
    case "compare": return <Compare c={card} frame={frame} />;
    case "flow": return <Flow c={card} frame={frame} />;
  }
};

// ------------------------------------------------------------------ ending: a sign unrolls with SAVE, the follow bar, then the wordmark
const Avatar: React.FC<{ size: number }> = ({ size }) => {
  const pal = React.useContext(Pal);
  return (
    <div style={{ position: "relative", width: size, height: size, borderRadius: size, overflow: "hidden", background: pal.tint, flexShrink: 0 }}>
      <Img src={staticFile("faceless/character/anuj-presenter.png")} style={{ position: "absolute", width: size * 1.9, left: -size * 0.45, top: -size * 0.02 }} />
    </div>
  );
};

export const EndSign: React.FC<{ handle: string; note: string; f: number; followF: number; frame: number }> = ({ handle, note, f, followF, frame }) => {
  const pal = React.useContext(Pal);
  const roll = ease(frame, f + 4, 16);
  const on = frame >= followF;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 70, fontFamily: sans }}>
      <div style={{ height: 600 }}>
        <div style={{ ...land(pop(frame, f), -40), position: "relative", zIndex: 1, width: 720, height: 52, borderRadius: 26, background: pal.deep, boxShadow: shadow(pal) }} />
        <div style={{ position: "relative", width: 600, margin: "-20px auto 0", height: roll * 560, overflow: "hidden", borderRadius: "0 0 34px 34px", boxShadow: shadow(pal, 1.3), background: "#fff" }}>
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 560, boxSizing: "border-box", padding: "72px 40px 0", textAlign: "center" }}>
            <div style={{ fontWeight: 700, fontSize: 25, letterSpacing: 4, color: MUTED }}>{handle.toUpperCase()}</div>
            <div style={{ ...center, margin: "34px 0 4px" }}>
              <Ico name="save" size={96} color={CORAL} />
            </div>
            <div style={{ fontWeight: 900, fontSize: 150, letterSpacing: -8, lineHeight: 1.05, color: pal.main }}>SAVE</div>
            <div style={{ borderTop: `4px dashed ${hexA(pal.main, 0.2)}`, margin: "26px 10px 24px" }} />
            <div style={{ fontWeight: 700, fontSize: 33, letterSpacing: -0.6, color: pal.deep }}>{note}</div>
          </div>
        </div>
      </div>
      <div style={{ ...row, ...land(pop(frame, followF - 10), 60), gap: 24, width: 860, boxSizing: "border-box", padding: "20px 22px", borderRadius: 80, background: "#fff", boxShadow: shadow(pal, 1.1) }}>
        <Avatar size={96} />
        <div style={{ flex: 1, fontWeight: 800, fontSize: 38, letterSpacing: -0.8, color: pal.deep }}>{handle}</div>
        <div style={{ padding: "22px 38px", borderRadius: 60, background: on ? GREEN : pal.main, color: "#fff", fontWeight: 800, fontSize: 36, transform: `scale(${on ? 0.9 + 0.1 * pop(frame, followF, 8) : 1})` }}>
          {on ? "Following" : "Follow"}
        </div>
      </div>
    </div>
  );
};

export const Wordmark: React.FC<{ name: string; tagline?: string; f: number; frame: number }> = ({ name, tagline, f, frame }) => {
  const pal = React.useContext(Pal);
  const [first, ...rest] = name.split(" ");
  const k = ease(frame, f + 3, 10);
  return (
    <div style={{ position: "absolute", inset: 0, background: "#FDFDFF", opacity: ease(frame, f, 7), display: "flex", flexDirection: "column", alignItems: "center", paddingTop: 400, boxSizing: "border-box" }}>
      <div style={{ opacity: k, transform: `translateY(${(1 - k) * 24}px)`, display: "flex", alignItems: "baseline", gap: 22, marginTop: 34, color: pal.deep }}>
        <span style={{ fontFamily: sans, fontWeight: 800, fontSize: 122, letterSpacing: -5 }}>{first}</span>
        <span style={{ fontFamily: serif, fontStyle: "italic", fontWeight: 500, fontSize: 130, color: pal.main, letterSpacing: -2 }}>{rest.join(" ")}</span>
      </div>
      {tagline ? <div style={{ opacity: k, fontFamily: sans, fontWeight: 600, fontSize: 34, color: MUTED, marginTop: 6 }}>{tagline}</div> : null}
      <div style={{ display: "flex", gap: 20, marginTop: 56 }}>
        {["Follow", "Save", "Share"].map((b, i) => (
          <div key={b} style={{ ...land(pop(frame, f + 9 + i * 3), 30), padding: "20px 40px", borderRadius: 60, border: `3.5px solid ${pal.main}`, background: i ? "#fff" : pal.main, color: i ? pal.main : "#fff", fontFamily: sans, fontWeight: 800, fontSize: 36 }}>
            {b}
          </div>
        ))}
      </div>
    </div>
  );
};
