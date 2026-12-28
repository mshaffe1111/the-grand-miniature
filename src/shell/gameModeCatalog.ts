/**
 * Canonical Collector's Mood Filter & Custom Folio Catalog Loader.
 * Consumes content/shared/game-mode-catalog.json as single source of truth
 * (4 tactile moods, 20 puzzle types, 5 curated Pocket Folio presets with phase1 fallbacks).
 */

import rawCatalog from '../../content/shared/game-mode-catalog.json';
import rawPlainEnglishLabels from '../../content/shared/plain-english-game-labels.json';
import rawOriginalsBookCopy from '../../content/shared/originals-book-copy.json';
import type { PuzzleKind, VolumePageRef } from '../contracts/puzzle';

export type MoodId =
  | 'ink-and-wit'
  | 'clockwork-logic'
  | 'brass-magnifier'
  | 'stained-glass-studio';

export type GalleryFilterMode = 'all' | MoodId | 'custom';

export interface CatalogMood {
  id: MoodId;
  title: string;
  tagline: string;
  accentHex: string;
  textOnAccentHex: string;
  emblemSlug: string;
}

export interface CatalogPuzzleType {
  type: string;
  aliases: string[];
  displayName: string;
  moodId: MoodId;
  availability: string;
  hook: string;
  durationTag: string;
  difficultyRange: string;
  tactileVerb: string;
  replayReady: boolean;
}

export interface FolioPreset {
  id: string;
  title: string;
  durationTag: string;
  accentHex: string;
  hook: string;
  phase1Ready: boolean;
  types: string[];
  phase1FallbackTypes: string[];
}

export interface GameModeCatalog {
  schemaVersion: string;
  brandIdentity: string;
  catalogTitle: string;
  catalogSubtitle: string;
  moods: CatalogMood[];
  puzzleTypes: CatalogPuzzleType[];
  folioPresets: FolioPreset[];
}

export type FolioScope = 'all-volumes' | 'current-volume';

export type SimpleGameCategory = 'all' | 'originals' | 'word' | 'logic' | 'visual';

/**
 * Championship Order (#1..#8) for the 8 Sprint 7.3 Featured Flagship Original Books
 * (`64` deterministic boards each, Volume #9 `originals`, `★ Only Here` Spotlight Shelf).
 */
export const FEATURED_ORIGINAL_KINDS = [
  'leap-spell',
  'ortho-twins',
  'bit-cascade',
  'brass-tension',
  'stride-sort',
  'self-count',
  'twin-press',
  'sum-twin',
] as const;

export type FeaturedOriginalKind = (typeof FEATURED_ORIGINAL_KINDS)[number];

export const FEATURED_ORIGINAL_SET: ReadonlySet<string> = new Set(FEATURED_ORIGINAL_KINDS);

export function isFeaturedOriginalKind(kind: string | null | undefined): kind is FeaturedOriginalKind {
  return typeof kind === 'string' && FEATURED_ORIGINAL_SET.has(kind);
}

export const ORIGINAL_SPOTLIGHT_COPY = {
  shelfTitle: rawOriginalsBookCopy.spotlightShelf.shelfTitle,
  shelfTitlePlain: rawOriginalsBookCopy.spotlightShelf.shelfTitlePlain,
  subtitle: rawOriginalsBookCopy.spotlightShelf.subtitle,
  filterPillLabel: rawOriginalsBookCopy.spotlightShelf.filterPillLabel,
  badgeLabel: rawOriginalsBookCopy.spotlightShelf.badgeLabel,
} as const;

export const ORIGINAL_VICTORY_FLAIR: Readonly<
  Record<string, { headline: string; quips: readonly string[] }>
> = rawOriginalsBookCopy.victoryFlair;

/**
 * Canonical Book Shelf Key (`44` Books of Puzzles = `8` Featured Originals + `36` Classics):
 * splits `maze-zip` cleanly into `maze` and `zip` while keeping full compatibility across all engines.
 */
export type BookCatalogKey = PuzzleKind | 'maze' | 'zip' | FeaturedOriginalKind;

