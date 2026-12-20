import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { CastId, DeckCard, WorldId } from '../types';
import { WORLD_THEMES } from '../types';
import { MascotCast } from './MascotCast';

interface Token {
  text: string;
  em: boolean;
  hi: boolean;
}

function parseTokens(src: string): Token[] {
  const out: Token[] = [];
  const re = /\[\*([^\]]+)\*\]|\[([^\]]+)\]|\*([^*]+)\*|([^\s[\]*]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src)) !== null) {
    if (m[1] !== undefined) out.push({ text: m[1].trim(), em: true, hi: true });
    else if (m[2] !== undefined) out.push({ text: m[2].trim(), em: false, hi: true });
    else if (m[3] !== undefined) out.push({ text: m[3].trim(), em: true, hi: false });
    else if (m[4] !== undefined) out.push({ text: m[4], em: false, hi: false });
  }
  return out;
}

export const DeckCaption: React.FC<{ world: WorldId; text: string; localFrame: number; localTotal: number }> = ({
  world,
  text,
  localFrame,
  localTotal,
}) => {
  const { fps } = useVideoConfig();
  const theme = WORLD_THEMES[world];
  const tokens = parseTokens(text);
  const lp = localFrame / Math.max(1, localTotal);

  const containerStyle: React.CSSProperties =
    world === 'swiss-poster'
      ? {
          position: 'absolute',
          top: 204,
          left: 68,
          right: 248,
          height: 220,
          borderTop: `4px solid ${theme.ink}`,
          paddingTop: 18,
          display: 'flex',
          alignItems: 'center',
        }
      : {
          position: 'absolute',
          top: 1286,
          left: 72,
          right: 72,
          height: 186,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        };

  return (
    <div style={containerStyle}>
      <div
        style={{
          display: 'inline-flex',
          flexWrap: 'wrap',
          justifyContent: world === 'swiss-poster' ? 'flex-start' : 'center',
          alignItems: 'baseline',
          gap: '10px 13px',
          fontSize: world === 'glass-deck' ? 46 : 50,
          fontWeight: world === 'swiss-poster' ? 900 : 700,
          lineHeight: 1.26,
          color: theme.ink,
          ...(world === 'glass-deck'
            ? {
                padding: '20px 30px',
                borderRadius: 28,
                background: 'rgba(7,20,23,0.74)',
                border: '1.5px solid rgba(255,255,255,0.18)',
              }
            : {}),
        }}
      >
        {tokens.map((tk, i) => {
          const delay = Math.round((i / Math.max(1, tokens.length)) * localTotal * 0.42);
          const sp = spring({ frame: Math.max(0, localFrame - delay), fps, config: { damping: 16, stiffness: 180 } });
          const isPunct = !tk.hi && /^[,.;:!?]+$/.test(tk.text);
          const wipe = interpolate(lp, [i / Math.max(1, tokens.length) * 0.42, i / Math.max(1, tokens.length) * 0.42 + 0.18], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
          return (
            <span
              key={`${i}-${tk.text}`}
              style={{
                position: 'relative',
                display: 'inline-block',
                marginLeft: isPunct ? -10 : 0,
                opacity: interpolate(sp, [0, 1], [0.25, 1]),
                transform: world === 'swiss-poster' ? `translateY(${(1 - sp) * 24}px)` : `scale(${0.95 + 0.05 * sp})`,
                fontFamily: tk.em ? 'Georgia, "Times New Roman", serif' : 'inherit',
                fontStyle: tk.em ? 'italic' : 'normal',
                fontWeight: tk.em ? 500 : undefined,
                color:
                  tk.hi && world === 'swiss-poster'
                    ? '#F2EFE9'
                    : tk.hi && world === 'glass-deck'
                      ? theme.accent
                      : tk.em
                        ? world === 'glass-deck'
                          ? theme.accent2
                          : theme.accent
                        : theme.ink,
                background:
                  tk.hi && world === 'swiss-poster'
                    ? theme.ink
                    : tk.hi && world === 'glass-deck'
                      ? theme.highlight
                      : undefined,
                padding: tk.hi ? '2px 13px' : undefined,
                borderRadius: tk.hi && world === 'glass-deck' ? 12 : undefined,
              }}
            >
              {tk.hi && world === 'desk-journal' && (
                <span
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    bottom: 4,
                    height: '76%',
                    background: theme.highlight,
                    borderRadius: 6,
                    zIndex: -1,
                    transform: `scaleX(${wipe})`,
                    transformOrigin: 'left center',
                  }}
                />
              )}
              {tk.text}
            </span>
          );
        })}
      </div>
    </div>
  );
};

