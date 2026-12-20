// MIT License — Reels Studio Explainer Starter
import React from 'react';
import { AbsoluteFill, Sequence, useVideoConfig } from 'remotion';
import { TransitionSeries, linearTiming } from '@remotion/transitions';
import { fade } from '@remotion/transitions/fade';
import {
  AtlasCanvas,
  AccentFrame,
  BigMetric,
  FactCard,
  SourceBar,
} from './components/AtlasPrimitives';
import { BrandWatermark } from './components/BrandWatermark';
import { CoverHook, COVER_FADE_OVERLAP, coverHookFrames, type CoverHookProps } from './components/CoverHook';
import { InkSketchOverlay, SKETCH_LIGHT_THEME, type SketchBuildFn } from './sketch';
import { SoundTrack } from './audio/SoundTrack';

export const COVER_CONFIG: CoverHookProps = {
  kicker: 'EXPLAINER STUDIO',
  title: 'AI AGENT TỰ LÀM VIỆC',
  highlight: 'TỰ LÀM VIỆC',
  backgroundColor: '#0B2239',
  accentColor: '#FFCC00',
};

const demoSketch: SketchBuildFn = (k) => {
  let t = 0.5;
  t = k.oval(512, 460, 220, 120, { rot: -0.08 }, t, 0.7);
  t = k.curvedArrow([[220, 320], [340, 340], [430, 380]], {}, t + 0.1, 0.6);
  const w = k.measureText('Lõi tự chủ', 54);
  k.markerWash([[560, 260], [560 + w + 24, 256], [560 + w + 28, 320], [556, 324]], {}, t + 0.1, 0.35);
  k.handwrite('Lõi tự chủ', 568, 308, 54, { layer: 'accent' }, t + 0.15, 0.8);
};

export const ExplainerVideo: React.FC<{ bgmSrc?: string }> = ({ bgmSrc = '' }) => {
  const { fps, width, height } = useVideoConfig();
  const hookFrames = coverHookFrames(fps);
  const vertical = height > width;

  return (
    <AbsoluteFill style={{ backgroundColor: '#0B2239' }}>
      <Sequence from={0} durationInFrames={hookFrames + COVER_FADE_OVERLAP}>
        <CoverHook {...COVER_CONFIG} durationInFrames={hookFrames + COVER_FADE_OVERLAP} />
      </Sequence>

      <Sequence from={hookFrames}>
        <TransitionSeries>
          <TransitionSeries.Sequence durationInFrames={140}>
            <AtlasCanvas mode="light" kicker="MẪU KHỞI ĐỘNG" headline="KIẾN TRÚC VIDEO SẠCH">
              <div
                style={{
                  position: 'absolute',
                  left: vertical ? 180 : 100,
                  top: vertical ? 360 : 240,
                  width: 720,
                  height: vertical ? 560 : 720,
                }}
              >
                <InkSketchOverlay width={720} height={vertical ? 560 : 720} theme={SKETCH_LIGHT_THEME} build={demoSketch} />
              </div>
              <FactCard
                heading="Thành phần cốt lõi"
                items={['Khung Editorial 16:9 / 9:16', 'Lớp phác thảo chì tiếng Việt', 'Âm thanh ducking tự động']}
                left={vertical ? 90 : undefined}
                right={vertical ? undefined : 90}
                top={vertical ? 980 : 320}
                width={vertical ? 900 : undefined}
              />
              <BigMetric
                target={30}
                suffix="fps"
                label="Chuyển động Remotion mượt"
                left={vertical ? 90 : undefined}
                right={vertical ? undefined : 90}
                top={vertical ? 1380 : 650}
              />
              <SourceBar text="Reels Studio · Mẫu khởi tạo MIT" />
              <AccentFrame />
            </AtlasCanvas>
          </TransitionSeries.Sequence>
          <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: 12 })} />
          <TransitionSeries.Sequence durationInFrames={120}>
            <AtlasCanvas mode="dark" kicker="SẴN SÀNG SẢN XUẤT" headline="THAY NỘI DUNG CỦA BẠN">
              <FactCard
                dark
                heading="Bước tiếp theo"
                items={['Nạp narration.wav + subtitles.json', 'Đặt ảnh vào public/plates/', 'Chạy npm run render']}
                left={80}
                top={320}
                width={760}
              />
              <SourceBar dark text="example.com" />
            </AtlasCanvas>
          </TransitionSeries.Sequence>
        </TransitionSeries>
      </Sequence>

      {bgmSrc ? <SoundTrack src={bgmSrc} /> : null}
      <BrandWatermark />
    </AbsoluteFill>
  );
};
