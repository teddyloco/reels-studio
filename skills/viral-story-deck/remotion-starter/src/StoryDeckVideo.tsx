import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { DeckCard, StoryDeckProps, WorldId } from './types';
import { WORLD_THEMES } from './types';
import { DeckCaption, DeckChrome } from './components/DeckChrome';

const CardBody: React.FC<{ world: WorldId; card: DeckCard; localFrame: number; localTotal: number }> = ({
  world,
  card,
  localFrame,
  localTotal,
}) => {
  const { fps } = useVideoConfig();
  const theme = WORLD_THEMES[world];
  const enter = spring({ frame: localFrame, fps, config: { damping: 16, stiffness: 150 } });
  const exitStart = Math.max(0, localTotal - 10);
  const exit = interpolate(localFrame, [exitStart, localTotal], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  let transform = '';
  if (world === 'desk-journal') {
    transform = `translate(${(1 - enter) * 90 - exit * 100}px, ${(1 - enter) * 60 - exit * 70}px) rotate(${(1 - enter) * 3.5 - exit * 4.5}deg)`;
  } else if (world === 'swiss-poster') {
    transform = `translateX(${(1 - enter) * 180 - exit * 200}px)`;
  } else {
    transform = `translate(${-exit * 220}px, ${(1 - enter) * 44 - exit * 130}px) rotate(${-exit * 8.5}deg) scale(${0.94 + 0.06 * enter})`;
  }

  return (
    <div
      style={{
        width: '100%',
        minHeight: 690,
        background: theme.surface,
        border: `${world === 'swiss-poster' ? 3.5 : 2.5}px solid ${theme.border}`,
        borderRadius: theme.radius,
        padding: '48px 46px',
        boxShadow:
          world === 'swiss-poster'
            ? `10px 10px 0 ${theme.ink}`
            : world === 'glass-deck'
              ? '0 32px 68px rgba(0,0,0,0.46)'
              : '12px 14px 0 rgba(28,25,23,0.085)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: 28,
        opacity: enter * (1 - exit),
        transform,
      }}
    >
      <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: '0.14em', textTransform: 'uppercase', color: theme.accent }}>
        {card.kicker || card.tab}
      </div>

      <h1
        style={{
          fontSize: world === 'desk-journal' ? 62 : 58,
          fontWeight: 900,
          lineHeight: 1.12,
          letterSpacing: '-0.025em',
          color: theme.ink,
          margin: 0,
          fontFamily: world === 'desk-journal' ? 'Georgia, "Times New Roman", serif' : 'inherit',
        }}
      >
        {card.headline}
      </h1>

      {card.body && (
        <p style={{ fontSize: 30, lineHeight: 1.42, color: theme.muted, margin: 0, fontWeight: 500 }}>
          {card.body}
        </p>
      )}

      {card.kind === 'bars' && Array.isArray(card.bars) && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {card.bars.map((b, i) => {
            const bw = spring({ frame: Math.max(0, localFrame - i * 6), fps, config: { damping: 18, stiffness: 120 } });
            return (
              <div key={b.label}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 24, fontWeight: 800, marginBottom: 8 }}>
                  <span>{b.label}</span>
                  <span style={{ color: theme.accent }}>{b.text}</span>
                </div>
                <div style={{ height: 28, borderRadius: theme.radius, background: theme.surfaceAlt, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${b.value * bw}%`, background: theme.accent }} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {card.kind === 'before-after' && card.before && card.after && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
          <div style={{ padding: 26, borderRadius: theme.radius, background: theme.surfaceAlt, border: `2px solid ${theme.border}` }}>
            <div style={{ fontSize: 19, fontWeight: 900, color: theme.muted }}>{card.before.label}</div>
            <div style={{ fontSize: 56, fontWeight: 900, margin: '10px 0' }}>{card.before.value}</div>
            <div style={{ fontSize: 22, color: theme.muted }}>{card.before.note}</div>
          </div>
          <div style={{ padding: 26, borderRadius: theme.radius, background: theme.surfaceAlt, border: `3px solid ${theme.accent}` }}>
            <div style={{ fontSize: 19, fontWeight: 900, color: theme.accent }}>{card.after.label}</div>
            <div style={{ fontSize: 56, fontWeight: 900, color: theme.accent, margin: '10px 0' }}>{card.after.value}</div>
            <div style={{ fontSize: 22, color: theme.muted }}>{card.after.note}</div>
          </div>
        </div>
      )}

      {Array.isArray(card.items) && card.items.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {card.items.map((it, i) => {
            const on = localFrame >= i * 8 + 6;
            return (
              <div key={it} style={{ display: 'flex', gap: 14, alignItems: 'center', fontSize: 26, fontWeight: 700, padding: '12px 16px', borderRadius: theme.radius, background: theme.surfaceAlt }}>
                <span style={{ width: 34, height: 34, borderRadius: 8, background: on ? theme.accent : 'transparent', border: `3px solid ${on ? theme.accent : theme.border}`, color: theme.accentText, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, fontWeight: 900 }}>
                  {on ? '✓' : ''}
                </span>
                <span>{it}</span>
              </div>
            );
          })}
        </div>
      )}

      {card.badge && (
        <div
          style={{
            alignSelf: 'flex-start',
            padding: '14px 28px',
            borderRadius: world === 'swiss-poster' ? 4 : 999,
            background: theme.accent,
            color: theme.accentText,
            fontSize: 26,
            fontWeight: 900,
          }}
        >
          {card.badge}
        </div>
      )}
    </div>
  );
};

export const StoryDeckVideo: React.FC<StoryDeckProps> = ({ world, cast, cards }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const theme = WORLD_THEMES[world];

  let cursor = 0;
  let activeIdx = 0;
  let localFrame = 0;
  let localTotal = 90;
  for (let i = 0; i < cards.length; i++) {
    const durF = Math.max(15, Math.round(cards[i].durationSec * fps));
    if (frame >= cursor && (frame < cursor + durF || i === cards.length - 1)) {
      activeIdx = i;
      localFrame = frame - cursor;
      localTotal = durF;
      break;
    }
    cursor += durF;
  }
  const active = cards[activeIdx] || cards[0];

  const bgImage =
    world === 'desk-journal'
      ? 'repeating-linear-gradient(to bottom, transparent 0px, transparent 54px, rgba(120,96,72,0.09) 54px, rgba(120,96,72,0.09) 56px)'
      : world === 'glass-deck'
        ? 'radial-gradient(circle at 20% 18%, rgba(46,196,182,0.28) 0%, transparent 48%), radial-gradient(circle at 86% 74%, rgba(255,159,104,0.22) 0%, transparent 48%)'
        : 'none';

  return (
    <AbsoluteFill style={{ backgroundColor: theme.bg, backgroundImage: bgImage, color: theme.ink, fontFamily: '"Be Vietnam Pro", "Inter", system-ui, -apple-system, sans-serif' }}>
      <DeckChrome world={world} cast={cast} cards={cards} activeIdx={activeIdx} />
      <div style={{ position: 'absolute', top: world === 'swiss-poster' ? 464 : 382, left: 72, right: 72, height: 860, display: 'flex', alignItems: 'center' }}>
        {active && <CardBody world={world} card={active} localFrame={localFrame} localTotal={localTotal} />}
      </div>
      {active && <DeckCaption world={world} text={active.caption} localFrame={localFrame} localTotal={localTotal} />}
    </AbsoluteFill>
  );
};