export interface PlainEnglishGameMeta {
  kind: PuzzleKind;
  bookKey?: BookCatalogKey;
  name: string;
  /** Crisp zero-ellipsis short title used strictly inside narrow Portrait mobile headers (360-420px) */
  mobileShortName?: string;
  pluralName: string;
  bookTitle: string;
  category: 'word' | 'logic' | 'visual';
  oneLineHook: string;
  order: number;
  isIllustratedScene?: boolean;
  /** True for the 8 Grand Miniature Featured Originals showcased in ★ Only Here */
  isOriginal?: boolean;
  /** Concise cover/shelf tagline sourced from viral-originals-book-copy-staging.json */
  coverTagline?: string;
}

interface RawPlainEnglishGameEntry {
  kind: string;
  plainName: string;
  pluralName?: string;
  bookTitle?: string;
  category: 'word' | 'logic' | 'visual';
  oneLineHook: string;
}

interface RawPlainEnglishCatalogFile {
  games?: RawPlainEnglishGameEntry[];
  byKind?: Record<string, Omit<RawPlainEnglishGameEntry, 'kind'>>;
}

const ILLUSTRATED_SCENE_KINDS: ReadonlySet<string> = new Set([
  'spot-the-difference',
  'whats-wrong',
  'coloring',
  'hidden-pictures',
  'dot-to-dot',
]);

/** Natural English plural book names so CTAs ALWAYS read "All Cryptograms", "All Mazes", "All Zips" (NEVER "All Cryptogram"!). */
const PLURAL_GAME_NAMES: Readonly<Record<string, string>> = {
  'mini-crossword': 'Mini Crosswords',
  'classic-crossword': 'Crosswords',
  wordle: 'Wordles',
  sudoku: 'Sudokus',
  'word-search': 'Word Searches',
  'maze-zip': 'Mazes & Zips',
  maze: 'Mazes',
  zip: 'Zips',
  'spot-the-difference': 'Spot the Differences',
  connections: 'Connections',
  'whats-wrong': "What's Wrong?",
  coloring: 'Coloring Pages',
  'hidden-pictures': 'Hidden Pictures',
  nonogram: 'Nonograms',
  hangman: 'Hangmans',
  queens: 'Queens',
  murdle: 'Logic Grids',
  cryptogram: 'Cryptograms',
  rebus: 'Rebuses',
  codeword: 'Codewords',
  'word-ladder': 'Word Ladders',
  'letter-wheel': 'Letter Wheels',
  'cross-wordle': 'Cross-Wordles',
  'clockwork-jumble': 'Word Jumbles',
  'dot-to-dot': 'Dot-to-Dots',
  'clockwork-bridges': 'Bridges',
  'gilded-calcudoku': 'Calcudokus',
  'lantern-gallery': 'Light Ups',
  'brass-filigree': 'Slitherlinks',
  'golden-thread': 'Word Strands',
  'brass-kakuro': 'Kakuros',
  'lantern-tents': 'Tents & Trees',
  'clockwork-skyscrapers': 'Skyscrapers',
  'starlight-battle': 'Star Battles',
  'clockwork-tectonic': 'Sugurus',
  'brass-hitori': 'Hitoris',
  'brass-nurikabe': 'Nurikabes',
  'leap-spell': 'Leap-Spell Boards',
  'ortho-twins': 'Ortho-Twins Courtyards',
  'bit-cascade': 'Bit-Cascade Matrices',
  'brass-tension': 'Brass Tension Boards',
  'stride-sort': 'Stride-Sort Trays',
  'self-count': 'Self-Count Grids',
  'twin-press': 'Twin-Press Boards',
  'sum-twin': 'Sum-Twin Boards',
};

/** Crisp zero-ellipsis mobile Portrait header labels (keeps full plain-English names everywhere else!) */
const MOBILE_SHORT_GAME_NAMES: Readonly<Record<string, string>> = {
  'classic-crossword': 'Crossword 7\u00d77',
  'mini-crossword': 'Mini Crossword',
  'spot-the-difference': 'Spot Diff',
  'whats-wrong': "What's Wrong?",
  'hidden-pictures': 'Hidden Pics',
  'clockwork-skyscrapers': 'Skyscrapers',
  'gilded-calcudoku': 'Calcudoku',
  'clockwork-bridges': 'Bridges',
};

