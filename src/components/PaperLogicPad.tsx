/**
 * Custom Paper-Styled Logic & Number Pad (zero native OS input elements).
 * - Nonogram / Queens / Murdle: Giant >=48px tactile 3-button rubber-stamp dock (Fill / Mark X / Erase; Undo/Redo lives in BookShell!)
 * - Sudoku (6x6 or 9x9): Ink vs Pencil segmented switch + 2x5 portrait / 3x3 landscape letterpress digit pad
 * Enforces GX-03 pointerdown immediate trigger policy for wide >=48px keys.
 */

import React from 'react';
import type { FoleyCueId, FoleyPlayOptions } from '../contracts/audio';
import type { KeyboardEventPayload, ShellKeyboardSpec } from '../contracts/puzzle';

export interface PaperLogicPadProps {
  spec: ShellKeyboardSpec;
  canUndo: boolean;
  onEmit: (event: KeyboardEventPayload) => void;
  onUndo: () => void;
  onPlayFoley: (cue: FoleyCueId, options?: FoleyPlayOptions) => void;
}

export const PaperLogicPad: React.FC<PaperLogicPadProps> = ({
  spec,
  canUndo,
  onEmit,
  onUndo,
  onPlayFoley,
}) => {
  const mode = spec.logicMode ?? 'nonogram';
  const activeTool = spec.activeLogicTool ?? 'fill';

  const triggerTool = (tool: 'fill' | 'mark' | 'pencil' | 'erase') => {
    onPlayFoley('pencil_tap');
    onEmit({ type: 'logic-tool', tool });
  };

  const triggerDigit = (value: number) => {
    onPlayFoley('pencil_tap', { pitchRate: activeTool === 'pencil' ? 1.12 : 0.98 });
    onEmit({ type: 'logic-digit', value });
  };

  const triggerUndo = () => {
    if (!canUndo) return;
    onPlayFoley('ui_click');
    onUndo();
  };

  if (mode === 'sudoku-9' || mode === 'sudoku-6') {
    const digits = mode === 'sudoku-6' ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6, 7, 8, 9];
    const isPencil = activeTool === 'pencil';

    return (
      <div className="fb-logic-pad" role="group" aria-label="Number Logic Pad">
        <div className="fb-sudoku-tools">
          <div className="fb-segmented-ink" role="group" aria-label="Marking Style">
            <button
              type="button"
              className="fb-btn fb-segmented-btn"
              aria-pressed={!isPencil}
              onPointerDown={(e) => {
                e.preventDefault();
                triggerTool('fill');
              }}
              onClick={(e) => {
                if (e.detail === 0) triggerTool('fill');
              }}
            >
              Ink
            </button>
            <button
              type="button"
              className="fb-btn fb-segmented-btn"
              aria-pressed={isPencil}
              onPointerDown={(e) => {
                e.preventDefault();
                triggerTool('pencil');
              }}
              onClick={(e) => {
                if (e.detail === 0) triggerTool('pencil');
              }}
            >
              Pencil
            </button>
          </div>

          <button
            type="button"
            className="fb-btn fb-ribbon-tool-btn"
            style={{ flex: '0 0 auto' }}
            disabled={!canUndo}
            onPointerDown={(e) => {
              e.preventDefault();
              triggerUndo();
            }}
            onClick={(e) => {
              if (e.detail === 0) triggerUndo();
            }}
          >
            ↶ Undo
          </button>
        </div>

        <div className="fb-sudoku-grid" data-sudoku-mode={mode}>
          {digits.map((digit) => (
            <button
              key={digit}
              type="button"
              className="fb-btn fb-digit-key fb-tabular"
              data-pencil={isPencil ? 'true' : 'false'}
              aria-label={`Number ${digit}${isPencil ? ' pencil mark' : ''}`}
              onPointerDown={(e) => {
                e.preventDefault();
                triggerDigit(digit);
              }}
              onClick={(e) => {
                if (e.detail === 0) triggerDigit(digit);
              }}
            >
              {digit}
            </button>
          ))}

          <button
            type="button"
            className="fb-btn fb-digit-key fb-digit-key--erase"
            aria-label="Erase cell"
            onPointerDown={(e) => {
              e.preventDefault();
              triggerTool('erase');
            }}
            onClick={(e) => {
              if (e.detail === 0) triggerTool('erase');
            }}
          >
            ⌫
          </button>
        </div>
      </div>
    );
  }

  // Nonogram, Queens, Murdle rubber-stamp tool dock
  const fillGlyph = mode === 'queens' ? '♛' : mode === 'murdle' ? '✓' : '■';
  const fillLabel = mode === 'queens' ? 'Crown' : mode === 'murdle' ? 'True' : 'Fill Ink';

  return (
    <div className="fb-logic-pad" role="group" aria-label="Logic Marking Tools">
      <div className="fb-logic-stamp-row">
        <button
          type="button"
          className="fb-btn fb-stamp-tool-btn"
          data-tool="fill"
          aria-pressed={activeTool === 'fill'}
          onPointerDown={(e) => {
            e.preventDefault();
            triggerTool('fill');
          }}
          onClick={(e) => {
            if (e.detail === 0) triggerTool('fill');
          }}
        >
          <span className="fb-stamp-glyph" aria-hidden="true">
            {fillGlyph}
          </span>
          <span>{fillLabel}</span>
        </button>

        <button
          type="button"
          className="fb-btn fb-stamp-tool-btn"
          data-tool="mark"
          aria-pressed={activeTool === 'mark'}
          onPointerDown={(e) => {
            e.preventDefault();
            triggerTool('mark');
          }}
          onClick={(e) => {
            if (e.detail === 0) triggerTool('mark');
          }}
        >
          <span className="fb-stamp-glyph" aria-hidden="true">
            ×
          </span>
          <span>Mark ×</span>
        </button>

        <button
          type="button"
          className="fb-btn fb-stamp-tool-btn"
          data-tool="erase"
          aria-pressed={activeTool === 'erase'}
          onPointerDown={(e) => {
            e.preventDefault();
            triggerTool('erase');
          }}
          onClick={(e) => {
            if (e.detail === 0) triggerTool('erase');
          }}
        >
          <span className="fb-stamp-glyph" aria-hidden="true">
            ⌫
          </span>
          <span>Erase</span>
        </button>
      </div>
    </div>
  );
};
