/**
 * Custom Paper-Styled 3-Row QWERTY Thumb-Zone Keyboard (zero native OS input elements).
 * Enforces GX-03 unified trigger policy:
 *  - Letter keys: pointerup-rollover with slide-to-correct & +48px elevated ink key-pop preview
 *  - Backspace: immediate pointerdown + 350ms long-press clearWord
 *  - Primary action (ENTER / TOGGLE_DIR / NEXT_CLUE / CHECK): pointerup-strict
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { FoleyCueId, FoleyPlayOptions } from '../contracts/audio';
import type { KeyboardEventPayload, ShellKeyboardSpec } from '../contracts/puzzle';

const ROW_1 = ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'] as const;
const ROW_2 = ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'] as const;
const ROW_3 = ['Z', 'X', 'C', 'V', 'B', 'N', 'M'] as const;

// Edge-to-edge 9-9-8 brass typewriter rack for Hangman (zero dead Backspace key, wider >=40-44px keys!)
const HANGMAN_ROW_1 = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'] as const;
const HANGMAN_ROW_2 = ['J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R'] as const;
const HANGMAN_ROW_3 = ['S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z'] as const;

const LONG_PRESS_CLEAR_MS = 350;

export type PaperKeyboardLayout = 'qwerty' | 'hangman-998';

export interface PaperKeyboardProps {
  spec: ShellKeyboardSpec;
  /** Layout variant: standard 10-9-7 QWERTY (default) or wider 9-9-8 Hangman rack with no Backspace */
  layout?: PaperKeyboardLayout;
  onEmit: (event: KeyboardEventPayload) => void;
  onPlayFoley: (cue: FoleyCueId, options?: FoleyPlayOptions) => void;
}

function defaultActionLabel(id: ShellKeyboardSpec['primaryActionId']): string {
  switch (id) {
    case 'ENTER':
      return 'ENTER';
    case 'TOGGLE_DIR':
      return '⇄';
    case 'NEXT_CLUE':
      return 'NEXT';
    case 'CHECK':
      return 'CHECK';
    default:
      return '';
  }
}

