import { VIEWPORT_BUDGETS, type SpotDiffData, type SpotDiffTarget } from '../../contracts';
import { buildHandDrawnCirclePath } from '../whats-wrong/engine';

export interface SpotDiffState {
  foundIds: string[];
  redoIds: string[];
  lastFoundId: string | null;
  missTimestampsMs: number[];
  cooldownUntilMs: number;
  hintsUsed: number;
  activeHintTargetId: string | null;
}

export interface TwinCamera {
  scale: number;
  centerNx: number;
  centerNy: number;
}

export type SpotDiffTapOutcome =
  | { kind: 'already-found'; target: SpotDiffTarget }
  | { kind: 'cooldown'; remainingMs: number }
  | { kind: 'found'; target: SpotDiffTarget; isNowSolved: boolean }
  | { kind: 'miss-grace'; missCount: number }
  | { kind: 'miss-warning'; missCount: number }
  | { kind: 'miss-cooldown'; missCount: number; cooldownMs: number };

export const SPOT_DIFF_ANTI_MASH = {
  windowMs: 3500,
  warningThreshold: 3,
  cooldownThreshold: 4,
  cooldownDurationMs: 1800,
  minHitRadiusCssPx: VIEWPORT_BUDGETS.touch.minTapTargetPx / 2, // 22px radius => >= 44px Ø
} as const;

export const INITIAL_TWIN_CAMERA: TwinCamera = {
  scale: 1,
  centerNx: 0.5,
  centerNy: 0.5,
};

export function createInitialSpotDiffState(): SpotDiffState {
  return {
    foundIds: [],
    redoIds: [],
    lastFoundId: null,
    missTimestampsMs: [],
    cooldownUntilMs: 0,
    hintsUsed: 0,
    activeHintTargetId: null,
  };
}

export function hydrateSpotDiffState(
  puzzle: SpotDiffData,
  saved: SpotDiffState | null | undefined,
): SpotDiffState {
  const base = createInitialSpotDiffState();
  if (!saved || !Array.isArray(saved.foundIds)) return base;
  const validIds = new Set(puzzle.targets.map((t) => t.id));
  const foundIds = Array.from(new Set(saved.foundIds.filter((id) => validIds.has(id))));
  const foundSet = new Set(foundIds);
  const redoIds = Array.isArray(saved.redoIds)
    ? Array.from(
        new Set(saved.redoIds.filter((id) => validIds.has(id) && !foundSet.has(id))),
      )
    : [];
  const lastFoundId =
    saved.lastFoundId && foundIds.includes(saved.lastFoundId)
      ? saved.lastFoundId
      : foundIds[foundIds.length - 1] ?? null;
  return {
    foundIds,
    redoIds,
    lastFoundId,
    missTimestampsMs: [],
    cooldownUntilMs: 0,
    hintsUsed: typeof saved.hintsUsed === 'number' ? saved.hintsUsed : 0,
    activeHintTargetId:
      saved.activeHintTargetId &&
      validIds.has(saved.activeHintTargetId) &&
      !foundIds.includes(saved.activeHintTargetId)
        ? saved.activeHintTargetId
        : null,
  };
}

export function clampTwinCamera(
  cam: TwinCamera,
  maxZoom: number = VIEWPORT_BUDGETS.touch.maxArtZoom,
): TwinCamera {
  const rawScale = Math.max(1, Math.min(maxZoom, cam.scale));
  // [P0-VETO4-VOL04-P16-360-PLATE-OFFSET]: Hard-snap center to (0.5, 0.5) whenever at 1.0x!
  if (rawScale <= 1.001) {
    return { scale: 1, centerNx: 0.5, centerNy: 0.5 };
  }
  const half = 0.5 / rawScale;
  return {
    scale: rawScale,
    centerNx: Math.max(half, Math.min(1 - half, cam.centerNx)),
    centerNy: Math.max(half, Math.min(1 - half, cam.centerNy)),
  };
}

