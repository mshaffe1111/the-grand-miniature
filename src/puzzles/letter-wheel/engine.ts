/**
 * Volume 2 Game: Letter Wheel / Beehive (Brass Astrolabe Spelling Wheel) Engine
 *
 * Pure deterministic 7-letter hexagonal honeycomb word builder, Pangram bonus
 * scoring, 4-tier rank progression (Novice -> Tinkerer -> Artisan -> Watchmaker),
 * outer-petal Shuffle, non-spoiler prefix Hint, and full Vol. 2 hive & wit integration.
 */

import vol2Manifest from '../../../content/vol2/grand-miniature-vol2.json';
import vol2Wit from '../../../content/vol2/living-world-wit-vol2.json';
import vol2ReplayBank from '../../../content/vol2/vol2-replay-bank.json';

export interface LetterWheelRankDef {
  id: string;
  label: string;
  /** Fraction of max hive score required (0..1) */
  thresholdRatio: number;
}

export interface LetterWheelHive {
  id: string;
  order?: number;
  title: string;
  center: string;
  outer: string[];
  featuredPangrams: string[];
  flavorNote?: string;
  validWords: string[];
}

export interface LetterWheelData {
  id: string;
  kind?: 'letter-wheel';
  title: string;
  subtitle?: string;
  ranks?: Array<{ id: string; label: string; thresholdRatio?: number }>;
  pangramToast?: string;
  hives: LetterWheelHive[];
}

export interface LetterWheelState {
  hiveIndex: number;
  outerOrder: string[];
  currentInput: string;
  foundWords: string[];
  hintsUsed: number;
  solvedNotified: boolean;
}

export type LetterWheelSubmitOutcome =
  | { kind: 'accepted'; word: string; points: number; isPangram: boolean; reachedMasterRank: boolean }
  | { kind: 'too-short' }
  | { kind: 'missing-center' }
  | { kind: 'invalid-letters' }
  | { kind: 'already-found'; word: string }
  | { kind: 'not-in-list'; word: string };

export interface LetterWheelProgress {
  score: number;
  maxScore: number;
  masterScoreTarget: number;
  rankIndex: number;
  rank: LetterWheelRankDef;
  nextRank: LetterWheelRankDef | null;
  pointsToNextRank: number;
  pangramsFound: string[];
  totalPangrams: number;
  percentToMaster: number;
  isMastered: boolean;
  isCompleteHive: boolean;
}

export const DEFAULT_LETTER_WHEEL_RANKS: LetterWheelRankDef[] = [
  { id: 'novice', label: 'Novice', thresholdRatio: 0 },
  { id: 'tinkerer', label: 'Tinkerer', thresholdRatio: 0.2 },
  { id: 'artisan', label: 'Artisan', thresholdRatio: 0.45 },
  { id: 'watchmaker', label: 'Watchmaker', thresholdRatio: 0.7 },
];

/** Curated verified everyday-English word banks for Vol. 2 hives whose manifest entries omit inline validWords */
const CURATED_VOL2_HIVE_WORDS: Record<string, string[]> = {
  'lw01-charts': [
    'AGED', 'AGING', 'AGREE', 'AGREED', 'AGREEING', 'ANGER', 'ANGERED', 'ANGERING',
    'DANGER', 'DARING', 'DRAG', 'DRAGGED', 'DRAGGING', 'DRAINAGE', 'EAGER', 'EARNING',
    'EDGING', 'ENDING', 'ENGAGE', 'ENGAGED', 'ENGAGING', 'GAIN', 'GAINED', 'GAINING',
    'GANG', 'GARAGE', 'GARDEN', 'GARDENER', 'GARDENING', 'GEAR', 'GEARED', 'GEARING',
    'GINGER', 'GRADE', 'GRADED', 'GRADING', 'GRAIN', 'GRAND', 'GRIN', 'GRIND',
    'GRINDING', 'INNING', 'NEARING', 'RAGE', 'RAGED', 'RAGING', 'RANG', 'RANGE',
    'RANGED', 'RANGING', 'READING', 'REGAIN', 'REGAINED', 'REGARD', 'REGARDED',
    'REGARDING', 'RING', 'RINGING',
  ],
  'lw02-squall': [
    'ARBOR', 'BANANA', 'BARB', 'BARN', 'BARON', 'BOAR', 'BOBBIN', 'BONBON',
    'BOON', 'BOOR', 'BORN', 'BRAIN', 'BRAN', 'BRAWN', 'BRIAR', 'BROW',
    'BROWN', 'INBORN', 'NABOB', 'RAINBOW', 'RIBBON', 'ROBIN',
  ],
  'lw03-bunk': [
    'ANKLE', 'ANKLET', 'BAKE', 'BALK', 'BANK', 'BEAK', 'BLANK', 'BLANKET',
    'BLEAK', 'KALE', 'KEEL', 'KEEN', 'KETTLE', 'KNEE', 'KNEEL', 'KNELT',
    'LAKE', 'LANK', 'LEAK', 'LEEK', 'TAKE', 'TAKEN', 'TALK', 'TANK', 'TEAK',
  ],
};