/** Extra search aliases so players typing classic genre names (Hashi, Akari, KenKen, Murdle, Strands, etc.) find any book in <1s! */
const BOOK_SEARCH_ALIASES: Readonly<Record<string, string>> = {
  'clockwork-bridges': 'hashi bridges islands spans',
  'gilded-calcudoku': 'kenken calcudoku math cages',
  'lantern-gallery': 'akari light up lamps bulbs',
  'brass-filigree': 'slitherlink loop fences filigree',
  'golden-thread': 'strands spangram word path thread',
  'brass-kakuro': 'kakuro cross sums',
  'lantern-tents': 'tents trees camping',
  'clockwork-skyscrapers': 'skyscrapers towers buildings',
  'starlight-battle': 'star battle stars regions',
  'clockwork-tectonic': 'suguru tectonic chambers',
  'brass-hitori': 'hitori shade duplicates',
  'brass-nurikabe': 'nurikabe islands rivers',
  murdle: 'murdle logic grid mystery detective clues',
  nonogram: 'nonogram picross griddler',
  maze: 'maze labyrinth path walls',
  zip: 'zip numbered path hamiltonian connect',
  'cross-wordle': 'cross-wordle waffle swap letters',
  'clockwork-jumble': 'jumble anagram scramble',
  'letter-wheel': 'letter wheel spelling bee pangram',
  'leap-spell': 'leap-spell peg solitaire word jump original only here',
  'ortho-twins': 'ortho-twins walkers coupled 90 courtyard maze original only here',
  'bit-cascade': 'bit-cascade binary chain wave matrix seeds original only here',
  'brass-tension': 'brass-tension pins gauges chrono sequence order original only here',
  'stride-sort': 'stride-sort swap sort leap numbers tray original only here',
  'self-count': 'self-count census digits numbers grid original only here',
  'twin-press': 'twin-press stamp printmaking rotation spatial original only here',
  'sum-twin': 'sum-twin alphabet column sums twin words original only here',
};

/** Championship ranking (#1..#8) for the 8 Featured Originals */
const ORIGINAL_CHAMPIONSHIP_RANK = new Map<string, number>(
  FEATURED_ORIGINAL_KINDS.map((k, idx) => [k, idx + 1]),
);

/** Everyday household classics prioritized above the fold in `Puzzle Books` so players spot favorites in < 2 seconds */
const GAME_FAMILIARITY_ORDER: readonly BookCatalogKey[] = [
  'mini-crossword',
  'wordle',
  'sudoku',
  'word-search',
  'maze',
  'zip',
  'spot-the-difference',
  'connections',
  'whats-wrong',
  'coloring',
  'hidden-pictures',
  'nonogram',
  'hangman',
  'queens',
  'murdle',
  'classic-crossword',
  'cryptogram',
  'rebus',
  'codeword',
  'word-ladder',
  'letter-wheel',
  'cross-wordle',
  'clockwork-jumble',
  'dot-to-dot',
  'clockwork-bridges',
  'gilded-calcudoku',
  'lantern-gallery',
  'brass-filigree',
  'golden-thread',
  'brass-kakuro',
  'lantern-tents',
  'clockwork-skyscrapers',
  'starlight-battle',
  'clockwork-tectonic',
  'brass-hitori',
  'brass-nurikabe',
];

const FAMILIARITY_RANK = new Map<string, number>(
  GAME_FAMILIARITY_ORDER.map((k, idx) => [k, idx + 1]),
);

const RAW_LABEL_FILE = rawPlainEnglishLabels as unknown as RawPlainEnglishCatalogFile;
const RAW_PLAIN_ENGLISH_GAMES: readonly RawPlainEnglishGameEntry[] = RAW_LABEL_FILE.games ?? [];
const RAW_PLAIN_ENGLISH_BY_KIND = RAW_LABEL_FILE.byKind ?? {};

function buildMetaFromRaw(
  key: string,
  entry: Omit<RawPlainEnglishGameEntry, 'kind'>,
  fallbackOrder: number,
): PlainEnglishGameMeta {
  const engineKind: PuzzleKind = key === 'maze' || key === 'zip' ? 'maze-zip' : (key as PuzzleKind);
  return {
    kind: engineKind,
    bookKey: key as BookCatalogKey,
    name: entry.plainName,
    mobileShortName: MOBILE_SHORT_GAME_NAMES[key],
    pluralName: entry.pluralName ?? PLURAL_GAME_NAMES[key] ?? `${entry.plainName}s`,
    bookTitle: entry.bookTitle ?? `The ${entry.plainName} Book`,
    category: entry.category,
    oneLineHook: entry.oneLineHook,
    order: FAMILIARITY_RANK.get(key) ?? fallbackOrder,
    isIllustratedScene: ILLUSTRATED_SCENE_KINDS.has(engineKind),
  };
}

