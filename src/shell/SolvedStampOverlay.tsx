/**
 * Permanent Genre-Tinted "SOLVED!" Rubber Stamp, Print Confetti Burst & 3-Beat Ceremony.
 * Strictly obeys CELEBRATION_TIMING (GX-04):
 *  - 0..650ms: Warm ink verification ripple (solved puzzle remains 100% visible)
 *  - 650..950ms: Distressed genre-tinted collectible rubber-stamp slam (-8deg) + 16 print-ink confetti starbursts
 *  - 1200ms+: Non-blocking bottom Completion Ribbon with Admire / optional Follow-Up / Next Page
 */

import React from 'react';
import { MarginNote } from '../components/MarginNote';
import type { PuzzleKind, PuzzleSolvedPayload } from '../contracts/puzzle';
import { getGenreTheme } from './genreTheme';
import type { PageMarginaliaEntry } from './vaultContent';

export type CelebrationPhase = 'idle' | 'ripple' | 'stamp' | 'ribbon';

interface ConfettiParticle {
  id: number;
  dx: number;
  dy: number;
  rot: number;
  color: string;
  shape: 'fleuron' | 'star' | 'diamond';
  delayMs: number;
}

const PRINT_CONFETTI: ConfettiParticle[] = [
  { id: 0, dx: -74, dy: -42, rot: -40, color: '#C23B2B', shape: 'star', delayMs: 0 },
  { id: 1, dx: -52, dy: -72, rot: 25, color: '#1D4E89', shape: 'fleuron', delayMs: 25 },
  { id: 2, dx: -16, dy: -82, rot: 60, color: '#D49A2A', shape: 'diamond', delayMs: 15 },
  { id: 3, dx: 24, dy: -78, rot: -20, color: '#266541', shape: 'star', delayMs: 35 },
  { id: 4, dx: 58, dy: -60, rot: 45, color: '#DF8234', shape: 'fleuron', delayMs: 10 },
  { id: 5, dx: 76, dy: -26, rot: -55, color: '#7A3B69', shape: 'diamond', delayMs: 40 },
  { id: 6, dx: 78, dy: 14, rot: 35, color: '#C23B2B', shape: 'fleuron', delayMs: 20 },
  { id: 7, dx: 64, dy: 52, rot: -30, color: '#1A6B6A', shape: 'star', delayMs: 30 },
  { id: 8, dx: 30, dy: 74, rot: 50, color: '#D49A2A', shape: 'diamond', delayMs: 5 },
  { id: 9, dx: -12, dy: 78, rot: -45, color: '#266541', shape: 'fleuron', delayMs: 45 },
  { id: 10, dx: -50, dy: 66, rot: 20, color: '#DF8234', shape: 'star', delayMs: 18 },
  { id: 11, dx: -76, dy: 34, rot: -65, color: '#1D4E89', shape: 'diamond', delayMs: 32 },
  { id: 12, dx: -82, dy: -6, rot: 15, color: '#7A3B69', shape: 'fleuron', delayMs: 12 },
  { id: 13, dx: -36, dy: -52, rot: 75, color: '#C23B2B', shape: 'diamond', delayMs: 28 },
  { id: 14, dx: 42, dy: -46, rot: -70, color: '#1A6B6A', shape: 'fleuron', delayMs: 22 },
  { id: 15, dx: 44, dy: 44, rot: 40, color: '#D49A2A', shape: 'star', delayMs: 38 },
];

export interface SolvedStampOverlayProps {
  solved: boolean;
  phase: CelebrationPhase;
  puzzleKind?: PuzzleKind;
  /** Optional Royal Pocket Press stamp motto (e.g., "INKED", "8/8 FLAGGED") */
  stampLabel?: string;
}

