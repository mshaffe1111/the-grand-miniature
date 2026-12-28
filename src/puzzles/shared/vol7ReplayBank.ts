import { sanitizeBoardTitle, sanitizeCrosswordAuthorNote } from './saveHygiene';
/**
 * Typed Issue No. 7 Replay Bank Adapter (`content/vol7/vol7-replay-bank.json`).
 * Powers zero-clutter post-round replay pools across Vol. 7 (*The Velvet Theater Music Box*):
 *  - Mini Crossword (`+3` theatrical-musical 5x5 Minis: Velvet Cello, Soprano Tiara, Opera Farce)
 *  - Murdle (`+3` Velvet Theater cases including Spicy 4x4 Case #20 Opening-Night Playbill Plot)
 *  - Connections (`+3` Matinee Lobby, Intermission Cafe, Centennial Gala boards)
 *  - Rebus (`+5` grayscale-solvable sight-puns)
 *  - Hangman (`+10` fresh theatrical & musical idioms)
 *
 * Non-Vol.7 puzzles gracefully return `[primary]` / `primary` untouched so zero
 * Vol. 1–6 or isolated unit fixtures are altered.
 */

import vol7ReplayRaw from '../../../content/vol7/vol7-replay-bank.json';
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

interface RawVol7Clue {
  number: number;
  answer: string;
  row: number;
  col: number;
  length: number;
  clue: string;
}

interface RawVol7Crossword {
  id: string;
  shortTitle: string;
  title: string;
  authorNote: string;
  rows: number;
  cols: number;
  grid: string[];
  clues: {
    across: RawVol7Clue[];
    down: RawVol7Clue[];
  };
}