/** All 44 Books-of-Puzzles entries (8 Featured Originals in Championship Order #1..#8 + 36 Classics). */
export const PLAIN_ENGLISH_BOOK_CATALOG: Record<string, PlainEnglishGameMeta> = (() => {
  const map: Record<string, PlainEnglishGameMeta> = {};
  for (let idx = 0; idx < RAW_PLAIN_ENGLISH_GAMES.length; idx += 1) {
    const entry = RAW_PLAIN_ENGLISH_GAMES[idx]!;
    map[entry.kind] = buildMetaFromRaw(entry.kind, entry, 100 + idx);
  }
  for (const orig of rawOriginalsBookCopy.originals) {
    const champRank = ORIGINAL_CHAMPIONSHIP_RANK.get(orig.id) ?? orig.championshipRank ?? 9;
    map[orig.id] = {
      kind: orig.id as PuzzleKind,
      bookKey: orig.id as BookCatalogKey,
      name: orig.title,
      mobileShortName: orig.shortName,
      pluralName: orig.pluralName,
      bookTitle: orig.bookTitle,
      category: orig.category === 'word' ? 'word' : 'logic',
      oneLineHook: orig.oneLinePitch,
      order: champRank - 20, // Sorts #1..#8 ahead of classics (order 1..36) while preserving Championship Order
      isIllustratedScene: false,
      isOriginal: true,
      coverTagline: orig.coverTagline,
    };
  }
  return map;
})();

/**
 * Canonical Plain-English 2-Second Game Finder catalog covering all 35 locked PuzzleKinds,
 * consuming `content/shared/plain-english-game-labels.json` as single source of truth.
 */
export const PLAIN_ENGLISH_GAME_CATALOG: Record<PuzzleKind, PlainEnglishGameMeta> = (() => {
  const map: Record<string, PlainEnglishGameMeta> = {};
  let idx = 0;
  for (const [key, entry] of Object.entries(RAW_PLAIN_ENGLISH_BY_KIND)) {
    if (key === 'maze' || key === 'zip') continue;
    map[key] = buildMetaFromRaw(key, entry, 100 + idx);
    idx += 1;
  }
  for (const origKind of FEATURED_ORIGINAL_KINDS) {
    const origMeta = PLAIN_ENGLISH_BOOK_CATALOG[origKind];
    if (origMeta) {
      map[origKind] = origMeta;
    }
  }
  return map as Record<PuzzleKind, PlainEnglishGameMeta>;
})();

/** Map any manifest page onto its canonical 36-book key (`maze` vs `zip` cleanly split from `maze-zip`!). */
export function getBookKeyForPage(page: Pick<VolumePageRef, 'kind' | 'puzzleId' | 'shortTitle'>): BookCatalogKey {
  if (page.kind === 'maze-zip') {
    const idLower = (page.puzzleId ?? '').toLowerCase();
    const titleLower = (page.shortTitle ?? '').toLowerCase();
    if (idLower.includes('zip') || /\bzip\b/.test(titleLower)) {
      return 'zip';
    }
    return 'maze';
  }
  return page.kind;
}

/** Map a 36-book key back to its underlying locked 35-engine PuzzleKind (for Trophy lookup & genre theming). */
export function getPuzzleKindForBookKey(key: BookCatalogKey | string): PuzzleKind {
  if (key === 'maze' || key === 'zip') return 'maze-zip';
  return key as PuzzleKind;
}

export function getPlainEnglishGameMeta(kind: BookCatalogKey | PuzzleKind | string): PlainEnglishGameMeta {
  const fromBooks = PLAIN_ENGLISH_BOOK_CATALOG[String(kind)];
  if (fromBooks) return fromBooks;
  const fromKinds = PLAIN_ENGLISH_GAME_CATALOG[kind as PuzzleKind];
  if (fromKinds) return fromKinds;
  const fallbackName = String(kind)
    .split('-')
    .map((s) => (s ? s[0]!.toUpperCase() + s.slice(1) : ''))
    .join(' ');
  return {
    kind: getPuzzleKindForBookKey(kind),
    bookKey: kind as BookCatalogKey,
    name: fallbackName,
    mobileShortName: MOBILE_SHORT_GAME_NAMES[String(kind)],
    pluralName: PLURAL_GAME_NAMES[String(kind)] ?? `${fallbackName}s`,
    bookTitle: `The ${fallbackName} Book`,
    category: 'logic',
    oneLineHook: 'Solve this classic printed puzzle page.',
    order: 99,
  };
}

