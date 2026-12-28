import { useEffect, useRef } from 'react';

export interface StaleSolvedSelfHealParams<TState> {
  /** External `solved` prop passed down from BookShell's persisted PageSaveRecord */
  externalSolved: boolean;
  /** True only when the currently hydrated active board/round is genuinely solved right now */
  isSolvedNow: boolean;
  /** Stable key identifying the active board/round (e.g. `${puzzle.id}:${replayIndex}`) */
  healKey: string;
  /** Returns the current persistable state envelope (including explicit `replayIndex` where applicable) */
  getEnvelope: () => TState;
  /** Returns current progress percent for the active board (clamped strictly to 0..99 when healing) */
  getProgressPercent: () => number;
  /** BookShell's `onStateChange` callback */
  onStateChange: (nextState: TState, progressPercent: number) => void;
  /** Pause self-heal while an async lazy replay chunk is hydrating a deep saved replayIndex */
  paused?: boolean;
}

/**
 * [P0-BLOCKER-BONUS-BOARD-STALE-SOLVED] Universal Engine-Truth Self-Heal:
 *
 * When a persistent Chrome `localStorage` save from an earlier build holds
 * `{ solved: true, progressPercent: 100, data: <unsolved Board #2+> }`, BookShell
 * hydrates the view with `solved={true}` even though the active board is genuinely
 * NOT solved. Firing `onStateChange(currentEnvelope, Math.min(99, pct))` once on
 * mount triggers `BookShell.isFreshReplayStart`, which clears `solved: false`,
 * preserves sticky `everSolved: true`, and removes any stale `SOLVED!` stamp,
 * MarginNote, or Admire Bar on Frame 1.
 *
 * Strictly guarded by `firedKeyRef` so unit tests passing hardcoded `solved={true}`
 * never enter an infinite re-render loop. Never used on Coloring / Dot-to-Dot.
 */
export function useStaleSolvedSelfHeal<TState>(params: StaleSolvedSelfHealParams<TState>): void {
  const firedKeyRef = useRef<string | null>(null);
  const getEnvelopeRef = useRef(params.getEnvelope);
  getEnvelopeRef.current = params.getEnvelope;
  const getProgressRef = useRef(params.getProgressPercent);
  getProgressRef.current = params.getProgressPercent;
  const onStateChangeRef = useRef(params.onStateChange);
  onStateChangeRef.current = params.onStateChange;

  useEffect(() => {
    if (params.paused) return;
    if (!params.externalSolved || params.isSolvedNow) {
      firedKeyRef.current = null;
      return;
    }
    if (firedKeyRef.current === params.healKey) return;
    firedKeyRef.current = params.healKey;
    const rawPct = Math.round(getProgressRef.current());
    const safePct = Math.max(0, Math.min(99, Number.isFinite(rawPct) ? rawPct : 0));
    onStateChangeRef.current(getEnvelopeRef.current(), safePct);
  }, [params.externalSolved, params.healKey, params.isSolvedNow, params.paused]);
}