export function computeTwinPlateGeometry(
  plateW: number,
  plateH: number,
  contentW: number,
  contentH: number,
  cam: TwinCamera,
): {
  fitWidth: number;
  fitHeight: number;
  baseLeft: number;
  baseTop: number;
  tx: number;
  ty: number;
  contentCssWidth: number;
  contentCssHeight: number;
} {
  const safePlateW = Math.max(1, plateW);
  const safePlateH = Math.max(1, plateH);
  const safeCW = Math.max(1, contentW);
  const safeCH = Math.max(1, contentH);

  const fitScale = Math.min(safePlateW / safeCW, safePlateH / safeCH);
  const fitWidth = safeCW * fitScale;
  const fitHeight = safeCH * fitScale;
  const baseLeft = (safePlateW - fitWidth) / 2;
  const baseTop = (safePlateH - fitHeight) / 2;

  const contentCssWidth = fitWidth * cam.scale;
  const contentCssHeight = fitHeight * cam.scale;

  // [P0-VETO4-VOL04-P16-360-PLATE-OFFSET]: Hard-clamp translation to (0, 0) at <= 1.0x zoom!
  if (cam.scale <= 1.001) {
    return {
      fitWidth,
      fitHeight,
      baseLeft,
      baseTop,
      tx: 0,
      ty: 0,
      contentCssWidth: fitWidth,
      contentCssHeight: fitHeight,
    };
  }

  let tx = safePlateW / 2 - baseLeft - cam.centerNx * contentCssWidth;
  let ty = safePlateH / 2 - baseTop - cam.centerNy * contentCssHeight;

  // Keep plate cleanly framed with zero dead gaps
  if (contentCssWidth <= safePlateW) {
    tx = (safePlateW - contentCssWidth) / 2 - baseLeft;
  } else {
    const minLeft = safePlateW - contentCssWidth;
    const clampedLeft = Math.max(minLeft, Math.min(0, baseLeft + tx));
    tx = clampedLeft - baseLeft;
  }

  if (contentCssHeight <= safePlateH) {
    ty = (safePlateH - contentCssHeight) / 2 - baseTop;
  } else {
    const minTop = safePlateH - contentCssHeight;
    const clampedTop = Math.max(minTop, Math.min(0, baseTop + ty));
    ty = clampedTop - baseTop;
  }

  return {
    fitWidth,
    fitHeight,
    baseLeft,
    baseTop,
    tx,
    ty,
    contentCssWidth,
    contentCssHeight,
  };
}

export function isSpotDiffSolved(state: SpotDiffState, puzzle: SpotDiffData): boolean {
  return puzzle.targets.length > 0 && state.foundIds.length >= puzzle.targets.length;
}

export function computeSpotDiffProgress(
  state: SpotDiffState,
  puzzle: SpotDiffData,
): { found: number; total: number; percent: number } {
  const total = puzzle.targets.length;
  const found = Math.min(total, state.foundIds.length);
  return { found, total, percent: total > 0 ? Math.round((found / total) * 100) : 0 };
}