export function getPlainEnglishGameName(kind: BookCatalogKey | PuzzleKind | string): string {
  return getPlainEnglishGameMeta(kind).name;
}

export function getPlainEnglishGamePlural(kind: BookCatalogKey | PuzzleKind | string): string {
  return getPlainEnglishGameMeta(kind).pluralName;
}

export function getBookSearchText(key: BookCatalogKey | string): string {
  const meta = getPlainEnglishGameMeta(key);
  const aliases = BOOK_SEARCH_ALIASES[String(key)] ?? BOOK_SEARCH_ALIASES[meta.kind] ?? '';
  return `${meta.name} ${meta.pluralName} ${meta.oneLineHook} ${meta.category} ${aliases}`.toLowerCase();
}

export interface FolioFilterPreference {
  mode: GalleryFilterMode;
  customTypes: string[];
  activePresetId: string | null;
  /** Cross-volume folio scope when >1 anthology volume is published (defaults to 'all-volumes') */
  scope?: FolioScope;
}

export const GAME_MODE_CATALOG: GameModeCatalog =
  rawCatalog as unknown as GameModeCatalog;

/** Upcoming Sprint 3 mechanics registered in shell mood/filter lookup (only rendered when live in manifest.pages!) */
export const SPRINT3_CATALOG_TYPES: CatalogPuzzleType[] = [
  {
    type: 'clockwork-bridges',
    aliases: ['hashi', 'bridges'],
    displayName: 'Clockwork Bridges',
    moodId: 'clockwork-logic',
    availability: 'phase3-issue3',
    hook: 'Span numbered brass islands with zero crossings',
    durationTag: '4 min',
    difficultyRange: 'Clever–Sharp',
    tactileVerb: 'Drag & Span',
    replayReady: true,
  },
  {
    type: 'gilded-calcudoku',
    aliases: ['calcudoku', 'kenken'],
    displayName: 'Gilded Calcudoku',
    moodId: 'clockwork-logic',
    availability: 'phase3-issue3',
    hook: 'Hit each brass cage target with 1–N harmony',
    durationTag: '5 min',
    difficultyRange: 'Clever–Deep',
    tactileVerb: 'Compute & Lock',
    replayReady: true,
  },
  {
    type: 'lantern-gallery',
    aliases: ['akari', 'light-up'],
    displayName: 'Lantern Gallery',
    moodId: 'clockwork-logic',
    availability: 'phase3-issue3',
    hook: 'Illuminate every corridor without lamp glare',
    durationTag: '4 min',
    difficultyRange: 'Light–Sharp',
    tactileVerb: 'Place & Glow',
    replayReady: true,
  },
  {
    type: 'cross-wordle',
    aliases: ['crosswordle', 'waffle'],
    displayName: 'Cross-Wordle',
    moodId: 'ink-and-wit',
    availability: 'phase3-issue3',
    hook: 'Crack intersecting five-letter stamped grids',
    durationTag: '3 min',
    difficultyRange: 'Brisk–Clever',
    tactileVerb: 'Cross & Stamp',
    replayReady: true,
  },
  {
    type: 'clockwork-jumble',
    aliases: ['jumble', 'anagram'],
    displayName: 'Clockwork Jumble',
    moodId: 'ink-and-wit',
    availability: 'phase3-issue3',
    hook: 'Unscramble brass tiles to crack the workshop pun',
    durationTag: '3 min',
    difficultyRange: 'Light–Clever',
    tactileVerb: 'Unscramble & Drop',
    replayReady: true,
  },
];

