import { sanitizeBoardTitle, sanitizeCrosswordAuthorNote } from './saveHygiene';
/**
 * Typed Issue No. 8 Replay Bank Adapter (`content/vol8/vol8-replay-bank.json`).
 * Powers zero-clutter post-round replay pools across Vol. 8 (*The Parisian Clockwork Patisserie*):
 *  - Mini Crossword (`+3` patisserie 5x5 Minis)
 *  - Murdle (`+3` Montmartre cases #22–#24 incl. Spicy 4x4 with explicit `finalQuestion` culprit pointers)
 *  - Connections (`+3` Patisserie & Café boards)
 *  - Rebus (`+5` grayscale-solvable sight-puns)
 *  - Hangman (`+10` fresh culinary & patisserie idioms)
 *
 * Non-Vol.8 puzzles gracefully return `[primary]` / `primary` untouched.
 */

import vol8ReplayRaw from '../../../content/vol8/vol8-replay-bank.json';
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

interface RawVol8Clue {
  number: number;
  answer: string;
  row: number;
  col: number;
  length: number;
  clue: string;
}

interface RawVol8Crossword {
  id: string;
  shortTitle: string;
  title: string;
  authorNote: string;
  rows: number;
  cols: number;
  grid: string[];
  clues: {
    across: RawVol8Clue[];
    down: RawVol8Clue[];
  };
}

