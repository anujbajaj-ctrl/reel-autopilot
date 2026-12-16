import { Easing, interpolate } from "remotion";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const easeOut = Easing.out(Easing.cubic);

/** 0 -> 1 over `dur` frames starting at `start`, eased out. */
export const enter = (frame: number, start: number, dur = 7) =>
  interpolate(frame, [start, start + dur], [0, 1], { ...clamp, easing: easeOut });

/** 1 -> 0 over the last `dur` frames before `end`. */
export const exit = (frame: number, end: number, dur = 6) =>
  interpolate(frame, [end - dur, end], [1, 0], { ...clamp, easing: Easing.in(Easing.cubic) });

/**
 * The reference reel's word entrance: fades in out of a blur while settling from slightly larger.
 * Returns style for the moving wrapper.
 */
export const revealStyle = (p: number, big: boolean): React.CSSProperties => ({
  opacity: p,
  filter: p < 1 ? `blur(${(1 - p) * (big ? 14 : 8)}px)` : undefined,
  transform: `translateY(${(1 - p) * 10}px) scale(${1 + (1 - p) * (big ? 0.28 : 0.12)})`,
});