/** Sprint 4 classics (#27-#35) registered in shell mood/filter lookup (only rendered when live in manifest.pages!) */
export const SPRINT4_CATALOG_TYPES: CatalogPuzzleType[] = [
  {
    type: 'brass-filigree',
    aliases: ['slitherlink', 'filigree', 'loop'],
    displayName: 'Brass Filigree',
    moodId: 'clockwork-logic',
    availability: 'sprint4-expansion',
    hook: 'Trace one unbroken brass loop by numbers',
    durationTag: '4–6 min',
    difficultyRange: 'Clever–Sharp',
    tactileVerb: 'Trace Loop',
    replayReady: true,
  },
  {
    type: 'golden-thread',
    aliases: ['strands', 'spangram', 'thread'],
    displayName: 'The Golden Thread',
    moodId: 'ink-and-wit',
    availability: 'sprint4-expansion',
    hook: 'Weave 8-way words and the Golden Spangram',
    durationTag: '4 min',
    difficultyRange: 'Breezy–Spicy',
    tactileVerb: 'Weave & Span',
    replayReady: true,
  },
  {
    type: 'brass-kakuro',
    aliases: ['kakuro', 'cross-sums'],
    displayName: 'Brass Kakuro',
    moodId: 'clockwork-logic',
    availability: 'sprint4-expansion',
    hook: 'Crack numeric crosswords with zero repeats',
    durationTag: '5–7 min',
    difficultyRange: 'Clever–Master',
    tactileVerb: 'Sum & Lock',
    replayReady: true,
  },
  {
    type: 'lantern-tents',
    aliases: ['tents', 'tents-and-trees'],
    displayName: 'Lantern Tents',
    moodId: 'clockwork-logic',
    availability: 'sprint4-expansion',
    hook: 'Pitch warm lantern tents beside every orchard tree',
    durationTag: '4–6 min',
    difficultyRange: 'Breezy–Master',
    tactileVerb: 'Pitch & Clear',
    replayReady: true,
  },
  {
    type: 'clockwork-skyscrapers',
    aliases: ['skyscrapers', 'towers'],
    displayName: 'Clockwork Skyscrapers',
    moodId: 'clockwork-logic',
    availability: 'sprint4-expansion',
    hook: 'Raise brass towers matching rooftop sightlines',
    durationTag: '4–6 min',
    difficultyRange: 'Clever–Master',
    tactileVerb: 'Raise & Sight',
    replayReady: true,
  },
  {
    type: 'starlight-battle',
    aliases: ['star-battle', 'stars'],
    displayName: 'Starlight Battle',
    moodId: 'clockwork-logic',
    availability: 'sprint4-expansion',
    hook: 'Place untouched brass stars across bold regions',
    durationTag: '4–6 min',
    difficultyRange: 'Clever–Master',
    tactileVerb: 'Place & Clear',
    replayReady: true,
  },
  {
    type: 'clockwork-tectonic',
    aliases: ['suguru', 'tectonic'],
    displayName: 'Clockwork Tectonic',
    moodId: 'clockwork-logic',
    availability: 'sprint4-expansion',
    hook: 'Pack brass chambers 1–N with zero touching twins',
    durationTag: '4–6 min',
    difficultyRange: 'Breezy–Master',
    tactileVerb: 'Chamber & Separate',
    replayReady: true,
  },
  {
    type: 'brass-hitori',
    aliases: ['hitori'],
    displayName: 'Brass Hitori',
    moodId: 'clockwork-logic',
    availability: 'sprint4-expansion',
    hook: 'Shade duplicate digits into one unbroken grid',
    durationTag: '4–6 min',
    difficultyRange: 'Clever–Master',
    tactileVerb: 'Shade & Link',
    replayReady: true,
  },
  {
    type: 'brass-nurikabe',
    aliases: ['nurikabe', 'islands'],
    displayName: 'Brass Nurikabe',
    moodId: 'clockwork-logic',
    availability: 'sprint4-expansion',
    hook: 'Carve one ink river around numbered islands',
    durationTag: '5–7 min',
    difficultyRange: 'Clever–Master',
    tactileVerb: 'Flood & Dot',
    replayReady: true,
  },
];

const SPRINT7_ORIGINAL_CATALOG_TYPES: CatalogPuzzleType[] = rawOriginalsBookCopy.originals.map(
  (orig) => ({
    type: orig.id,
    aliases: [...orig.searchKeywords],
    displayName: orig.title,
    moodId: orig.category === 'word' ? 'ink-and-wit' : 'clockwork-logic',
    availability: 'sprint7-originals',
    hook: orig.oneLinePitch,
    durationTag: '3–5 min',
    difficultyRange: 'Breezy–Spicy',
    tactileVerb: 'Original',
    replayReady: true,
  }),
);

