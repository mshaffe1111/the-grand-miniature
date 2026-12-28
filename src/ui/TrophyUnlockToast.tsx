/**
 * Sprint 7 Standalone Engraved Parchment Trophy Unlock Toast.
 *
 * Tactile, museum-grade archival slip (<= 4.5s dwell, tap-to-dismiss, zero focus steal,
 * non-blocking top band so it NEVER overlaps CompletionRibbon or bottom thumb keyboards!).
 */

import React, { useEffect } from 'react';
import type { FormattedTrophyUnlockToast } from '../puzzles/shared/trophyCatalogAdapter';
import { TrophyMedallionSvg } from './TrophyCabinetPanel';
import './trophyCabinet.css';

export interface TrophyUnlockToastProps {
  toast: FormattedTrophyUnlockToast | null;
  reducedMotion?: boolean;
  /** Dwell duration before auto-dismiss (default 4200ms, clamped to <= 4500ms unless reducedMotion) */
  durationMs?: number;
  /** Optional click handler opening Keepsake -> Trophy Cabinet focused on the struck family */
  onOpenCabinet?: (tierId: string) => void;
  onDismiss: () => void;
}

const DEFAULT_TOAST_DURATION_MS = 4200;
const MAX_STANDARD_DURATION_MS = 4500;
const REDUCED_MOTION_DURATION_MS = 5500;

export const TrophyUnlockToast: React.FC<TrophyUnlockToastProps> = ({
  toast,
  reducedMotion = false,
  durationMs,
  onOpenCabinet,
  onDismiss,
}) => {
  const effectiveDurationMs = reducedMotion
    ? Math.max(durationMs ?? REDUCED_MOTION_DURATION_MS, REDUCED_MOTION_DURATION_MS)
    : Math.min(durationMs ?? DEFAULT_TOAST_DURATION_MS, MAX_STANDARD_DURATION_MS);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      onDismiss();
    }, effectiveDurationMs);
    return () => window.clearTimeout(timer);
  }, [toast, effectiveDurationMs, onDismiss]);

  if (!toast) return null;

  const eyebrowText =
    toast.tier === 'gold'
      ? `GOLD ${toast.badgeLabel.toUpperCase()}`
      : toast.badgeLabel.toUpperCase();

  const sublineText =
    toast.extraCount > 0
      ? `+${toast.extraCount} more struck · View Cabinet →`
      : onOpenCabinet
        ? 'View Cabinet →'
        : toast.inscription;

  return (
    <div className="tc-toast-anchor" aria-live="polite" aria-atomic="true">
      <div
        className={`tc-toast tc-toast--${toast.tier}`}
        data-testid="trophy-unlock-toast"
        data-trophy-tier={toast.tier}
        data-reduced-motion={reducedMotion ? 'true' : 'false'}
        role="status"
      >
        <button
          type="button"
          className="tc-toast-body-btn"
          onClick={() => {
            if (onOpenCabinet) {
              onOpenCabinet(toast.tierId);
            }
            onDismiss();
          }}
        >
          <span className="tc-toast-medal" aria-hidden="true">
            <TrophyMedallionSvg tier={toast.tier} size={34} decorative />
          </span>
          <span className="tc-toast-copy">
            <span className="tc-toast-eyebrow">{eyebrowText}</span>
            <span className="tc-toast-headline">{toast.headline}</span>
            <span className="tc-toast-subline">{sublineText}</span>
          </span>
        </button>

        <button
          type="button"
          className="tc-toast-close-btn"
          aria-label="Dismiss medallion notice"
          onClick={onDismiss}
        >
          ×
        </button>
      </div>
    </div>
  );
};
