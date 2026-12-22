// MIT License — Explainer Studio Remotion Root (30fps)
import React from 'react';
import { Composition, Still } from 'remotion';
import { COVER_CONFIG, ExplainerVideo } from './ExplainerVideo';
import { CoverHook, coverHookFrames } from './components/CoverHook';

export const FPS = 30;
export const DURATION_IN_FRAMES = 10 * FPS + coverHookFrames(FPS);

export const Root: React.FC = () => (
  <>
    <Composition
      id="ExplainerVideo"
      component={ExplainerVideo}
      durationInFrames={DURATION_IN_FRAMES}
      fps={FPS}
      width={1920}
      height={1080}
    />
    <Composition
      id="ExplainerVertical"
      component={ExplainerVideo}
      durationInFrames={DURATION_IN_FRAMES}
      fps={FPS}
      width={1080}
      height={1920}
    />
    <Still
      id="ThumbnailYouTube"
      component={CoverHook}
      defaultProps={COVER_CONFIG}
      width={1920}
      height={1080}
    />
    <Still
      id="CoverTikTok"
      component={CoverHook}
      defaultProps={COVER_CONFIG}
      width={1080}
      height={1920}
    />
  </>
);
