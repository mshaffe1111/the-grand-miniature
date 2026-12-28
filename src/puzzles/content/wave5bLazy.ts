/**
 * Sprint 5 Quantity Wave 5B — Lazy Chunk (`content-mega-wave5b`)
 * Loads `content/arcade/mega-puzzle-pack8.json` (+56 certified boards) strictly on demand:
 *  - Codeword (+10)
 *  - Letter Wheel / Beehive (+10)
 *  - Word Ladder (+10)
 *  - Cryptogram (+10)
 *  - Brass Cross-Wordle (+8)
 *  - Clockwork Jumble (+8)
 */

import megaPack8Raw from '../../../content/arcade/mega-puzzle-pack8.json';
import type {
  ClockworkJumbleData,
  CodewordData,
  CrossWordleClueEntry,
  CrossWordleData,
  CryptogramData,
  JumbleWordItem,
  LetterWheelHive,
  WordLadderData,
} from '../../contracts';

type CryptogramEntry = CryptogramData['entries'][number];

interface RawCodeword {
  id: string;
  title: string;
  editorialIntro?: string;
  subtitle?: string;
  rows: number;
  cols: number;
  grid: string[];
  letterToCode: Record<string, number>;
  starterLetters: string[];
  completionToast?: string;
  flavorNote?: string;
}

interface RawLetterWheel {
  id: string;
  order?: number;
  title: string;
  center: string;
  outer: string[];
  featuredPangrams: string[];
  flavorNote?: string;
  validWords?: string[];
}

interface RawWordLadder {
  id: string;
  title: string;
  startWord: string;
  endWord: string;
  rungs: Array<{ word: string; clue: string }>;
  revealToast?: string;
}

interface RawCryptogram {
  id: string;
  plaintext: string;
  ciphertext: string;
  attribution: string;
  hint: string;
}

interface RawCrossWordle {
  id: string;
  order?: number;
  difficulty?: string;
  title: string;
  subtitle: string;
  rows: number;
  cols: number;
  screwCells: [number, number][];
  lockedAnchorCells?: [number, number][];
  parSwaps: number;
  minSwaps: number;
  startGrid: string[];
  initialFeedback?: string[];
  solutionGrid: string[];
  words: {
    across: CrossWordleClueEntry[];
    down: CrossWordleClueEntry[];
  };
  revealToast?: string;
}

interface RawJumble {
  id: string;
  order?: number;
  difficulty?: string;
  title: string;
  riddleSetup: string;
  punchlinePrompt: string;
  punchlineAnswer: string;
  punchlinePattern: number[];
  words: JumbleWordItem[];
  circledLetterBank: string;
  revealToast?: string;
}

function pickStarterPlaintextLetters(plaintext: string): string[] {
  const freq = new Map<string, number>();
  for (const ch of plaintext.toUpperCase()) {
    if (/^[A-Z]$/.test(ch)) {
      freq.set(ch, (freq.get(ch) ?? 0) + 1);
    }
  }
  const ranked = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([ch]) => ch);
  if (ranked.length >= 4) return [ranked[1], ranked[3]];
  return ranked.slice(0, 2);
}

export function getWave5Codewords(fallbackSubtitle = 'Crack every numbered letter!'): CodewordData[] {
  const list = (megaPack8Raw.codewordReplayBoards ?? []) as unknown as RawCodeword[];
  return list.map((raw) => ({
    id: raw.id,
    kind: 'codeword',
    title: raw.title,
    subtitle: raw.editorialIntro ?? raw.subtitle ?? fallbackSubtitle,
    rows: raw.rows,
    cols: raw.cols,
    solutionGrid: [...raw.grid],
    letterToCode: { ...raw.letterToCode },
    starterLetters: [...raw.starterLetters],
    flavorNote: raw.completionToast ?? raw.flavorNote ?? 'Every numbered letter cracked!',
  }));
}

export function getWave5LetterWheelHives(): LetterWheelHive[] {
  const list = (megaPack8Raw.letterWheelReplayBoards ?? []) as unknown as RawLetterWheel[];
  return list.map((raw) => ({
    id: raw.id,
    order: raw.order,
    title: raw.title,
    center: raw.center.toUpperCase(),
    outer: raw.outer.map((ch) => ch.toUpperCase()),
    featuredPangrams: raw.featuredPangrams.map((w) => w.toUpperCase()),
    flavorNote: raw.flavorNote,
    validWords: raw.validWords?.map((w) => w.toUpperCase()),
  }));
}

