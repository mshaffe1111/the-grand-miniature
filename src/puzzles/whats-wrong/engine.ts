import { VIEWPORT_BUDGETS, type WhatsWrongData, type WhatsWrongTarget } from '../../contracts';

export interface WhatsWrongState {
  foundIds: string[];
  lastFoundId: string | null;
  missTimestampsMs: number[];
  cooldownUntilMs: number;
  hintsUsed: number;
  activeHintTargetId: string | null;
}

export type WhatsWrongTapOutcome =
  | { kind: 'already-found'; target: WhatsWrongTarget }
  | { kind: 'cooldown'; remainingMs: number }
  | { kind: 'found'; target: WhatsWrongTarget; isNowSolved: boolean }
  | { kind: 'miss-grace'; missCount: number }
  | { kind: 'miss-warning'; missCount: number }
  | { kind: 'miss-cooldown'; missCount: number; cooldownMs: number };

export const WHATS_WRONG_ANTI_MASH = {
  windowMs: 3500,
  warningThreshold: 3,
  cooldownThreshold: 4,
  cooldownDurationMs: 1800,
  minHitRadiusCssPx: VIEWPORT_BUDGETS.touch.minTapTargetPx / 2, // 22px radius => >= 44px diameter
} as const;

export function createInitialWhatsWrongState(): WhatsWrongState {
  return {
    foundIds: [],
    lastFoundId: null,
    missTimestampsMs: [],
    cooldownUntilMs: 0,
    hintsUsed: 0,
    activeHintTargetId: null,
  };
}

