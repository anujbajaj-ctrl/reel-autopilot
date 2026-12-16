import { loadFont } from "@remotion/google-fonts/Inter";
import type { WordStyle } from "./types";

// Inter is the brand font (CLAUDE.md, section 01). Heavy weights carry the kinetic type.
export const { fontFamily } = loadFont("normal", {
  weights: ["500", "600", "700", "800", "900"],
  subsets: ["latin"],
});

export type Theme = {
  bg: string;
  /** Small connecting words ("aur uska", "ka"). */
  plain: string;
  /** Big emphasis words, three variants so a line is not one flat colour. */
  accent: string; // brand orange, gradient
  ink: string; // charcoal / white
  pop: string; // second accent
  shadow: string;
  card: string;
  cardBorder: string;
  cardShadow: string;
  cardText: string;
  cardMuted: string;
  chip: string;
  chipText: string;
  brand: string; // solid brand orange for buttons, icons
  brandDeep: string;
};

// Brand: warm orange #F5A623. On off-white it needs a darker partner for contrast, so big orange words are a
// vertical gradient from #F5A623 down to #E07B0A with a soft shadow (still reads as the brand orange).
export const THEMES: Record<"paper" | "charcoal", Theme> = {
  paper: {
    bg: "faceless/bg-paper.png",
    plain: "#33312E",
    accent: "linear-gradient(180deg, #F5A623 0%, #E07B0A 100%)",
    ink: "#1E1D1B",
    pop: "linear-gradient(180deg, #FF8A3D 0%, #E8590C 100%)",
    shadow: "0 6px 18px rgba(60,40,10,0.16)",
    card: "#FFFFFF",
    cardBorder: "rgba(30,29,27,0.07)",
    cardShadow: "0 24px 60px rgba(40,30,15,0.13), 0 4px 12px rgba(40,30,15,0.06)",
    cardText: "#1E1D1B",
    cardMuted: "#8A857C",
    chip: "#FBF6EE",
    chipText: "#B9650A",
    brand: "#F5A623",
    brandDeep: "#D9780A",
  },
  charcoal: {
    bg: "faceless/bg-charcoal.png",
    plain: "#D9D6D0",
    accent: "linear-gradient(180deg, #FFC15A 0%, #F5A623 100%)",
    ink: "#FFFFFF",
    pop: "linear-gradient(180deg, #FFB37A 0%, #FF7A2E 100%)",
    shadow: "0 6px 22px rgba(0,0,0,0.45)",
    card: "#232325",
    cardBorder: "rgba(255,255,255,0.08)",
    cardShadow: "0 24px 60px rgba(0,0,0,0.45)",
    cardText: "#F4F2EE",
    cardMuted: "#9A968F",
    chip: "#2E2B27",
    chipText: "#F5A623",
    brand: "#F5A623",
    brandDeep: "#D9780A",
  },
};

/** CSS for one word style. Gradients are painted into the glyphs with background-clip. */
export const wordCss = (t: Theme, style: WordStyle): React.CSSProperties => {
  const paint = style === "plain" ? t.plain : style === "ink" ? t.ink : style === "accent" ? t.accent : t.pop;
  const isGradient = paint.startsWith("linear-gradient");
  return isGradient
    ? {
        backgroundImage: paint,
        WebkitBackgroundClip: "text",
        backgroundClip: "text",
        color: "transparent",
        // drop-shadow (not text-shadow) because text-shadow would paint over a transparent gradient fill
        filter: `drop-shadow(${t.shadow.replace(/^0 /, "0px ")})`,
      }
    : { color: paint, textShadow: style === "plain" ? "none" : t.shadow };
};

// Instagram 9:16 safe area (px at 1080x1920): keep text out of the top bar and the caption/buttons zone.
export const SAFE = { top: 260, bottom: 1480, side: 80 };
