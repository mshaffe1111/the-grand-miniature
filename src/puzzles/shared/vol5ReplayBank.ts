import { sanitizeBoardTitle, sanitizeCrosswordAuthorNote } from './saveHygiene';
/**
 * Typed Issue No. 5 Replay Bank Adapter (`content/vol5/vol5-replay-bank.json`).
 * Powers zero-clutter post-round replay pools across Vol. 5 (*The Cloud-Top Botanical Observatory*):
 *  - Mini Crossword (`+3` celestial/botanical 5x5 Minis: Star Prism, Lunar Note, High Orbit)
 *  - Murdle (`+3` Observatory cases including Spicy 4x4 Case #12 The Starlight Dome Conspiracy)
 *  - Connections (`+3` Stargazer Desk, Botanist Pantry, Cloud-Top Salon boards)
 *  - Rebus (`+5` grayscale-solvable sight-puns)
 *  - Hangman (`+10` fresh sky & observatory idioms)
 *
 * Non-Vol.5 puzzles gracefully return `[primary]` / `primary` untouched so zero
 * Vol. 1–4 or isolated unit fixtures are altered.
 */

import vol5ReplayRaw from '../../../content/vol5/vol5-replay-bank.json';
import { isAnthologyVaultCode } from './vaultWordGuard';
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

interface RawVol5Clue {
  number: number;
  answer: string;
  row: number;
  col: number;
  length: number;
  clue: string;
}

interface RawVol5Crossword {
  id: string;
  shortTitle: string;
  title: string;
  authorNote: string;
  rows: number;
  cols: number;
  grid: string[];
  clues: {
    across: RawVol5Clue[];
    down: RawVol5Clue[];
  };
}

