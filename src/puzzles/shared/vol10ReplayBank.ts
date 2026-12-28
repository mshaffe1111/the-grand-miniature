import { sanitizeBoardTitle, sanitizeCrosswordAuthorNote } from './saveHygiene';
/**
 * Typed Issue No. 10 Replay Bank Adapter (`content/vol10/vol10-replay-bank.json`).
 * Powers zero-clutter post-round replay pools across Vol. 10 (*The Grand Carousel Clockwork Fair*):
 *  - Mini Crossword (`+3` Fairground 5x5 Minis)
 *  - Murdle (`+3` Carnival cases #30–#32 incl. Spicy 4x4 with explicit `finalQuestion` culprit pointers)
 *  - Connections (`+3` Midway & Tenth Jubilee boards)
 *  - Rebus (`+5` grayscale-solvable sight-puns)
 *  - Hangman (`+10` fresh fairground & brass-era idioms)
 *
 * Non-Vol.10 puzzles gracefully return `[primary]` / `primary` untouched.
 */

import vol10ReplayRaw from '../../../content/vol10/vol10-replay-bank.json';
import type {
  ConnectionsData,
  ConnectionsGroup,
  CrosswordClue,
  HangmanData,
  HangmanEntry,
  MiniCrosswordData,
  MurdleData,
  MurdleEntity,
  RebusData,
  RebusItem,
} from '../../contracts';

interface RawVol10Clue {
  number: number;
  answer: string;
  row: number;
  col: number;
  length: number;
  clue: string;
}

interface RawVol10Crossword {
  id: string;
  shortTitle: string;
  title: string;
  authorNote: string;
  rows: number;
  cols: number;
  grid: string[];
  clues: {
    across: RawVol10Clue[];
    down: RawVol10Clue[];
  };
}

interface RawVol10Murdle {
  id: string;
  shortTitle: string;
  title: string;
  gridSize?: number;
  setupBlurb: string;
  finalQuestion?: string;
  suspects: Array<{ id: string; name: string; role?: string; bio?: string; quote?: string }>;
  items: Array<{ id: string; name: string }>;
  locations: Array<{ id: string; name: string }>;
  clues: Array<{ index: number; text: string }>;
  solution: {
    culprit: string;
    item: string;
    location: string;
    assignments: Record<string, { item: string; location: string }>;
  };
  revealNote: string;
}

interface RawVol10Connections {
  id: string;
  shortTitle: string;
  title: string;
  subtitle: string;
  maxMistakes: number;
  shuffledTiles: string[];
  categories: Array<{
    tier: number;
    colorHex: string;
    textHex: string;
    title: string;
    words: string[];
    celebrationLine: string;
  }>;
}

interface RawVol10Rebus {
  id: string;
  displaySpec: {
    primitive: string;
    word?: string;
    pivotIndex?: number;
    topText?: string;
    bottomText?: string;
    dividerRule?: boolean;
    inkHex?: string;
    accentHex?: string;
  };
  acceptedAnswers: string[];
  hint: string;
  revealNote: string;
}

interface RawVol10Hangman {
  id: string;
  category: string;
  phrase: string;
  hint: string;
  flavorNote: string;
}

export function isVol10Id(id: string): boolean {
  return id.startsWith('v10-');
}

function makeVol10ShortLabel(fullName: string, kind: 'suspect' | 'item' | 'location'): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return fullName;
  if (kind === 'suspect') {
    const first = parts[0];
    if (
      /^(chef|dr\.?|doctor|mr\.?|ms\.?|sir|lady|baron|madame|maestro|inspector|captain|chief)$/i.test(
        first,
      ) &&
      parts[1]
    ) {
      return parts[1];
    }
    return first;
  }
  return parts[parts.length - 1];
}

function mapVol10MiniCrossword(raw: RawVol10Crossword): MiniCrosswordData {
  const clues: CrosswordClue[] = [
    ...raw.clues.across.map((c) => ({
      number: c.number,
      direction: 'across' as const,
      clue: c.clue,
      answer: c.answer.toUpperCase(),
      row: c.row,
      col: c.col,
    })),
    ...raw.clues.down.map((c) => ({
      number: c.number,
      direction: 'down' as const,
      clue: c.clue,
      answer: c.answer.toUpperCase(),
      row: c.row,
      col: c.col,
    })),
  ];
  return {
    id: raw.id,
    kind: 'mini-crossword',
    title: sanitizeBoardTitle(raw.title),
    authorNote: sanitizeCrosswordAuthorNote(raw.authorNote, raw.rows >= 7 ? 'classic-crossword' : 'mini-crossword'),
    rows: raw.rows,
    cols: raw.cols,
    solutionGrid: [...raw.grid],
    clues,
  };
}