export interface LetterWheelWitCopy {
  missingCenter: string;
  tooShort: string;
  alreadyFound: string;
  pangramFound: string;
  byHiveId: Record<string, string>;
}

const DEFAULT_LETTER_WHEEL_WIT: LetterWheelWitCopy = {
  missingCenter: 'Forgot the brass hub letter—every valid word needs the center!',
  tooShort: 'Too tiny for the astrolabe—aim for four letters or longer.',
  alreadyFound: 'Already logged in the deck book—spin Shuffle for fresh eyes!',
  pangramFound: 'PANGRAM! Every brass astrolabe letter sparked in one word!',
  byHiveId: {},
};

export const LETTER_WHEEL_WIT: LetterWheelWitCopy = (() => {
  const raw = (vol2Wit as unknown as { letterWheelWit?: Partial<LetterWheelWitCopy> }).letterWheelWit;
  return {
    missingCenter: raw?.missingCenter ?? DEFAULT_LETTER_WHEEL_WIT.missingCenter,
    tooShort: raw?.tooShort ?? DEFAULT_LETTER_WHEEL_WIT.tooShort,
    alreadyFound: raw?.alreadyFound ?? DEFAULT_LETTER_WHEEL_WIT.alreadyFound,
    pangramFound: raw?.pangramFound ?? DEFAULT_LETTER_WHEEL_WIT.pangramFound,
    byHiveId: raw?.byHiveId ?? {},
  };
})();

function sanitizeHive(raw: Partial<LetterWheelHive> & { id: string; center: string; outer: string[] }): LetterWheelHive {
  const center = raw.center.toUpperCase();
  const outer = raw.outer.map((c) => c.toUpperCase()).slice(0, 6);
  const allowed = new Set([center, ...outer]);
  const featuredPangrams = (raw.featuredPangrams ?? []).map((w) => w.toUpperCase());
  const sourceWords =
    Array.isArray(raw.validWords) && raw.validWords.length > 0
      ? raw.validWords
      : CURATED_VOL2_HIVE_WORDS[raw.id] ?? featuredPangrams;

  const validSet = new Set<string>();
  for (const w of [...sourceWords, ...featuredPangrams]) {
    const up = w.toUpperCase().replace(/[^A-Z]/g, '');
    if (up.length >= 4 && up.includes(center) && Array.from(up).every((ch) => allowed.has(ch))) {
      validSet.add(up);
    }
  }

  return {
    id: raw.id,
    order: raw.order,
    title: raw.title ?? 'Brass Beehive',
    center,
    outer,
    featuredPangrams,
    flavorNote: raw.flavorNote,
    validWords: Array.from(validSet).sort(),
  };
}

/**
 * Loads all official Volume 2 hives (grand-miniature-vol2.json + vol2-replay-bank.json).
 */
export function getLetterWheelSeedData(primary?: LetterWheelData): LetterWheelData {
  const page = (vol2Manifest.pages as Array<Record<string, unknown>>).find(
    (p) => p.type === 'letter-wheel',
  );
  const mainHives = Array.isArray(page?.hives)
    ? (page.hives as Array<Partial<LetterWheelHive> & { id: string; center: string; outer: string[] }>).map(
        sanitizeHive,
      )
    : [];
  const replayHives = Array.isArray(
    (vol2ReplayBank as unknown as { letterWheelReplayHives?: unknown[] }).letterWheelReplayHives,
  )
    ? (
        (vol2ReplayBank as unknown as {
          letterWheelReplayHives: Array<Partial<LetterWheelHive> & { id: string; center: string; outer: string[] }>;
        }).letterWheelReplayHives
      ).map(sanitizeHive)
    : [];

  const combined: LetterWheelHive[] = [];
  const seen = new Set<string>();
  const addHive = (h: LetterWheelHive) => {
    if (!seen.has(h.id)) {
      seen.add(h.id);
      combined.push(h);
    }
  };

  if (primary) {
    for (const h of primary.hives) addHive(sanitizeHive(h));
  }
  for (const h of mainHives) addHive(h);
  for (const h of replayHives) addHive(h);

  return {
    id: primary?.id ?? (typeof page?.id === 'string' ? page.id : 'v2-p09-letter-wheel'),
    kind: 'letter-wheel',
    title: primary?.title ?? (typeof page?.title === 'string' ? page.title : 'The Brass Astrolabe Wheel'),
    subtitle: primary?.subtitle ?? (typeof page?.subtitle === 'string' ? page.subtitle : undefined),
    ranks: primary?.ranks,
    pangramToast: primary?.pangramToast ?? LETTER_WHEEL_WIT.pangramFound,
    hives: combined,
  };
}

