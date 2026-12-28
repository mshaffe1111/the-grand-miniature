import { sanitizeBoardTitle, sanitizeCrosswordAuthorNote } from './saveHygiene';
/**
 * Typed Issue No. 6 Replay Bank Adapter (`content/vol6/vol6-replay-bank.json`).
 * Powers zero-clutter post-round replay pools across Vol. 6 (*The Sunken Lighthouse Library*):
 *  - Mini Crossword (`+3` maritime-library 5x5 Minis: Coastal Wind, Spiral Novel, Prism Light)
 *  - Murdle (`+3` Sunken Lighthouse cases including Spicy 4x4 Case #16 Abyssal Study Conspiracy)
 *  - Connections (`+3` Lighthouse Galley, Abyssal Bindery, Fresnel Salon boards)
 *  - Rebus (`+5` grayscale-solvable sight-puns)
 *  - Hangman (`+10` fresh maritime & bookish idioms)
 *
 * Non-Vol.6 puzzles gracefully return `[primary]` / `primary` untouched so zero
 * Vol. 1–5 or isolated unit fixtures are altered.
 */

import vol6ReplayRaw from '../../../content/vol6/vol6-replay-bank.json';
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

interface RawVol6Clue {
  number: number;
  answer: string;
  row: number;
  col: number;
  length: number;
  clue: string;
}

interface RawVol6Crossword {
  id: string;
  shortTitle: string;
  title: string;
  authorNote: string;
  rows: number;
  cols: number;
  grid: string[];
  clues: {
    across: RawVol6Clue[];
    down: RawVol6Clue[];
  };
}