function mapVol10Murdle(raw: RawVol10Murdle): MurdleData {
  const suspects: MurdleEntity[] = raw.suspects.map((s) => ({
    id: s.id,
    name: s.name,
    shortLabel: makeVol10ShortLabel(s.name, 'suspect'),
    blurb: s.quote ?? s.bio ?? s.role ?? s.name,
  }));
  const items: MurdleEntity[] = raw.items.map((it) => ({
    id: it.id,
    name: it.name,
    shortLabel: makeVol10ShortLabel(it.name, 'item'),
    blurb: it.name,
  }));
  const locations: MurdleEntity[] = raw.locations.map((loc) => ({
    id: loc.id,
    name: loc.name,
    shortLabel: makeVol10ShortLabel(loc.name, 'location'),
    blurb: loc.name,
  }));
  const solution: Record<string, { itemId: string; locationId: string }> = {};
  for (const [suspectId, pair] of Object.entries(raw.solution.assignments)) {
    if (!pair) continue;
    solution[suspectId] = { itemId: pair.item, locationId: pair.location };
  }
  const caseNumMatch = raw.shortTitle.match(/#?\d+/);
  const caseNumber = caseNumMatch ? `CASE ${caseNumMatch[0]}` : raw.shortTitle.toUpperCase();
  return {
    id: raw.id,
    kind: 'murdle',
    title: sanitizeBoardTitle(raw.title),
    caseNumber,
    intro: raw.finalQuestion ? `${raw.setupBlurb} ${raw.finalQuestion}` : raw.setupBlurb,
    suspects,
    items,
    locations,
    clues: raw.clues.map((c) => c.text),
    solution,
    culpritSuspectId: raw.solution.culprit,
    epilogue: raw.revealNote,
  };
}

function mapVol10Connections(raw: RawVol10Connections): ConnectionsData {
  const groups = raw.categories.slice(0, 4).map((cat, idx): ConnectionsGroup => {
    const diff = Math.min(4, Math.max(1, cat.tier || idx + 1)) as 1 | 2 | 3 | 4;
    const words = [
      cat.words[0] ?? '',
      cat.words[1] ?? '',
      cat.words[2] ?? '',
      cat.words[3] ?? '',
    ] as [string, string, string, string];
    return {
      id: `${raw.id}-g${diff}`,
      difficulty: diff,
      category: cat.title,
      explanation: cat.celebrationLine,
      bandHex: cat.colorHex,
      textHex: cat.textHex,
      words,
    };
  });
  return {
    id: raw.id,
    kind: 'connections',
    title: sanitizeBoardTitle(raw.title),
    subtitle: raw.subtitle,
    maxMistakes: raw.maxMistakes || 4,
    groups: groups as [ConnectionsGroup, ConnectionsGroup, ConnectionsGroup, ConnectionsGroup],
    initialOrder: [...raw.shuffledTiles],
  };
}

function mapVol10RebusItem(raw: RawVol10Rebus): RebusItem {
  const spec = raw.displaySpec;
  const accentHex = spec.accentHex ?? '#1D4E89';
  if (spec.primitive === 'STACKED_OVER') {
    return {
      id: raw.id,
      layoutType: 'stack',
      primaryText: spec.topText ?? '0',
      secondaryText: spec.bottomText ?? 'B.A. · M.A. · Ph.D.',
      accentHex,
      acceptedAnswers: [...raw.acceptedAnswers],
      hint: raw.hint,
      revealNote: raw.revealNote,
    };
  }
  if (spec.primitive === 'INTERSECTING_CROSS') {
    const word = (spec.word ?? 'WORD').trim().toUpperCase();
    return {
      id: raw.id,
      layoutType: 'crossed',
      primaryText: word,
      secondaryText: word,
      accentHex,
      acceptedAnswers: [...raw.acceptedAnswers],
      hint: raw.hint,
      revealNote: raw.revealNote,
    };
  }
  if (spec.primitive === 'VERTICAL_DESCEND') {
    const word = (spec.word ?? 'TOUCH').trim().toUpperCase();
    return {
      id: raw.id,
      layoutType: 'repeat',
      primaryText: `${word.split('').join(' · ')} ↓`,
      accentHex,
      acceptedAnswers: [...raw.acceptedAnswers],
      hint: raw.hint,
      revealNote: raw.revealNote,
    };
  }
  if (spec.primitive === 'STRETCHED_TALL') {
    const word = (spec.word ?? 'ORDER').trim().toUpperCase();
    return {
      id: raw.id,
      layoutType: 'repeat',
      primaryText: `↑  ${word}  ↑`,
      accentHex,
      acceptedAnswers: [...raw.acceptedAnswers],
      hint: raw.hint,
      revealNote: raw.revealNote,
    };
  }
  // TINY_FONT (e.g. lowercase hushed "talk" -> SMALL TALK)
  const word = (spec.word ?? 'talk').trim().toLowerCase();
  return {
    id: raw.id,
    layoutType: 'repeat',
    primaryText: `· ${word} ·`,
    accentHex,
    acceptedAnswers: [...raw.acceptedAnswers],
    hint: raw.hint,
    revealNote: raw.revealNote,
  };
}

function mapVol10HangmanEntry(raw: RawVol10Hangman): HangmanEntry {
  return {
    id: raw.id,
    phrase: raw.phrase.toUpperCase(),
    category: raw.category,
    hint: raw.hint,
    flavorNote: raw.flavorNote,
  };
}

export function getVol10BonusMiniCrosswords(): MiniCrosswordData[] {
  const rawList = (vol10ReplayRaw.bonusMiniCrosswords ?? []) as unknown as RawVol10Crossword[];
  return rawList.map(mapVol10MiniCrossword);
}

export function getVol10BonusMurdleCases(): MurdleData[] {
  const rawList = (vol10ReplayRaw.murdleReplayCases ?? []) as unknown as RawVol10Murdle[];
  return rawList.map(mapVol10Murdle);
}

export function getVol10BonusConnectionsBoards(): ConnectionsData[] {
  const rawList = (vol10ReplayRaw.connectionsReplayBoards ?? []) as unknown as RawVol10Connections[];
  return rawList.map(mapVol10Connections);
}

export function getVol10BonusRebusItems(): RebusItem[] {
  const rawList = (vol10ReplayRaw.rebusReplayPuzzles ?? []) as unknown as RawVol10Rebus[];
  return rawList.map(mapVol10RebusItem);
}

export function getVol10BonusHangmanEntries(): HangmanEntry[] {
  const rawList = (vol10ReplayRaw.hangmanReplayRounds ?? []) as unknown as RawVol10Hangman[];
  return rawList.map(mapVol10HangmanEntry);
}

export function getVol10MiniCrosswordReplayPool(primary: MiniCrosswordData): MiniCrosswordData[] {
  if (!isVol10Id(primary.id) || primary.kind !== 'mini-crossword') return [primary];
  const seen = new Set([primary.id]);
  const extras = getVol10BonusMiniCrosswords().filter((b) => {
    if (seen.has(b.id)) return false;
    seen.add(b.id);
    return true;
  });
  return [primary, ...extras];
}

export function getVol10MurdleReplayPool(primary: MurdleData): MurdleData[] {
  if (!isVol10Id(primary.id)) return [primary];
  const seen = new Set([primary.id]);
  const extras = getVol10BonusMurdleCases().filter((c) => {
    if (seen.has(c.id)) return false;
    seen.add(c.id);
    return true;
  });
  return [primary, ...extras];
}

export function getVol10ConnectionsReplayPool(primary: ConnectionsData): ConnectionsData[] {
  if (!isVol10Id(primary.id)) return [primary];
  const seen = new Set([primary.id]);
  const extras = getVol10BonusConnectionsBoards().filter((b) => {
    if (seen.has(b.id)) return false;
    seen.add(b.id);
    return true;
  });
  return [primary, ...extras];
}

export function getVol10RebusReplayPool(primary: RebusData): RebusData[] {
  if (!isVol10Id(primary.id)) return [primary];
  const items = getVol10BonusRebusItems();
  if (items.length === 0) return [primary];
  const bonusGallery: RebusData = {
    id: 'v10-rebus-carousel-encore',
    kind: 'rebus',
    title: 'Grand Carousel Sight-Puns',
    subtitle: 'Five grayscale-crisp visual idioms from Issue No. 10.',
    items,
  };
  return [primary, bonusGallery];
}

export function getVol10HangmanReplayData(primary: HangmanData): HangmanData {
  if (!isVol10Id(primary.id)) return primary;
  const existingIds = new Set(primary.entries.map((e) => e.id));
  const existingPhrases = new Set(primary.entries.map((e) => e.phrase.toUpperCase()));
  const extras = getVol10BonusHangmanEntries().filter(
    (e) => !existingIds.has(e.id) && !existingPhrases.has(e.phrase.toUpperCase()),
  );
  if (extras.length === 0) return primary;
  return {
    ...primary,
    entries: [...primary.entries, ...extras],
  };
}
