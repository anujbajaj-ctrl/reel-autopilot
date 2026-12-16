// Shapes of the resolved timeline that scripts/faceless/make.mjs writes to public/faceless/<slug>/timeline.json.
// The Remotion side only renders this file; every timing decision is made (and can be inspected) in the JSON.

export type WordStyle = "plain" | "accent" | "ink" | "pop";

export type Word = {
  text: string;
  style: WordStyle;
  /** Frame the word starts appearing (already includes the small lead before the voice). */
  f: number;
  /** Force a line break before this word. */
  br?: boolean;
  /** Optional built-in icon drawn just before the word. */
  icon?: string;
  /** Keep on the same line as the previous word (later words of one [multi word] bracket). */
  glue?: boolean;
  /** Studio style: caption chunk this word belongs to (2-3 words shown together). */
  chunk?: number;
};

export type CardBase = { f: number };

export type Card = CardBase &
  (
    | { type: "chat"; app?: string; name: string; tag?: string; time?: string; text: string; from?: "them" | "me" }
    | { type: "table"; title: string; icon?: string; badge?: string; cells: { label: string; value: string; mono?: boolean }[] }
    | { type: "ai"; title?: string; lines: string[] }
    | { type: "list"; title?: string; items: string[]; itemFrames?: number[] }
    | { type: "stat"; value: string; label: string }
    | { type: "comment"; keyword: string; note?: string; icon?: string }
    | { type: "follow"; handle: string; button?: string; note?: string }
    | { type: "image"; src: string; caption?: string; height?: number; width?: number; fit?: "cover" | "contain" }
    | { type: "tool"; name: string; url?: string; logo?: string; tagline?: string }
    | { type: "audio"; name: string; duration?: string }
    | { type: "gallery"; images: string[]; caption?: string }
    | { type: "poll"; question: string; options: string[]; optionFrames?: number[]; footer?: string }
    | { type: "tabs"; count: number; label?: string }
    | { type: "timer"; from: number; to: number; rollF: number; rollFrames?: number; label?: string }
    | { type: "phone"; src: string; label?: string }
    | { type: "wipe"; before: string; after: string; wipeF: number; wipeFrames?: number; height?: number }
    | { type: "prompt"; text: string; keys?: string[]; typeFrames?: number; title?: string }
    | { type: "compare"; a: { label: string; text: string }; b: { label: string; text: string }; bF: number; winF?: number; question?: string }
  );

/** Clean style: one big visual per scene. Every `f` is a frame make.mjs resolved from an `at` word number. */
export type Tone = "red" | "brand" | "green";
export type Pill = { text: string; icon?: string; tone?: Tone; side?: "left" | "right"; f: number };
export type Item = { text: string; label?: string; icon?: string; tone?: Tone; f?: number };
export type CleanCard = CardBase &
  (
    | { type: "board"; label: string; title: string; value: string; items?: Item[] }
    | { type: "phone"; title?: string; sub?: string; messages: { from: "me" | "ai"; text: string; tone?: Tone; f?: number }[]; pills?: Pill[] }
    | { type: "copy"; title: string; text: string; copyF?: number }
    | { type: "list"; title: string; icon?: string; items: Item[] }
    | { type: "compare"; a: { label: string; text: string }; b: { label: string; text: string }; bF?: number; winF?: number }
    | { type: "flow"; items: Item[] }
  );

/** Overlays on the centre visual. `f` = frame it lands. */
export type Stamp = { text: string; tone?: Tone; f: number };
export type Strike = { f: number };

export type Scene = {
  id: string;
  startF: number;
  endF: number;
  /** Text sits inside a white card that grows as words land (the hook look). */
  boxed?: boolean;
  /** Font-size multiplier for this scene's text (1 = default). */
  size?: number;
  words: Word[];
  card?: Card | CleanCard;
  // ---- studio style only
  bg?: "dark" | "light" | "brand";
  /** Top title; *word* = serif italic. Not spoken. */
  title?: string;
  /** Huge faint outline word behind the visual. */
  ghost?: string;
  /** "01 / 03" -> STEP pill. */
  step?: string;
  stamp?: Stamp;
  strike?: Strike;
  /** Cartoon presenter that pops in (public/faceless/character/<src>). */
  character?: { src: string; f: number; side?: "left" | "right" };
  /** Full-screen image behind the section (slow zoom), e.g. the finished ad on the hook. */
  hero?: { src: string };
  /** End card: wordmark + follow button (button flips to "Following" at followF). */
  end?: { name: string; tagline?: string; note?: string; followF: number };
  /** Clean style: numbered ticket above the headline. */
  ticket?: { n: number; name: string };
};

export type Timeline = {
  slug: string;
  fps: number;
  width: number;
  height: number;
  durationInFrames: number;
  theme: "paper" | "charcoal";
  /** "clean" (pale page, headline that fills in; the default), "studio" (sectioned UI look) or "kinetic" (big words). */
  style?: "kinetic" | "studio" | "clean";
  /** Clean style: "blue" or "orange". */
  accent?: string;
  handle?: string;
  /** 2-3 hex colours for the background mesh / bokeh (defaults to brand orange + blue + sage). */
  palette?: string[];
  meter?: { label: string; icon?: string; from: number; to: number; format?: "pct" | "clock"; keys?: [number, number][] };
  /** Audio file under public/, or null for a silent render. */
  audio: string | null;
  scenes: Scene[];
};
