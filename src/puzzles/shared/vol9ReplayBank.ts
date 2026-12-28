import { sanitizeBoardTitle, sanitizeCrosswordAuthorNote } from './saveHygiene';
/**
 * Typed Issue No. 9 Replay Bank Adapter (`content/vol9/vol9-replay-bank.json`).
 * Powers zero-clutter post-round replay pools across Vol. 9 (*The Snowglobe Clocktower Chalet*):
 *  - Mini Crossword (`+3` alpine 5x5 Minis)
 *  - Murdle (`+3` Snowglobe cases #26–#28 incl. Spicy 4x4 with explicit `finalQuestion` culprit pointers)
 *  - Connections (`+3` Chalet & Alpine boards)
 *  - Rebus (`+5` grayscale-solvable sight-puns)
 *  - Hangman (`+10` fresh winter & clockwork idioms)
 *
 * Non-Vol.9 puzzles gracefully return `[primary]` / `primary` untouched.
 */

import vol9ReplayRaw from '../../../content/vol9/vol9-replay-bank.json';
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

interface RawVol9Clue {
  number: number;
  answer: string;
  row: number;
  col: number;
  length: number;
  clue: string;
}

interface RawVol9Crossword {
  id: string;
  shortTitle: string;
  title: string;
  authorNote: string;
  rows: number;
  cols: number;
  grid: string[];
  clues: {
    across: RawVol9Clue[];
    down: RawVol9Clue[];
  };
}