export const DeckChrome: React.FC<{
  world: WorldId;
  cast: CastId;
  cards: DeckCard[];
  activeIdx: number;
}> = ({ world, cast, cards, activeIdx }) => {
  const frame = useCurrentFrame();
  const { durationInFrames, fps } = useVideoConfig();
  const theme = WORLD_THEMES[world];
  const gp = frame / Math.max(1, durationInFrames);
  const active = cards[activeIdx] || cards[0];
  const sec = Math.floor(frame / Math.max(1, fps));
  const numStr = String(activeIdx + 1).padStart(2, '0');
  const totStr = String(cards.length).padStart(2, '0');

  if (world === 'desk-journal') {
    return (
      <>
        <div style={{ position: 'absolute', top: 196, left: 68, right: 68, display: 'flex', gap: 10 }}>
          {cards.map((c, i) => (
            <div
              key={c.id}
              style={{
                flex: 1,
                padding: '14px 10px 18px',
                borderRadius: '16px 16px 6px 6px',
                background: i === activeIdx ? theme.accent : i < activeIdx ? '#FFFFFF' : theme.surfaceAlt,
                color: i === activeIdx ? '#FFFFFF' : i < activeIdx ? theme.ink : theme.muted,
                border: `2px solid ${i === activeIdx ? theme.ink : theme.border}`,
                borderBottom: `3px solid ${theme.ink}`,
                textAlign: 'center',
                fontSize: 20,
                fontWeight: 800,
                transform: i === activeIdx ? 'translateY(-10px)' : 'none',
                overflow: 'hidden',
                whiteSpace: 'nowrap',
                textOverflow: 'ellipsis',
              }}
            >
              {String(i + 1).padStart(2, '0')} · {c.tab}
            </div>
          ))}
        </div>
        {cast !== 'none' && (
          <div style={{ position: 'absolute', top: 298, right: 86, borderRadius: '50%', overflow: 'hidden', border: `4px solid ${theme.ink}`, boxShadow: '6px 8px 0 rgba(28,25,23,0.14)', zIndex: 40 }}>
            <MascotCast cast={cast} size={150} />
          </div>
        )}
      </>
    );
  }

  if (world === 'swiss-poster') {
    return (
      <>
        {cast !== 'none' && (
          <div style={{ position: 'absolute', top: 204, right: 68, border: `4px solid ${theme.ink}`, borderRadius: 4, overflow: 'hidden', boxShadow: `6px 6px 0 ${theme.ink}` }}>
            <MascotCast cast={cast} size={152} />
          </div>
        )}
        <div style={{ position: 'absolute', top: 1418, left: 68, right: 68, borderTop: `4px solid ${theme.ink}`, paddingTop: 18 }}>
          <div style={{ display: 'flex', gap: 10, height: 14, marginBottom: 14 }}>
            {cards.map((c, i) => (
              <div
                key={c.id}
                style={{
                  flex: 1,
                  border: `2px solid ${theme.ink}`,
                  background: i === activeIdx ? theme.accent : i < activeIdx ? theme.ink : 'rgba(17,17,17,0.14)',
                }}
              />
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 24, fontWeight: 800, color: theme.ink }}>
            <span>CHƯƠNG {numStr} / {totStr} · {active?.tab.toUpperCase()}</span>
            <span>{String(Math.floor(sec / 60)).padStart(2, '0')}:{String(sec % 60).padStart(2, '0')}</span>
          </div>
        </div>
      </>
    );
  }

  return (
    <div style={{ position: 'absolute', top: 204, left: 72, right: 72, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 16, padding: '12px 26px 12px 14px', borderRadius: 999, background: 'rgba(255,255,255,0.08)', border: '1.5px solid rgba(255,255,255,0.2)', color: theme.ink, fontSize: 25, fontWeight: 700 }}>
        <svg width="52" height="52" viewBox="0 0 54 54">
          <circle cx="27" cy="27" r="22" fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="5" />
          <circle cx="27" cy="27" r="22" fill="none" stroke={theme.accent} strokeWidth="5" strokeLinecap="round" strokeDasharray={138.2} strokeDashoffset={138.2 * (1 - gp)} transform="rotate(-90 27 27)" />
        </svg>
        <span>THẺ {numStr}/{totStr} · {active?.tab}</span>
      </div>
      {cast !== 'none' && (
        <div style={{ borderRadius: 28, overflow: 'hidden', border: '2px solid rgba(46,196,182,0.55)' }}>
          <MascotCast cast={cast} size={114} />
        </div>
      )}
    </div>
  );
};