export function resolveLetterWheelRanks(puzzle: LetterWheelData): LetterWheelRankDef[] {
  if (!puzzle.ranks || puzzle.ranks.length < 4) return DEFAULT_LETTER_WHEEL_RANKS;
  const ratios = [0, 0.2, 0.45, 0.7];
  return puzzle.ranks.slice(0, 4).map((r, i) => ({
    id: r.id,
    label: r.label,
    thresholdRatio: typeof r.thresholdRatio === 'number' ? r.thresholdRatio : ratios[i] ?? 0.7,
  }));
}

export function isLetterWheelPangram(word: string, hive: LetterWheelHive): boolean {
  const up = word.toUpperCase();
  const letters = new Set(up);
  if (!letters.has(hive.center.toUpperCase())) return false;
  return hive.outer.every((ch) => letters.has(ch.toUpperCase()));
}

export function scoreLetterWheelWord(word: string, hive: LetterWheelHive): number {
  const len = word.length;
  if (len < 4) return 0;
  const base = len === 4 ? 1 : len;
  return base + (isLetterWheelPangram(word, hive) ? 7 : 0);
}

export function getActiveHive(puzzle: LetterWheelData, hiveIndex: number): LetterWheelHive {
  const safeIdx = Math.min(Math.max(0, hiveIndex), Math.max(0, puzzle.hives.length - 1));
  return sanitizeHive(puzzle.hives[safeIdx]);
}

export function createInitialLetterWheelState(
  puzzle: LetterWheelData,
  hiveIndex = 0,
): LetterWheelState {
  const hive = getActiveHive(puzzle, hiveIndex);
  return {
    hiveIndex,
    outerOrder: [...hive.outer],
    currentInput: '',
    foundWords: [],
    hintsUsed: 0,
    solvedNotified: false,
  };
}

export function hydrateLetterWheelState(
  puzzle: LetterWheelData,
  saved: LetterWheelState | null | undefined,
  fallbackHiveIndex = 0,
): LetterWheelState {
  if (!saved || typeof saved !== 'object' || !Array.isArray(saved.foundWords)) {
    return createInitialLetterWheelState(puzzle, fallbackHiveIndex);
  }
  const hiveIndex =
    typeof saved.hiveIndex === 'number' && saved.hiveIndex >= 0 && saved.hiveIndex < puzzle.hives.length
      ? saved.hiveIndex
      : fallbackHiveIndex;
  const hive = getActiveHive(puzzle, hiveIndex);
  const validSet = new Set(hive.validWords);
  const foundWords = Array.from(
    new Set(saved.foundWords.map((w) => w.toUpperCase()).filter((w) => validSet.has(w))),
  );
  const validOuter =
    Array.isArray(saved.outerOrder) &&
    saved.outerOrder.length === hive.outer.length &&
    hive.outer.every((ch) => saved.outerOrder.includes(ch))
      ? [...saved.outerOrder]
      : [...hive.outer];

  return {
    hiveIndex,
    outerOrder: validOuter,
    currentInput: typeof saved.currentInput === 'string' ? saved.currentInput.toUpperCase().slice(0, 18) : '',
    foundWords,
    hintsUsed: typeof saved.hintsUsed === 'number' && saved.hintsUsed >= 0 ? saved.hintsUsed : 0,
    solvedNotified: Boolean(saved.solvedNotified),
  };
}

export function evaluateLetterWheelProgress(
  state: LetterWheelState,
  puzzle: LetterWheelData,
): LetterWheelProgress {
  const hive = getActiveHive(puzzle, state.hiveIndex);
  const ranks = resolveLetterWheelRanks(puzzle);
  const maxScore = hive.validWords.reduce((sum, w) => sum + scoreLetterWheelWord(w, hive), 0);
  const score = state.foundWords.reduce((sum, w) => sum + scoreLetterWheelWord(w, hive), 0);

  const masterRatio = ranks[ranks.length - 1]?.thresholdRatio ?? 0.7;
  const masterScoreTarget = Math.max(1, Math.ceil(maxScore * masterRatio));

  let rankIndex = 0;
  for (let i = 0; i < ranks.length; i++) {
    const req = i === 0 ? 0 : Math.max(1, Math.ceil(maxScore * ranks[i].thresholdRatio));
    if (score >= req) rankIndex = i;
  }

  const nextRank = rankIndex + 1 < ranks.length ? ranks[rankIndex + 1] : null;
  const nextReq = nextRank ? Math.max(1, Math.ceil(maxScore * nextRank.thresholdRatio)) : maxScore;
  const pointsToNextRank = Math.max(0, nextReq - score);

  const pangramsFound = state.foundWords.filter((w) => isLetterWheelPangram(w, hive));
  const totalPangrams = hive.validWords.filter((w) => isLetterWheelPangram(w, hive)).length;

  const isMastered = score >= masterScoreTarget;
  const isCompleteHive = hive.validWords.length > 0 && state.foundWords.length >= hive.validWords.length;
  const percentToMaster = isMastered
    ? 100
    : Math.min(99, Math.round((score / Math.max(1, masterScoreTarget)) * 100));

  return {
    score,
    maxScore,
    masterScoreTarget,
    rankIndex,
    rank: ranks[rankIndex],
    nextRank,
    pointsToNextRank,
    pangramsFound,
    totalPangrams,
    percentToMaster,
    isMastered,
    isCompleteHive,
  };
}

