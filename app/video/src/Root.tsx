import React from "react";
import { Composition } from "remotion";
import { Egitim, ScenePlan } from "./Egitim";
import sample from "../public/ram/scene_tr.json";

// Sahne planı --props ile verilir; burada sadece Studio önizlemesi için varsayılan.
export const Root: React.FC = () => (
  <Composition
    id="Egitim"
    component={Egitim}
    width={1280}
    height={720}
    fps={30}
    durationInFrames={300}
    defaultProps={sample as unknown as ScenePlan}
    calculateMetadata={({ props }) => ({ durationInFrames: props.total_frames, fps: props.fps })}
  />
);
