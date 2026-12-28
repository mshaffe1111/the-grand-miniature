/**
 * Permanent Genre-Tinted "SOLVED!" Rubber Stamp, Print Confetti Burst & 3-Beat Ceremony.
 * Strictly obeys CELEBRATION_TIMING (GX-04):
 *  - 0..650ms: Warm ink verification ripple (solved puzzle remains 100% visible)
 *  - 650..950ms: Distressed genre-tinted collectible rubber-stamp slam (-8deg) + 16 print-ink confetti starbursts
 *  - 1200ms+: Non-blocking bottom Completion Ribbon with Admire / optional Follow-Up / Next Page
 */

import React, { useEffect, useRef, useState } from 'react';
import { MarginNote } from '../components/MarginNote';
import type { FoleyCueId, FoleyPlayOptions } from '../contracts/audio';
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
  /** Optional same-genre next-board CTA detected from the mounted multi-board puzzle stage */
  nextPuzzleLabel?: string | null;
  /** Plain-English book headline (e.g. "Sudoku #5 Complete" — zero "Bonus" labels!) */
  bookHeadline?: string | null;
  /** Honest merged book progress label (e.g. "5 / 57 Done") */
  bookProgressLabel?: string | null;
  /** Secondary button opening this game's unified #1..#N Book Pack Shelf (e.g. "All Sudokus") */
  allInBookLabel?: string | null;
  /** Optional spoiler-free Share Result string (from PuzzleSolvedPayload.shareText) */
  shareText?: string | null;
  onPlayFoley?: (cue: FoleyCueId, options?: FoleyPlayOptions) => void;
  onOpenPackPicker?: () => void;
  onAdmire: () => void;
  onNextPuzzle?: () => void;
  onFollowUp?: (actionId: string) => void;
  onNextPage: () => void;
}