export function getWave5WordLadders(baseAllowedWords: string[]): WordLadderData[] {
  const list = (megaPack8Raw.wordLadderReplayBoards ?? []) as unknown as RawWordLadder[];
  const sharedAllowed = new Set<string>(
    baseAllowedWords.map((w) => w.trim().toUpperCase()).filter(Boolean),
  );
  const prepared = list.map((raw) => {
    const startUpper = raw.startWord.trim().toUpperCase();
    const endUpper = raw.endWord.trim().toUpperCase();
    sharedAllowed.add(startUpper);
    sharedAllowed.add(endUpper);
    const rungs = raw.rungs
      .filter((r, idx) => !(idx === 0 && r.word.trim().toUpperCase() === startUpper))
      .map((r) => {
        const up = r.word.trim().toUpperCase();
        sharedAllowed.add(up);
        return { word: up, clue: r.clue };
      });
    return { raw, startUpper, endUpper, rungs };
  });
  const allowedWords = Array.from(sharedAllowed);
  return prepared.map(({ raw, startUpper, endUpper, rungs }) => ({
    id: raw.id,
    kind: 'word-ladder',
    title: raw.title,
    subtitle: raw.revealToast ?? 'Change one letter per rung to climb from start to finish.',
    startWord: startUpper,
    endWord: endUpper,
    rungs,
    allowedWords,
  }));
}

export function getWave5CryptogramEntries(): CryptogramEntry[] {
  const list = (megaPack8Raw.cryptogramReplayBoards ?? []) as unknown as RawCryptogram[];
  return list.map((raw) => ({
    id: raw.id,
    author: raw.attribution,
    plaintext: raw.plaintext.toUpperCase(),
    ciphertext: raw.ciphertext.toUpperCase(),
    starterLetters: pickStarterPlaintextLetters(raw.plaintext),
    hint: raw.hint,
  }));
}

export function getWave5CrossWordles(): CrossWordleData[] {
  const list = (megaPack8Raw.bonusCrossWordleBoards ?? []) as unknown as RawCrossWordle[];
  return list.map((raw) => ({
    id: raw.id,
    kind: 'cross-wordle',
    order: raw.order,
    difficulty: raw.difficulty,
    title: raw.title,
    subtitle: raw.subtitle,
    rows: raw.rows,
    cols: raw.cols,
    screwCells: raw.screwCells.map(([r, c]) => [r, c] as [number, number]),
    lockedAnchorCells: raw.lockedAnchorCells?.map(([r, c]) => [r, c] as [number, number]),
    parSwaps: raw.parSwaps,
    minSwaps: raw.minSwaps,
    startGrid: [...raw.startGrid],
    initialFeedback: raw.initialFeedback ? [...raw.initialFeedback] : undefined,
    solutionGrid: [...raw.solutionGrid],
    words: {
      across: raw.words.across.map((w) => ({ ...w, word: w.word.toUpperCase() })),
      down: raw.words.down.map((w) => ({ ...w, word: w.word.toUpperCase() })),
    },
    revealToast: raw.revealToast,
  }));
}

export function getWave5ClockworkJumbles(): ClockworkJumbleData[] {
  const list = (megaPack8Raw.bonusClockworkJumbleBoards ?? []) as unknown as RawJumble[];
  return list.map((raw) => ({
    id: raw.id,
    kind: 'clockwork-jumble',
    order: raw.order,
    difficulty: raw.difficulty,
    title: raw.title,
    riddleSetup: raw.riddleSetup,
    punchlinePrompt: raw.punchlinePrompt,
    punchlineAnswer: raw.punchlineAnswer.toUpperCase(),
    punchlinePattern: [...raw.punchlinePattern],
    words: raw.words.map((w) => ({
      word: w.word.toUpperCase(),
      scrambled: w.scrambled.toUpperCase(),
      circledIndices: [...w.circledIndices],
    })),
    circledLetterBank: raw.circledLetterBank.toUpperCase(),
    revealToast: raw.revealToast,
  }));
}
