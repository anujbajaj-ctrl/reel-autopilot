import React from "react";
import { AbsoluteFill, Audio, Img, staticFile, useCurrentFrame, type CalculateMetadataFunction } from "remotion";
import { CleanReel } from "./clean/Clean";
import { SceneView } from "./SceneView";
import { StudioReel } from "./studio/Studio";
import { THEMES } from "./theme";
import type { Timeline } from "./types";

export type FacelessProps = { slug: string; timeline?: Timeline };

/** Loads public/faceless/<slug>/timeline.json (written by scripts/faceless/make.mjs) and sizes the composition. */
export const calculateFacelessMetadata: CalculateMetadataFunction<FacelessProps> = async ({ props }) => {
  const res = await fetch(staticFile(`faceless/${props.slug}/timeline.json`));
  if (!res.ok) throw new Error(`No timeline for "${props.slug}". Run: node scripts/faceless/make.mjs ${props.slug}`);
  const timeline = (await res.json()) as Timeline;
  return {
    durationInFrames: timeline.durationInFrames,
    fps: timeline.fps,
    width: timeline.width,
    height: timeline.height,
    props: { ...props, timeline },
  };
};

export const FacelessReel: React.FC<FacelessProps> = ({ timeline }) => {
  const frame = useCurrentFrame();
  if (!timeline) return null;
  if (timeline.style === "clean") return <CleanReel tl={timeline} />;
  if (timeline.style === "studio") return <StudioReel tl={timeline} />;
  const t = THEMES[timeline.theme] ?? THEMES.paper;
  return (
    <AbsoluteFill style={{ backgroundColor: timeline.theme === "charcoal" ? "#18181a" : "#f3f0ea" }}>
      <Img src={staticFile(t.bg)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
      {/* Scene frames in the JSON are absolute, so a scene is simply on screen between its startF and endF. */}
      {timeline.scenes.map((s) => (frame >= s.startF && frame < s.endF ? <SceneView key={s.id} scene={s} t={t} /> : null))}
      {timeline.audio ? <Audio src={staticFile(timeline.audio)} /> : null}
    </AbsoluteFill>
  );
};