export function appendLetterWheelChar(
  state: LetterWheelState,
  puzzle: LetterWheelData,
  rawChar: string,
): LetterWheelState {
  const ch = rawChar.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 1);
  if (!ch || state.currentInput.length >= 18) return state;
  const hive = getActiveHive(puzzle, state.hiveIndex);
  if (ch !== hive.center && !hive.outer.includes(ch)) return state;
  return { ...state, currentInput: state.currentInput + ch };
}

export function backspaceLetterWheel(
  state: LetterWheelState,
  clearAll = false,
): LetterWheelState {
  if (state.currentInput.length === 0) return state;
  return {
    ...state,
    currentInput: clearAll ? '' : state.currentInput.slice(0, -1),
  };
}

export function shuffleLetterWheelOuter(
  state: LetterWheelState,
  rng: () => number = Math.random,
): LetterWheelState {
  if (state.outerOrder.length <= 1) return state;
  const arr = [...state.outerOrder];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  if (arr.every((v, idx) => v === state.outerOrder[idx])) {
    const first = arr.shift()!;
    arr.push(first);
  }
  return { ...state, outerOrder: arr };
}

export function submitLetterWheelWord(
  state: LetterWheelState,
  puzzle: LetterWheelData,
): { state: LetterWheelState; outcome: LetterWheelSubmitOutcome } {
  const hive = getActiveHive(puzzle, state.hiveIndex);
  const word = state.currentInput.trim().toUpperCase();

  if (word.length < 4) {
    return { state: { ...state, currentInput: '' }, outcome: { kind: 'too-short' } };
  }
  const allowed = new Set([hive.center, ...hive.outer]);
  if (!Array.from(word).every((ch) => allowed.has(ch))) {
    return { state: { ...state, currentInput: '' }, outcome: { kind: 'invalid-letters' } };
  }
  if (!word.includes(hive.center)) {
    return { state: { ...state, currentInput: '' }, outcome: { kind: 'missing-center' } };
  }
  if (state.foundWords.includes(word)) {
    return { state: { ...state, currentInput: '' }, outcome: { kind: 'already-found', word } };
  }
  if (!hive.validWords.includes(word)) {
    return { state: { ...state, currentInput: '' }, outcome: { kind: 'not-in-list', word } };
  }

  const points = scoreLetterWheelWord(word, hive);
  const isPangram = isLetterWheelPangram(word, hive);
  const nextFound = [word, ...state.foundWords];
  const nextCandidate: LetterWheelState = {
    ...state,
    currentInput: '',
    foundWords: nextFound,
  };
  const prog = evaluateLetterWheelProgress(nextCandidate, puzzle);
  const reachedMasterRank = prog.isMastered && !state.solvedNotified;

  return {
    state: {
      ...nextCandidate,
      solvedNotified: state.solvedNotified || prog.isMastered,
    },
    outcome: {
      kind: 'accepted',
      word,
      points,
      isPangram,
      reachedMasterRank,
    },
  };
}

/**
 * Non-spoiler prefix Hint: reveals a 2-letter start + length nudge for one
 * unfound word (prioritizing an unfound Pangram first) without giving away the word!
 */
export function applyLetterWheelHint(
  state: LetterWheelState,
  puzzle: LetterWheelData,
): { state: LetterWheelState; hintMessage: string | null } {
  const hive = getActiveHive(puzzle, state.hiveIndex);
  const foundSet = new Set(state.foundWords);
  const remaining = hive.validWords.filter((w) => !foundSet.has(w));
  if (remaining.length === 0) return { state, hintMessage: null };

  const unfoundPangram = remaining.find((w) => isLetterWheelPangram(w, hive));
  const pick = unfoundPangram ?? remaining[0];
  const prefix = pick.slice(0, 2);
  const hintMessage = unfoundPangram
    ? `Hint: Hunt a ${pick.length}-letter Pangram starting "${prefix}…"`
    : `Hint: Try a ${pick.length}-letter word starting "${prefix}…"`;

  return {
    state: { ...state, hintsUsed: state.hintsUsed + 1 },
    hintMessage,
  };
}