export function hydrateWhatsWrongState(
  puzzle: WhatsWrongData,
  saved: WhatsWrongState | null | undefined,
): WhatsWrongState {
  const base = createInitialWhatsWrongState();
  if (!saved || !Array.isArray(saved.foundIds)) return base;
  const validIds = new Set(puzzle.targets.map((t) => t.id));
  const foundIds = Array.from(new Set(saved.foundIds.filter((id) => validIds.has(id))));
  const lastFoundId =
    saved.lastFoundId && foundIds.includes(saved.lastFoundId)
      ? saved.lastFoundId
      : foundIds[foundIds.length - 1] ?? null;
  return {
    foundIds,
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

export function isWhatsWrongSolved(state: WhatsWrongState, puzzle: WhatsWrongData): boolean {
  return puzzle.targets.length > 0 && state.foundIds.length >= puzzle.targets.length;
}

export function computeWhatsWrongProgress(
  state: WhatsWrongState,
  puzzle: WhatsWrongData,
): { found: number; total: number; percent: number } {
  const total = puzzle.targets.length;
  const found = Math.min(total, state.foundIds.length);
  const percent = total > 0 ? Math.round((found / total) * 100) : 0;
  return { found, total, percent };
}

function getEffectiveScreenRadiusPx(
  target: WhatsWrongTarget,
  contentCssWidth: number,
  contentCssHeight: number,
): number {
  const minDim = Math.max(1, Math.min(contentCssWidth, contentCssHeight));
  return Math.max(target.radius * minDim, WHATS_WRONG_ANTI_MASH.minHitRadiusCssPx);
}

function getScreenDistancePx(
  nx: number,
  ny: number,
  target: WhatsWrongTarget,
  contentCssWidth: number,
  contentCssHeight: number,
): number {
  const dx = (nx - target.x) * contentCssWidth;
  const dy = (ny - target.y) * contentCssHeight;
  return Math.hypot(dx, dy);
}

/**
 * Evaluates a tap on the illustration with:
 * - Dynamic screen-space forgiving hit radius (>= 44px diameter minimum)
 * - Zero penalty when tapping an already-found circle (re-surfaces caption)
 * - Sliding-window anti-mashing grace: misses 1-2 = zero lockout, miss 3 = warning, >=4 in 3.5s = 1.8s cooldown
 */
export function evaluateWhatsWrongTap(
  state: WhatsWrongState,
  puzzle: WhatsWrongData,
  tapNx: number,
  tapNy: number,
  contentCssWidth: number,
  contentCssHeight: number,
  nowMs: number,
): { state: WhatsWrongState; outcome: WhatsWrongTapOutcome } {
  const foundSet = new Set(state.foundIds);

  // 1. Tapping an already-found absurdity never penalizes — re-surfaces its deadpan caption
  let closestFound: { target: WhatsWrongTarget; dist: number } | null = null;
  for (const target of puzzle.targets) {
    if (!foundSet.has(target.id)) continue;
    const dist = getScreenDistancePx(tapNx, tapNy, target, contentCssWidth, contentCssHeight);
    const radius = getEffectiveScreenRadiusPx(target, contentCssWidth, contentCssHeight);
    if (dist <= radius && (!closestFound || dist < closestFound.dist)) {
      closestFound = { target, dist };
    }
  }
  if (closestFound) {
    return {
      state: { ...state, lastFoundId: closestFound.target.id },
      outcome: { kind: 'already-found', target: closestFound.target },
    };
  }

  // 2. Check active anti-mash sepia cooldown (pan & zoom still work freely!)
  if (nowMs < state.cooldownUntilMs) {
    return {
      state,
      outcome: { kind: 'cooldown', remainingMs: state.cooldownUntilMs - nowMs },
    };
  }

  // 3. Test unfound absurdities using dynamic forgiving radius (>= 44px screen diameter)
  let closestUnfound: { target: WhatsWrongTarget; dist: number } | null = null;
  for (const target of puzzle.targets) {
    if (foundSet.has(target.id)) continue;
    const dist = getScreenDistancePx(tapNx, tapNy, target, contentCssWidth, contentCssHeight);
    const radius = getEffectiveScreenRadiusPx(target, contentCssWidth, contentCssHeight);
    if (dist <= radius && (!closestUnfound || dist < closestUnfound.dist)) {
      closestUnfound = { target, dist };
    }
  }

  if (closestUnfound) {
    const nextFoundIds = [...state.foundIds, closestUnfound.target.id];
    const nextState: WhatsWrongState = {
      ...state,
      foundIds: nextFoundIds,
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
        isNowSolved: isWhatsWrongSolved(nextState, puzzle),
      },
    };
  }

  // 4. Missed tap -> sliding-window anti-mashing grace
  const cutoff = nowMs - WHATS_WRONG_ANTI_MASH.windowMs;
  const recentMisses = state.missTimestampsMs.filter((t) => t >= cutoff);
  recentMisses.push(nowMs);

  if (recentMisses.length >= WHATS_WRONG_ANTI_MASH.cooldownThreshold) {
    return {
      state: {
        ...state,
        missTimestampsMs: recentMisses,
        cooldownUntilMs: nowMs + WHATS_WRONG_ANTI_MASH.cooldownDurationMs,
      },
      outcome: {
        kind: 'miss-cooldown',
        missCount: recentMisses.length,
        cooldownMs: WHATS_WRONG_ANTI_MASH.cooldownDurationMs,
      },
    };
  }

  if (recentMisses.length === WHATS_WRONG_ANTI_MASH.warningThreshold) {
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

export function requestWhatsWrongHint(
  state: WhatsWrongState,
  puzzle: WhatsWrongData,
): { state: WhatsWrongState; target: WhatsWrongTarget | null } {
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

export function resetWhatsWrong(): WhatsWrongState {
  return createInitialWhatsWrongState();
}

/**
 * Clamps a rendered SVG overlay circle (found mark or hint spotlight) strictly inside
 * [marginRatio .. 1 - marginRatio] artwork bounds (default 0.02..0.98) so rings NEVER bleed past the frame (EXT-06).
 */
export function clampOverlayCircle(
  nx: number,
  ny: number,
  desiredRadiusPx: number,
  vbW: number,
  vbH: number,
  marginRatio = 0.02,
): { cx: number; cy: number; r: number } {
  const minX = vbW * marginRatio;
  const maxX = vbW * (1 - marginRatio);
  const minY = vbH * marginRatio;
  const maxY = vbH * (1 - marginRatio);

  const maxAllowedRadius = Math.max(8, Math.min((maxX - minX) / 2, (maxY - minY) / 2));
  const r = Math.min(desiredRadiusPx, maxAllowedRadius);
  const cx = Math.max(minX + r, Math.min(maxX - r, nx * vbW));
  const cy = Math.max(minY + r, Math.min(maxY - r, ny * vbH));
  return { cx, cy, r };
}

/** Deterministic hand-drawn wobbly vermilion circle path (1.14 revolutions) seeded by target id */
export function buildHandDrawnCirclePath(
  cx: number,
  cy: number,
  radius: number,
  seedKey: string,
): string {
  let seed = 2166136261;
  for (let i = 0; i < seedKey.length; i++) {
    seed ^= seedKey.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  const nextRand = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return ((seed >>> 0) % 1000) / 1000;
  };

  const steps = 28;
  const totalAngle = Math.PI * 2 * 1.14;
  const startAngle = -Math.PI * 0.45 + (nextRand() - 0.5) * 0.4;
  const points: { x: number; y: number }[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = startAngle + t * totalAngle;
    const wobble = 1 + Math.sin(angle * 3 + seed) * 0.045 + (nextRand() - 0.5) * 0.05;
    // Slight inward/outward spiral on overlap tail so it looks genuinely hand-penciled
    const tailOffset = t > 0.88 ? (t - 0.88) * 0.35 : 0;
    const r = radius * (wobble + tailOffset);
    points.push({
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
    });
  }

  let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 1; i < points.length - 1; i++) {
    const midX = (points[i].x + points[i + 1].x) / 2;
    const midY = (points[i].y + points[i + 1].y) / 2;
    d += ` Q ${points[i].x.toFixed(2)} ${points[i].y.toFixed(2)} ${midX.toFixed(2)} ${midY.toFixed(2)}`;
  }
  const last = points[points.length - 1];
  d += ` L ${last.x.toFixed(2)} ${last.y.toFixed(2)}`;
  return d;
}
