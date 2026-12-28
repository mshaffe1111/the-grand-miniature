import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PUZZLE_CSS_TOKENS } from '../shared/puzzleThemeVars';
import { useStaleSolvedSelfHeal } from '../shared/useStaleSolvedSelfHeal';
import {
  PRINT_PALETTE,
  PRINT_TYPOGRAPHY,
  type PuzzlePageProps,
  type RebusData,
  type RebusItem,
} from '../../contracts';
import { getRebusWrongNudge } from '../shared/livingWorldWit';
import { getRebusReplayPool } from '../shared/vol1ReplayBank';
import {
  guardSavedStateForBoard,
  isSavedBoardPendingLazy,
  resolveSavedBoardIndex,
  sanitizeBoardTitle,
  withBoardSaveStamp,
} from '../shared/saveHygiene';
import { notifyBoardSolved, useBoardSessionBridge } from '../shared/boardSessionBridge';
import {
  getCachedLazyRebusGalleries,
  isCampaignPuzzleId,
  loadLazyRebusGalleries,
  useLazyReplayExtras,
} from '../content/lazyReplayLoader';
import {
  appendRebusChar,
  applyRebusHint,
  backspaceRebus,
  computeRebusProgressPercent,
  createInitialRebusState,
  hydrateRebusState,
  isRebusGallerySolved,
  resolveRebusCrossedPhrase,
  selectRebusCard,
  submitRebusGuess,
  type RebusState,
} from './engine';

/**
 * Engraved antique-brass tailor shears + dashed crimson cut-line SVG for
 * "Cut to the Chase" & crossed Rebus plates (zero OS emoji characters!).
 */
