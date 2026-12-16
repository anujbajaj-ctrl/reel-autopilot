import React from "react";
import { Composition } from "remotion";
import { FacelessReel, calculateFacelessMetadata, type FacelessProps } from "./faceless/FacelessReel";

// Size and length come from public/faceless/<slug>/timeline.json, written by scripts/faceless/make.mjs.
export const RemotionRoot: React.FC = () => (
  <Composition
    id="Faceless"
    component={FacelessReel}
    calculateMetadata={calculateFacelessMetadata}
    durationInFrames={300}
    fps={30}
    width={1080}
    height={1920}
    defaultProps={{ slug: "demo" } as FacelessProps}
  />
);
