import React from "react";
import { Img, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import { enter } from "./anim";
import { Icon } from "./icons";
import { fontFamily, type Theme } from "./theme";
import type { Card } from "./types";

// UI-style cards under the kinetic text: they SHOW what the voice says (the lead arriving, the row being saved,
// the CTA button). Content is always what the script gives; never invent product UI or results.

const W = 900;

/** minutes -> "h:mm:ss" */
export const clock = (min: number) => {
  const s = Math.max(0, Math.round(min * 60));
  return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

const Shell: React.FC<{ t: Theme; p: number; children: React.ReactNode; width?: number; pad?: number }> = ({
  t,
  p,
  children,
  width = W,
  pad = 34,
}) => (
  <div
    style={{
      width,
      padding: pad,
      boxSizing: "border-box",
      background: t.card,
      borderRadius: 36,
      border: `2px solid ${t.cardBorder}`,
      boxShadow: t.cardShadow,
      opacity: p,
      filter: p < 1 ? `blur(${(1 - p) * 10}px)` : undefined,
      transform: `translateY(${(1 - p) * 40}px) scale(${0.92 + p * 0.08})`,
      fontFamily,
      color: t.cardText,
    }}
  >
    {children}
  </div>
);

const Stagger: React.FC<{ frame: number; at: number; children: React.ReactNode; style?: React.CSSProperties }> = ({
  frame,
  at,
  children,
  style,
}) => {
  const p = enter(frame, at, 8);
  return (
    <div style={{ opacity: p, transform: `translateY(${(1 - p) * 16}px)`, filter: p < 1 ? `blur(${(1 - p) * 6}px)` : undefined, ...style }}>
      {children}
    </div>
  );
};

const Pill: React.FC<{ t: Theme; children: React.ReactNode; big?: boolean; solid?: boolean }> = ({ t, children, big, solid }) => (
  <div
    style={{
      display: "inline-flex",
      alignItems: "center",
      gap: 14,
      padding: big ? "22px 40px" : "8px 18px",
      borderRadius: 999,
      background: solid ? `linear-gradient(180deg, ${t.brand}, ${t.brandDeep})` : t.chip,
      color: solid ? "#fff" : t.chipText,
      fontWeight: 800,
      fontSize: big ? 40 : 24,
      letterSpacing: big ? 0.5 : 0.2,
      boxShadow: solid ? "0 10px 26px rgba(217,120,10,0.35)" : undefined,
      whiteSpace: "nowrap",
    }}
  >
    {children}
  </div>
);

export const CardView: React.FC<{ card: Card; t: Theme }> = ({ card, t }) => {
  const frame = useCurrentFrame();
  const p = enter(frame, card.f, 9);
  const s = card.f + 6; // inner content starts after the shell lands
  const label: React.CSSProperties = { fontSize: 20, fontWeight: 800, letterSpacing: 1.2, textTransform: "uppercase", color: t.cardMuted };

  switch (card.type) {
    case "chat": {
      // typing dots, then the message
      const typing = frame >= s && frame < s + 12;
      return (
        <Shell t={t} p={p}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div style={{ width: 64, height: 64, borderRadius: 32, background: t.chip, display: "grid", placeItems: "center" }}>
              <Icon name={card.app === "doc" ? "doc" : "chat"} size={36} color={t.brand} />
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 30, fontWeight: 800 }}>
                {card.name} {card.tag ? <span style={{ fontSize: 22, fontWeight: 700, color: t.chipText, marginLeft: 8 }}>{card.tag}</span> : null}
              </div>
              <div style={{ fontSize: 20, color: t.cardMuted, fontWeight: 600 }}>{card.time ?? "just now"}</div>
            </div>
          </div>
          <div
            style={{
              marginTop: 22,
              padding: "20px 26px",
              borderRadius: 24,
              borderTopLeftRadius: card.from === "me" ? 24 : 6,
              background: t.chip,
              fontSize: 32,
              lineHeight: 1.35,
              fontWeight: 600,
              minHeight: 44,
            }}
          >
            {typing ? (
              <span style={{ letterSpacing: 6, color: t.cardMuted }}>{"•••".slice(0, 1 + (Math.floor((frame - s) / 4) % 3))}</span>
            ) : frame >= s + 12 ? (
              <Stagger frame={frame} at={s + 12}>“{card.text}”</Stagger>
            ) : null}
          </div>
        </Shell>
      );
    }
    case "table":
      return (
        <Shell t={t} p={p}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 30, fontWeight: 800 }}>
              <Icon name={card.icon ?? "sheet"} size={40} color={t.brand} />
              {card.title}
            </div>
            {card.badge ? (
              <Stagger frame={frame} at={s}>
                <Pill t={t}>● {card.badge}</Pill>
              </Stagger>
            ) : null}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: `repeat(${card.cells.length}, 1fr)`, gap: 14, marginTop: 24 }}>
            {card.cells.map((c, i) => (
              <Stagger key={i} frame={frame} at={s + 4 + i * 6}>
                <div style={{ background: t.chip, borderRadius: 18, padding: "16px 18px", border: `1.5px solid ${t.cardBorder}` }}>
                  <div style={label}>{c.label}</div>
                  <div style={{ fontSize: 28, fontWeight: 700, marginTop: 6, fontFamily: c.mono ? "Consolas, monospace" : fontFamily }}>{c.value}</div>
                </div>
              </Stagger>
            ))}
          </div>
        </Shell>
      );
    case "ai":
      return (
        <Shell t={t} p={p}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 28, fontWeight: 800 }}>
            <Icon name="sparkle" size={36} color={t.brand} />
            {card.title ?? "AI Assistant"}
          </div>
          <div style={{ marginTop: 20, background: t.chip, borderRadius: 24, borderTopLeftRadius: 6, padding: "22px 26px", fontSize: 30, lineHeight: 1.4, fontWeight: 600 }}>
            {card.lines.map((l, i) => (
              <Stagger key={i} frame={frame} at={s + i * 8}>
                {l}
              </Stagger>
            ))}
          </div>
        </Shell>
      );
    case "list":
      return (
        <Shell t={t} p={p}>
          {card.title ? <div style={{ ...label, fontSize: 22, marginBottom: 14 }}>{card.title}</div> : null}
          {card.items.map((it, i) => (
            <Stagger key={i} frame={frame} at={card.itemFrames?.[i] ?? s + i * 8} style={{ display: "flex", alignItems: "center", gap: 20, padding: "12px 0" }}>
              <div
                style={{
                  width: 54,
                  height: 54,
                  borderRadius: 27,
                  background: `linear-gradient(180deg, ${t.brand}, ${t.brandDeep})`,
                  color: "#fff",
                  fontWeight: 900,
                  fontSize: 28,
                  display: "grid",
                  placeItems: "center",
                  flexShrink: 0,
                }}
              >
                {i + 1}
              </div>
              <div style={{ fontSize: 34, fontWeight: 700 }}>{it}</div>
            </Stagger>
          ))}
        </Shell>
      );
    case "stat": {
      // counts up if the value starts with a number ("20 min", "3x", "1,000+"), otherwise just lands
      const m = card.value.match(/^([\d,]+)(.*)$/);
      const k = enter(frame, s, 18);
      const shown = m ? Math.round(Number(m[1].replace(/,/g, "")) * k).toLocaleString("en-IN") + m[2] : card.value;
      return (
        <Shell t={t} p={p} width={640}>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 120, fontWeight: 900, lineHeight: 1, color: t.brandDeep }}>{shown}</div>
            <div style={{ fontSize: 30, fontWeight: 700, color: t.cardMuted, marginTop: 12 }}>{card.label}</div>
          </div>
        </Shell>
      );
    }
    case "comment": {
      const pulse = 1 + 0.03 * Math.sin(Math.max(0, frame - s) / 5);
      return (
        <Shell t={t} p={p} width={780}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 20 }}>
            <Stagger frame={frame} at={s}>
              <div style={{ transform: `scale(${pulse})` }}>
                <Pill t={t} big solid>
                  <Icon name={card.icon ?? "chat"} size={40} color="#fff" />
                  COMMENT “{card.keyword}”
                </Pill>
              </div>
            </Stagger>
            {card.note ? (
              <Stagger frame={frame} at={s + 8}>
                <div style={{ fontSize: 26, fontWeight: 700, color: t.cardMuted, textAlign: "center" }}>{card.note}</div>
              </Stagger>
            ) : null}
          </div>
        </Shell>
      );
    }
    case "follow": {
      const ring = interpolate(Math.sin(Math.max(0, frame - s) / 2.2), [-1, 1], [-12, 12]) * Math.max(0, 1 - (frame - s) / 40);
      return (
        <Shell t={t} p={p} width={820}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 22 }}>
            <Stagger frame={frame} at={s} style={{ display: "flex", alignItems: "center", gap: 22 }}>
              <Icon name="bell" size={56} color={t.brand} style={{ transform: `rotate(${ring}deg)` }} />
              <Pill t={t} big solid>
                {card.button ?? `+ FOLLOW ${card.handle}`}
              </Pill>
            </Stagger>
            {card.note ? (
              <Stagger frame={frame} at={s + 8}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 14,
                    padding: "14px 24px",
                    borderRadius: 18,
                    background: t.chip,
                    border: `1.5px solid ${t.cardBorder}`,
                    fontSize: 24,
                    fontWeight: 800,
                    textTransform: "uppercase",
                  }}
                >
                  <Icon name="pin" size={28} color={t.brandDeep} />
                  {card.note}
                </div>
              </Stagger>
            ) : null}
          </div>
        </Shell>
      );
    }
    case "image":
      return (
        <Shell t={t} p={p} pad={16} width={card.width ?? W}>
          <Img
            src={staticFile(card.src)}
            style={{ width: "100%", height: card.height ?? 520, objectFit: card.fit ?? "cover", background: t.chip, borderRadius: 24, display: "block" }}
          />
          {card.caption ? <div style={{ fontSize: 24, fontWeight: 700, color: t.cardMuted, padding: "14px 10px 4px" }}>{card.caption}</div> : null}
        </Shell>
      );
    case "gallery":
      return (
        <Shell t={t} p={p} pad={18}>
          <div style={{ display: "grid", gridTemplateColumns: `repeat(${card.images.length}, 1fr)`, gap: 14 }}>
            {card.images.map((src, i) => (
              <Stagger key={i} frame={frame} at={s + i * 6}>
                <Img src={staticFile(src)} style={{ width: "100%", aspectRatio: "1 / 1", objectFit: "cover", borderRadius: 18, display: "block" }} />
              </Stagger>
            ))}
          </div>
          {card.caption ? <div style={{ ...label, fontSize: 22, textAlign: "center", marginTop: 16 }}>{card.caption}</div> : null}
        </Shell>
      );
    case "poll":
      // a question with numbered answers that light up one by one; no fake vote percentages
      return (
        <Shell t={t} p={p} width={820}>
          <div style={{ ...label, fontSize: 22, color: t.chipText, marginBottom: 10 }}>POLL · COMMENT KARO</div>
          <div style={{ fontSize: 40, fontWeight: 900, letterSpacing: -1, lineHeight: 1.15, marginBottom: 22 }}>{card.question}</div>
          <div style={{ display: "grid", gap: 14 }}>
            {card.options.map((o, i) => {
              const on = frame >= (card.optionFrames?.[i] ?? s + i * 8);
              const pi = enter(frame, card.optionFrames?.[i] ?? s + i * 8, 6);
              return (
                <div
                  key={i}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 18,
                    padding: "16px 20px",
                    borderRadius: 18,
                    border: `3px solid ${on ? t.brand : t.cardBorder}`,
                    background: on ? t.chip : "transparent",
                    transform: `scale(${1 + 0.04 * (pi < 1 ? Math.sin(pi * Math.PI) : 0)})`,
                  }}
                >
                  <div style={{ width: 54, height: 54, borderRadius: 27, background: on ? `linear-gradient(180deg, ${t.brand}, ${t.brandDeep})` : t.chip, color: on ? "#fff" : t.cardMuted, fontWeight: 900, fontSize: 30, display: "grid", placeItems: "center" }}>
                    {i + 1}
                  </div>
                  <div style={{ fontSize: 34, fontWeight: 800 }}>{o}</div>
                </div>
              );
            })}
          </div>
          {card.footer ? <div style={{ fontSize: 26, fontWeight: 700, color: t.cardMuted, marginTop: 18, textAlign: "center" }}>{card.footer}</div> : null}
        </Shell>
      );
    case "tabs": {
      // browser window filling up with tabs (the research overload)
      const n = Math.min(card.count, Math.max(0, Math.floor((frame - s) / 1.2)));
      const kinds: [string, string][] = [["PDF", "#E0442F"], ["YouTube", "#E02020"], ["Google", "#3B7BE0"], ["Blog", "#1E9E57"], ["Docs", "#3B7BE0"], ["Notes", "#D9A20A"]];
      return (
        <Shell t={t} p={p} width={860} pad={22}>
          <div style={{ display: "flex", gap: 10, marginBottom: 14 }}>
            {["#E0442F", "#F5A623", "#1E9E57"].map((c) => <div key={c} style={{ width: 18, height: 18, borderRadius: 9, background: c }} />)}
            <div style={{ marginLeft: "auto", fontFamily: "Consolas, monospace", fontWeight: 700, fontSize: 26, color: n >= card.count ? "#E0442F" : t.cardMuted }}>{n} tabs open</div>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {Array.from({ length: n }, (_, i) => {
              const [k, c] = kinds[i % kinds.length];
              return (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 14px", borderRadius: 10, background: t.chip, border: `1.5px solid ${t.cardBorder}`, fontSize: 22, fontWeight: 700 }}>
                  <div style={{ width: 16, height: 16, borderRadius: 4, background: c }} />
                  {k}
                </div>
              );
            })}
          </div>
          {card.label ? <div style={{ ...label, fontSize: 22, marginTop: 16, textAlign: "center" }}>{card.label}</div> : null}
        </Shell>
      );
    }
    case "timer": {
      // a big research clock that rolls from `from` minutes down to `to`
      const v = interpolate(frame, [card.rollF, card.rollF + (card.rollFrames ?? 24)], [card.from, card.to], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: (x) => 1 - Math.pow(1 - x, 3),
      });
      const done = frame >= card.rollF + (card.rollFrames ?? 24);
      return (
        <Shell t={t} p={p} width={760}>
          <div style={{ textAlign: "center" }}>
            <div style={{ ...label, fontSize: 24 }}>{card.label ?? "RESEARCH TIME"}</div>
            <div style={{ fontFamily: "Consolas, monospace", fontWeight: 700, fontSize: 150, lineHeight: 1.1, letterSpacing: -4, color: done ? t.brandDeep : t.cardText }}>{clock(v)}</div>
          </div>
        </Shell>
      );
    }
    case "compare": {
      // A vs B: two posts side by side; B lands at bF, and from winF B is crowned and A fades back
      const pb = enter(frame, card.bF, 8);
      const won = card.winF !== undefined && frame >= card.winF;
      const pw = card.winF !== undefined ? enter(frame, card.winF, 8) : 0;
      const col = (side: "a" | "b") => {
        const d = card[side];
        const isB = side === "b";
        return (
          <div
            style={{
              flex: 1,
              minWidth: 0,
              background: t.card,
              borderRadius: 26,
              padding: 22,
              border: `3px solid ${isB && won ? t.brand : t.cardBorder}`,
              boxShadow: t.cardShadow,
              opacity: isB ? pb : 1 - 0.45 * pw,
              transform: isB ? `translateY(${(1 - pb) * 40}px) scale(${1 + 0.05 * pw})` : `scale(${1 - 0.04 * pw})`,
              filter: !isB && won ? "grayscale(0.6)" : undefined,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
              <div style={{ width: 52, height: 52, borderRadius: 14, display: "grid", placeItems: "center", fontWeight: 900, fontSize: 30, color: "#fff", background: isB ? `linear-gradient(180deg, ${t.brand}, ${t.brandDeep})` : "#8A857C" }}>
                {isB ? "B" : "A"}
              </div>
              <div style={{ ...label, fontSize: 19 }}>{d.label}</div>
            </div>
            <div style={{ fontSize: 34, fontWeight: 700, lineHeight: 1.3 }}>{d.text}</div>
            {isB && won ? <div style={{ marginTop: 14, fontSize: 22, fontWeight: 900, color: t.chipText }}>✓ BETTER</div> : null}
          </div>
        );
      };
      return (
        <div style={{ width: 920, fontFamily, color: t.cardText, opacity: p, transform: `translateY(${(1 - p) * 30}px)` }}>
          {card.question ? (
            <div style={{ display: "flex", justifyContent: "center", marginBottom: 18 }}>
              <div style={{ background: t.cardText, color: t.card, fontSize: 32, fontWeight: 900, padding: "10px 26px", borderRadius: 999 }}>{card.question}</div>
            </div>
          ) : null}
          <div style={{ display: "flex", gap: 18, alignItems: "stretch" }}>
            {col("a")}
            {col("b")}
          </div>
        </div>
      );
    }
    case "phone":
      // the real screen recording inside a phone outline (proof the photo was shot on a phone)
      return (
        <div style={{ opacity: p, transform: `translateY(${(1 - p) * 40}px) scale(${0.92 + 0.08 * p})` }}>
          <div style={{ width: 390, height: 845, borderRadius: 56, padding: 14, background: "#0E0E10", boxShadow: "0 30px 70px rgba(0,0,0,0.35)", border: "3px solid #2A2A2E" }}>
            <div style={{ width: "100%", height: "100%", borderRadius: 44, overflow: "hidden", background: "#000" }}>
              <Sequence from={card.f} layout="none">
                <OffthreadVideo src={staticFile(card.src)} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              </Sequence>
            </div>
          </div>
          {card.label ? <div style={{ ...label, fontSize: 24, textAlign: "center", marginTop: 16, color: t.chipText }}>{card.label}</div> : null}
        </div>
      );
    case "wipe": {
      // before/after slider: a handle sweeps left to right, revealing the AI result over the raw photo
      const w = interpolate(frame, [card.wipeF, card.wipeF + (card.wipeFrames ?? 18)], [0, 100], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
      });
      const H = card.height ?? 900;
      const tag = (txt: string, side: "left" | "right", on: boolean) => (
        <div style={{ position: "absolute", top: 18, [side]: 18, padding: "8px 16px", borderRadius: 999, background: on ? `linear-gradient(180deg, ${t.brand}, ${t.brandDeep})` : "rgba(0,0,0,0.6)", color: "#fff", fontWeight: 900, fontSize: 24, letterSpacing: 1 }}>{txt}</div>
      );
      return (
        <div style={{ width: H * 0.56, height: H, borderRadius: 34, overflow: "hidden", position: "relative", boxShadow: "0 30px 70px rgba(0,0,0,0.3)", opacity: p, transform: `scale(${0.94 + 0.06 * p})` }}>
          <Img src={staticFile(card.before)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
          <div style={{ position: "absolute", inset: 0, clipPath: `inset(0 ${100 - w}% 0 0)` }}>
            <Img src={staticFile(card.after)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          </div>
          {w > 0 && w < 100 ? (
            <div style={{ position: "absolute", top: 0, bottom: 0, left: `${w}%`, width: 6, marginLeft: -3, background: "#fff", boxShadow: "0 0 20px rgba(0,0,0,0.4)" }}>
              <div style={{ position: "absolute", top: "50%", left: -27, width: 60, height: 60, marginTop: -30, borderRadius: 30, background: "#fff", display: "grid", placeItems: "center", fontWeight: 900, fontSize: 26, color: t.cardText }}>⇆</div>
            </div>
          ) : null}
          {tag("INPUT", "left", false)}
          {w > 55 ? tag("OUTPUT", "right", true) : null}
        </div>
      );
    }
    case "prompt": {
      // the prompt types itself; key words become orange chips as they appear
      const n = Math.round(interpolate(frame, [s, s + (card.typeFrames ?? 45)], [0, card.text.length], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
      const shown = card.text.slice(0, n);
      const keys = card.keys ?? [];
      const parts = keys.length ? shown.split(new RegExp(`(${keys.join("|")})`)) : [shown]; // keys are plain words (PRODUCT, LIGHT...)
      return (
        <Shell t={t} p={p} width={900}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 26, fontWeight: 800, marginBottom: 16 }}>
            <Icon name="sparkle" size={32} color={t.brand} />
            {card.title ?? "Prompt"}
          </div>
          <div style={{ background: t.chip, borderRadius: 20, padding: "22px 24px", fontFamily: "Consolas, monospace", fontSize: 44, lineHeight: 1.45, minHeight: 190, whiteSpace: "pre-wrap" }}>
            {parts.map((x, i) =>
              keys.includes(x) ? (
                <span key={i} style={{ background: `linear-gradient(180deg, ${t.brand}, ${t.brandDeep})`, color: "#fff", fontWeight: 900, borderRadius: 8, padding: "0 8px", fontFamily }}>{x}</span>
              ) : (
                <span key={i}>{x}</span>
              ),
            )}
            {n < card.text.length && Math.floor(frame / 8) % 2 === 0 ? <span style={{ color: t.brand }}>▍</span> : null}
          </div>
        </Shell>
      );
    }
    case "tool":
      return (
        <Shell t={t} p={p} width={760}>
          <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
            {card.logo ? (
              <Img src={staticFile(card.logo)} style={{ width: 96, height: 96, borderRadius: 24, objectFit: "contain" }} />
            ) : (
              <div style={{ width: 96, height: 96, borderRadius: 24, background: `linear-gradient(180deg, ${t.brand}, ${t.brandDeep})`, color: "#fff", fontSize: 54, fontWeight: 900, display: "grid", placeItems: "center" }}>
                {card.name.slice(0, 1)}
              </div>
            )}
            <div>
              <div style={{ fontSize: 44, fontWeight: 900 }}>{card.name}</div>
              {card.tagline ? <div style={{ fontSize: 26, fontWeight: 600, color: t.cardMuted }}>{card.tagline}</div> : null}
            </div>
          </div>
          {card.url ? (
            <Stagger frame={frame} at={s + 4} style={{ marginTop: 22 }}>
              <Pill t={t}>
                <Icon name="link" size={22} color={t.chipText} /> {card.url}
              </Pill>
            </Stagger>
          ) : null}
        </Shell>
      );
    case "audio": {
      const bars = 34;
      return (
        <Shell t={t} p={p} width={760}>
          <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
            <div style={{ width: 76, height: 76, borderRadius: 38, background: `linear-gradient(180deg, ${t.brand}, ${t.brandDeep})`, display: "grid", placeItems: "center" }}>
              <Icon name="mic" size={40} color="#fff" />
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 28, fontWeight: 800 }}>{card.name}</div>
              <div style={{ display: "flex", alignItems: "center", gap: 5, height: 56, marginTop: 6 }}>
                {Array.from({ length: bars }, (_, i) => {
                  const h = 0.25 + 0.75 * Math.abs(Math.sin(i * 1.7 + frame / 3) * Math.cos(i * 0.6 - frame / 7));
                  const on = enter(frame, s + i * 0.6, 4);
                  return <div key={i} style={{ width: 9, height: `${h * 100 * on}%`, borderRadius: 5, background: i % 3 ? t.brand : t.brandDeep }} />;
                })}
              </div>
            </div>
            {card.duration ? <div style={{ fontSize: 24, fontWeight: 700, color: t.cardMuted }}>{card.duration}</div> : null}
          </div>
        </Shell>
      );
    }
  }
};