export function evaluateSpotDiffTap(
  state: SpotDiffState,
  puzzle: SpotDiffData,
  tapNx: number,
  tapNy: number,
  contentCssWidth: number,
  contentCssHeight: number,
  nowMs: number,
): { state: SpotDiffState; outcome: SpotDiffTapOutcome } {
  const foundSet = new Set(state.foundIds);
  const minDim = Math.max(1, Math.min(contentCssWidth, contentCssHeight));

  const distPx = (t: SpotDiffTarget) =>
    Math.hypot((tapNx - t.x) * contentCssWidth, (tapNy - t.y) * contentCssHeight);
  const effRadiusPx = (t: SpotDiffTarget) =>
    Math.max(t.radius * minDim, SPOT_DIFF_ANTI_MASH.minHitRadiusCssPx);

  // 1. Already-found tap -> zero penalty, pulse both circles & re-surface caption
  let closestFound: { target: SpotDiffTarget; d: number } | null = null;
  for (const t of puzzle.targets) {
    if (!foundSet.has(t.id)) continue;
    const d = distPx(t);
    if (d <= effRadiusPx(t) && (!closestFound || d < closestFound.d)) {
      closestFound = { target: t, d };
    }
  }
  if (closestFound) {
    return {
      state: { ...state, lastFoundId: closestFound.target.id },
      outcome: { kind: 'already-found', target: closestFound.target },
    };
  }

  // 2. Cooldown check (twin pan/zoom remains 100% responsive)
  if (nowMs < state.cooldownUntilMs) {
    return {
      state,
      outcome: { kind: 'cooldown', remainingMs: state.cooldownUntilMs - nowMs },
    };
  }

  // 3. Unfound target check
  let closestUnfound: { target: SpotDiffTarget; d: number } | null = null;
  for (const t of puzzle.targets) {
    if (foundSet.has(t.id)) continue;
    const d = distPx(t);
    if (d <= effRadiusPx(t) && (!closestUnfound || d < closestUnfound.d)) {
      closestUnfound = { target: t, d };
    }
  }
  if (closestUnfound) {
    const nextFoundIds = [...state.foundIds, closestUnfound.target.id];
    const nextState: SpotDiffState = {
      ...state,
      foundIds: nextFoundIds,
      redoIds: [],
      lastFoundId: closestUnfound.target.id,
      missTimestampsMs: [],
      cooldownUntilMs: 0,
      activeHintTargetId:
        state.activeHintTargetId === closestUnfound.target.id ? null : state.activeHintTargetId,
    };
    return {
      state: nextState,
      outcome: {
        kind: 'found',
        target: closestUnfound.target,
        isNowSolved: isSpotDiffSolved(nextState, puzzle),
      },
    };
  }

  // 4. Sliding-window anti-mashing grace
  const cutoff = nowMs - SPOT_DIFF_ANTI_MASH.windowMs;
  const recentMisses = state.missTimestampsMs.filter((t) => t >= cutoff);
  recentMisses.push(nowMs);

  if (recentMisses.length >= SPOT_DIFF_ANTI_MASH.cooldownThreshold) {
    return {
      state: {
        ...state,
        missTimestampsMs: recentMisses,
        cooldownUntilMs: nowMs + SPOT_DIFF_ANTI_MASH.cooldownDurationMs,
      },
      outcome: {
        kind: 'miss-cooldown',
        missCount: recentMisses.length,
        cooldownMs: SPOT_DIFF_ANTI_MASH.cooldownDurationMs,
      },
    };
  }

  if (recentMisses.length === SPOT_DIFF_ANTI_MASH.warningThreshold) {
    return {
      state: { ...state, missTimestampsMs: recentMisses },
      outcome: { kind: 'miss-warning', missCount: recentMisses.length },
    };
  }

  return {
    state: { ...state, missTimestampsMs: recentMisses },
    outcome: { kind: 'miss-grace', missCount: recentMisses.length },
  };
}

export function requestSpotDiffHint(
  state: SpotDiffState,
  puzzle: SpotDiffData,
): { state: SpotDiffState; target: SpotDiffTarget | null } {
  const foundSet = new Set(state.foundIds);
  const target = puzzle.targets.find((t) => !foundSet.has(t.id)) ?? null;
  if (!target) return { state, target: null };
  return {
    state: {
      ...state,
      hintsUsed: state.hintsUsed + 1,
      activeHintTargetId: target.id,
    },
    target,
  };
}

export function undoSpotDiff(state: SpotDiffState): SpotDiffState {
  if (state.foundIds.length === 0) return state;
  const popped = state.foundIds[state.foundIds.length - 1];
  const nextFoundIds = state.foundIds.slice(0, -1);
  return {
    ...state,
    foundIds: nextFoundIds,
    redoIds: [...state.redoIds, popped],
    lastFoundId: nextFoundIds[nextFoundIds.length - 1] ?? null,
    missTimestampsMs: [],
    cooldownUntilMs: 0,
  };
}

export function redoSpotDiff(state: SpotDiffState): SpotDiffState {
  if (state.redoIds.length === 0) return state;
  const restored = state.redoIds[state.redoIds.length - 1];
  const nextRedoIds = state.redoIds.slice(0, -1);
  const nextFoundIds = state.foundIds.includes(restored)
    ? state.foundIds
    : [...state.foundIds, restored];
  return {
    ...state,
    foundIds: nextFoundIds,
    redoIds: nextRedoIds,
    lastFoundId: restored,
    activeHintTargetId: state.activeHintTargetId === restored ? null : state.activeHintTargetId,
  };
}

export function buildHandDrawnDiffCirclePath(
  cx: number,
  cy: number,
  radius: number,
  seedKey: string,
): string {
  return buildHandDrawnCirclePath(cx, cy, radius, seedKey);
}