/** Strips any legacy "Bonus" phrasing so victory CTAs always read cleanly and plainly. */
export function sanitizeNoBonusLabel(raw: string): string {
  return raw
    .replace(/\bPlay\s+Bonus\s+Board\b/gi, 'Next Puzzle')
    .replace(/\bPlay\s+Bonus\b/gi, 'Next')
    .replace(/\bNext\s+Bonus\b/gi, 'Next')
    .replace(/\bBonus\s+/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

const NEXT_PUZZLE_CTA_RE =
  /^(?:Next(?:\s*[›→▸]|\s+(?:Board|Breezy|Easy|Medium|Sharp|Spicy|Master|Mini|Phrase|Case|Bonus|Quote|Hive|Cipher|Wheel|Search|Ladder|Maze|Zip|Puzzle|Grid|Word|Set|Round|Card|Trail|Wall|Nonogram|Sudoku|Queens|Chain|Game|Scene|Plate))|Play\s+(?:Another|\d+\s+Bonus|Bonus|Next))/i;
const NEXT_PUZZLE_EXCLUDE_RE =
  /\b(?:Replay|Back to|Reset|Clear|Admire|Turn to Page|Next Clue|Next in Folio)\b/i;

/**
 * Pure helper inspecting a mounted puzzle stage container for the active multi-board
 * puzzle's own enabled next-board button (excluding Replay/Reset/Admire/Turn to Page).
 * Priority order:
 *  1. Canonical `[data-next-puzzle-btn="true"]:not(:disabled)` across all 29 multi-board engines
 *  2. Legacy explicit `[data-maze-zip-next="true"]` / `[data-rebus-bonus-btn="true"]`
 *  3. Expanded text regex fallback covering every genre's bonus/next-board label
 */
export function findStageNextPuzzleButton(root: ParentNode | null): HTMLButtonElement | null {
  if (!root) return null;
  const canonicalNext = root.querySelector<HTMLButtonElement>(
    '[data-next-puzzle-btn="true"]:not(:disabled)',
  );
  if (canonicalNext) {
    const canonicalLabel = (canonicalNext.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (canonicalLabel && !NEXT_PUZZLE_EXCLUDE_RE.test(canonicalLabel)) {
      return canonicalNext;
    }
  }
  const explicitNext = root.querySelector<HTMLButtonElement>(
    '[data-maze-zip-next="true"]:not(:disabled), [data-rebus-bonus-btn="true"]:not(:disabled)',
  );
  if (explicitNext) {
    const explicitLabel = (explicitNext.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (explicitLabel && !NEXT_PUZZLE_EXCLUDE_RE.test(explicitLabel)) {
      return explicitNext;
    }
  }
  const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
  for (const btn of buttons) {
    const label = (btn.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (!label || NEXT_PUZZLE_EXCLUDE_RE.test(label)) continue;
    if (NEXT_PUZZLE_CTA_RE.test(label)) {
      return btn;
    }
  }
  return null;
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
  nextPuzzleLabel,
  bookHeadline,
  bookProgressLabel,
  allInBookLabel,
  shareText,
  onPlayFoley,
  onOpenPackPicker,
  onAdmire,
  onNextPuzzle,
  onFollowUp,
  onNextPage,
}) => {
  // Always declare hooks above early return (React Rules of Hooks invariant!)
  const [shareCopied, setShareCopied] = useState(false);
  const [shareAnnouncement, setShareAnnouncement] = useState('');
  const shareTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setShareCopied(false);
    setShareAnnouncement('');
    if (shareTimerRef.current !== null) {
      window.clearTimeout(shareTimerRef.current);
      shareTimerRef.current = null;
    }
    return () => {
      if (shareTimerRef.current !== null) {
        window.clearTimeout(shareTimerRef.current);
        shareTimerRef.current = null;
      }
    };
  }, [payload?.puzzleId, phase]);

  const showRibbon = phase === 'ribbon' && payload !== null && !ribbonDismissed;
  if (!showRibbon || !payload) return null;

  const effectiveShareText = (
    shareText ??
    (payload as PuzzleSolvedPayload & { shareText?: string }).shareText ??
    ''
  ).trim();

  const handleShareResult = async () => {
    if (!effectiveShareText) return;
    onPlayFoley?.('pencil_tap', { pitchRate: 1.08 });
    const nav = typeof navigator !== 'undefined' ? navigator : undefined;
    if (nav && typeof nav.share === 'function') {
      try {
        await nav.share({
          title: 'THE GRAND MINIATURE',
          text: effectiveShareText,
        });
        setShareAnnouncement('Result shared.');
        return;
      } catch (err) {
        // User dismissed OS share sheet — do not fall through to noisy copy error
        if (err && typeof err === 'object' && (err as { name?: string }).name === 'AbortError') {
          return;
        }
      }
    }
    if (nav?.clipboard && typeof nav.clipboard.writeText === 'function') {
      try {
        await nav.clipboard.writeText(effectiveShareText);
      } catch {
        // Graceful no-op on restricted clipboard permissions
      }
    }
    setShareCopied(true);
    setShareAnnouncement('Spoiler-free result copied to clipboard.');
    if (shareTimerRef.current !== null) {
      window.clearTimeout(shareTimerRef.current);
    }
    shareTimerRef.current = window.setTimeout(() => {
      setShareCopied(false);
      shareTimerRef.current = null;
    }, 2400);
  };

  const cleanNextLabel = nextPuzzleLabel ? sanitizeNoBonusLabel(nextPuzzleLabel) : null;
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
        <div className="fb-completion-title-block">
          {bookHeadline && (
            <p className="fb-completion-book-headline" data-testid="ribbon-book-headline">
              {bookHeadline}
            </p>
          )}
          <p className="fb-completion-summary">{payload.summaryLine}</p>
        </div>
        <span className="fb-completion-stats fb-tabular">
          {bookProgressLabel ? `${bookProgressLabel} · ` : folioProgressLabel ? `${folioProgressLabel} · ` : ''}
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

      <div
        className="fb-completion-actions"
        data-has-next-puzzle={cleanNextLabel && onNextPuzzle ? 'true' : 'false'}
      >
        {cleanNextLabel && onNextPuzzle && (
          <button
            type="button"
            data-testid="ribbon-next-puzzle-btn"
            className="fb-btn fb-ribbon-btn-next-puzzle fb-tabular"
            onClick={onNextPuzzle}
          >
            {cleanNextLabel}
          </button>
        )}

        {allInBookLabel && onOpenPackPicker && (
          <button
            type="button"
            data-testid="ribbon-all-in-book-btn"
            className="fb-btn fb-ribbon-btn-secondary"
            onClick={onOpenPackPicker}
          >
            {allInBookLabel}
          </button>
        )}

        {effectiveShareText.length > 0 && (
          <button
            type="button"
            data-testid="ribbon-share-result-btn"
            data-copied={shareCopied ? 'true' : 'false'}
            className="fb-btn fb-ribbon-btn-secondary fb-ribbon-btn-share"
            aria-label={shareCopied ? 'Result copied' : 'Share spoiler-free result'}
            onClick={() => {
              void handleShareResult();
            }}
          >
            {shareCopied ? (
              '✓ Copied'
            ) : (
              <>
                <span className="fb-share-label-full">Share Result</span>
                <span className="fb-share-label-tight" aria-hidden="true">Share</span>
              </>
            )}
          </button>
        )}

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

        {(!onOpenPackPicker || !cleanNextLabel) && (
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
                : 'All Books ▸'}
          </button>
        )}
      </div>
      {shareAnnouncement && (
        <span className="fb-sr-only" role="status" aria-live="polite">
          {shareAnnouncement}
        </span>
      )}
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
      nextPuzzleLabel={props.nextPuzzleLabel}
      onAdmire={props.onAdmire}
      onNextPuzzle={props.onNextPuzzle}
      onFollowUp={props.onFollowUp}
      onNextPage={props.onNextPage}
    />
  </>
);