interface RawVol6Murdle {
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

interface RawVol6Connections {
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

interface RawVol6Rebus {
  id: string;
  displaySpec: {
    primitive: string;
    topText?: string;
    bottomText?: string;
    innerText?: string;
    word?: string;
    outerLeft?: string;
    inner?: string;
    outerRight?: string;
    displayText?: string;
    accentHex?: string;
    innerHex?: string;
  };
  acceptedAnswers: string[];
  hint: string;
  revealNote: string;
}

interface RawVol6Hangman {
  id: string;
  category: string;
  phrase: string;
  hint: string;
  flavorNote: string;
}

export function isVol6Id(id: string): boolean {
  return id.startsWith('v6-');
}

function makeVol6ShortLabel(fullName: string, kind: 'suspect' | 'item' | 'location'): string {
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

function mapVol6MiniCrossword(raw: RawVol6Crossword): MiniCrosswordData {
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

function mapVol6Murdle(raw: RawVol6Murdle): MurdleData {
  const suspects: MurdleEntity[] = raw.suspects.map((s) => ({
    id: s.id,
    name: s.name,
    shortLabel: makeVol6ShortLabel(s.name, 'suspect'),
    blurb: s.quote ?? s.bio ?? s.role ?? s.name,
  }));
  const items: MurdleEntity[] = raw.items.map((it) => ({
    id: it.id,
    name: it.name,
    shortLabel: makeVol6ShortLabel(it.name, 'item'),
    blurb: it.name,
  }));
  const locations: MurdleEntity[] = raw.locations.map((loc) => ({
    id: loc.id,
    name: loc.name,
    shortLabel: makeVol6ShortLabel(loc.name, 'location'),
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

function mapVol6Connections(raw: RawVol6Connections): ConnectionsData {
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

function mapVol6RebusItem(raw: RawVol6Rebus): RebusItem {
  const spec = raw.displaySpec;
  const accentHex = spec.accentHex ?? spec.innerHex ?? '#1B6B6E';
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
  if (spec.primitive === 'BOXED_WORD') {
    return {
      id: raw.id,
      layoutType: 'inside',
      primaryText: 'FRAME',
      secondaryText: spec.innerText ?? 'SAND',
      accentHex,
      acceptedAnswers: [...raw.acceptedAnswers],
      hint: raw.hint,
      revealNote: raw.revealNote,
    };
  }
  if (spec.primitive === 'NESTED_WORD') {
    const outer = `${(spec.outerLeft ?? '1 2 3').trim()} · ${(spec.outerRight ?? '4 5 6').trim()}`;
    return {
      id: raw.id,
      layoutType: 'inside',
      primaryText: outer,
      secondaryText: spec.inner ?? 'SAFETY',
      accentHex,
      acceptedAnswers: [...raw.acceptedAnswers],
      hint: raw.hint,
      revealNote: raw.revealNote,
    };
  }
  if (spec.primitive === 'SCRAMBLED_WORD') {
    return {
      id: raw.id,
      layoutType: 'repeat',
      primaryText: spec.displayText ?? 'R O E D R',
      accentHex,
      acceptedAnswers: [...raw.acceptedAnswers],
      hint: raw.hint,
      revealNote: raw.revealNote,
    };
  }
  // SCALING_WORD (e.g. ECONOMY stepping up in size -> GROWING ECONOMY)
  return {
    id: raw.id,
    layoutType: 'repeat',
    primaryText: spec.word ?? 'ECONOMY',
    accentHex,
    acceptedAnswers: [...raw.acceptedAnswers],
    hint: raw.hint,
    revealNote: raw.revealNote,
  };
}

function mapVol6HangmanEntry(raw: RawVol6Hangman): HangmanEntry {
  return {
    id: raw.id,
    phrase: raw.phrase.toUpperCase(),
    category: raw.category,
    hint: raw.hint,
    flavorNote: raw.flavorNote,
  };
}

export function getVol6BonusMiniCrosswords(): MiniCrosswordData[] {
  const rawList = (vol6ReplayRaw.bonusMiniCrosswords ?? []) as unknown as RawVol6Crossword[];
  return rawList.map(mapVol6MiniCrossword);
}

export function getVol6BonusMurdleCases(): MurdleData[] {
  const rawList = (vol6ReplayRaw.murdleReplayCases ?? []) as unknown as RawVol6Murdle[];
  return rawList.map(mapVol6Murdle);
}

export function getVol6BonusConnectionsBoards(): ConnectionsData[] {
  const rawList = (vol6ReplayRaw.connectionsReplayBoards ?? []) as unknown as RawVol6Connections[];
  return rawList.map(mapVol6Connections);
}

export function getVol6BonusRebusItems(): RebusItem[] {
  const rawList = (vol6ReplayRaw.rebusReplayPuzzles ?? []) as unknown as RawVol6Rebus[];
  return rawList.map(mapVol6RebusItem);
}

export function getVol6BonusHangmanEntries(): HangmanEntry[] {
  const rawList = (vol6ReplayRaw.hangmanReplayRounds ?? []) as unknown as RawVol6Hangman[];
  return rawList.map(mapVol6HangmanEntry);
}

export function getVol6MiniCrosswordReplayPool(primary: MiniCrosswordData): MiniCrosswordData[] {
  if (!isVol6Id(primary.id) || primary.kind !== 'mini-crossword') return [primary];
  const seen = new Set([primary.id]);
  const extras = getVol6BonusMiniCrosswords().filter((b) => {
    if (seen.has(b.id)) return false;
    seen.add(b.id);
    return true;
  });
  return [primary, ...extras];
}

export function getVol6MurdleReplayPool(primary: MurdleData): MurdleData[] {
  if (!isVol6Id(primary.id)) return [primary];
  const seen = new Set([primary.id]);
  const extras = getVol6BonusMurdleCases().filter((c) => {
    if (seen.has(c.id)) return false;
    seen.add(c.id);
    return true;
  });
  return [primary, ...extras];
}

export function getVol6ConnectionsReplayPool(primary: ConnectionsData): ConnectionsData[] {
  if (!isVol6Id(primary.id)) return [primary];
  const seen = new Set([primary.id]);
  const extras = getVol6BonusConnectionsBoards().filter((b) => {
    if (seen.has(b.id)) return false;
    seen.add(b.id);
    return true;
  });
  return [primary, ...extras];
}

export function getVol6RebusReplayPool(primary: RebusData): RebusData[] {
  if (!isVol6Id(primary.id)) return [primary];
  const items = getVol6BonusRebusItems();
  if (items.length === 0) return [primary];
  const bonusGallery: RebusData = {
    id: 'v6-rebus-lighthouse-encore',
    kind: 'rebus',
    title: 'Sunken Lighthouse Sight-Puns',
    subtitle: 'Five grayscale-crisp visual idioms from Issue No. 6.',
    items,
  };
  return [primary, bonusGallery];
}

export function getVol6HangmanReplayData(primary: HangmanData): HangmanData {
  if (!isVol6Id(primary.id)) return primary;
  const existingIds = new Set(primary.entries.map((e) => e.id));
  const existingPhrases = new Set(primary.entries.map((e) => e.phrase.toUpperCase()));
  const extras = getVol6BonusHangmanEntries().filter(
    (e) => !existingIds.has(e.id) && !existingPhrases.has(e.phrase.toUpperCase()),
  );
  if (extras.length === 0) return primary;
  return {
    ...primary,
    entries: [...primary.entries, ...extras],
  };
}
