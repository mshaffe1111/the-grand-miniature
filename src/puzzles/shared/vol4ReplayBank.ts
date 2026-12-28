import { sanitizeBoardTitle, sanitizeCrosswordAuthorNote } from './saveHygiene';
/**
 * Typed Issue No. 4 Replay Bank Adapter (`content/vol4/vol4-replay-bank.json`).
 * Powers zero-clutter post-round replay pools across Vol. 4 (*The Midnight Express Dining Car*):
 *  - Mini Crossword (`+4` 5x5 railway Minis: All Aboard, Steam & Crème, Midnight Diner, Alpine Track)
 *  - Murdle (`+3` Midnight Express cases including Spicy 4x4 Case #08 Sleeper Car Sabotage)
 *  - Connections (`+4` Express & Salon boards)
 *  - Rebus (`+6` grayscale-solvable sight-puns)
 *  - Hangman (`+12` fresh adult railway & classic idioms)
 *
 * Non-Vol.4 puzzles gracefully return `[primary]` / `primary` untouched so zero
 * Vol. 1, Vol. 2, Vol. 3, or isolated unit fixtures are altered.
 */

import vol4ReplayRaw from '../../../content/vol4/vol4-replay-bank.json';
import { isAnthologyVaultCode, stripAnthologyVaultTargets } from './vaultWordGuard';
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
  WordleData,
} from '../../contracts';

interface RawVol4Clue {
  number: number;
  answer: string;
  row: number;
  col: number;
  length: number;
  clue: string;
}

interface RawVol4Crossword {
  id: string;
  shortTitle: string;
  title: string;
  authorNote: string;
  rows: number;
  cols: number;
  grid: string[];
  clues: {
    across: RawVol4Clue[];
    down: RawVol4Clue[];
  };
}