interface RawVol7Murdle {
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

interface RawVol7Connections {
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

interface RawVol7Rebus {
  id: string;
  displaySpec: {
    primitive: string;
    outerLeft?: string;
    inner?: string;
    outerRight?: string;
    topText?: string;
    bottomText?: string;
    leftText?: string;
    rightText?: string;
    firstText?: string;
    secondText?: string;
    outsideText?: string;
    position?: string;
    accentHex?: string;
    innerHex?: string;
  };
  acceptedAnswers: string[];
  hint: string;
  revealNote: string;
}

interface RawVol7Hangman {
  id: string;
  category: string;
  phrase: string;
  hint: string;
  flavorNote: string;
}

export function isVol7Id(id: string): boolean {
  return id.startsWith('v7-');
}

function makeVol7ShortLabel(fullName: string, kind: 'suspect' | 'item' | 'location'): string {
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

function mapVol7MiniCrossword(raw: RawVol7Crossword): MiniCrosswordData {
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

function mapVol7Murdle(raw: RawVol7Murdle): MurdleData {
  const suspects: MurdleEntity[] = raw.suspects.map((s) => ({
    id: s.id,
    name: s.name,
    shortLabel: makeVol7ShortLabel(s.name, 'suspect'),
    blurb: s.quote ?? s.bio ?? s.role ?? s.name,
  }));
  const items: MurdleEntity[] = raw.items.map((it) => ({
    id: it.id,
    name: it.name,
    shortLabel: makeVol7ShortLabel(it.name, 'item'),
    blurb: it.name,
  }));
  const locations: MurdleEntity[] = raw.locations.map((loc) => ({
    id: loc.id,
    name: loc.name,
    shortLabel: makeVol7ShortLabel(loc.name, 'location'),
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

function mapVol7Connections(raw: RawVol7Connections): ConnectionsData {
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

function mapVol7RebusItem(raw: RawVol7Rebus): RebusItem {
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
  if (spec.primitive === 'NESTED_WORD') {
    const outer = `${(spec.outerLeft ?? 'NE').trim()} · ${(spec.outerRight ?? 'CK').trim()}`;
    return {
      id: raw.id,
      layoutType: 'inside',
      primaryText: outer,
      secondaryText: spec.inner ?? 'PAIN',
      accentHex,
      acceptedAnswers: [...raw.acceptedAnswers],
      hint: raw.hint,
      revealNote: raw.revealNote,
    };
  }
  if (spec.primitive === 'ARROW_BETWEEN') {
    return {
      id: raw.id,
      layoutType: 'repeat',
      primaryText: `${(spec.leftText ?? 'HEART').trim()} ↔ ${(spec.rightText ?? 'HEART').trim()}`,
      accentHex,
      acceptedAnswers: [...raw.acceptedAnswers],
      hint: raw.hint,
      revealNote: raw.revealNote,
    };
  }
  if (spec.primitive === 'HORIZONTAL_ORDER') {
    return {
      id: raw.id,
      layoutType: 'repeat',
      primaryText: `${(spec.firstText ?? 'NOON').trim()}  —  ${(spec.secondText ?? 'GOOD').trim()}`,
      accentHex,
      acceptedAnswers: [...raw.acceptedAnswers],
      hint: raw.hint,
      revealNote: raw.revealNote,
    };
  }
  // OUTSIDE_BOX (e.g. empty square box on left + THINK outside right -> THINK OUTSIDE THE BOX)
  return {
    id: raw.id,
    layoutType: 'repeat',
    primaryText: `□  ${(spec.outsideText ?? 'THINK').trim()}`,
    accentHex,
    acceptedAnswers: [...raw.acceptedAnswers],
    hint: raw.hint,
    revealNote: raw.revealNote,
  };
}

function mapVol7HangmanEntry(raw: RawVol7Hangman): HangmanEntry {
  return {
    id: raw.id,
    phrase: raw.phrase.toUpperCase(),
    category: raw.category,
    hint: raw.hint,
    flavorNote: raw.flavorNote,
  };
}

export function getVol7BonusMiniCrosswords(): MiniCrosswordData[] {
  const rawList = (vol7ReplayRaw.bonusMiniCrosswords ?? []) as unknown as RawVol7Crossword[];
  return rawList.map(mapVol7MiniCrossword);
}

export function getVol7BonusMurdleCases(): MurdleData[] {
  const rawList = (vol7ReplayRaw.murdleReplayCases ?? []) as unknown as RawVol7Murdle[];
  return rawList.map(mapVol7Murdle);
}

export function getVol7BonusConnectionsBoards(): ConnectionsData[] {
  const rawList = (vol7ReplayRaw.connectionsReplayBoards ?? []) as unknown as RawVol7Connections[];
  return rawList.map(mapVol7Connections);
}

export function getVol7BonusRebusItems(): RebusItem[] {
  const rawList = (vol7ReplayRaw.rebusReplayPuzzles ?? []) as unknown as RawVol7Rebus[];
  return rawList.map(mapVol7RebusItem);
}

export function getVol7BonusHangmanEntries(): HangmanEntry[] {
  const rawList = (vol7ReplayRaw.hangmanReplayRounds ?? []) as unknown as RawVol7Hangman[];
  return rawList.map(mapVol7HangmanEntry);
}

export function getVol7MiniCrosswordReplayPool(primary: MiniCrosswordData): MiniCrosswordData[] {
  if (!isVol7Id(primary.id) || primary.kind !== 'mini-crossword') return [primary];
  const seen = new Set([primary.id]);
  const extras = getVol7BonusMiniCrosswords().filter((b) => {
    if (seen.has(b.id)) return false;
    seen.add(b.id);
    return true;
  });
  return [primary, ...extras];
}

export function getVol7MurdleReplayPool(primary: MurdleData): MurdleData[] {
  if (!isVol7Id(primary.id)) return [primary];
  const seen = new Set([primary.id]);
  const extras = getVol7BonusMurdleCases().filter((c) => {
    if (seen.has(c.id)) return false;
    seen.add(c.id);
    return true;
  });
  return [primary, ...extras];
}

export function getVol7ConnectionsReplayPool(primary: ConnectionsData): ConnectionsData[] {
  if (!isVol7Id(primary.id)) return [primary];
  const seen = new Set([primary.id]);
  const extras = getVol7BonusConnectionsBoards().filter((b) => {
    if (seen.has(b.id)) return false;
    seen.add(b.id);
    return true;
  });
  return [primary, ...extras];
}

export function getVol7RebusReplayPool(primary: RebusData): RebusData[] {
  if (!isVol7Id(primary.id)) return [primary];
  const items = getVol7BonusRebusItems();
  if (items.length === 0) return [primary];
  const bonusGallery: RebusData = {
    id: 'v7-rebus-velvet-encore',
    kind: 'rebus',
    title: 'Velvet Theater Sight-Puns',
    subtitle: 'Five grayscale-crisp visual idioms from Issue No. 7.',
    items,
  };
  return [primary, bonusGallery];
}

export function getVol7HangmanReplayData(primary: HangmanData): HangmanData {
  if (!isVol7Id(primary.id)) return primary;
  const existingIds = new Set(primary.entries.map((e) => e.id));
  const existingPhrases = new Set(primary.entries.map((e) => e.phrase.toUpperCase()));
  const extras = getVol7BonusHangmanEntries().filter(
    (e) => !existingIds.has(e.id) && !existingPhrases.has(e.phrase.toUpperCase()),
  );
  if (extras.length === 0) return primary;
  return {
    ...primary,
    entries: [...primary.entries, ...extras],
  };
}
