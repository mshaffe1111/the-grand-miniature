/**
 * Editorial Audio & Comfort Slip for THE GRAND MINIATURE.
 * Pure tactile print controls with strictly zero native form input elements:
 *  - Foley SFX On / Muted segmented switch
 *  - Tactile 5-pip ink volume bar (role="slider" + minus/plus steppers)
 *  - Reduced Motion override toggle (System vs Reduce Motion, persisted in localStorage)
 */

import React, { useEffect, useRef } from 'react';
import type { MotionPreference } from './storage';

const VOLUME_STEPS = [0.2, 0.4, 0.6, 0.8, 1.0] as const;

export interface PreferencesSheetProps {
  muted: boolean;
  volume: number;
  reducedMotion: MotionPreference;
  highContrast?: boolean;
  onSetMuted: (muted: boolean) => void;
  onSetVolume: (volume: number) => void;
  onSetReducedMotion: (pref: MotionPreference) => void;
  onSetHighContrast?: (enabled: boolean) => void;
  /** Optional subtle tactile audition tick fired when the 5-pip volume step changes */
  onAuditionTick?: (volume: number) => void;
  onClose: () => void;
}

export const PreferencesSheet: React.FC<PreferencesSheetProps> = ({
  muted,
  volume,
  reducedMotion,
  highContrast = false,
  onSetMuted,
  onSetVolume,
  onSetReducedMotion,
  onSetHighContrast,
  onAuditionTick,
  onClose,
}) => {
  const doneBtnRef = useRef<HTMLButtonElement | null>(null);
  const scrubbingRef = useRef(false);
  const lastPipRef = useRef<number>(-1);
  const effectivePct = muted ? 0 : Math.round(volume * 100);

  useEffect(() => {
    doneBtnRef.current?.focus({ preventScroll: true });
  }, []);

  const commitSteppedVolume = (chosen: number) => {
    if (muted) onSetMuted(false);
    if (Math.abs(chosen - volume) > 0.01 || muted) {
      onSetVolume(chosen);
    }
    if (lastPipRef.current !== chosen) {
      lastPipRef.current = chosen;
      onAuditionTick?.(chosen);
    }
  };

  const stepDown = () => {
    const lower = [...VOLUME_STEPS].reverse().find((s) => s < volume - 0.01);
    if (lower !== undefined) {
      commitSteppedVolume(lower);
    } else {
      lastPipRef.current = 0;
      onSetMuted(true);
    }
  };

  const stepUp = () => {
    if (muted) {
      commitSteppedVolume(Math.max(0.2, volume));
      return;
    }
    const higher = VOLUME_STEPS.find((s) => s > volume + 0.01);
    commitSteppedVolume(higher ?? 1.0);
  };

  const handleSliderKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      stepDown();
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      stepUp();
    } else if (e.key === 'Home') {
      e.preventDefault();
      lastPipRef.current = 0;
      onSetMuted(true);
    } else if (e.key === 'End') {
      e.preventDefault();
      commitSteppedVolume(1.0);
    }
  };

  const handleSliderPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const idx = Math.min(VOLUME_STEPS.length - 1, Math.floor(ratio * VOLUME_STEPS.length));
    const chosen = VOLUME_STEPS[idx] ?? 0.8;
    commitSteppedVolume(chosen);
  };

  return (
    <div
      className="fb-sheet-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <section
        className="fb-prefs-sheet fb-paper-surface"
        role="dialog"
        aria-modal="true"
        aria-label="Audio and Comfort Preferences"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="fb-keepsake-header">
          <div>
            <h2 className="fb-keepsake-title">Audio &amp; Comfort</h2>
            <p className="fb-keepsake-sub">Paper foley and page motion settings</p>
          </div>
          <button
            ref={doneBtnRef}
            type="button"
            className="fb-btn fb-sheet-close-btn"
            aria-label="Close Preferences"
            onClick={onClose}
          >
            Done
          </button>
        </header>

        <div className="fb-prefs-body">
          {/* Row 1: Paper Foley Sound Toggle */}
          <div className="fb-prefs-row">
            <div className="fb-prefs-label-group">
              <span className="fb-prefs-label">Tactile Paper Foley</span>
              <span className="fb-prefs-desc">Page flips, pencil taps, and rubber stamps</span>
            </div>

            <div className="fb-segmented-ink" role="group" aria-label="Paper Foley Sound">
              <button
                type="button"
                className="fb-btn fb-segmented-btn"
                aria-pressed={!muted}
                onClick={() => onSetMuted(false)}
              >
                Sound On
              </button>
              <button
                type="button"
                className="fb-btn fb-segmented-btn"
                aria-pressed={muted}
                onClick={() => onSetMuted(true)}
              >
                Muted
              </button>
            </div>
          </div>

          {/* Row 2: Tactile Ink-Pip Volume Bar (Zero native range inputs) */}
          <div className="fb-prefs-row">
            <div className="fb-prefs-label-group">
              <span className="fb-prefs-label">Foley Volume</span>
              <span className="fb-prefs-desc fb-tabular">
                {muted ? 'Muted (0%)' : `${effectivePct}%`}
              </span>
            </div>

            <div className="fb-volume-control">
              <button
                type="button"
                className="fb-btn fb-volume-step-btn"
                aria-label="Decrease volume"
                onClick={stepDown}
              >
                −
              </button>

              <div
                className="fb-volume-pips"
                role="slider"
                tabIndex={0}
                aria-label="Foley volume level"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={effectivePct}
                onKeyDown={handleSliderKeyDown}
                onPointerDown={(e) => {
                  e.preventDefault();
                  scrubbingRef.current = true;
                  lastPipRef.current = -1;
                  if (typeof e.currentTarget.setPointerCapture === 'function') {
                    try {
                      e.currentTarget.setPointerCapture(e.pointerId);
                    } catch {
                      // Synthetic pointer events in jsdom have no active pointerId
                    }
                  }
                  handleSliderPointer(e);
                }}
                onPointerMove={(e) => {
                  if (!scrubbingRef.current) return;
                  handleSliderPointer(e);
                }}
                onPointerUp={(e) => {
                  if (!scrubbingRef.current) return;
                  scrubbingRef.current = false;
                  if (typeof e.currentTarget.releasePointerCapture === 'function') {
                    try {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    } catch {
                      // Safe cleanup
                    }
                  }
                }}
                onPointerCancel={() => {
                  scrubbingRef.current = false;
                }}
              >
                {VOLUME_STEPS.map((step, index) => {
                  const active = !muted && volume >= step - 0.02;
                  const barHeight = 12 + index * 4;
                  return (
                    <span
                      key={step}
                      className="fb-volume-pip-bar"
                      data-active={active ? 'true' : 'false'}
                      style={{ height: `${barHeight}px` }}
                      aria-hidden="true"
                    />
                  );
                })}
              </div>

              <button
                type="button"
                className="fb-btn fb-volume-step-btn"
                aria-label="Increase volume"
                onClick={stepUp}
              >
                +
              </button>
            </div>
          </div>

          {/* Row 3: Reduced Motion Override */}
          <div className="fb-prefs-row">
            <div className="fb-prefs-label-group">
              <span className="fb-prefs-label">Page Motion</span>
              <span className="fb-prefs-desc">
                Calm transitions for page turns and solved stamps
              </span>
            </div>

            <div className="fb-segmented-ink" role="group" aria-label="Page Motion Preference">
              <button
                type="button"
                className="fb-btn fb-segmented-btn"
                aria-pressed={reducedMotion === 'system'}
                onClick={() => onSetReducedMotion('system')}
              >
                Standard
              </button>
              <button
                type="button"
                className="fb-btn fb-segmented-btn"
                aria-pressed={reducedMotion === 'reduce'}
                onClick={() => onSetReducedMotion('reduce')}
              >
                Reduced
              </button>
            </div>
          </div>

          {/* Row 4: High Contrast Ink Comfort Toggle (WCAG-AAA darkened ink & rules for phone readers) */}
          <div className="fb-prefs-row">
            <div className="fb-prefs-label-group">
              <span className="fb-prefs-label">High Contrast Ink</span>
              <span className="fb-prefs-desc">
                Darker letterpress ink and crisper borders for effortless reading
              </span>
            </div>

            <div className="fb-segmented-ink" role="group" aria-label="High Contrast Ink Preference">
              <button
                type="button"
                data-testid="pref-high-contrast-off"
                className="fb-btn fb-segmented-btn"
                aria-pressed={!highContrast}
                onClick={() => onSetHighContrast?.(false)}
              >
                Standard
              </button>
              <button
                type="button"
                data-testid="pref-high-contrast-on"
                className="fb-btn fb-segmented-btn"
                aria-pressed={highContrast}
                onClick={() => onSetHighContrast?.(true)}
              >
                High Contrast
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