interface RawVol4Murdle {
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

interface RawVol4Connections {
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

interface RawVol4Rebus {
  id: string;
  displaySpec: {
    primitive: string;
    topText?: string;
    bottomText?: string;
    horizontalWord?: string;
    verticalWord?: string;
    word?: string;
    topWord?: string;
    topCount?: number;
    bottomWord?: string;
    bottomCount?: number;
    accentHex?: string;
  };
  acceptedAnswers: string[];
  hint: string;
  revealNote: string;
}

interface RawVol4Hangman {
  id: string;
  category: string;
  phrase: string;
  hint: string;
  flavorNote: string;
}

export function isVol4Id(id: string): boolean {
  return id.startsWith('v4-');
}

function makeVol4ShortLabel(fullName: string, kind: 'suspect' | 'item' | 'location'): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return fullName;
  if (kind === 'suspect') {
    const first = parts[0];
    if (
      /^(chef|dr\.?|doctor|mr\.?|ms\.?|sir|lady|baron|madame|maestro|inspector|conductor|duchess|journalist|violinist|bellhop)$/i.test(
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

function mapVol4MiniCrossword(raw: RawVol4Crossword): MiniCrosswordData {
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

function mapVol4Murdle(raw: RawVol4Murdle): MurdleData {
  const suspects: MurdleEntity[] = raw.suspects.map((s) => ({
    id: s.id,
    name: s.name,
    shortLabel: makeVol4ShortLabel(s.name, 'suspect'),
    blurb: s.quote ?? s.bio ?? s.role ?? s.name,
  }));
  const items: MurdleEntity[] = raw.items.map((it) => ({
    id: it.id,
    name: it.name,
    shortLabel: makeVol4ShortLabel(it.name, 'item'),
    blurb: it.name,
  }));
  const locations: MurdleEntity[] = raw.locations.map((loc) => ({
    id: loc.id,
    name: loc.name,
    shortLabel: makeVol4ShortLabel(loc.name, 'location'),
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

function mapVol4Connections(raw: RawVol4Connections): ConnectionsData {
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

function mapVol4RebusItem(raw: RawVol4Rebus): RebusItem {
  const spec = raw.displaySpec;
  const accentHex = spec.accentHex ?? '#C23B2B';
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
  if (spec.primitive === 'INTERSECTED_CROSS') {
    return {
      id: raw.id,
      layoutType: 'intersected-cross',
      primaryText: spec.horizontalWord ?? 'ROADS',
      secondaryText: spec.verticalWord ?? 'ROADS',
      accentHex,
      acceptedAnswers: [...raw.acceptedAnswers],
      hint: raw.hint,
      revealNote: raw.revealNote,
    };
  }
  if (spec.primitive === 'REPEATED_ROWS') {
    const topRepeat = Array.from(
      { length: Math.max(1, spec.topCount ?? 4) },
      () => spec.topWord ?? 'GIVE',
    ).join(' ');
    const bottomRepeat = Array.from(
      { length: Math.max(1, spec.bottomCount ?? 4) },
      () => spec.bottomWord ?? 'GET',
    ).join(' ');
    return {
      id: raw.id,
      layoutType: 'repeat',
      primaryText: topRepeat,
      secondaryText: bottomRepeat,
      accentHex,
      acceptedAnswers: [...raw.acceptedAnswers],
      hint: raw.hint,
      revealNote: raw.revealNote,
    };
  }
  // CIRCULAR_TEXT (e.g. v4-rb05 APPLAUSE curved into a 360° medallion ring — zero answer word leak)
  return {
    id: raw.id,
    layoutType: 'circular-ring',
    primaryText: spec.word ?? 'APPLAUSE',
    accentHex,
    acceptedAnswers: [...raw.acceptedAnswers],
    hint: raw.hint,
    revealNote: raw.revealNote,
  };
}

function mapVol4HangmanEntry(raw: RawVol4Hangman): HangmanEntry {
  return {
    id: raw.id,
    phrase: raw.phrase.toUpperCase(),
    category: raw.category,
    hint: raw.hint,
    flavorNote: raw.flavorNote,
  };
}

export function getVol4BonusMiniCrosswords(): MiniCrosswordData[] {
  const rawList = (vol4ReplayRaw.bonusMiniCrosswords ?? []) as unknown as RawVol4Crossword[];
  return rawList.map(mapVol4MiniCrossword);
}

export function getVol4BonusMurdleCases(): MurdleData[] {
  const rawList = (vol4ReplayRaw.murdleReplayCases ?? []) as unknown as RawVol4Murdle[];
  return rawList.map(mapVol4Murdle);
}

export function getVol4BonusConnectionsBoards(): ConnectionsData[] {
  const rawList = (vol4ReplayRaw.connectionsReplayBoards ?? []) as unknown as RawVol4Connections[];
  return rawList.map(mapVol4Connections);
}

export function getVol4BonusRebusItems(): RebusItem[] {
  const rawList = (vol4ReplayRaw.rebusReplayPuzzles ?? []) as unknown as RawVol4Rebus[];
  return rawList.map(mapVol4RebusItem);
}

export function getVol4BonusHangmanEntries(): HangmanEntry[] {
  const rawList = (vol4ReplayRaw.hangmanReplayRounds ?? []) as unknown as RawVol4Hangman[];
  return rawList.map(mapVol4HangmanEntry);
}

export function getVol4MiniCrosswordReplayPool(primary: MiniCrosswordData): MiniCrosswordData[] {
  if (!isVol4Id(primary.id) || primary.kind !== 'mini-crossword') return [primary];
  const seen = new Set([primary.id]);
  const extras = getVol4BonusMiniCrosswords().filter((b) => {
    if (seen.has(b.id)) return false;
    seen.add(b.id);
    return true;
  });
  return [primary, ...extras];
}

export function getVol4MurdleReplayPool(primary: MurdleData): MurdleData[] {
  if (!isVol4Id(primary.id)) return [primary];
  const seen = new Set([primary.id]);
  const extras = getVol4BonusMurdleCases().filter((c) => {
    if (seen.has(c.id)) return false;
    seen.add(c.id);
    return true;
  });
  return [primary, ...extras];
}

export function getVol4ConnectionsReplayPool(primary: ConnectionsData): ConnectionsData[] {
  if (!isVol4Id(primary.id)) return [primary];
  const seen = new Set([primary.id]);
  const extras = getVol4BonusConnectionsBoards().filter((b) => {
    if (seen.has(b.id)) return false;
    seen.add(b.id);
    return true;
  });
  return [primary, ...extras];
}

function normalizeRebusAnswerKey(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

const VOL4_REBUS_CROSS_VOLUME_BLOCKLIST = new Set<string>([
  'IUNDERSTAND', // Featured in Vol. 3 Conservatory Rebus
]);

export function getVol4RebusReplayPool(primary: RebusData): RebusData[] {
  if (!isVol4Id(primary.id)) return [primary];
  const seenAnswers = new Set<string>(VOL4_REBUS_CROSS_VOLUME_BLOCKLIST);
  const seenIds = new Set<string>();
  for (const item of primary.items) {
    seenIds.add(item.id);
    for (const ans of item.acceptedAnswers) {
      const k = normalizeRebusAnswerKey(ans);
      if (k) seenAnswers.add(k);
    }
  }
  const items = getVol4BonusRebusItems().filter((item) => {
    if (seenIds.has(item.id)) return false;
    const keys = item.acceptedAnswers.map(normalizeRebusAnswerKey).filter(Boolean);
    if (keys.some((k) => seenAnswers.has(k))) return false;
    seenIds.add(item.id);
    for (const k of keys) seenAnswers.add(k);
    return true;
  });
  if (items.length === 0) return [primary];
  const bonusGallery: RebusData = {
    id: 'v4-rebus-midnight-express-encore',
    kind: 'rebus',
    title: 'Midnight Express Sight-Puns',
    subtitle: 'Fresh grayscale-crisp visual idioms from Issue No. 4.',
    items,
  };
  return [primary, bonusGallery];
}

export function getVol4HangmanReplayData(primary: HangmanData): HangmanData {
  if (!isVol4Id(primary.id)) return primary;
  const existingIds = new Set(primary.entries.map((e) => e.id));
  const existingPhrases = new Set(primary.entries.map((e) => e.phrase.toUpperCase()));
  const extras = getVol4BonusHangmanEntries().filter(
    (e) =>
      !isAnthologyVaultCode(e.phrase) &&
      !existingIds.has(e.id) &&
      !existingPhrases.has(e.phrase.toUpperCase()),
  );
  if (extras.length === 0) return primary;
  return {
    ...primary,
    entries: [...primary.entries, ...extras],
  };
}

/**
 * Guards Vol. 4 Wordle against Issue No. 4 vault code ("RAILS") and all sibling anthology vault codes.
 */
export function getVol4WordleData(primary: WordleData): WordleData {
  if (!isVol4Id(primary.id)) return primary;
  return stripAnthologyVaultTargets(primary);
}
