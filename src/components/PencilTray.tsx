/**
 * Custom Peeking Colored-Pencil Swatch Tray (zero native OS text elements).
 * - Illustrated sharpened wooden colored pencils (>=44x44px tap slots)
 * - Active pencil physically rises with cast shadow
 * - Color-by-Number vs Free-Color segmented ink toggle
 * - By Number: per-color SVG progress rings + numbered badges + 1-tap Find Remaining pulse
 * - Free Color: pure unnumbered artist pencils (compact 16-pigment Artist Tin or scroll arrows) + active pigment label
 */

import React, { useRef } from 'react';
import type { FoleyCueId, FoleyPlayOptions } from '../contracts/audio';
import type {
  ColoringSwatch,
  KeyboardEventPayload,
  ShellKeyboardSpec,
} from '../contracts/puzzle';

export interface PencilTrayProps {
  spec: ShellKeyboardSpec;
  onEmit: (event: KeyboardEventPayload) => void;
  onPlayFoley: (cue: FoleyCueId, options?: FoleyPlayOptions) => void;
}

function getContrastInk(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#1C1B19';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  // Relative sRGB perceived brightness
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.58 ? '#1C1B19' : '#FAF7F0';
}

export const PencilTray: React.FC<PencilTrayProps> = ({
  spec,
  onEmit,
  onPlayFoley,
}) => {
  const rackRef = useRef<HTMLDivElement | null>(null);
  const palette: ColoringSwatch[] = spec.palette ?? [];
  const activeColorIndex = spec.activeColorIndex ?? palette[0]?.index ?? 0;
  const coloringMode = spec.coloringMode ?? 'by-number';
  const isFreeMode = coloringMode === 'free';
  const progressMap = spec.colorProgress ?? {};
  const activeSwatch =
    palette.find((s) => s.index === activeColorIndex) ?? palette[0] ?? null;

  const isFitAll = palette.length > 0 && palette.length <= 8;
  const isArtistTin = palette.length > 8 && palette.length <= 16;
  const isScrollable = palette.length > 16;

  const handleSelectColor = (swatch: ColoringSwatch) => {
    onPlayFoley('pencil_tap', { pitchRate: 0.94 + (swatch.index % 6) * 0.03 });
    onEmit({ type: 'color-select', colorIndex: swatch.index });
  };

  const handleSetMode = (mode: 'by-number' | 'free') => {
    if (mode === coloringMode) return;
    onPlayFoley('ui_click');
    onEmit({ type: 'coloring-mode', mode });
  };

  const handleFindRemaining = () => {
    onPlayFoley('hint_rustle');
    onEmit({ type: 'find-remaining' });
  };

  const handleScrollRack = (direction: -1 | 1) => {
    const el = rackRef.current;
    if (!el) return;
    onPlayFoley('ui_click');
    el.scrollBy({ left: direction * 200, behavior: 'smooth' });
  };

  return (
    <div
      className="fb-pencil-tray"
      data-coloring-mode={coloringMode}
      role="group"
      aria-label="Colored Pencil Swatch Tray"
    >
      <div className="fb-pencil-controls">
        <div className="fb-segmented-ink" role="group" aria-label="Coloring Mode">
          <button
            type="button"
            className="fb-btn fb-segmented-btn"
            aria-pressed={!isFreeMode}
            onClick={() => handleSetMode('by-number')}
          >
            By Number
          </button>
          <button
            type="button"
            className="fb-btn fb-segmented-btn"
            aria-pressed={isFreeMode}
            onClick={() => handleSetMode('free')}
          >
            Free Color
          </button>
        </div>

        {!isFreeMode ? (
          <button
            type="button"
            className="fb-btn fb-find-btn"
            onClick={handleFindRemaining}
          >
            Find Remaining
          </button>
        ) : (
          activeSwatch && (
            <span className="fb-pencil-active-swatch" aria-live="polite">
              <span
                className="fb-pencil-active-dot"
                style={{ backgroundColor: activeSwatch.hex }}
                aria-hidden="true"
              />
              <span className="fb-pencil-active-name">{activeSwatch.name}</span>
            </span>
          )
        )}
      </div>

      <div className="fb-pencil-rack-wrap">
        {isScrollable && (
          <button
            type="button"
            className="fb-btn fb-pencil-nudge"
            aria-label="Previous pigments"
            onClick={() => handleScrollRack(-1)}
          >
            ‹
          </button>
        )}

        <div
          ref={rackRef}
          className="fb-pencil-rack"
          data-coloring-mode={coloringMode}
          data-fit-all={isFitAll ? 'true' : 'false'}
          data-artist-tin={isArtistTin ? 'true' : 'false'}
          data-scrollable={isScrollable ? 'true' : 'false'}
          style={{ '--pencil-count': Math.max(1, palette.length) } as React.CSSProperties}
          role="radiogroup"
          aria-label="Color Swatches"
        >
          {palette.map((swatch, listIdx) => {
            const isSelected = swatch.index === activeColorIndex;
            const prog = progressMap[swatch.index];
            const total = prog?.total ?? 0;
            const filled = prog?.filled ?? 0;
            const ratio = total > 0 ? Math.min(1, filled / total) : 0;
            const isComplete = total > 0 && filled >= total;
            const circumference = 2 * Math.PI * 10;
            const dashOffset = circumference * (1 - ratio);
            const inkColor = getContrastInk(swatch.hex);
            const displayNumber = listIdx + 1;
            const ariaLabel = isFreeMode
              ? `${swatch.name}${isSelected ? ' (selected)' : ''}`
              : `#${displayNumber} ${swatch.name}${isSelected ? ' (selected)' : ''}${total > 0 ? ` — ${filled} of ${total} filled` : ''}`;

            return (
              <button
                key={swatch.index}
                type="button"
                className="fb-btn fb-pencil-slot"
                role="radio"
                aria-checked={isSelected}
                aria-pressed={isSelected}
                aria-label={ariaLabel}
                onClick={() => handleSelectColor(swatch)}
              >
                <svg
                  className="fb-pencil-svg"
                  viewBox="0 0 34 58"
                  aria-hidden="true"
                >
                  {/* Cedar wood sharpened cone */}
                  <polygon
                    points="17,2 4,22 30,22"
                    fill="#E4C8A1"
                    stroke="#1C1B19"
                    strokeWidth="1.2"
                    strokeLinejoin="round"
                  />
                  {/* Pigment graphite/wax tip */}
                  <polygon
                    points="17,2 12.2,9.5 21.8,9.5"
                    fill={swatch.hex}
                    stroke="#1C1B19"
                    strokeWidth="0.9"
                    strokeLinejoin="round"
                  />
                  {/* Painted hexagonal wooden barrel */}
                  <rect
                    x="4"
                    y="22"
                    width="26"
                    height="35"
                    rx="2"
                    fill={swatch.hex}
                    stroke="#1C1B19"
                    strokeWidth="1.2"
                  />
                  {/* Subtle vertical wood facet highlights */}
                  <line
                    x1="12"
                    y1="22"
                    x2="12"
                    y2="56"
                    stroke="rgba(255,255,255,0.22)"
                    strokeWidth="1.5"
                  />
                  <line
                    x1="22"
                    y1="22"
                    x2="22"
                    y2="56"
                    stroke="rgba(28,27,25,0.16)"
                    strokeWidth="1.5"
                  />
                </svg>

                {!isFreeMode && (
                  <span className="fb-pencil-badge" aria-hidden="true">
                    <svg width="24" height="24" viewBox="0 0 24 24" style={{ position: 'absolute', inset: 0 }}>
                      <circle
                        cx="12"
                        cy="12"
                        r="10"
                        fill={swatch.hex}
                        stroke="rgba(28,27,25,0.25)"
                        strokeWidth="2"
                      />
                      {total > 0 && (
                        <circle
                          cx="12"
                          cy="12"
                          r="10"
                          fill="none"
                          stroke={inkColor}
                          strokeWidth="2.4"
                          strokeDasharray={circumference}
                          strokeDashoffset={dashOffset}
                          transform="rotate(-90 12 12)"
                        />
                      )}
                    </svg>
                    <span className="fb-pencil-num fb-tabular" style={{ color: inkColor }}>
                      {isComplete ? '✓' : displayNumber}
                    </span>
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {isScrollable && (
          <button
            type="button"
            className="fb-btn fb-pencil-nudge"
            aria-label="Next pigments"
            onClick={() => handleScrollRack(1)}
          >
            ›
          </button>
        )}
      </div>
    </div>
  );
};
