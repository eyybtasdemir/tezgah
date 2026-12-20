import React from "react";
import { Composition } from "remotion";
import { Egitim, ScenePlan } from "./Egitim";
import { Egitim3D, Plan3D } from "./Egitim3D";
import sample from "../public/ram/scene_tr.json";
import sample3d from "../public/ram_claude/scene_3d.json";

// Sahne planı --props ile verilir; burada sadece Studio önizlemesi için varsayılan.
export const Root: React.FC = () => (
  <>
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
    <Composition
      id="Egitim3D"
      component={Egitim3D}
      width={1920}
      height={1080}
      fps={30}
      durationInFrames={300}
      defaultProps={sample3d as unknown as Plan3D}
      calculateMetadata={({ props }) => ({ durationInFrames: props.total_frames, fps: props.fps })}
    />
  </>
);