const EngravedBrassShearsSvg: React.FC<{
  accent: string;
  compact: boolean;
}> = ({ accent, compact }) => (
  <svg
    width={compact ? '80' : '102'}
    height={compact ? '38' : '46'}
    viewBox="0 0 116 48"
    aria-hidden="true"
    style={{ flexShrink: 0, display: 'block' }}
  >
    {/* Burnished antique-brass oval finger loops (outer bronze + inner gold rim) */}
    <ellipse cx="16" cy="14" rx="8.5" ry="6.8" fill="none" stroke="#735318" strokeWidth="3.2" />
    <ellipse cx="16" cy="14" rx="8.5" ry="6.8" fill="none" stroke="#C9A045" strokeWidth="1.4" />
    <ellipse cx="16" cy="34" rx="8.5" ry="6.8" fill="none" stroke="#735318" strokeWidth="3.2" />
    <ellipse cx="16" cy="34" rx="8.5" ry="6.8" fill="none" stroke="#C9A045" strokeWidth="1.4" />
    {/* Brass shanks joining handles to pivot */}
    <line x1="23.5" y1="17.5" x2="36" y2="24" stroke="#9B7426" strokeWidth="3.2" strokeLinecap="round" />
    <line x1="23.5" y1="30.5" x2="36" y2="24" stroke="#9B7426" strokeWidth="3.2" strokeLinecap="round" />
    {/* Tapered press-charcoal steel blades with warm metallic bevel */}
    <line x1="35" y1="24" x2="58" y2="30.5" stroke={PUZZLE_CSS_TOKENS.ink} strokeWidth="3.2" strokeLinecap="round" />
    <line x1="37" y1="23.4" x2="56.5" y2="29.2" stroke="#6E6A60" strokeWidth="1" strokeLinecap="round" />
    <line x1="35" y1="24" x2="58" y2="17.5" stroke={PUZZLE_CSS_TOKENS.ink} strokeWidth="3.2" strokeLinecap="round" />
    <line x1="37" y1="24.6" x2="56.5" y2="18.8" stroke="#6E6A60" strokeWidth="1" strokeLinecap="round" />
    {/* Engraved antique-brass pivot screw */}
    <circle cx="36" cy="24" r="3.1" fill="#C9A045" stroke="#5A3E10" strokeWidth="1.2" />
    <line x1="34.4" y1="22.8" x2="37.6" y2="25.2" stroke="#3A2709" strokeWidth="1" strokeLinecap="round" />
    {/* Crisp dashed crimson cut-line pointing straight into the phrase */}
    <line
      x1="62"
      y1="24"
      x2="108"
      y2="24"
      stroke={accent}
      strokeWidth="3"
      strokeDasharray="7 5.5"
      strokeLinecap="round"
    />
    <polyline
      points="101,18 110,24 101,30"
      fill="none"
      stroke={accent}
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/**
 * Pure typographic print-card renderer for all 6 structured Rebus layoutType modes
 * (Fraunces display serif on warm cream editorial print cards — zero AI text raster!).
 */
const RebusTypographicPlate: React.FC<{
  item: RebusItem;
  compact: boolean;
}> = ({ item, compact }) => {
  const accent = item.accentHex || PRINT_PALETTE.cobalt;
  const bigFont = compact ? '28px' : '36px';
  const medFont = compact ? '22px' : '28px';

  switch (item.layoutType) {
    case 'stack':
      return (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
          }}
        >
          <div
            style={{
              fontFamily: PRINT_TYPOGRAPHY.displayFamily,
              fontSize: bigFont,
              fontWeight: 800,
              color: accent,
              lineHeight: 1.05,
              letterSpacing: '0.04em',
            }}
          >
            {item.primaryText}
          </div>
          <div
            style={{
              width: '120px',
              height: '3px',
              backgroundColor: PUZZLE_CSS_TOKENS.ink,
              borderRadius: '2px',
            }}
          />
          {item.secondaryText && (
            <div
              style={{
                fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                fontSize: bigFont,
                fontWeight: 800,
                color: PUZZLE_CSS_TOKENS.ink,
                lineHeight: 1.05,
                letterSpacing: '0.04em',
              }}
            >
              {item.secondaryText}
            </div>
          )}
        </div>
      );

    case 'split': {
      const SCISSORS_CP = 0x2702;
      const hasScissorsCue =
        Array.from(item.primaryText).some((ch) => ch.codePointAt(0) === SCISSORS_CP) ||
        item.id.toLowerCase().includes('chase') ||
        item.acceptedAnswers.some((a) => /^CUT\b/i.test(a));

      // S3-01(b) & ST-10a: Engraved antique-brass shears + dashed crimson cut-line (zero OS emoji!)
      if (hasScissorsCue) {
        const phraseText = resolveRebusCrossedPhrase(item);
        return (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: compact ? '10px' : '14px',
              flexWrap: 'wrap',
              maxWidth: '100%',
            }}
          >
            <EngravedBrassShearsSvg accent={accent} compact={compact} />
            <span
              style={{
                fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                fontSize: compact ? '23px' : '30px',
                fontWeight: 800,
                color: PUZZLE_CSS_TOKENS.ink,
                letterSpacing: '0.04em',
                textAlign: 'center',
              }}
            >
              {phraseText}
            </span>
          </div>
        );
      }

      const parts = item.secondaryText
        ? [item.primaryText, item.secondaryText]
        : item.primaryText.includes(' ')
          ? item.primaryText.split(/\s+/)
          : [
              item.primaryText.slice(0, Math.ceil(item.primaryText.length / 2)),
              item.primaryText.slice(Math.ceil(item.primaryText.length / 2)),
            ];

      const isSplittingHairs =
        item.id.toLowerCase().includes('hair') ||
        parts.join('').toUpperCase() === 'HAIRS';

      // S3-01(c): Literally part / fork the word apart with an editorial splitting wedge!
      if (isSplittingHairs && parts.length >= 2) {
        return (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '4px',
            }}
          >
            <span
              style={{
                fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                fontSize: bigFont,
                fontWeight: 800,
                color: PUZZLE_CSS_TOKENS.ink,
                letterSpacing: '0.03em',
                transform: 'translateY(-5px) rotate(-10deg)',
                transformOrigin: 'right bottom',
              }}
            >
              {parts[0]}
            </span>
            <svg
              width={compact ? '28' : '36'}
              height={compact ? '52' : '64'}
              viewBox="0 0 36 64"
              aria-hidden="true"
            >
              <path
                d="M 18 58 L 18 30 M 18 30 L 6 8 M 18 30 L 30 8"
                fill="none"
                stroke={accent}
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="18" cy="30" r="3.4" fill="#C9A045" stroke="#5A3E10" strokeWidth="1.2" />
            </svg>
            <span
              style={{
                fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                fontSize: bigFont,
                fontWeight: 800,
                color: accent,
                letterSpacing: '0.03em',
                transform: 'translateY(-5px) rotate(10deg)',
                transformOrigin: 'left bottom',
              }}
            >
              {parts[1]}
            </span>
          </div>
        );
      }

      // S3-01(a): Crisp hand-inked jagged SVG crack slicing right between halves (e.g. DA / WN -> Crack of Dawn)
      return (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
          }}
        >
          <span
            style={{
              fontFamily: PRINT_TYPOGRAPHY.displayFamily,
              fontSize: bigFont,
              fontWeight: 800,
              color: PUZZLE_CSS_TOKENS.ink,
              letterSpacing: '0.04em',
              transform: 'rotate(-2.5deg)',
            }}
          >
            {parts[0]}
          </span>
          <svg
            width={compact ? '22' : '28'}
            height={compact ? '54' : '68'}
            viewBox="0 0 28 68"
            aria-hidden="true"
          >
            {/* Subtle antique-brass first-light gleam edging the fissure */}
            <path
              d="M 17 3 L 11 17 L 22 27 L 10 42 L 20 52 L 14 65"
              fill="none"
              stroke="#C9A045"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M 15 3 L 9 17 L 20 27 L 8 42 L 18 52 L 12 65"
              fill="none"
              stroke={accent}
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M 9 17 L 3 22 M 20 27 L 26 24 M 8 42 L 2 45"
              fill="none"
              stroke={PUZZLE_CSS_TOKENS.ink}
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
          <span
            style={{
              fontFamily: PRINT_TYPOGRAPHY.displayFamily,
              fontSize: bigFont,
              fontWeight: 800,
              color: PUZZLE_CSS_TOKENS.ink,
              letterSpacing: '0.04em',
              transform: 'rotate(2.5deg)',
            }}
          >
            {parts[1]}
          </span>
        </div>
      );
    }

    case 'inside': {
      // Bonus sight-puns with explicit split outer brackets (e.g. U [JUST] S or PO [P P] D)
      const hasSplitOuter = item.primaryText.includes('|') && Boolean(item.secondaryText);
      if (
        (item.id === 'rb07-between-us' && item.primaryText.length === 2 && item.secondaryText) ||
        hasSplitOuter
      ) {
        const [outerLeft, outerRight] = hasSplitOuter
          ? item.primaryText.split('|')
          : [item.primaryText[0], item.primaryText[1]];
        return (
          <div
            data-rebus-nested="true"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: compact ? '10px' : '14px',
            }}
          >
            <span
              style={{
                fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                fontSize: compact ? '38px' : '48px',
                fontWeight: 900,
                lineHeight: 1,
                color: PUZZLE_CSS_TOKENS.ink,
              }}
            >
              {outerLeft}
            </span>
            <span
              style={{
                padding: compact ? '4px 10px' : '6px 14px',
                borderTopWidth: '1.5px',
                borderBottomWidth: '1.5px',
                borderLeftWidth: '0px',
                borderRightWidth: '0px',
                borderStyle: 'solid',
                borderTopColor: '#C9A045',
                borderBottomColor: '#C9A045',
                borderLeftColor: 'transparent',
                borderRightColor: 'transparent',
                fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                fontSize: compact ? '24px' : '32px',
                fontWeight: 800,
                lineHeight: 1.05,
                letterSpacing: '0.06em',
                color: accent,
              }}
            >
              {item.secondaryText}
            </span>
            <span
              style={{
                fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                fontSize: compact ? '38px' : '48px',
                fontWeight: 900,
                lineHeight: 1,
                color: PUZZLE_CSS_TOKENS.ink,
              }}
            >
              {outerRight}
            </span>
          </div>
        );
      }

      return (
        <div
          style={{
            position: 'relative',
            padding: compact ? '14px 26px' : '18px 36px',
            borderWidth: '2.5px',
            borderStyle: 'solid',
            borderColor: PUZZLE_CSS_TOKENS.ink,
            boxShadow: 'inset 0 0 0 3px #F7F3E9, inset 0 0 0 4.5px #9B7426',
            backgroundColor: PUZZLE_CSS_TOKENS.paper,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '4px',
          }}
        >
          {/* Engraved antique-brass watch-dial ticks at 3, 6, 9 o'clock */}
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: '5px',
              top: '50%',
              transform: 'translateY(-50%)',
              width: '6px',
              height: '2px',
              backgroundColor: '#9B7426',
            }}
          />
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              right: '5px',
              top: '50%',
              transform: 'translateY(-50%)',
              width: '6px',
              height: '2px',
              backgroundColor: '#9B7426',
            }}
          />
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              bottom: '5px',
              left: '50%',
              transform: 'translateX(-50%)',
              width: '2px',
              height: '6px',
              backgroundColor: '#9B7426',
            }}
          />
          <span
            style={{
              position: 'absolute',
              top: '-11px',
              left: '50%',
              transform: 'translateX(-50%)',
              padding: '0 8px',
              backgroundColor: PUZZLE_CSS_TOKENS.paperWarm,
              fontFamily: PRINT_TYPOGRAPHY.displayFamily,
              fontSize: '14px',
              fontWeight: 800,
              letterSpacing: '0.12em',
              color: '#735318',
              textTransform: 'uppercase',
              whiteSpace: 'nowrap',
            }}
          >
            {item.primaryText}
          </span>
          <span
            style={{
              fontFamily: PRINT_TYPOGRAPHY.displayFamily,
              fontSize: medFont,
              fontWeight: 800,
              color: accent,
              letterSpacing: '0.04em',
            }}
          >
            {item.secondaryText || item.primaryText}
          </span>
        </div>
      );
    }

    case 'crossed': {
      // S3-01(b): Engraved antique-brass shears + dashed crimson cut-line into resolved phrase!
      const phraseText = resolveRebusCrossedPhrase(item);
      return (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: compact ? '10px' : '14px',
            flexWrap: 'wrap',
            maxWidth: '100%',
          }}
        >
          <EngravedBrassShearsSvg accent={accent} compact={compact} />
          <span
            style={{
              fontFamily: PRINT_TYPOGRAPHY.displayFamily,
              fontSize: compact ? '23px' : '30px',
              fontWeight: 800,
              color: PUZZLE_CSS_TOKENS.ink,
              letterSpacing: '0.04em',
              textAlign: 'center',
            }}
          >
            {phraseText}
          </span>
        </div>
      );
    }

    case 'color-word': {
      // [P0-VETO1 / VETO-2]: Colorblind-safe engraved botanical vine & leaf sprout curling directly out of THUMB
      // so Card 4 ("GREEN THUMB") is 100% deducible in pure grayscale!
      const isGreenThumb =
        item.id.toLowerCase().includes('green') ||
        item.primaryText.toUpperCase().includes('THUMB') ||
        item.acceptedAnswers.some((a) => /GREEN\s*THUMB/i.test(a));

      return (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '4px',
            maxWidth: '100%',
            position: 'relative',
          }}
        >
          {isGreenThumb && (
            <svg
              data-botanical-sprout="true"
              width={compact ? '156' : '192'}
              height={compact ? '40' : '48'}
              viewBox="0 0 192 48"
              aria-hidden="true"
              style={{ display: 'block', marginBottom: '-10px' }}
            >
              {/* Curling engraved botanical vine arching directly down into the letters of THUMB */}
              <path
                d="M 40 44 C 52 24, 78 16, 96 22 C 114 28, 134 18, 152 44"
                fill="none"
                stroke="#1C1B19"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <path
                d="M 96 45 C 95 30, 96 18, 96 8"
                fill="none"
                stroke="#1C1B19"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              {/* Left sculpted leaf with unmistakable high-contrast charcoal outline & cream center vein */}
              <path
                d="M 94 24 C 76 18, 66 8, 72 4 C 84 4, 94 12, 95 23 Z"
                fill={accent}
                stroke="#1C1B19"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path d="M 92 21 L 76 9" stroke="#FAF6EC" strokeWidth="1.4" strokeLinecap="round" />
              {/* Right sculpted leaf */}
              <path
                d="M 98 22 C 116 14, 128 6, 122 2 C 110 2, 99 10, 97 21 Z"
                fill={accent}
                stroke="#1C1B19"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path d="M 100 19 L 117 7" stroke="#FAF6EC" strokeWidth="1.4" strokeLinecap="round" />
              {/* Side curling tendrils & small buds flanking the word */}
              <path
                d="M 60 28 C 48 22, 42 14, 48 12 C 56 12, 62 19, 61 27 Z"
                fill={accent}
                stroke="#1C1B19"
                strokeWidth="1.8"
              />
              <path
                d="M 132 28 C 144 22, 150 14, 144 12 C 136 12, 130 19, 131 27 Z"
                fill={accent}
                stroke="#1C1B19"
                strokeWidth="1.8"
              />
              <circle cx="96" cy="7" r="3" fill={accent} stroke="#1C1B19" strokeWidth="1.6" />
            </svg>
          )}
          <span
            style={{
              fontFamily: PRINT_TYPOGRAPHY.displayFamily,
              fontSize: compact ? '34px' : '44px',
              fontWeight: 900,
              color: accent,
              letterSpacing: '0.05em',
              textShadow: '0 2px 0 rgba(28, 27, 25, 0.14)',
              textAlign: 'center',
              lineHeight: 1.02,
            }}
          >
            {item.primaryText}
          </span>
          {/* Engraved antique-brass & botanical press ornament rule */}
          <svg
            width={compact ? '132' : '164'}
            height="14"
            viewBox="0 0 164 14"
            aria-hidden="true"
            style={{ display: 'block' }}
          >
            <line x1="6" y1="7" x2="64" y2="7" stroke="#9B7426" strokeWidth="1.5" strokeLinecap="round" />
            {isGreenThumb ? (
              <>
                <path
                  d="M 82 7 C 75 2, 69 2, 69 7 C 69 11, 75 11, 82 7 Z"
                  fill={accent}
                  stroke="#1C1B19"
                  strokeWidth="1.3"
                />
                <path
                  d="M 82 7 C 89 2, 95 2, 95 7 C 95 11, 89 11, 82 7 Z"
                  fill={accent}
                  stroke="#1C1B19"
                  strokeWidth="1.3"
                />
              </>
            ) : (
              <polygon points="82,2 88,7 82,12 76,7" fill={accent} stroke="#735318" strokeWidth="1" />
            )}
            <line x1="100" y1="7" x2="158" y2="7" stroke="#9B7426" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          {item.secondaryText && (
            <span
              style={{
                fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                fontSize: compact ? '18px' : '22px',
                fontWeight: 700,
                color: PUZZLE_CSS_TOKENS.ink,
                letterSpacing: '0.06em',
              }}
            >
              {item.secondaryText}
            </span>
          )}
        </div>
      );
    }

    case 'upside-down': {
      // Sprint 5 Native Renderer (Wave 5 Pack #9: BOTTOMS UP, FLIP SIDE, TURN THE TABLES)
      // Bold letterpress word inverted 180deg with engraved brass rotation arrows (zero OS emoji!)
      const word = item.primaryText || 'SIDE';
      return (
        <div
          data-rebus-upside-down="true"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: compact ? '6px' : '8px',
          }}
        >
          <svg
            width={compact ? '124' : '156'}
            height={compact ? '18' : '22'}
            viewBox="0 0 156 22"
            aria-hidden="true"
          >
            <path
              d="M 24 17 Q 78 2 132 17"
              fill="none"
              stroke="#9B7426"
              strokeWidth="2"
              strokeDasharray="4 3"
              strokeLinecap="round"
            />
            <polygon points="136,18 126,11 129,20" fill="#9B7426" />
          </svg>
          <span
            style={{
              display: 'inline-block',
              fontFamily: PRINT_TYPOGRAPHY.displayFamily,
              fontSize: compact ? '28px' : '36px',
              fontWeight: 900,
              lineHeight: 1.05,
              letterSpacing: '0.07em',
              color: accent,
              transform: 'rotate(180deg)',
              padding: compact ? '4px 12px' : '6px 16px',
              borderTop: '1.5px solid rgba(155, 116, 38, 0.55)',
              borderBottom: '1.5px solid rgba(155, 116, 38, 0.55)',
            }}
          >
            {word}
          </span>
          <svg
            width={compact ? '124' : '156'}
            height={compact ? '18' : '22'}
            viewBox="0 0 156 22"
            aria-hidden="true"
          >
            <path
              d="M 132 5 Q 78 20 24 5"
              fill="none"
              stroke="#9B7426"
              strokeWidth="2"
              strokeDasharray="4 3"
              strokeLinecap="round"
            />
            <polygon points="20,4 30,11 27,2" fill="#9B7426" />
          </svg>
        </div>
      );
    }

    case 'circular-ring': {
      // Sprint 5 Native Renderer (Vol. 4 v4-rb05: ROUND OF APPLAUSE — word printed curved in a 360deg brass medallion!)
      const ringWord = (item.primaryText || 'APPLAUSE').trim().toUpperCase();
      const ringText = `${ringWord}  •  ${ringWord}  •`;
      const pathId = `rebus-ring-${item.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
      const sizePx = compact ? 132 : 164;
      return (
        <div
          data-rebus-circular-ring="true"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <svg
            width={sizePx}
            height={sizePx}
            viewBox="0 0 180 180"
            role="img"
            aria-label={`${ringWord} arranged in a circular ring`}
          >
            <defs>
              <path
                id={pathId}
                d="M 90,90 m -62,0 a 62,62 0 1,1 124,0 a 62,62 0 1,1 -124,0"
              />
            </defs>
            <circle
              cx="90"
              cy="90"
              r="82"
              fill="none"
              stroke="#C9A045"
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
            <circle
              cx="90"
              cy="90"
              r="42"
              fill="#FAF5E8"
              stroke="#9B7426"
              strokeWidth="1.5"
            />
            <circle cx="90" cy="90" r="4" fill={accent} />
            <text
              fill={accent}
              fontFamily={PRINT_TYPOGRAPHY.displayFamily}
              fontSize="16"
              fontWeight="800"
              letterSpacing="3.2"
            >
              <textPath href={`#${pathId}`} startOffset="2%">
                {ringText}
              </textPath>
            </text>
          </svg>
        </div>
      );
    }

    case 'intersected-cross': {
      // Sprint 5 Native Renderer (Vol. 4 v4-rb03: CROSSROADS — true perpendicular letterpress cross sharing pivot char!)
      const horiz = (item.primaryText || 'ROADS').trim().toUpperCase();
      const vert = (item.secondaryText || horiz).trim().toUpperCase();
      let crossH = Math.floor(horiz.length / 2);
      let crossV = Math.floor(vert.length / 2);
      outerCross: for (let hi = 0; hi < horiz.length; hi++) {
        for (let vi = 0; vi < vert.length; vi++) {
          if (horiz[hi] === vert[vi]) {
            crossH = hi;
            crossV = vi;
            if (hi === Math.floor(horiz.length / 2)) break outerCross;
          }
        }
      }
      const cols = horiz.length;
      const rows = vert.length;
      const cellPx = compact ? 22 : 27;
      return (
        <div
          data-rebus-intersected-cross="true"
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${cols}, ${cellPx}px)`,
            gridTemplateRows: `repeat(${rows}, ${cellPx}px)`,
            gap: '1px',
            alignItems: 'center',
            justifyItems: 'center',
          }}
        >
          {Array.from({ length: rows }, (_, r) =>
            Array.from({ length: cols }, (_, c) => {
              const isHoriz = r === crossV;
              const isVert = c === crossH;
              if (!isHoriz && !isVert) {
                return <span key={`${r}-${c}`} aria-hidden="true" />;
              }
              const ch = isHoriz ? horiz[c] : vert[r];
              const isPivot = isHoriz && isVert;
              return (
                <span
                  key={`${r}-${c}`}
                  style={{
                    width: `${cellPx}px`,
                    height: `${cellPx}px`,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                    fontSize: compact ? '17px' : '21px',
                    fontWeight: 900,
                    lineHeight: 1,
                    color: isPivot ? PRINT_PALETTE.inkOnAccent : accent,
                    backgroundColor: isPivot ? accent : '#FAF5E8',
                    border: `1.5px solid ${isPivot ? accent : 'rgba(155, 116, 38, 0.55)'}`,
                    borderRadius: '2px',
                    boxSizing: 'border-box',
                  }}
                >
                  {ch}
                </span>
              );
            }),
          )}
        </div>
      );
    }

    case 'repeat': {
      // [P1-MAJOR-P09-02] Bonus sight-pun rb06-second-hand: explicit 1st (muted HAND) + 2nd (highlighted HAND + clock-hand tick)
      if (item.id === 'rb06-second-hand') {
        const firstWord = item.primaryText || 'HAND';
        const secondWord = item.secondaryText || firstWord;
        return (
          <div
            data-rebus-second-hand="true"
            style={{
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'center',
              gap: compact ? '18px' : '28px',
            }}
          >
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <span
                style={{
                  fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                  fontSize: '13px',
                  fontWeight: 800,
                  letterSpacing: '0.06em',
                  color: '#7A7162',
                }}
              >
                1st
              </span>
              <span
                style={{
                  fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                  fontSize: compact ? '27px' : '35px',
                  fontWeight: 800,
                  lineHeight: 1.05,
                  letterSpacing: '0.05em',
                  color: '#9A9182',
                  opacity: 0.72,
                }}
              >
                {firstWord}
              </span>
            </div>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '2px 7px',
                  borderWidth: '1.5px',
                  borderStyle: 'solid',
                  borderColor: '#C9A045',
                  backgroundColor: '#EFE4CE',
                }}
              >
                <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
                  <circle cx="8" cy="8" r="6.5" fill="#FAF6EC" stroke="#735318" strokeWidth="1.4" />
                  <line x1="8" y1="8" x2="8" y2="3.8" stroke="#1C1B19" strokeWidth="1.5" strokeLinecap="round" />
                  <line x1="8" y1="8" x2="12" y2="6.5" stroke={accent} strokeWidth="1.4" strokeLinecap="round" />
                  <circle cx="8" cy="8" r="1.2" fill="#735318" />
                </svg>
                <span
                  style={{
                    fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                    fontSize: '13px',
                    fontWeight: 900,
                    letterSpacing: '0.05em',
                    color: '#5A3E10',
                  }}
                >
                  2nd
                </span>
              </div>
              <span
                style={{
                  fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                  fontSize: compact ? '27px' : '35px',
                  fontWeight: 900,
                  lineHeight: 1.05,
                  letterSpacing: '0.05em',
                  color: accent,
                  borderBottomWidth: '2.5px',
                  borderBottomStyle: 'solid',
                  borderBottomColor: '#C9A045',
                  paddingBottom: '2px',
                }}
              >
                {secondWord}
              </span>
            </div>
          </div>
        );
      }

      // [P1][S4-MEGA-REBUS-REPEAT-X3]: Bespoke single-occurrence editorial layouts for Mega Pack #4 sight-puns
      const sec = item.secondaryText ?? '';
      if (sec.startsWith('row:')) {
        const rowCount = Math.max(2, Math.min(12, Number(sec.slice(4)) || 7));
        return (
          <div
            data-rebus-mode="repeated-row"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: compact ? '8px' : '12px',
              flexWrap: 'nowrap',
            }}
          >
            {Array.from({ length: rowCount }, (_, idx) => (
              <span
                key={idx}
                style={{
                  fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                  fontSize: compact ? '26px' : '34px',
                  fontWeight: 900,
                  lineHeight: 1,
                  color: idx % 2 === 0 ? accent : PUZZLE_CSS_TOKENS.ink,
                }}
              >
                {item.primaryText}
              </span>
            ))}
          </div>
        );
      }

      if (sec === 'giant') {
        return (
          <div
            data-rebus-mode="giant"
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            <span
              style={{
                fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                fontSize: compact ? '52px' : '68px',
                fontWeight: 900,
                lineHeight: 0.95,
                letterSpacing: '0.06em',
                color: accent,
                textShadow: '0 2px 0 rgba(28, 27, 25, 0.16)',
              }}
            >
              {item.primaryText}
            </span>
          </div>
        );
      }

      if (sec.startsWith('beside:')) {
        const rightText = sec.slice(7) || item.primaryText;
        return (
          <div
            data-rebus-mode="side-by-side"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: compact ? '16px' : '24px',
            }}
          >
            <span
              style={{
                fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                fontSize: compact ? '28px' : '36px',
                fontWeight: 800,
                letterSpacing: '0.04em',
                color: PUZZLE_CSS_TOKENS.ink,
              }}
            >
              {item.primaryText}
            </span>
            <span
              style={{
                fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                fontSize: compact ? '28px' : '36px',
                fontWeight: 800,
                letterSpacing: '0.04em',
                color: accent,
              }}
            >
              {rightText}
            </span>
          </div>
        );
      }

      if (sec === 'blank') {
        return (
          <div
            data-rebus-mode="word-plus-blank"
            style={{
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'center',
              gap: compact ? '12px' : '16px',
            }}
          >
            <span
              style={{
                fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                fontSize: compact ? '28px' : '36px',
                fontWeight: 800,
                letterSpacing: '0.04em',
                color: accent,
                lineHeight: 1,
              }}
            >
              {item.primaryText}
            </span>
            <span
              aria-label="blank line"
              style={{
                display: 'inline-block',
                width: compact ? '78px' : '104px',
                height: '3px',
                marginBottom: '4px',
                backgroundColor: PUZZLE_CSS_TOKENS.ink,
              }}
            />
          </div>
        );
      }

      if (sec === 'outside-box') {
        return (
          <div
            data-rebus-mode="outside-box"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: compact ? '12px' : '16px',
            }}
          >
            <div
              aria-hidden="true"
              style={{
                width: compact ? '62px' : '78px',
                height: compact ? '48px' : '58px',
                borderWidth: '2.5px',
                borderStyle: 'solid',
                borderColor: PUZZLE_CSS_TOKENS.ink,
                boxShadow: 'inset 0 0 0 2.5px #F7F3E9, inset 0 0 0 4px #9B7426',
                backgroundColor: PUZZLE_CSS_TOKENS.paperWarm,
              }}
            />
            <span
              style={{
                fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                fontSize: compact ? '28px' : '36px',
                fontWeight: 800,
                letterSpacing: '0.04em',
                color: accent,
              }}
            >
              {item.primaryText}
            </span>
          </div>
        );
      }

      if (sec === 'ascend') {
        const ascendingChars = Array.from(item.primaryText).reverse();
        return (
          <div
            data-rebus-mode="vertical-ascend"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: compact ? '10px' : '14px',
            }}
          >
            <svg
              width={compact ? '22' : '26'}
              height={compact ? '84' : '100'}
              viewBox="0 0 26 100"
              aria-hidden="true"
            >
              <line
                x1="13"
                y1="92"
                x2="13"
                y2="12"
                stroke="#9B7426"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
              <polyline
                points="6,20 13,9 20,20"
                fill="none"
                stroke="#9B7426"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '0px',
              }}
            >
              {ascendingChars.map((ch, idx) => (
                <span
                  key={idx}
                  style={{
                    fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                    fontSize: compact ? '17px' : '21px',
                    fontWeight: 900,
                    lineHeight: 1.02,
                    color: idx === 0 ? accent : PUZZLE_CSS_TOKENS.ink,
                  }}
                >
                  {ch}
                </span>
              ))}
            </div>
          </div>
        );
      }

      if (sec === 'misspelled') {
        return (
          <div
            data-rebus-mode="misspelled"
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '2px',
            }}
          >
            <span
              style={{
                fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                fontSize: compact ? '32px' : '42px',
                fontWeight: 800,
                letterSpacing: '0.06em',
                color: PUZZLE_CSS_TOKENS.ink,
                lineHeight: 1.05,
              }}
            >
              {item.primaryText}
            </span>
            <svg
              width={compact ? '148' : '188'}
              height="10"
              viewBox="0 0 188 10"
              aria-hidden="true"
            >
              <path
                d="M 2 6 Q 10 1 18 6 T 34 6 T 50 6 T 66 6 T 82 6 T 98 6 T 114 6 T 130 6 T 146 6 T 162 6 T 178 6 T 186 6"
                fill="none"
                stroke={accent}
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>
          </div>
        );
      }

      const count = Math.max(2, Math.min(4, Number(item.secondaryText) || 3));
      const labels = item.secondaryText && Number.isNaN(Number(item.secondaryText))
        ? [item.primaryText, item.secondaryText]
        : Array.from({ length: count }, () => item.primaryText);
      const maxChars = Math.max(...labels.map((s) => s.length));
      // [P1-MAJOR-VOL04-P14-CARD5-WRAP-AND-COPY]: Keep long repeated lines (e.g. "GIVE GIVE GIVE GIVE")
      // cleanly centered on ONE single horizontal line with responsive clamp() sizing!
      const isWideRepeatLine = maxChars >= 14;
      return (
        <div
          data-rebus-mode={isWideRepeatLine ? 'repeat-nowrap' : 'repeat-stack'}
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            width: '100%',
            gap: isWideRepeatLine ? '4px' : '2px',
          }}
        >
          {labels.map((txt, idx) => (
            <span
              key={idx}
              style={{
                fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                fontSize: isWideRepeatLine
                  ? compact
                    ? 'clamp(14px, 4.2vw, 18px)'
                    : 'clamp(16px, 4.6vw, 22px)'
                  : compact
                    ? '22px'
                    : '27px',
                fontWeight: 800,
                lineHeight: 1.08,
                color: idx % 2 === 0 ? PUZZLE_CSS_TOKENS.ink : accent,
                letterSpacing: isWideRepeatLine ? '0.03em' : '0.05em',
                whiteSpace: isWideRepeatLine ? 'nowrap' : undefined,
                textAlign: 'center',
                transform: isWideRepeatLine
                  ? 'none'
                  : `translateX(${(idx - (labels.length - 1) / 2) * 8}px)`,
              }}
            >
              {txt}
            </span>
          ))}
        </div>
      );
    }
  }
};

export const RebusView: React.FC<PuzzlePageProps<RebusData, RebusState>> = ({
  puzzle,
  savedState,
  solved: externalSolved,
  viewportMode,
  keyboardChannel,
  onStateChange,
  onKeyboardSpecChange,
  onCapabilitiesChange,
  onContextStripChange,
  onPlayFoley,
  onSolved,
  registerHandle,
}) => {
  const baseReplayPool = useMemo(() => getRebusReplayPool(puzzle), [puzzle]);
  const { extras: wave5RebusGalleries, loading: lazyLoading } = useLazyReplayExtras(
    isCampaignPuzzleId(puzzle.id),
    () => getCachedLazyRebusGalleries(),
    () => loadLazyRebusGalleries(),
    `rebus-lazy:${puzzle.id}`,
  );
  const replayPool = useMemo(() => {
    if (wave5RebusGalleries.length === 0) return baseReplayPool;
    const normAns = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const seenGalleryIds = new Set(baseReplayPool.map((g) => g.id));
    const seenItemIds = new Set<string>();
    const seenAnswers = new Set<string>();
    for (const g of baseReplayPool) {
      for (const item of g.items) {
        seenItemIds.add(item.id);
        for (const ans of item.acceptedAnswers) {
          const k = normAns(ans);
          if (k) seenAnswers.add(k);
        }
      }
    }
    const freshWave5Items: RebusItem[] = [];
    for (const g of wave5RebusGalleries) {
      if (seenGalleryIds.has(g.id)) continue;
      for (const item of g.items) {
        if (seenItemIds.has(item.id)) continue;
        const keys = item.acceptedAnswers.map(normAns).filter(Boolean);
        if (keys.some((k) => seenAnswers.has(k))) continue;
        seenItemIds.add(item.id);
        for (const k of keys) seenAnswers.add(k);
        freshWave5Items.push(item);
      }
    }
    if (freshWave5Items.length === 0) return baseReplayPool;

    // Backfill Vol. 4 Bonus Encore gallery to 5 unique cards after deduping overlapping primary idioms
    const nextBase = baseReplayPool.map((g) => {
      if (g.id === 'v4-rebus-midnight-express-encore' && g.items.length < 5) {
        const needed = 5 - g.items.length;
        const backfill = freshWave5Items.splice(0, needed);
        if (backfill.length > 0) {
          return { ...g, items: [...g.items, ...backfill] };
        }
      }
      return g;
    });

    const extraGalleries: RebusData[] = [];
    for (let i = 0; i < freshWave5Items.length; i += 5) {
      const slice = freshWave5Items.slice(i, i + 5);
      if (slice.length === 0) continue;
      const num = extraGalleries.length + 1;
      extraGalleries.push({
        id: `rebus-wave5-gallery-${num}`,
        kind: 'rebus',
        title: `Collector's Sight-Puns Gallery ${num}`,
        subtitle: 'Five crisp typographic visual idioms from the Wave 5 archive.',
        items: slice,
      });
    }
    return [...nextBase, ...extraGalleries];
  }, [baseReplayPool, wave5RebusGalleries]);

  const [state, setState] = useState<RebusState>(() => {
    const idx = resolveSavedBoardIndex(
      replayPool,
      savedState as (RebusState & { boardId?: string }) | null,
    );
    const target = replayPool[idx] ?? puzzle;
    const guarded = guardSavedStateForBoard(savedState, target.id);
    return hydrateRebusState(target, guarded ? { ...guarded, replayIndex: idx } : null);
  });
  const replayIndex = Math.min(Math.max(0, state.replayIndex ?? 0), replayPool.length - 1);
  const activePuzzle = replayPool[replayIndex] ?? puzzle;

  // Re-hydrate deep saved Wave 5 gallery once lazy chunk finishes loading
  const deepRebusHydratedForRef = useRef<string | null>(null);
  useEffect(() => {
    if (lazyLoading || deepRebusHydratedForRef.current === puzzle.id) return;
    deepRebusHydratedForRef.current = puzzle.id;
    const savedIdx = resolveSavedBoardIndex(
      replayPool,
      savedState as (RebusState & { boardId?: string }) | null,
    );
    if (savedIdx >= baseReplayPool.length && savedIdx < replayPool.length) {
      const target = replayPool[savedIdx] ?? puzzle;
      const guarded = guardSavedStateForBoard(savedState, target.id);
      const next = hydrateRebusState(
        target,
        guarded ? { ...guarded, replayIndex: savedIdx } : null,
      );
      setState(next);
      stateRef.current = next;
      activePuzzleRef.current = target;
      solvedFiredRef.current = isRebusGallerySolved(next, target);
    }
  }, [baseReplayPool.length, lazyLoading, puzzle, replayPool, savedState]);

  const [shaking, setShaking] = useState(false);
  const [toastText, setToastText] = useState('');
  const wrongPendingClearRef = useRef(false);

  const stateRef = useRef(state);
  stateRef.current = state;
  const activePuzzleRef = useRef(activePuzzle);
  activePuzzleRef.current = activePuzzle;
  const solvedFiredRef = useRef(isRebusGallerySolved(state, activePuzzle));
  const startedAtRef = useRef(Date.now());
  const prevSavedStateRef = useRef<RebusState | null | undefined>(savedState);

  const hydratedPuzzleIdRef = useRef<string>(puzzle.id);
  useEffect(() => {
    if (hydratedPuzzleIdRef.current === puzzle.id) return;
    hydratedPuzzleIdRef.current = puzzle.id;
    const idx = resolveSavedBoardIndex(
      replayPool,
      savedState as (RebusState & { boardId?: string }) | null,
    );
    const targetPuzzle = replayPool[idx] ?? puzzle;
    const guarded = guardSavedStateForBoard(savedState, targetPuzzle.id);
    const next = hydrateRebusState(
      targetPuzzle,
      guarded ? { ...guarded, replayIndex: idx } : null,
    );
    setState(next);
    stateRef.current = next;
    activePuzzleRef.current = targetPuzzle;
    setShaking(false);
    setToastText('');
    solvedFiredRef.current = isRebusGallerySolved(next, targetPuzzle);
    startedAtRef.current = Date.now();
    prevSavedStateRef.current = savedState;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzle.id]);

  // Guard against external Shell Clear Page deleting savedState directly
  useEffect(() => {
    const prevSaved = prevSavedStateRef.current;
    prevSavedStateRef.current = savedState;
    const hasProgress =
      stateRef.current.solvedIds.length > 0 ||
      (stateRef.current.replayIndex ?? 0) > 0 ||
      stateRef.current.currentInput.length > 0;
    if (prevSaved != null && savedState == null && (hasProgress || solvedFiredRef.current)) {
      solvedFiredRef.current = false;
      wrongPendingClearRef.current = false;
      setShaking(false);
      setToastText('');
      startedAtRef.current = Date.now();
      const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), Math.max(0, replayPool.length - 1));
      const curBoard = replayPool[curIdx] ?? activePuzzleRef.current ?? puzzle;
      const fresh = createInitialRebusState(curIdx);
      stateRef.current = fresh;
      activePuzzleRef.current = curBoard;
      setState(fresh);
    }
  }, [puzzle, replayPool, savedState]);

  const activeItem = activePuzzle.items[state.activeIndex] ?? activePuzzle.items[0];
  const isCardSolved = activeItem ? state.solvedIds.includes(activeItem.id) : false;
  const isAllSolved = isRebusGallerySolved(state, activePuzzle);

  useStaleSolvedSelfHeal({
    externalSolved,
    isSolvedNow: isAllSolved,
    healKey: `${puzzle.id}:${replayIndex}`,
    getEnvelope: () =>
      withBoardSaveStamp(
        { ...stateRef.current, replayIndex },
        activePuzzleRef.current.id,
      ),
    getProgressPercent: () => computeRebusProgressPercent(stateRef.current, activePuzzleRef.current),
    onStateChange,
    paused: isSavedBoardPendingLazy(
      baseReplayPool,
      savedState as (RebusState & { boardId?: string }) | null,
      lazyLoading,
    ),
  });
  const isHintShown = activeItem ? state.hintShownIds.includes(activeItem.id) : false;

  const persistState = useCallback(
    (next: RebusState, targetPuzzleOverride?: RebusData) => {
      const targetPuz = targetPuzzleOverride ?? activePuzzleRef.current;
      stateRef.current = next;
      activePuzzleRef.current = targetPuz;
      setState(next);
      onStateChange(
        withBoardSaveStamp(next, targetPuz.id),
        computeRebusProgressPercent(next, targetPuz),
      );
    },
    [onStateChange],
  );

  const handleJumpToGallery = useCallback(
    (targetIdx: number) => {
      if (replayPool.length === 0) return;
      const clampedIdx = Math.min(Math.max(0, targetIdx), replayPool.length - 1);
      const nextPuzzle = replayPool[clampedIdx] ?? puzzle;
      solvedFiredRef.current = false;
      wrongPendingClearRef.current = false;
      setShaking(false);
      setToastText('');
      startedAtRef.current = Date.now();
      onPlayFoley('page_flip');
      const fresh = createInitialRebusState(clampedIdx);
      persistState(fresh, nextPuzzle);
    },
    [onPlayFoley, persistState, puzzle, replayPool],
  );

  const handleSwitchReplayGallery = useCallback(() => {
    if (replayPool.length <= 1) return;
    const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), replayPool.length - 1);
    handleJumpToGallery((curIdx + 1) % replayPool.length);
  }, [handleJumpToGallery, replayPool.length]);

  const rebusSummaryItems = useMemo(
    () =>
      replayPool.map((b, idx) => ({
        index: idx,
        id: b.id,
        title: sanitizeBoardTitle(b.title) || `Rebus Gallery #${idx + 1}`,
        solved: idx === replayIndex && isAllSolved,
      })),
    [isAllSolved, replayIndex, replayPool],
  );

  useBoardSessionBridge({
    puzzleId: puzzle.id,
    currentIndex: replayIndex,
    items: rebusSummaryItems,
    isCurrentSolved: isAllSolved,
    lazyLoading,
    onJumpToBoard: handleJumpToGallery,
  });

  // Publish Shell PaperKeyboard spec (zero <input> tags!)
  useEffect(() => {
    onKeyboardSpecChange({
      kind: isAllSolved || isCardSolved ? 'none' : 'qwerty',
      primaryActionLabel: 'ENTER',
      primaryActionId: 'ENTER',
    });
  }, [activePuzzle.id, isAllSolved, isCardSolved, onKeyboardSpecChange, replayIndex]);

  useEffect(() => {
    onCapabilitiesChange({
      canUndo: false,
      canRedo: false,
      canHint: !isAllSolved && !isCardSolved,
      isZoomed: false,
    });
  }, [isAllSolved, isCardSolved, onCapabilitiesChange]);

  // Crisp <= 54 char Context Strip
  useEffect(() => {
    const totalCards = activePuzzle.items.length;
    const counter = `${state.solvedIds.length} / ${totalCards}`;
    if (isAllSolved) {
      onContextStripChange({
        label: 'GALLERY CLEAR',
        text: `All ${totalCards} visual wordplay cards decoded!`,
        counter,
      });
    } else if (isCardSolved && activeItem) {
      onContextStripChange({
        label: `CARD ${state.activeIndex + 1} SOLVED`,
        text: 'Decoded! Tap the next numbered card.',
        counter,
      });
    } else {
      onContextStripChange({
        label: totalCards > 1 ? `CARD ${state.activeIndex + 1} OF ${totalCards}` : 'REBUS',
        text: 'Type the hidden phrase (spaces optional).',
        counter,
      });
    }
  }, [
    activeItem,
    activePuzzle.items.length,
    isAllSolved,
    isCardSolved,
    onContextStripChange,
    replayIndex,
    state.activeIndex,
    state.solvedIds.length,
  ]);

  const handleSubmit = useCallback(() => {
    const puz = activePuzzleRef.current;
    const { state: next, outcome } = submitRebusGuess(stateRef.current, puz);
    if (outcome.kind === 'empty' || outcome.kind === 'already-solved') return;

    if (outcome.kind === 'wrong') {
      wrongPendingClearRef.current = true;
      onPlayFoley('error_thud');
      setShaking(true);
      const currentItem = puz.items[stateRef.current.activeIndex];
      const nudge = currentItem
        ? getRebusWrongNudge(currentItem.id)
        : 'Not quite — try another phrasing!';
      setToastText(nudge);
      window.setTimeout(() => setShaking(false), 360);
      window.setTimeout(() => {
        setToastText((cur) => (cur === nudge ? '' : cur));
      }, 2600);
      return;
    }

    wrongPendingClearRef.current = false;
    persistState(next, puz);
    setToastText('');

    if (outcome.isAllSolved) {
      onPlayFoley('success_chime');
      if (!solvedFiredRef.current) {
        solvedFiredRef.current = true;
        notifyBoardSolved(onSolved, {
          puzzleId: puzzle.id,
          boardId: puz.id,
          difficulty: 'medium',
          elapsedMs: Date.now() - startedAtRef.current,
          hintsUsed: next.hintsUsed,
          summaryLine: `All ${puz.items.length} visual wordplay cards solved!`,
        });
      }
    } else {
      onPlayFoley('reveal_pop', {
        pitchRate: 1.0 + next.solvedIds.length * 0.06,
      });
    }
  }, [onPlayFoley, onSolved, persistState, puzzle.id]);

  // Subscribe cleanly to Shell keyboardChannel (zero <input> tags!)
  useEffect(() => {
    return keyboardChannel.subscribe((ev) => {
      const puz = activePuzzleRef.current;
      if (ev.type === 'char') {
        let baseState = stateRef.current;
        if (wrongPendingClearRef.current) {
          wrongPendingClearRef.current = false;
          setShaking(false);
          setToastText('');
          baseState = { ...baseState, currentInput: '' };
        }
        const next = appendRebusChar(baseState, puz, ev.value);
        if (next !== stateRef.current) {
          onPlayFoley('key_tap');
          persistState(next, puz);
        }
      } else if (ev.type === 'backspace') {
        if (wrongPendingClearRef.current) {
          wrongPendingClearRef.current = false;
          setShaking(false);
          setToastText('');
        }
        const next = backspaceRebus(stateRef.current, ev.clearWord);
        if (next !== stateRef.current) {
          onPlayFoley('key_backspace');
          persistState(next, puz);
        }
      } else if (ev.type === 'action' && ev.id === 'ENTER') {
        handleSubmit();
      }
    });
  }, [handleSubmit, keyboardChannel, onPlayFoley, persistState]);

  // Allow PC physical Spacebar nicely alongside Shell keyboardChannel
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === ' ' && !isCardSolved && !isAllSolved) {
        e.preventDefault();
        const puz = activePuzzleRef.current;
        let baseState = stateRef.current;
        if (wrongPendingClearRef.current) {
          wrongPendingClearRef.current = false;
          setShaking(false);
          setToastText('');
          baseState = { ...baseState, currentInput: '' };
        }
        const next = appendRebusChar(baseState, puz, ' ');
        if (next !== stateRef.current) persistState(next, puz);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isAllSolved, isCardSolved, persistState]);

  useEffect(() => {
    registerHandle({
      requestHint() {
        const puz = activePuzzleRef.current;
        const { state: next, hintText } = applyRebusHint(stateRef.current, puz);
        if (hintText) {
          onPlayFoley('hint_rustle');
          persistState(next, puz);
        }
      },
      undo() {
        // Use Backspace to edit guess
      },
      redo() {
        // Not applicable
      },
      reset() {
        const curIdx = Math.min(Math.max(0, stateRef.current.replayIndex ?? 0), replayPool.length - 1);
        const curPuz = activePuzzleRef.current;
        solvedFiredRef.current = false;
        setShaking(false);
        setToastText('');
        startedAtRef.current = Date.now();
        onPlayFoley('page_flip');
        persistState(createInitialRebusState(curIdx), curPuz);
      },
      zoomReset() {
        // Fits natively without zoom
      },
    });
    return () => registerHandle(null);
  }, [onPlayFoley, persistState, puzzle, registerHandle]);

  const handleJumpNextUnsolved = () => {
    const puz = activePuzzleRef.current;
    const nextIdx = puz.items.findIndex((it) => !stateRef.current.solvedIds.includes(it.id));
    if (nextIdx >= 0) {
      onPlayFoley('page_flip');
      persistState(selectRebusCard(stateRef.current, puz, nextIdx), puz);
    }
  };

  const isTight = viewportMode === 'portrait-tight';
  const isLandscape = viewportMode === 'landscape';
  const compact = isTight || isLandscape;

  // [P0-SLOP-P09-01] Derive word-length blank slot layout from canonical phrase so mobile solvers get automatic word spaces!
  const canonicalWordLengths = useMemo(() => {
    const raw = activeItem?.acceptedAnswers[0] ?? '';
    const words = raw
      .trim()
      .toUpperCase()
      .split(/\s+/)
      .map((w) => w.replace(/[^A-Z0-9]/g, '').length)
      .filter((len) => len > 0);
    return words.length > 0 ? words : [8];
  }, [activeItem]);

  const typedCompactLetters = useMemo(
    () => state.currentInput.toUpperCase().replace(/[^A-Z0-9]/g, ''),
    [state.currentInput],
  );
  const totalCanonicalSlots = useMemo(
    () => canonicalWordLengths.reduce((acc, n) => acc + n, 0),
    [canonicalWordLengths],
  );
  const slotWidthPx = totalCanonicalSlots >= 14 ? (compact ? 15 : 17) : compact ? 18 : 21;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'flex-start',
        gap: compact ? '6px' : '10px',
        width: '100%',
        height: '100%',
        padding: compact ? '4px 8px' : '8px 12px',
        boxSizing: 'border-box',
        backgroundColor: PUZZLE_CSS_TOKENS.paper,
        color: PUZZLE_CSS_TOKENS.ink,
        fontFamily: PRINT_TYPOGRAPHY.uiFamily,
        userSelect: 'none',
        overflow: 'hidden',
      }}
    >
      <style>{`
        @keyframes fb-rebus-shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-7px); }
          50% { transform: translateX(7px); }
          75% { transform: translateX(-5px); }
        }
        @keyframes fb-rebus-caret {
          0%, 49% { opacity: 1; }
          50%, 100% { opacity: 0; }
        }
      `}</style>

      {/* Card Numbered Pips (>= 44x44px tap targets) */}
      <div
        role="tablist"
        aria-label="Rebus cards"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
        }}
      >
        {activePuzzle.items.map((item, idx) => {
          const solved = state.solvedIds.includes(item.id);
          const active = idx === state.activeIndex;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                onPlayFoley('ui_click');
                setToastText('');
                persistState(selectRebusCard(stateRef.current, activePuzzle, idx), activePuzzle);
              }}
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '2px',
                borderTopWidth: '1px',
                borderLeftWidth: '1px',
                borderRightWidth: '1px',
                borderBottomWidth: active ? '3px' : '1.5px',
                borderStyle: 'solid',
                borderTopColor: solved ? PRINT_PALETTE.pressGreen : '#C9A045',
                borderLeftColor: solved ? PRINT_PALETTE.pressGreen : '#C9A045',
                borderRightColor: solved ? PRINT_PALETTE.pressGreen : '#C9A045',
                borderBottomColor: active
                  ? '#735318'
                  : solved
                    ? PRINT_PALETTE.pressGreen
                    : '#735318',
                backgroundColor: solved
                  ? PRINT_PALETTE.pressGreen
                  : active
                    ? '#EFE4CE'
                    : PUZZLE_CSS_TOKENS.paper,
                color: solved ? PRINT_PALETTE.inkOnAccent : PUZZLE_CSS_TOKENS.ink,
                fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                fontSize: '14px',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              {solved ? '✓' : idx + 1}
            </button>
          );
        })}
      </div>

      {/* Sculpted Mahogany & Burnished-Brass Curio-Cabinet Gallery Frame (matches p09.webp!) */}
      {activeItem && (
        <div
          data-curio-frame="mahogany-brass"
          style={{
            position: 'relative',
            width: '100%',
            maxWidth: '384px',
            padding: compact ? '6px' : '9px',
            boxSizing: 'border-box',
            background: 'linear-gradient(155deg, #4D251B 0%, #2F150E 54%, #401E15 100%)',
            borderWidth: '2px',
            borderStyle: 'solid',
            borderColor: '#C9A045',
            boxShadow:
              'inset 0 1px 0 rgba(255, 240, 198, 0.3), 0 0 0 1.5px #735318, 0 8px 20px rgba(28, 27, 25, 0.24)',
          }}
        >
          {/* Four engraved antique-brass corner pins on the mahogany moulding */}
          {(
            [
              { top: '2px', left: '2px' },
              { top: '2px', right: '2px' },
              { bottom: '2px', left: '2px' },
              { bottom: '2px', right: '2px' },
            ] as const
          ).map((pos, i) => (
            <span
              key={i}
              aria-hidden="true"
              style={{
                position: 'absolute',
                ...pos,
                width: '4px',
                height: '4px',
                borderRadius: '50%',
                backgroundColor: '#EAD07E',
                boxShadow: '0 0 0 0.8px #5A3E10',
                pointerEvents: 'none',
              }}
            />
          ))}
          <div
            style={{
              width: '100%',
              minHeight: isLandscape
                ? '110px'
                : isAllSolved
                  ? isTight
                    ? '116px'
                    : '142px'
                  : isTight
                    ? '150px'
                    : '212px',
              padding: compact ? '12px 14px' : '18px 18px',
              boxSizing: 'border-box',
              backgroundColor: '#FAF6EC',
              borderWidth: '1.5px',
              borderStyle: 'solid',
              borderColor: isCardSolved ? PRINT_PALETTE.pressGreen : '#9B7426',
              boxShadow:
                'inset 0 0 0 3px #FAF6EC, inset 0 0 0 4.5px #C9A045, inset 0 2px 6px rgba(28, 27, 25, 0.08)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              position: 'relative',
            }}
          >
            <RebusTypographicPlate item={activeItem} compact={compact} />
          </div>
        </div>
      )}

      {/* Gentle Hint Line (if requested) */}
      {activeItem && isHintShown && !isCardSolved && (
        <div
          style={{
            fontSize: '12.5px',
            fontWeight: 600,
            color: PRINT_PALETTE.cobalt,
            textAlign: 'center',
            maxWidth: '360px',
          }}
        >
          Hint: {activeItem.hint}
        </div>
      )}

      {/* Paper Answer Box with Tactile Word-Length Blank Slots (Zero <input>!) OR Post-Solve Witty Reveal Card */}
      {activeItem && isCardSolved ? (
        <div
          style={{
            width: '100%',
            maxWidth: '384px',
            padding: '8px 12px',
            boxSizing: 'border-box',
            textAlign: 'center',
            backgroundColor: '#E2EFE7',
            borderWidth: '1.5px',
            borderStyle: 'solid',
            borderColor: PRINT_PALETTE.pressGreen,
          }}
        >
          {/* Pin Next Card / Play 2 Bonus Cards AT THE TOP so Win Drawer NEVER covers it! */}
          {(!isAllSolved || replayPool.length > 1) && (
            <div style={{ marginBottom: '6px', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '8px' }}>
              {!isAllSolved ? (
                <button
                  type="button"
                  onClick={handleJumpNextUnsolved}
                  style={{
                    minHeight: '44px',
                    padding: '0 16px',
                    borderWidth: '1.5px',
                    borderStyle: 'solid',
                    borderColor: PRINT_PALETTE.cobalt,
                    backgroundColor: PRINT_PALETTE.cobalt,
                    color: PRINT_PALETTE.inkOnAccent,
                    fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Next Card →
                </button>
              ) : (
                <button
                  type="button"
                  data-rebus-bonus-btn="true"
                  data-next-puzzle-btn="true"
                  onClick={handleSwitchReplayGallery}
                  style={{
                    minHeight: '44px',
                    padding: '0 16px',
                    borderTopWidth: '1.5px',
                    borderBottomWidth: '2.5px',
                    borderLeftWidth: '0px',
                    borderRightWidth: '0px',
                    borderStyle: 'solid',
                    borderTopColor: '#C9A045',
                    borderBottomColor: '#735318',
                    borderLeftColor: 'transparent',
                    borderRightColor: 'transparent',
                    backgroundColor: '#EFE4CE',
                    color: PUZZLE_CSS_TOKENS.ink,
                    fontFamily: PRINT_TYPOGRAPHY.displayFamily,
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {replayIndex + 1 < replayPool.length
                    ? `Next Set (#${replayIndex + 2}/${replayPool.length}) →`
                    : `Replay #1/${replayPool.length} →`}
                </button>
              )}
            </div>
          )}
          <div
            style={{
              fontFamily: PRINT_TYPOGRAPHY.displayFamily,
              fontSize: '15.5px',
              fontWeight: 800,
              color: PRINT_PALETTE.pressGreen,
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
            }}
          >
            {activeItem.acceptedAnswers[0]}
          </div>
          <div style={{ fontSize: '12.5px', color: PUZZLE_CSS_TOKENS.ink, marginTop: '2px', lineHeight: 1.3 }}>
            {activeItem.revealNote}
          </div>
        </div>
      ) : (
        <div
          style={{
            width: '100%',
            maxWidth: '384px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '4px',
          }}
        >
          <div
            aria-label="Typed Rebus guess"
            data-rebus-word-slots="true"
            data-typed-input={state.currentInput}
            style={{
              width: '100%',
              minHeight: '54px',
              padding: '8px 10px',
              boxSizing: 'border-box',
              borderWidth: '1.5px',
              borderStyle: 'solid',
              borderColor: shaking ? PRINT_PALETTE.vermilion : '#9B7426',
              backgroundColor: shaking ? '#FDECE9' : '#FAF6EC',
              boxShadow: 'inset 0 1px 3px rgba(28, 27, 25, 0.06)',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'center',
              columnGap: '14px',
              rowGap: '8px',
              animation: shaking ? 'fb-rebus-shake 340ms ease-in-out' : 'none',
            }}
          >
            {(() => {
              let cursorOffset = 0;
              const wordGroups = canonicalWordLengths.map((wordLen, wIdx) => {
                const start = cursorOffset;
                cursorOffset += wordLen;
                return (
                  <div
                    key={wIdx}
                    data-rebus-word-group={wIdx}
                    style={{
                      display: 'inline-flex',
                      flexWrap: 'nowrap',
                      alignItems: 'flex-end',
                      gap: '3px',
                    }}
                  >
                    {Array.from({ length: wordLen }, (_, cIdx) => {
                      const globalIdx = start + cIdx;
                      const ch = typedCompactLetters[globalIdx] ?? '';
                      const isCaretSlot = globalIdx === typedCompactLetters.length;
                      return (
                        <span
                          key={cIdx}
                          style={{
                            width: `${slotWidthPx}px`,
                            height: '26px',
                            borderBottomWidth: '2px',
                            borderBottomStyle: 'solid',
                            borderBottomColor: shaking
                              ? PRINT_PALETTE.vermilion
                              : isCaretSlot
                                ? PRINT_PALETTE.cobalt
                                : ch
                                  ? PUZZLE_CSS_TOKENS.ink
                                  : '#9B7426',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                            fontSize: `${totalCanonicalSlots >= 14 ? 16 : 18}px`,
                            fontWeight: 800,
                            lineHeight: 1,
                            color: shaking ? PRINT_PALETTE.vermilion : PUZZLE_CSS_TOKENS.ink,
                          }}
                        >
                          {ch || (
                            isCaretSlot ? (
                              <span
                                aria-hidden="true"
                                style={{
                                  display: 'inline-block',
                                  width: '2px',
                                  height: '16px',
                                  backgroundColor: PRINT_PALETTE.cobalt,
                                  animation: 'fb-rebus-caret 1s step-end infinite',
                                }}
                              />
                            ) : (
                              ''
                            )
                          )}
                        </span>
                      );
                    })}
                  </div>
                );
              });

              const overflow = typedCompactLetters.slice(totalCanonicalSlots);
              if (overflow.length > 0) {
                wordGroups.push(
                  <div
                    key="overflow"
                    style={{
                      display: 'inline-flex',
                      flexWrap: 'nowrap',
                      alignItems: 'flex-end',
                      gap: '3px',
                    }}
                  >
                    {overflow.split('').map((ch, idx) => (
                      <span
                        key={idx}
                        style={{
                          width: `${slotWidthPx}px`,
                          height: '26px',
                          borderBottomWidth: '2px',
                          borderBottomStyle: 'solid',
                          borderBottomColor: '#B87A14',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontFamily: PRINT_TYPOGRAPHY.uiFamily,
                          fontSize: '16px',
                          fontWeight: 800,
                          lineHeight: 1,
                          color: '#735318',
                        }}
                      >
                        {ch}
                      </span>
                    ))}
                  </div>,
                );
              }
              return wordGroups;
            })()}
          </div>

          <div
            aria-live="polite"
            style={{
              minHeight: '20px',
              fontSize: '12px',
              fontWeight: 600,
              color: toastText ? PRINT_PALETTE.vermilion : PUZZLE_CSS_TOKENS.graphite,
              textAlign: 'center',
            }}
          >
            {toastText ||
              `${canonicalWordLengths.length} ${canonicalWordLengths.length === 1 ? 'word' : 'words'} (${canonicalWordLengths.join(' · ')}) — spaces auto-filled`}
          </div>
        </div>
      )}
    </div>
  );
};