const ALL_CATALOG_TYPES: CatalogPuzzleType[] = [
  ...GAME_MODE_CATALOG.puzzleTypes,
  ...SPRINT3_CATALOG_TYPES.filter(
    (extra) => !GAME_MODE_CATALOG.puzzleTypes.some((e) => e.type === extra.type),
  ),
  ...SPRINT4_CATALOG_TYPES.filter(
    (extra) => !GAME_MODE_CATALOG.puzzleTypes.some((e) => e.type === extra.type),
  ),
  ...SPRINT7_ORIGINAL_CATALOG_TYPES.filter(
    (extra) => !GAME_MODE_CATALOG.puzzleTypes.some((e) => e.type === extra.type),
  ),
];

export const DEFAULT_FOLIO_FILTER: FolioFilterPreference = {
  mode: 'all',
  customTypes: [],
  activePresetId: null,
};

const ALIAS_TO_CANONICAL = new Map<string, string>();
const TYPE_TO_ENTRY = new Map<string, CatalogPuzzleType>();

for (const entry of ALL_CATALOG_TYPES) {
  TYPE_TO_ENTRY.set(entry.type, entry);
  ALIAS_TO_CANONICAL.set(entry.type, entry.type);
  for (const alias of entry.aliases) {
    ALIAS_TO_CANONICAL.set(alias, entry.type);
  }
}

/** Map any runtime PuzzleKind (e.g. 'mini-crossword', 'dot-to-dot', 'clockwork-bridges') to its canonical catalog type */
export function canonicalizeCatalogType(kind: PuzzleKind | string): string {
  return ALIAS_TO_CANONICAL.get(kind) ?? kind;
}

/** Look up the mood ID owning a given PuzzleKind or Sprint 3 mechanic */
export function getMoodForPuzzleKind(kind: PuzzleKind | string): MoodId {
  const canonical = canonicalizeCatalogType(kind);
  return TYPE_TO_ENTRY.get(canonical)?.moodId ?? 'ink-and-wit';
}

/** Short crisp tab label so all 6 tabs fit cleanly at 360px & 390px with 0px clipping */
export function getMoodShortTabLabel(mood: CatalogMood): string {
  switch (mood.id) {
    case 'ink-and-wit':
      return 'Word';
    case 'clockwork-logic':
      return 'Logic';
    case 'brass-magnifier':
      return 'Visual';
    case 'stained-glass-studio':
      return 'Studio';
  }
}

/** Return the deduplicated catalog puzzle types actually present in the current manifest (zero dead Sprint 3 pills!) */
export function getAvailableCatalogTypesForPages(
  pages: VolumePageRef[],
): CatalogPuzzleType[] {
  const presentSet = new Set(pages.map((p) => canonicalizeCatalogType(p.kind)));
  return ALL_CATALOG_TYPES.filter((entry) => presentSet.has(entry.type));
}

/**
 * Resolve a Pocket Folio Preset's active types against the current issue's playable pages,
 * automatically using phase1FallbackTypes so ZERO presets ever dead-end to 0 cards!
 */
export function resolvePresetTypesForPages(
  preset: FolioPreset,
  pages: VolumePageRef[],
): string[] {
  const presentSet = new Set(pages.map((p) => canonicalizeCatalogType(p.kind)));
  const direct = preset.types.filter((t) => presentSet.has(canonicalizeCatalogType(t)));
  if (direct.length >= Math.min(2, presentSet.size)) {
    return Array.from(new Set(direct.map(canonicalizeCatalogType)));
  }
  const fallback = preset.phase1FallbackTypes.filter((t) =>
    presentSet.has(canonicalizeCatalogType(t)),
  );
  if (fallback.length > 0) {
    return Array.from(new Set(fallback.map(canonicalizeCatalogType)));
  }
  if (direct.length > 0) {
    return Array.from(new Set(direct.map(canonicalizeCatalogType)));
  }
  // Last-resort guarantee: never return an empty filter on a tiny custom test manifest
  return Array.from(presentSet);
}

/** Test whether a given VolumePageRef passes the active Mood / Custom Folio filter */
export function pageMatchesFolioFilter(
  page: VolumePageRef,
  filter: FolioFilterPreference,
): boolean {
  if (filter.mode === 'all') return true;
  if (filter.mode === 'custom') {
    if (filter.customTypes.length === 0) return true;
    const canonical = canonicalizeCatalogType(page.kind);
    return filter.customTypes.includes(canonical);
  }
  return getMoodForPuzzleKind(page.kind) === filter.mode;
}