export const PaperKeyboard: React.FC<PaperKeyboardProps> = ({
  spec,
  layout = 'qwerty',
  onEmit,
  onPlayFoley,
}) => {
  const isHangmanLayout = layout === 'hangman-998';
  const trayRef = useRef<HTMLDivElement | null>(null);
  const letterButtonRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const activePointerIdRef = useRef<number | null>(null);
  const hoveredLetterRef = useRef<string | null>(null);

  const bsTimerRef = useRef<number | null>(null);
  const popEchoTimerRef = useRef<number | null>(null);
  const actionPointerIdRef = useRef<number | null>(null);
  const actionBtnRef = useRef<HTMLButtonElement | null>(null);

  const [hoveredLetter, setHoveredLetter] = useState<string | null>(null);
  const [echoLetter, setEchoLetter] = useState<string | null>(null);
  const [bsPressed, setBsPressed] = useState(false);
  const [actionPressed, setActionPressed] = useState(false);

  const clearPopEchoTimer = useCallback(() => {
    if (popEchoTimerRef.current !== null) {
      window.clearTimeout(popEchoTimerRef.current);
      popEchoTimerRef.current = null;
    }
  }, []);

  const setHovered = useCallback((letter: string | null) => {
    hoveredLetterRef.current = letter;
    setHoveredLetter(letter);
  }, []);

  const clearBsTimer = useCallback(() => {
    if (bsTimerRef.current !== null) {
      window.clearTimeout(bsTimerRef.current);
      bsTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearBsTimer();
      clearPopEchoTimer();
    };
  }, [clearBsTimer, clearPopEchoTimer]);

  const isLetterDisabled = useCallback(
    (letter: string): boolean => {
      if (!isHangmanLayout) return false;
      const state = spec.keyStates?.[letter];
      return state === 'correct' || state === 'absent' || state === 'used';
    },
    [isHangmanLayout, spec.keyStates],
  );

  const hitTestLetter = useCallback(
    (clientX: number, clientY: number): string | null => {
      const tray = trayRef.current;
      if (tray) {
        const trayRect = tray.getBoundingClientRect();
        // Sliding upward above the tray cancels cleanly without committing a stray character
        if (trayRect.height > 0 && clientY < trayRect.top - 14) {
          return null;
        }
      }

      for (const [letter, btn] of letterButtonRefs.current.entries()) {
        if (btn.disabled || isLetterDisabled(letter)) continue;
        const rect = btn.getBoundingClientRect();
        if (
          rect.width > 0 &&
          rect.height > 0 &&
          clientX >= rect.left &&
          clientX <= rect.right &&
          clientY >= rect.top &&
          clientY <= rect.bottom
        ) {
          return letter;
        }
      }
      return hoveredLetterRef.current && !isLetterDisabled(hoveredLetterRef.current)
        ? hoveredLetterRef.current
        : null;
    },
    [isLetterDisabled],
  );

  const handleLetterPointerDown = useCallback(
    (letter: string, e: React.PointerEvent<HTMLButtonElement>) => {
      if (isLetterDisabled(letter)) return;
      e.preventDefault();
      clearPopEchoTimer();
      setEchoLetter(null);
      activePointerIdRef.current = e.pointerId;
      setHovered(letter);
      try {
        trayRef.current?.setPointerCapture(e.pointerId);
      } catch {
        // Synthetic / jsdom pointer events may not support capture
      }
    },
    [clearPopEchoTimer, isLetterDisabled, setHovered],
  );

  const handleTrayPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (activePointerIdRef.current === null || e.pointerId !== activePointerIdRef.current) {
        return;
      }
      e.preventDefault();
      const target = hitTestLetter(e.clientX, e.clientY);
      if (target !== hoveredLetterRef.current) {
        setHovered(target);
      }
    },
    [hitTestLetter, setHovered],
  );

  const handleTrayPointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (activePointerIdRef.current === null || e.pointerId !== activePointerIdRef.current) {
        return;
      }
      e.preventDefault();
      const committed = hoveredLetterRef.current;
      activePointerIdRef.current = null;
      setHovered(null);
      try {
        trayRef.current?.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if not captured
      }
      if (committed && !isLetterDisabled(committed)) {
        onPlayFoley('key_tap');
        onEmit({ type: 'char', value: committed });
        clearPopEchoTimer();
        setEchoLetter(committed);
        popEchoTimerRef.current = window.setTimeout(() => {
          popEchoTimerRef.current = null;
          setEchoLetter(null);
        }, 90);
      }
    },
    [clearPopEchoTimer, isLetterDisabled, onEmit, onPlayFoley, setHovered],
  );

  const handleTrayPointerCancel = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (activePointerIdRef.current === e.pointerId) {
        activePointerIdRef.current = null;
        setHovered(null);
      }
    },
    [setHovered],
  );

  // Backspace: GX-03 pointerdown immediate trigger + 350ms long-press clearWord
  const handleBackspacePointerDown = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setBsPressed(true);
      onPlayFoley('key_backspace');
      onEmit({ type: 'backspace', clearWord: false });

      clearBsTimer();
      bsTimerRef.current = window.setTimeout(() => {
        bsTimerRef.current = null;
        onPlayFoley('key_backspace', { pitchRate: 0.82 });
        onEmit({ type: 'backspace', clearWord: true });
      }, LONG_PRESS_CLEAR_MS);
    },
    [clearBsTimer, onEmit, onPlayFoley],
  );

  const endBackspacePress = useCallback(() => {
    clearBsTimer();
    setBsPressed(false);
  }, [clearBsTimer]);

  // Primary Action: GX-03 pointerup-strict (must release strictly inside action button)
  const handleActionPointerDown = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    actionPointerIdRef.current = e.pointerId;
    setActionPressed(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic capture error
    }
  }, []);

  const handleActionPointerUp = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (actionPointerIdRef.current !== e.pointerId) return;
      e.preventDefault();
      e.stopPropagation();
      actionPointerIdRef.current = null;
      setActionPressed(false);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }

      const btn = actionBtnRef.current;
      let isInside = true;
      if (btn) {
        const rect = btn.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          isInside =
            e.clientX >= rect.left &&
            e.clientX <= rect.right &&
            e.clientY >= rect.top &&
            e.clientY <= rect.bottom;
        }
      }

      if (isInside && spec.primaryActionId) {
        onPlayFoley('ui_click');
        onEmit({ type: 'action', id: spec.primaryActionId });
      }
    },
    [onEmit, onPlayFoley, spec.primaryActionId],
  );

  const handleActionPointerCancel = useCallback(() => {
    actionPointerIdRef.current = null;
    setActionPressed(false);
  }, []);

  const renderLetterKey = (letter: string) => {
    const keyState = spec.keyStates?.[letter] ?? 'default';
    const disabled = isLetterDisabled(letter);
    const isPressed = !disabled && hoveredLetter === letter;
    const showPreviewPop = !disabled && (hoveredLetter === letter || echoLetter === letter);
    const stateSuffix =
      disabled && keyState === 'correct'
        ? ' (correct)'
        : disabled && keyState === 'absent'
          ? ' (missed)'
          : disabled
            ? ' (used)'
            : '';
    return (
      <button
        key={letter}
        ref={(el) => {
          if (el) {
            letterButtonRefs.current.set(letter, el);
          } else {
            letterButtonRefs.current.delete(letter);
          }
        }}
        type="button"
        disabled={disabled}
        className="fb-key-hit"
        data-key={letter}
        data-state={keyState}
        data-pressed={isPressed ? 'true' : 'false'}
        aria-label={`Letter ${letter}${stateSuffix}`}
        onPointerDown={(e) => handleLetterPointerDown(letter, e)}
        onClick={(e) => {
          // Allow keyboard/screen-reader click activation (detail === 0) without double-firing touch
          if (e.detail === 0 && !disabled) {
            onPlayFoley('key_tap');
            onEmit({ type: 'char', value: letter });
          }
        }}
      >
        <span className="fb-key-cap" aria-hidden="true">
          {letter}
        </span>
        {showPreviewPop && (
          <span
            className="fb-key-pop"
            data-testid="key-preview-pop"
            data-letter={letter}
            aria-hidden="true"
          >
            {letter}
          </span>
        )}
      </button>
    );
  };

  const hasPrimaryAction = Boolean(spec.primaryActionId);
  // RT-115: Always keep TOGGLE_DIR as a crisp single-glyph '⇄' so 360px keycaps never wrap awkwardly
  const actionLabel =
    spec.primaryActionId === 'TOGGLE_DIR'
      ? '⇄'
      : spec.primaryActionLabel || defaultActionLabel(spec.primaryActionId);

  if (isHangmanLayout) {
    return (
      <div
        ref={trayRef}
        className="fb-qwerty fb-qwerty--hangman"
        data-layout="hangman-998"
        role="group"
        aria-label="Paper Letter Keyboard"
        onPointerMove={handleTrayPointerMove}
        onPointerUp={handleTrayPointerUp}
        onPointerCancel={handleTrayPointerCancel}
      >
        <div className="fb-qwerty-row">{HANGMAN_ROW_1.map(renderLetterKey)}</div>
        <div className="fb-qwerty-row">{HANGMAN_ROW_2.map(renderLetterKey)}</div>
        <div className="fb-qwerty-row">{HANGMAN_ROW_3.map(renderLetterKey)}</div>
      </div>
    );
  }

  return (
    <div
      ref={trayRef}
      className="fb-qwerty"
      data-layout="qwerty"
      role="group"
      aria-label="Paper Letter Keyboard"
      onPointerMove={handleTrayPointerMove}
      onPointerUp={handleTrayPointerUp}
      onPointerCancel={handleTrayPointerCancel}
    >
      <div className="fb-qwerty-row">{ROW_1.map(renderLetterKey)}</div>

      <div className="fb-qwerty-row">
        <span className="fb-key-hit--spacer" aria-hidden="true" />
        {ROW_2.map(renderLetterKey)}
        <span className="fb-key-hit--spacer" aria-hidden="true" />
      </div>

      <div className="fb-qwerty-row">
        {hasPrimaryAction ? (
          <button
            ref={actionBtnRef}
            type="button"
            className="fb-key-hit fb-key-hit--action"
            data-key={spec.primaryActionId}
            data-pressed={actionPressed ? 'true' : 'false'}
            aria-label={actionLabel === '⇄' ? 'Toggle Across or Down' : actionLabel}
            onPointerDown={handleActionPointerDown}
            onPointerUp={handleActionPointerUp}
            onPointerCancel={handleActionPointerCancel}
            onClick={(e) => {
              if (e.detail === 0 && spec.primaryActionId) {
                onPlayFoley('ui_click');
                onEmit({ type: 'action', id: spec.primaryActionId });
              }
            }}
          >
            <span className="fb-key-cap" aria-hidden="true">
              {actionLabel}
            </span>
          </button>
        ) : (
          <span className="fb-key-hit--spacer" aria-hidden="true" />
        )}

        {ROW_3.map(renderLetterKey)}

        <button
          type="button"
          className="fb-key-hit fb-key-hit--action"
          data-key="BACKSPACE"
          data-pressed={bsPressed ? 'true' : 'false'}
          aria-label="Backspace (hold to clear word)"
          onPointerDown={handleBackspacePointerDown}
          onPointerUp={endBackspacePress}
          onPointerLeave={endBackspacePress}
          onPointerCancel={endBackspacePress}
          onClick={(e) => {
            if (e.detail === 0) {
              onPlayFoley('key_backspace');
              onEmit({ type: 'backspace', clearWord: false });
            }
          }}
        >
          <span className="fb-key-cap" aria-hidden="true">
            ⌫
          </span>
        </button>
      </div>
    </div>
  );
};