interface RawVol8Murdle {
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

interface RawVol8Connections {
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

interface RawVol8Rebus {
  id: string;
  displaySpec: {
    primitive: string;
    baseText?: string;
    exponent?: string;
    leftPart?: string;
    rightPart?: string;
    outerLeft?: string;
    inner?: string;
    outerRight?: string;
    word?: string;
    topText?: string;
    bottomText?: string;
    accentHex?: string;
    innerHex?: string;
  };
  acceptedAnswers: string[];
  hint: string;
  revealNote: string;
}

interface RawVol8Hangman {
  id: string;
  category: string;
  phrase: string;
  hint: string;
  flavorNote: string;
}

export function isVol8Id(id: string): boolean {
  return id.startsWith('v8-');
}

function makeVol8ShortLabel(fullName: string, kind: 'suspect' | 'item' | 'location'): string {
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

function mapVol8MiniCrossword(raw: RawVol8Crossword): MiniCrosswordData {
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

function mapVol8Murdle(raw: RawVol8Murdle): MurdleData {
  const suspects: MurdleEntity[] = raw.suspects.map((s) => ({
    id: s.id,
    name: s.name,
    shortLabel: makeVol8ShortLabel(s.name, 'suspect'),
    blurb: s.quote ?? s.bio ?? s.role ?? s.name,
  }));
  const items: MurdleEntity[] = raw.items.map((it) => ({
    id: it.id,
    name: it.name,
    shortLabel: makeVol8ShortLabel(it.name, 'item'),
    blurb: it.name,
  }));
  const locations: MurdleEntity[] = raw.locations.map((loc) => ({
    id: loc.id,
    name: loc.name,
    shortLabel: makeVol8ShortLabel(loc.name, 'location'),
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

function mapVol8Connections(raw: RawVol8Connections): ConnectionsData {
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

function mapVol8RebusItem(raw: RawVol8Rebus): RebusItem {
  const spec = raw.displaySpec;
  const accentHex = spec.accentHex ?? spec.innerHex ?? '#8F5E1E';
  if (spec.primitive === 'STACKED_OVER') {
    return {
      id: raw.id,
      layoutType: 'stack',
      primaryText: spec.topText ?? '',
      secondaryText: spec.bottomText ?? '',
      accentHex,
      acceptedAnswers: [...raw.acceptedAnswers],
      hint: raw.hint,
      revealNote: raw.revealNote,
    };
  }
  if (spec.primitive === 'SPLIT_WORD') {
    return {
      id: raw.id,
      layoutType: 'split',
      primaryText: spec.leftPart ?? 'PERSON',
      secondaryText: spec.rightPart ?? 'ALITY',
      accentHex,
      acceptedAnswers: [...raw.acceptedAnswers],
      hint: raw.hint,
      revealNote: raw.revealNote,
    };
  }
  if (spec.primitive === 'NESTED_WORD') {
    const outer = `${(spec.outerLeft ?? 'WH').trim()} · ${(spec.outerRight ?? 'ILE').trim()}`;
    return {
      id: raw.id,
      layoutType: 'inside',
      primaryText: outer,
      secondaryText: spec.inner ?? 'ONCE',
      accentHex,
      acceptedAnswers: [...raw.acceptedAnswers],
      hint: raw.hint,
      revealNote: raw.revealNote,
    };
  }
  if (spec.primitive === 'SUPERSCRIPT_POWER') {
    const sup = spec.exponent === '3' ? '³' : spec.exponent === '2' ? '²' : `^${spec.exponent ?? '3'}`;
    return {
      id: raw.id,
      layoutType: 'repeat',
      primaryText: `${(spec.baseText ?? 'SUGAR').trim()}${sup}`,
      accentHex,
      acceptedAnswers: [...raw.acceptedAnswers],
      hint: raw.hint,
      revealNote: raw.revealNote,
    };
  }
  // VERTICAL_DESCEND (e.g. HANDS stepping downward -> HANDS DOWN)
  const word = (spec.word ?? 'HANDS').trim().toUpperCase();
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

function mapVol8HangmanEntry(raw: RawVol8Hangman): HangmanEntry {
  return {
    id: raw.id,
    phrase: raw.phrase.toUpperCase(),
    category: raw.category,
    hint: raw.hint,
    flavorNote: raw.flavorNote,
  };
}

export function getVol8BonusMiniCrosswords(): MiniCrosswordData[] {
  const rawList = (vol8ReplayRaw.bonusMiniCrosswords ?? []) as unknown as RawVol8Crossword[];
  return rawList.map(mapVol8MiniCrossword);
}

export function getVol8BonusMurdleCases(): MurdleData[] {
  const rawList = (vol8ReplayRaw.murdleReplayCases ?? []) as unknown as RawVol8Murdle[];
  return rawList.map(mapVol8Murdle);
}

export function getVol8BonusConnectionsBoards(): ConnectionsData[] {
  const rawList = (vol8ReplayRaw.connectionsReplayBoards ?? []) as unknown as RawVol8Connections[];
  return rawList.map(mapVol8Connections);
}

export function getVol8BonusRebusItems(): RebusItem[] {
  const rawList = (vol8ReplayRaw.rebusReplayPuzzles ?? []) as unknown as RawVol8Rebus[];
  return rawList.map(mapVol8RebusItem);
}

export function getVol8BonusHangmanEntries(): HangmanEntry[] {
  const rawList = (vol8ReplayRaw.hangmanReplayRounds ?? []) as unknown as RawVol8Hangman[];
  return rawList.map(mapVol8HangmanEntry);
}

export function getVol8MiniCrosswordReplayPool(primary: MiniCrosswordData): MiniCrosswordData[] {
  if (!isVol8Id(primary.id) || primary.kind !== 'mini-crossword') return [primary];
  const seen = new Set([primary.id]);
  const extras = getVol8BonusMiniCrosswords().filter((b) => {
    if (seen.has(b.id)) return false;
    seen.add(b.id);
    return true;
  });
  return [primary, ...extras];
}

export function getVol8MurdleReplayPool(primary: MurdleData): MurdleData[] {
  if (!isVol8Id(primary.id)) return [primary];
  const seen = new Set([primary.id]);
  const extras = getVol8BonusMurdleCases().filter((c) => {
    if (seen.has(c.id)) return false;
    seen.add(c.id);
    return true;
  });
  return [primary, ...extras];
}

export function getVol8ConnectionsReplayPool(primary: ConnectionsData): ConnectionsData[] {
  if (!isVol8Id(primary.id)) return [primary];
  const seen = new Set([primary.id]);
  const extras = getVol8BonusConnectionsBoards().filter((b) => {
    if (seen.has(b.id)) return false;
    seen.add(b.id);
    return true;
  });
  return [primary, ...extras];
}

export function getVol8RebusReplayPool(primary: RebusData): RebusData[] {
  if (!isVol8Id(primary.id)) return [primary];
  const items = getVol8BonusRebusItems();
  if (items.length === 0) return [primary];
  const bonusGallery: RebusData = {
    id: 'v8-rebus-patisserie-encore',
    kind: 'rebus',
    title: 'Patisserie Sight-Puns',
    subtitle: 'Five grayscale-crisp visual idioms from Issue No. 8.',
    items,
  };
  return [primary, bonusGallery];
}

export function getVol8HangmanReplayData(primary: HangmanData): HangmanData {
  if (!isVol8Id(primary.id)) return primary;
  const existingIds = new Set(primary.entries.map((e) => e.id));
  const existingPhrases = new Set(primary.entries.map((e) => e.phrase.toUpperCase()));
  const extras = getVol8BonusHangmanEntries().filter(
    (e) => !existingIds.has(e.id) && !existingPhrases.has(e.phrase.toUpperCase()),
  );
  if (extras.length === 0) return primary;
  return {
    ...primary,
    entries: [...primary.entries, ...extras],
  };
}