interface RawVol5Murdle {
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

interface RawVol5Connections {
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

interface RawVol5Rebus {
  id: string;
  displaySpec: {
    primitive: string;
    leftText?: string;
    boxedText?: string;
    verticalWord?: string;
    baseWord?: string;
    topText?: string;
    bottomText?: string;
    word?: string;
    count?: number;
    accentHex?: string;
  };
  acceptedAnswers: string[];
  hint: string;
  revealNote: string;
}

interface RawVol5Hangman {
  id: string;
  category: string;
  phrase: string;
  hint: string;
  flavorNote: string;
}

export function isVol5Id(id: string): boolean {
  return id.startsWith('v5-');
}

function makeVol5ShortLabel(fullName: string, kind: 'suspect' | 'item' | 'location'): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return fullName;
  if (kind === 'suspect') {
    const first = parts[0];
    if (
      /^(chef|dr\.?|doctor|mr\.?|ms\.?|sir|lady|baron|madame|maestro|inspector|chief|professor)$/i.test(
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

function mapVol5MiniCrossword(raw: RawVol5Crossword): MiniCrosswordData {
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

function mapVol5Murdle(raw: RawVol5Murdle): MurdleData {
  const suspects: MurdleEntity[] = raw.suspects.map((s) => ({
    id: s.id,
    name: s.name,
    shortLabel: makeVol5ShortLabel(s.name, 'suspect'),
    blurb: s.quote ?? s.bio ?? s.role ?? s.name,
  }));
  const items: MurdleEntity[] = raw.items.map((it) => ({
    id: it.id,
    name: it.name,
    shortLabel: makeVol5ShortLabel(it.name, 'item'),
    blurb: it.name,
  }));
  const locations: MurdleEntity[] = raw.locations.map((loc) => ({
    id: loc.id,
    name: loc.name,
    shortLabel: makeVol5ShortLabel(loc.name, 'location'),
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

function mapVol5Connections(raw: RawVol5Connections): ConnectionsData {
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

function mapVol5RebusItem(raw: RawVol5Rebus): RebusItem {
  const spec = raw.displaySpec;
  const accentHex = spec.accentHex ?? '#1D4E89';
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
  if (spec.primitive === 'VERTICAL_TO_BASE') {
    return {
      id: raw.id,
      layoutType: 'stack',
      primaryText: (spec.verticalWord ?? 'DOWN').split('').join(' '),
      secondaryText: spec.baseWord ?? 'EARTH',
      accentHex,
      acceptedAnswers: [...raw.acceptedAnswers],
      hint: raw.hint,
      revealNote: raw.revealNote,
    };
  }
  if (spec.primitive === 'ARROW_INTO_SQUARE') {
    return {
      id: raw.id,
      layoutType: 'inside',
      primaryText: `${spec.leftText ?? 'BACK'} →`,
      secondaryText: spec.boxedText ?? '1',
      accentHex,
      acceptedAnswers: [...raw.acceptedAnswers],
      hint: raw.hint,
      revealNote: raw.revealNote,
    };
  }
  // REPEATED_WORD (e.g. CAST CAST CAST CAST -> FORECAST)
  const repeated = Array.from(
    { length: Math.max(1, spec.count ?? 4) },
    () => spec.word ?? 'CAST',
  ).join(' ');
  return {
    id: raw.id,
    layoutType: 'repeat',
    primaryText: repeated,
    accentHex,
    acceptedAnswers: [...raw.acceptedAnswers],
    hint: raw.hint,
    revealNote: raw.revealNote,
  };
}

function mapVol5HangmanEntry(raw: RawVol5Hangman): HangmanEntry {
  return {
    id: raw.id,
    phrase: raw.phrase.toUpperCase(),
    category: raw.category,
    hint: raw.hint,
    flavorNote: raw.flavorNote,
  };
}

export function getVol5BonusMiniCrosswords(): MiniCrosswordData[] {
  const rawList = (vol5ReplayRaw.bonusMiniCrosswords ?? []) as unknown as RawVol5Crossword[];
  return rawList.map(mapVol5MiniCrossword);
}

export function getVol5BonusMurdleCases(): MurdleData[] {
  const rawList = (vol5ReplayRaw.murdleReplayCases ?? []) as unknown as RawVol5Murdle[];
  return rawList.map(mapVol5Murdle);
}

export function getVol5BonusConnectionsBoards(): ConnectionsData[] {
  const rawList = (vol5ReplayRaw.connectionsReplayBoards ?? []) as unknown as RawVol5Connections[];
  return rawList.map(mapVol5Connections);
}

export function getVol5BonusRebusItems(): RebusItem[] {
  const rawList = (vol5ReplayRaw.rebusReplayPuzzles ?? []) as unknown as RawVol5Rebus[];
  return rawList.map(mapVol5RebusItem);
}

export function getVol5BonusHangmanEntries(): HangmanEntry[] {
  const rawList = (vol5ReplayRaw.hangmanReplayRounds ?? []) as unknown as RawVol5Hangman[];
  return rawList
    .filter((raw) => !isAnthologyVaultCode(raw.phrase.trim().toUpperCase()))
    .map(mapVol5HangmanEntry);
}

export function getVol5MiniCrosswordReplayPool(primary: MiniCrosswordData): MiniCrosswordData[] {
  if (!isVol5Id(primary.id) || primary.kind !== 'mini-crossword') return [primary];
  const seen = new Set([primary.id]);
  const extras = getVol5BonusMiniCrosswords().filter((b) => {
    if (seen.has(b.id)) return false;
    seen.add(b.id);
    return true;
  });
  return [primary, ...extras];
}

export function getVol5MurdleReplayPool(primary: MurdleData): MurdleData[] {
  if (!isVol5Id(primary.id)) return [primary];
  const seen = new Set([primary.id]);
  const extras = getVol5BonusMurdleCases().filter((c) => {
    if (seen.has(c.id)) return false;
    seen.add(c.id);
    return true;
  });
  return [primary, ...extras];
}

export function getVol5ConnectionsReplayPool(primary: ConnectionsData): ConnectionsData[] {
  if (!isVol5Id(primary.id)) return [primary];
  const seen = new Set([primary.id]);
  const extras = getVol5BonusConnectionsBoards().filter((b) => {
    if (seen.has(b.id)) return false;
    seen.add(b.id);
    return true;
  });
  return [primary, ...extras];
}

// Cross-volume normalized primary Rebus answers from Vol. 1–4 (prevents duplicate sight-puns across issues!)
const VOL1_TO_4_PRIMARY_REBUS_ANSWERS = new Set<string>([
  'CRACKOFDAWN',
  'THECRACKOFDAWN',
  'CUTTOTHECHASE',
  'SPLITTINGHAIRS',
  'SPLITHAIRS',
  'GREENTHUMB',
  'AGREENTHUMB',
  'INTHENICKOFTIME',
  'NICKOFTIME',
  'BROKENRECORD',
  'ABROKENRECORD',
  'MINDOVERMATTER',
  'ASHOTINTHEDARK',
  'SHOTINTHEDARK',
  'UNDERSTAND',
  'IUNDERSTAND',
  'JUSTINTIME',
]);

function normalizeRebusAnswerKey(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function getVol5RebusReplayPool(primary: RebusData): RebusData[] {
  if (!isVol5Id(primary.id)) return [primary];
  const usedAnswers = new Set<string>(VOL1_TO_4_PRIMARY_REBUS_ANSWERS);
  const items = getVol5BonusRebusItems().filter((item) => {
    const keys = item.acceptedAnswers.map(normalizeRebusAnswerKey).filter(Boolean);
    if (keys.some((k) => usedAnswers.has(k))) return false;
    keys.forEach((k) => usedAnswers.add(k));
    return true;
  });
  if (items.length === 0) return [primary];
  const bonusGallery: RebusData = {
    id: 'v5-rebus-observatory-encore',
    kind: 'rebus',
    title: 'Observatory Sight-Puns',
    subtitle: 'Five grayscale-crisp visual idioms from Issue No. 5.',
    items,
  };
  return [primary, bonusGallery];
}

export function getVol5HangmanReplayData(primary: HangmanData): HangmanData {
  if (!isVol5Id(primary.id)) return primary;
  const existingIds = new Set(primary.entries.map((e) => e.id));
  const existingPhrases = new Set(primary.entries.map((e) => e.phrase.toUpperCase()));
  const extras = getVol5BonusHangmanEntries().filter(
    (e) => !existingIds.has(e.id) && !existingPhrases.has(e.phrase.toUpperCase()),
  );
  if (extras.length === 0) return primary;
  return {
    ...primary,
    entries: [...primary.entries, ...extras],
  };
}
