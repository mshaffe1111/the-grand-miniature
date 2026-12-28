import {
  VIEWPORT_BUDGETS,
  type HiddenPictureObject,
  type HiddenPicturesData,
} from '../../contracts';
import { buildHandDrawnCirclePath } from '../whats-wrong/engine';

export interface HiddenPicturesState {
  foundIds: string[];
  lastFoundId: string | null;
  focusedObjectId: string | null;
  missTimestampsMs: number[];
  cooldownUntilMs: number;
  hintsUsed: number;
  activeHintObjectId: string | null;
}

export type HiddenPicturesTapOutcome =
  | { kind: 'already-found'; obj: HiddenPictureObject }
  | { kind: 'cooldown'; remainingMs: number }
  | { kind: 'found'; obj: HiddenPictureObject; isNowSolved: boolean }
  | { kind: 'miss-grace'; missCount: number }
  | { kind: 'miss-warning'; missCount: number }
  | { kind: 'miss-cooldown'; missCount: number; cooldownMs: number };

export const HIDDEN_PICTURES_ANTI_MASH = {
  windowMs: 3500,
  warningThreshold: 3,
  cooldownThreshold: 4,
  cooldownDurationMs: 1800,
  minHitRadiusCssPx: VIEWPORT_BUDGETS.touch.minTapTargetPx / 2, // 22px => >= 44px Ø
} as const;

export function createInitialHiddenPicturesState(): HiddenPicturesState {
  return {
    foundIds: [],
    lastFoundId: null,
    focusedObjectId: null,
    missTimestampsMs: [],
    cooldownUntilMs: 0,
    hintsUsed: 0,
    activeHintObjectId: null,
  };
}

export function hydrateHiddenPicturesState(
  puzzle: HiddenPicturesData,
  saved: HiddenPicturesState | null | undefined,
): HiddenPicturesState {
  const base = createInitialHiddenPicturesState();
  if (!saved || !Array.isArray(saved.foundIds)) return base;
  const validIds = new Set(puzzle.objects.map((o) => o.id));
  const foundIds = Array.from(new Set(saved.foundIds.filter((id) => validIds.has(id))));
  const lastFoundId =
    saved.lastFoundId && foundIds.includes(saved.lastFoundId)
      ? saved.lastFoundId
      : foundIds[foundIds.length - 1] ?? null;
  return {
    foundIds,
    lastFoundId,
    focusedObjectId:
      saved.focusedObjectId && validIds.has(saved.focusedObjectId) && !foundIds.includes(saved.focusedObjectId)
        ? saved.focusedObjectId
        : null,
    missTimestampsMs: [],
    cooldownUntilMs: 0,
    hintsUsed: typeof saved.hintsUsed === 'number' ? saved.hintsUsed : 0,
    activeHintObjectId:
      saved.activeHintObjectId &&
      validIds.has(saved.activeHintObjectId) &&
      !foundIds.includes(saved.activeHintObjectId)
        ? saved.activeHintObjectId
        : null,
  };
}

export function isHiddenPicturesSolved(
  state: HiddenPicturesState,
  puzzle: HiddenPicturesData,
): boolean {
  return puzzle.objects.length > 0 && state.foundIds.length >= puzzle.objects.length;
}

export function computeHiddenPicturesProgress(
  state: HiddenPicturesState,
  puzzle: HiddenPicturesData,
): { found: number; total: number; percent: number } {
  const total = puzzle.objects.length;
  const found = Math.min(total, state.foundIds.length);
  return { found, total, percent: total > 0 ? Math.round((found / total) * 100) : 0 };
}

export function focusHiddenObjectClue(
  state: HiddenPicturesState,
  objectId: string,
): HiddenPicturesState {
  if (state.foundIds.includes(objectId)) return state;
  return {
    ...state,
    focusedObjectId: state.focusedObjectId === objectId ? null : objectId,
  };
}

