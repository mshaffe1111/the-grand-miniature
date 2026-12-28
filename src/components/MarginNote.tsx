/**
 * Frameless Editorial Marginalia Note (ZERO speech bubbles, ZERO floating card boxes).
 * Renders sleek, open-paper marginalia separated by fine engraved ink hairlines
 * and italic Fraunces typography — never obstructing active puzzle grids.
 */

import React, { useEffect } from 'react';

export type MarginNoteTone = 'quip' | 'praise' | 'nudge' | 'mystery';

export interface MarginNoteProps {
  /** Editorial marginalia copy; pass null or empty string to hide cleanly */
  message: string | null;
  /** Optional editor / character attribution (e.g., "Margin Note", "Archivist") */
  speaker?: string;
  /** Semantic mood controlling subtle accent ink and printer's fleuron */
  tone?: MarginNoteTone;
  /** Optional custom ink hex override */
  accentHex?: string;
  /** Optional tap-to-dismiss callback (renders >=44x44px frameless dismiss glyph) */
  onDismiss?: () => void;
  /** Optional auto-dismiss timeout in ms */
  autoDismissMs?: number;
}

function toneFleuron(tone: MarginNoteTone): string {
  switch (tone) {
    case 'praise':
      return '✦';
    case 'nudge':
      return '☞';
    case 'mystery':
      return '❖';
    case 'quip':
    default:
      return '§';
  }
}

export const MarginNote: React.FC<MarginNoteProps> = ({
  message,
  speaker = 'Margin Note',
  tone = 'quip',
  accentHex,
  onDismiss,
  autoDismissMs,
}) => {
  useEffect(() => {
    if (!message || !onDismiss || !autoDismissMs || autoDismissMs <= 0) return;
    const timer = window.setTimeout(() => {
      onDismiss();
    }, autoDismissMs);
    return () => window.clearTimeout(timer);
  }, [message, onDismiss, autoDismissMs]);

  if (!message || message.trim().length === 0) {
    return null;
  }

  return (
    <div className="fb-margin-note-wrap" aria-live="polite">
      <aside
        className="fb-margin-note"
        data-tone={tone}
        role="status"
        style={
          accentHex
            ? ({ '--note-accent': accentHex } as React.CSSProperties)
            : undefined
        }
      >
        <span className="fb-margin-note-fleuron" aria-hidden="true">
          {toneFleuron(tone)}
        </span>

        <div className="fb-margin-note-content">
          {speaker && <span className="fb-margin-note-speaker">{speaker}</span>}
          <p className="fb-margin-note-text">{message}</p>
        </div>

        {onDismiss && (
          <button
            type="button"
            className="fb-btn fb-margin-note-close"
            aria-label="Dismiss margin note"
            onClick={onDismiss}
          >
            ×
          </button>
        )}
      </aside>
    </div>
  );
};
