import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import type { CastId } from '../types';

export const MascotCast: React.FC<{ cast: CastId; size?: number }> = ({ cast, size = 148 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (cast === 'none') return null;

  const t = frame / Math.max(1, fps);
  const bob = Math.sin(t * 4.4) * 5;
  const tilt = Math.sin(t * 2.2) * 2.4;
  const blink = (t % 3.2) > 3.06 ? 0.16 : 1;
  const talk = Math.abs(Math.sin(t * 15));
  const earDeg = Math.sin(t * 5) * 3;

  return (
    <div style={{ width: size, height: size, transform: `translateY(${bob}px) rotate(${tilt}deg)` }}>
      {cast === 'fox' && (
        <svg viewBox="0 0 120 120" width="100%" height="100%">
          <rect width="120" height="120" fill="#FFF3D6" />
          <g transform={`rotate(${earDeg} 38 40)`}>
            <polygon points="24,52 30,16 54,38" fill="#D95D39" stroke="#111" strokeWidth="3.2" strokeLinejoin="round" />
            <polygon points="31,44 34,26 47,38" fill="#FDE68A" />
          </g>
          <g transform={`rotate(${-earDeg} 82 40)`}>
            <polygon points="96,52 90,16 66,38" fill="#D95D39" stroke="#111" strokeWidth="3.2" strokeLinejoin="round" />
            <polygon points="89,44 86,26 73,38" fill="#FDE68A" />
          </g>
          <ellipse cx="60" cy="68" rx="38" ry="31" fill="#E6643C" stroke="#111" strokeWidth="3.4" />
          <path d="M23 68 Q40 62 60 88 Q80 62 97 68 Q94 98 60 99 Q26 98 23 68 Z" fill="#FFF9EE" />
          <circle cx="44" cy="63" r="4.6" fill="#111" opacity={blink} />
          <circle cx="76" cy="63" r="4.6" fill="#111" opacity={blink} />
          <polygon points="54,75 66,75 60,82" fill="#111" />
          <path d={`M52 86 Q60 ${89 + talk * 6} 68 86`} fill="none" stroke="#111" strokeWidth="2.8" strokeLinecap="round" />
          <polygon points="48,105 60,111 48,117" fill="#2F6F5E" stroke="#111" strokeWidth="2" />
          <polygon points="72,105 60,111 72,117" fill="#2F6F5E" stroke="#111" strokeWidth="2" />
        </svg>
      )}
      {cast === 'owl' && (
        <svg viewBox="0 0 120 120" width="100%" height="100%">
          <rect width="120" height="120" fill="#E8F1EE" />
          <polygon points="28,36 22,18 46,28" fill="#2F5D62" stroke="#1C1917" strokeWidth="3" strokeLinejoin="round" />
          <polygon points="92,36 98,18 74,28" fill="#2F5D62" stroke="#1C1917" strokeWidth="3" strokeLinejoin="round" />
          <circle cx="60" cy="64" r="37" fill="#3B6E73" stroke="#1C1917" strokeWidth="3.4" />
          <ellipse cx="60" cy="78" rx="22" ry="18" fill="#FBF6EC" />
          <circle cx="45" cy="56" r="14" fill="#FFF" stroke="#D97706" strokeWidth="3.2" />
          <circle cx="75" cy="56" r="14" fill="#FFF" stroke="#D97706" strokeWidth="3.2" />
          <line x1="59" y1="56" x2="61" y2="56" stroke="#D97706" strokeWidth="3.2" />
          <circle cx="45" cy="56" r="5" fill="#1C1917" opacity={blink} />
          <circle cx="75" cy="56" r="5" fill="#1C1917" opacity={blink} />
          <polygon points={`54,67 66,67 60,${74 + talk * 4}`} fill="#F59E0B" stroke="#1C1917" strokeWidth="2.4" strokeLinejoin="round" />
          <rect x="30" y="96" width="60" height="18" rx="9" fill="#D95D39" stroke="#1C1917" strokeWidth="2.6" />
        </svg>
      )}
      {cast === 'kiko' && (
        <svg viewBox="0 0 120 120" width="100%" height="100%">
          <rect width="120" height="120" fill="#122B30" />
          <line x1="60" y1="16" x2="60" y2="30" stroke="#A9C2C0" strokeWidth="4" strokeLinecap="round" />
          <circle cx="60" cy="14" r={5.5 + talk * 1.5} fill="#FF9F68" />
          <rect x="20" y="30" width="80" height="68" rx="18" fill="#F4EFE4" stroke="#2EC4B6" strokeWidth="3" />
          <rect x="30" y="42" width="60" height="36" rx="10" fill="#0B191C" />
          <circle cx="48" cy="60" r="5.5" fill="#2EC4B6" opacity={blink} />
          <circle cx="72" cy="60" r="5.5" fill="#2EC4B6" opacity={blink} />
          <rect x={56 - talk * 7} y="65" width={8 + talk * 14} height="4" rx="2" fill="#FF9F68" />
          <circle cx="38" cy="88" r="3.5" fill="#D95D39" />
          <circle cx="50" cy="88" r="3.5" fill="#2EC4B6" />
          <rect x="64" y="85" width="22" height="6" rx="3" fill="#CBD5E1" />
        </svg>
      )}
      {cast === 'cat' && (
        <svg viewBox="0 0 120 120" width="100%" height="100%">
          <rect width="120" height="120" fill="#FDE68A" />
          <g transform={`rotate(${earDeg} 38 40)`}>
            <polygon points="24,52 28,20 52,36" fill="#FFFDF8" stroke="#1C1917" strokeWidth="3.4" strokeLinejoin="round" />
            <polygon points="30,44 33,29 45,37" fill="#FCA5A5" />
          </g>
          <g transform={`rotate(${-earDeg} 82 40)`}>
            <polygon points="96,52 92,20 68,36" fill="#FFFDF8" stroke="#1C1917" strokeWidth="3.4" strokeLinejoin="round" />
            <polygon points="90,44 87,29 75,37" fill="#FCA5A5" />
          </g>
          <ellipse cx="60" cy="68" rx="38" ry="33" fill="#FFFDF8" stroke="#1C1917" strokeWidth="3.4" />
          <circle cx="44" cy="63" r="4.8" fill="#1C1917" opacity={blink} />
          <circle cx="76" cy="63" r="4.8" fill="#1C1917" opacity={blink} />
          <polygon points="56,70 64,70 60,75" fill="#D95D39" />
          <path d={`M51 79 Q55.5 ${83 + talk * 3} 60 79 Q64.5 ${83 + talk * 3} 69 79`} fill="none" stroke="#1C1917" strokeWidth="2.6" strokeLinecap="round" />
          <rect x="34" y="99" width="52" height="14" rx="7" fill="#D95D39" stroke="#1C1917" strokeWidth="2.6" />
          <circle cx="60" cy="108" r="5" fill="#FBBF24" stroke="#1C1917" strokeWidth="2" />
        </svg>
      )}
    </div>
  );
};