export function evaluateHiddenPicturesTap(
  state: HiddenPicturesState,
  puzzle: HiddenPicturesData,
  tapNx: number,
  tapNy: number,
  contentCssWidth: number,
  contentCssHeight: number,
  nowMs: number,
): { state: HiddenPicturesState; outcome: HiddenPicturesTapOutcome } {
  const foundSet = new Set(state.foundIds);
  const minDim = Math.max(1, Math.min(contentCssWidth, contentCssHeight));

  const distPx = (o: HiddenPictureObject) =>
    Math.hypot((tapNx - o.x) * contentCssWidth, (tapNy - o.y) * contentCssHeight);
  const effRadiusPx = (o: HiddenPictureObject) =>
    Math.max(o.radius * minDim, HIDDEN_PICTURES_ANTI_MASH.minHitRadiusCssPx);

  // 1. Tapping an already-found hidden object -> zero penalty
  let closestFound: { obj: HiddenPictureObject; d: number } | null = null;
  for (const obj of puzzle.objects) {
    if (!foundSet.has(obj.id)) continue;
    const d = distPx(obj);
    if (d <= effRadiusPx(obj) && (!closestFound || d < closestFound.d)) {
      closestFound = { obj, d };
    }
  }
  if (closestFound) {
    return {
      state: { ...state, lastFoundId: closestFound.obj.id },
      outcome: { kind: 'already-found', obj: closestFound.obj },
    };
  }

  // 2. Active cooldown check (pan & zoom stay active!)
  if (nowMs < state.cooldownUntilMs) {
    return {
      state,
      outcome: { kind: 'cooldown', remainingMs: state.cooldownUntilMs - nowMs },
    };
  }

  // 3. Unfound object hit test
  let closestUnfound: { obj: HiddenPictureObject; d: number } | null = null;
  for (const obj of puzzle.objects) {
    if (foundSet.has(obj.id)) continue;
    const d = distPx(obj);
    if (d <= effRadiusPx(obj) && (!closestUnfound || d < closestUnfound.d)) {
      closestUnfound = { obj, d };
    }
  }
  if (closestUnfound) {
    const nextFoundIds = [...state.foundIds, closestUnfound.obj.id];
    const nextState: HiddenPicturesState = {
      ...state,
      foundIds: nextFoundIds,
      lastFoundId: closestUnfound.obj.id,
      focusedObjectId:
        state.focusedObjectId === closestUnfound.obj.id ? null : state.focusedObjectId,
      missTimestampsMs: [],
      cooldownUntilMs: 0,
      activeHintObjectId:
        state.activeHintObjectId === closestUnfound.obj.id ? null : state.activeHintObjectId,
    };
    return {
      state: nextState,
      outcome: {
        kind: 'found',
        obj: closestUnfound.obj,
        isNowSolved: isHiddenPicturesSolved(nextState, puzzle),
      },
    };
  }

  // 4. Sliding-window anti-mashing grace
  const cutoff = nowMs - HIDDEN_PICTURES_ANTI_MASH.windowMs;
  const recentMisses = state.missTimestampsMs.filter((t) => t >= cutoff);
  recentMisses.push(nowMs);

  if (recentMisses.length >= HIDDEN_PICTURES_ANTI_MASH.cooldownThreshold) {
    return {
      state: {
        ...state,
        missTimestampsMs: recentMisses,
        cooldownUntilMs: nowMs + HIDDEN_PICTURES_ANTI_MASH.cooldownDurationMs,
      },
      outcome: {
        kind: 'miss-cooldown',
        missCount: recentMisses.length,
        cooldownMs: HIDDEN_PICTURES_ANTI_MASH.cooldownDurationMs,
      },
    };
  }

  if (recentMisses.length === HIDDEN_PICTURES_ANTI_MASH.warningThreshold) {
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

export function requestHiddenPicturesHint(
  state: HiddenPicturesState,
  puzzle: HiddenPicturesData,
): { state: HiddenPicturesState; obj: HiddenPictureObject | null } {
  const foundSet = new Set(state.foundIds);
  // Prefer currently focused checklist object if unfound, else first unfound
  const obj =
    puzzle.objects.find((o) => o.id === state.focusedObjectId && !foundSet.has(o.id)) ??
    puzzle.objects.find((o) => !foundSet.has(o.id)) ??
    null;
  if (!obj) return { state, obj: null };
  return {
    state: {
      ...state,
      hintsUsed: state.hintsUsed + 1,
      activeHintObjectId: obj.id,
      focusedObjectId: obj.id,
    },
    obj,
  };
}

export function buildHiddenObjectRingPath(
  cx: number,
  cy: number,
  radius: number,
  seedKey: string,
): string {
  return buildHandDrawnCirclePath(cx, cy, radius, seedKey);
}