export const SolvedStampMark: React.FC<SolvedStampOverlayProps> = ({
  solved,
  phase,
  puzzleKind,
  stampLabel,
}) => {
  const showRipple = phase === 'ripple';
  const showStamp =
    phase === 'stamp' || phase === 'ribbon' || (solved && phase === 'idle');
  const animateStamp = phase === 'stamp';
  const showConfetti = phase === 'stamp' || phase === 'ribbon';
  const theme = puzzleKind ? getGenreTheme(puzzleKind) : null;
  const stampInk = theme?.primary ?? '#C23B2B';
  const motto = stampLabel ? `★ ${stampLabel} ★` : (theme?.sealMotto ?? '★ VERIFIED ★');

  return (
    <>
      {showRipple && (
        <div
          className="fb-solved-ripple"
          style={{ borderColor: theme?.secondary ?? '#D49A2A' }}
          aria-hidden="true"
        />
      )}

      {showStamp && (
        <div
          className="fb-solved-stamp"
          data-animate={animateStamp ? 'true' : 'false'}
          role="status"
          aria-label="Puzzle Solved"
        >
          {showConfetti && (
            <div className="fb-confetti-burst" aria-hidden="true">
              {PRINT_CONFETTI.map((p) => (
                <span
                  key={p.id}
                  className={`fb-confetti-piece fb-confetti-piece--${p.shape}`}
                  style={
                    {
                      '--dx': `${p.dx}px`,
                      '--dy': `${p.dy}px`,
                      '--rot': `${p.rot}deg`,
                      '--confetti-color': p.color,
                      animationDelay: `${p.delayMs}ms`,
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>
          )}

          <svg viewBox="0 0 120 120" width="100%" height="100%" aria-hidden="true">
            <circle
              cx="60"
              cy="60"
              r="54"
              fill="rgba(247, 243, 233, 0.42)"
              stroke={stampInk}
              strokeWidth="4.5"
              strokeDasharray="18 2 44 1.5 28 2"
            />
            <circle
              cx="60"
              cy="60"
              r="46"
              fill="none"
              stroke={stampInk}
              strokeWidth="1.6"
              strokeDasharray="12 1.5 32 1"
            />
            <line x1="16" y1="45" x2="104" y2="45" stroke={stampInk} strokeWidth="1.8" />
            <line x1="16" y1="75" x2="104" y2="75" stroke={stampInk} strokeWidth="1.8" />
            <text
              x="60"
              y="34"
              textAnchor="middle"
              fill={stampInk}
              fontFamily="'IBM Plex Sans', sans-serif"
              fontSize="9"
              fontWeight="700"
              letterSpacing="1.4"
            >
              ROYAL PRESS
            </text>
            <text
              x="60"
              y="67"
              textAnchor="middle"
              fill={stampInk}
              fontFamily="'Fraunces Variable', 'Fraunces', Georgia, serif"
              fontSize="21"
              fontWeight="800"
              letterSpacing="0.8"
            >
              SOLVED!
            </text>
            <text
              x="60"
              y="91"
              textAnchor="middle"
              fill={stampInk}
              fontFamily="'IBM Plex Sans', sans-serif"
              fontSize="8.5"
              fontWeight="700"
              letterSpacing="1.2"
            >
              {motto}
            </text>
          </svg>
        </div>
      )}
    </>
  );
};

export interface CompletionRibbonProps {
  phase: CelebrationPhase;
  payload: PuzzleSolvedPayload | null;
  ribbonDismissed: boolean;
  nextPageNumber: number | null;
  /** Optional active Custom Folio status (e.g. "Folio 2 of 5") */
  folioProgressLabel?: string | null;
  /** True when the player just completed the final page of an active Custom Folio */
  isFolioEnd?: boolean;
  /** Optional frameless Royal Pocket Press marginalia reaction inked on completion */
  marginalia?: PageMarginaliaEntry | null;
  onAdmire: () => void;
  onFollowUp?: (actionId: string) => void;
  onNextPage: () => void;
}

function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const CompletionRibbon: React.FC<CompletionRibbonProps> = ({
  phase,
  payload,
  ribbonDismissed,
  nextPageNumber,
  folioProgressLabel,
  isFolioEnd = false,
  marginalia,
  onAdmire,
  onFollowUp,
  onNextPage,
}) => {
  const showRibbon = phase === 'ribbon' && payload !== null && !ribbonDismissed;
  if (!showRibbon || !payload) return null;

  const hintsLabel =
    payload.hintsUsed > 0
      ? `${payload.hintsUsed} ${payload.hintsUsed === 1 ? 'Hint' : 'Hints'}`
      : 'No Hints';

  return (
    <div
      className="fb-completion-ribbon"
      role="dialog"
      aria-label="Puzzle Completed"
    >
      <div className="fb-completion-header">
        <p className="fb-completion-summary">{payload.summaryLine}</p>
        <span className="fb-completion-stats fb-tabular">
          {folioProgressLabel ? `${folioProgressLabel} · ` : ''}
          {formatDuration(payload.elapsedMs)} · {hintsLabel}
        </span>
      </div>

      {marginalia && (
        <MarginNote
          message={marginalia.reaction}
          speaker={`Royal Pocket Press · ${marginalia.stampLabel}`}
          tone="praise"
          accentHex={marginalia.inkAccentHex}
        />
      )}

      <div className="fb-completion-actions">
        <button
          type="button"
          className="fb-btn fb-ribbon-btn-secondary"
          onClick={onAdmire}
        >
          Admire Page
        </button>

        {payload.followUpAction && onFollowUp && (
          <button
            type="button"
            className="fb-btn fb-ribbon-btn-followup"
            onClick={() => onFollowUp(payload.followUpAction!.id)}
          >
            {payload.followUpAction.label}
          </button>
        )}

        <button
          type="button"
          className="fb-btn fb-ribbon-btn-primary"
          onClick={onNextPage}
        >
          {nextPageNumber !== null
            ? folioProgressLabel
              ? `Next in Folio (p. ${String(nextPageNumber).padStart(2, '0')}) ▸`
              : `Turn to Page ${String(nextPageNumber).padStart(2, '0')} ▸`
            : isFolioEnd
              ? 'Finish Folio ▸'
              : 'Back to Contents ▸'}
        </button>
      </div>
    </div>
  );
};

/** Backwards-compatible combined export */
export const SolvedStampOverlay: React.FC<SolvedStampOverlayProps & CompletionRibbonProps> = (
  props,
) => (
  <>
    <SolvedStampMark
      solved={props.solved}
      phase={props.phase}
      puzzleKind={props.puzzleKind}
      stampLabel={props.stampLabel ?? props.marginalia?.stampLabel}
    />
    <CompletionRibbon
      phase={props.phase}
      payload={props.payload}
      ribbonDismissed={props.ribbonDismissed}
      nextPageNumber={props.nextPageNumber}
      marginalia={props.marginalia}
      onAdmire={props.onAdmire}
      onFollowUp={props.onFollowUp}
      onNextPage={props.onNextPage}
    />
  </>
);