interface RawVol9Murdle {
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

interface RawVol9Connections {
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

interface RawVol9Rebus {
  id: string;
  displaySpec: {
    primitive: string;
    word?: string;
    outerLeft?: string;
    inner?: string;
    outerRight?: string;
    leftText?: string;
    rightText?: string;
    topText?: string;
    bottomText?: string;
    accentHex?: string;
    innerHex?: string;
  };
  acceptedAnswers: string[];
  hint: string;
  revealNote: string;
}

interface RawVol9Hangman {
  id: string;
  category: string;
  phrase: string;
  hint: string;
  flavorNote: string;
}

export function isVol9Id(id: string): boolean {
  return id.startsWith('v9-');
}

function makeVol9ShortLabel(fullName: string, kind: 'suspect' | 'item' | 'location'): string {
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

function mapVol9MiniCrossword(raw: RawVol9Crossword): MiniCrosswordData {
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

function mapVol9Murdle(raw: RawVol9Murdle): MurdleData {
  const suspects: MurdleEntity[] = raw.suspects.map((s) => ({
    id: s.id,
    name: s.name,
    shortLabel: makeVol9ShortLabel(s.name, 'suspect'),
    blurb: s.quote ?? s.bio ?? s.role ?? s.name,
  }));
  const items: MurdleEntity[] = raw.items.map((it) => ({
    id: it.id,
    name: it.name,
    shortLabel: makeVol9ShortLabel(it.name, 'item'),
    blurb: it.name,
  }));
  const locations: MurdleEntity[] = raw.locations.map((loc) => ({
    id: loc.id,
    name: loc.name,
    shortLabel: makeVol9ShortLabel(loc.name, 'location'),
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

function mapVol9Connections(raw: RawVol9Connections): ConnectionsData {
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

function mapVol9RebusItem(raw: RawVol9Rebus): RebusItem {
  const spec = raw.displaySpec;
  const accentHex = spec.accentHex ?? spec.innerHex ?? '#1D4E89';
  if (spec.primitive === 'NESTED_WORD') {
    const outer = `${(spec.outerLeft ?? 'RO').trim()} · ${(spec.outerRight ?? 'AD').trim()}`;
    return {
      id: raw.id,
      layoutType: 'inside',
      primaryText: outer,
      secondaryText: spec.inner ?? 'FORK',
      accentHex,
      acceptedAnswers: [...raw.acceptedAnswers],
      hint: raw.hint,
      revealNote: raw.revealNote,
    };
  }
  if (spec.primitive === 'MIRROR_PAIR') {
    return {
      id: raw.id,
      layoutType: 'repeat',
      primaryText: `${(spec.leftText ?? 'KCAB').trim()}  |  ${(spec.rightText ?? 'BACK').trim()}`,
      accentHex,
      acceptedAnswers: [...raw.acceptedAnswers],
      hint: raw.hint,
      revealNote: raw.revealNote,
    };
  }
  if (spec.primitive === 'VERTICAL_ASCEND') {
    const word = (spec.word ?? 'TIME').trim().toUpperCase();
    return {
      id: raw.id,
      layoutType: 'repeat',
      primaryText: `↑ ${word.split('').join(' · ')}`,
      accentHex,
      acceptedAnswers: [...raw.acceptedAnswers],
      hint: raw.hint,
      revealNote: raw.revealNote,
    };
  }
  if (spec.primitive === 'CIRCULAR_RING') {
    return {
      id: raw.id,
      layoutType: 'repeat',
      primaryText: `○  ${(spec.word ?? 'FRIENDS').trim().toUpperCase()}  ○`,
      accentHex,
      acceptedAnswers: [...raw.acceptedAnswers],
      hint: raw.hint,
      revealNote: raw.revealNote,
    };
  }
  // HAIRLINE_WEIGHT (e.g. whisper-thin ICE -> THIN ICE)
  const word = (spec.word ?? 'ICE').trim().toUpperCase();
  return {
    id: raw.id,
    layoutType: 'repeat',
    primaryText: word.split('').join('   '),
    accentHex,
    acceptedAnswers: [...raw.acceptedAnswers],
    hint: raw.hint,
    revealNote: raw.revealNote,
  };
}

function mapVol9HangmanEntry(raw: RawVol9Hangman): HangmanEntry {
  return {
    id: raw.id,
    phrase: raw.phrase.toUpperCase(),
    category: raw.category,
    hint: raw.hint,
    flavorNote: raw.flavorNote,
  };
}

export function getVol9BonusMiniCrosswords(): MiniCrosswordData[] {
  const rawList = (vol9ReplayRaw.bonusMiniCrosswords ?? []) as unknown as RawVol9Crossword[];
  return rawList.map(mapVol9MiniCrossword);
}

export function getVol9BonusMurdleCases(): MurdleData[] {
  const rawList = (vol9ReplayRaw.murdleReplayCases ?? []) as unknown as RawVol9Murdle[];
  return rawList.map(mapVol9Murdle);
}

export function getVol9BonusConnectionsBoards(): ConnectionsData[] {
  const rawList = (vol9ReplayRaw.connectionsReplayBoards ?? []) as unknown as RawVol9Connections[];
  return rawList.map(mapVol9Connections);
}

export function getVol9BonusRebusItems(): RebusItem[] {
  const rawList = (vol9ReplayRaw.rebusReplayPuzzles ?? []) as unknown as RawVol9Rebus[];
  return rawList.map(mapVol9RebusItem);
}

export function getVol9BonusHangmanEntries(): HangmanEntry[] {
  const rawList = (vol9ReplayRaw.hangmanReplayRounds ?? []) as unknown as RawVol9Hangman[];
  return rawList.map(mapVol9HangmanEntry);
}

export function getVol9MiniCrosswordReplayPool(primary: MiniCrosswordData): MiniCrosswordData[] {
  if (!isVol9Id(primary.id) || primary.kind !== 'mini-crossword') return [primary];
  const seen = new Set([primary.id]);
  const extras = getVol9BonusMiniCrosswords().filter((b) => {
    if (seen.has(b.id)) return false;
    seen.add(b.id);
    return true;
  });
  return [primary, ...extras];
}

export function getVol9MurdleReplayPool(primary: MurdleData): MurdleData[] {
  if (!isVol9Id(primary.id)) return [primary];
  const seen = new Set([primary.id]);
  const extras = getVol9BonusMurdleCases().filter((c) => {
    if (seen.has(c.id)) return false;
    seen.add(c.id);
    return true;
  });
  return [primary, ...extras];
}

export function getVol9ConnectionsReplayPool(primary: ConnectionsData): ConnectionsData[] {
  if (!isVol9Id(primary.id)) return [primary];
  const seen = new Set([primary.id]);
  const extras = getVol9BonusConnectionsBoards().filter((b) => {
    if (seen.has(b.id)) return false;
    seen.add(b.id);
    return true;
  });
  return [primary, ...extras];
}

export function getVol9RebusReplayPool(primary: RebusData): RebusData[] {
  if (!isVol9Id(primary.id)) return [primary];
  const items = getVol9BonusRebusItems();
  if (items.length === 0) return [primary];
  const bonusGallery: RebusData = {
    id: 'v9-rebus-chalet-encore',
    kind: 'rebus',
    title: 'Snowglobe Chalet Sight-Puns',
    subtitle: 'Five grayscale-crisp visual idioms from Issue No. 9.',
    items,
  };
  return [primary, bonusGallery];
}

export function getVol9HangmanReplayData(primary: HangmanData): HangmanData {
  if (!isVol9Id(primary.id)) return primary;
  const existingIds = new Set(primary.entries.map((e) => e.id));
  const existingPhrases = new Set(primary.entries.map((e) => e.phrase.toUpperCase()));
  const extras = getVol9BonusHangmanEntries().filter(
    (e) => !existingIds.has(e.id) && !existingPhrases.has(e.phrase.toUpperCase()),
  );
  if (extras.length === 0) return primary;
  return {
    ...primary,
    entries: [...primary.entries, ...extras],
  };
}
