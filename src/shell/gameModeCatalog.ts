/**
 * Canonical Collector's Mood Filter & Custom Folio Catalog Loader.
 * Consumes content/shared/game-mode-catalog.json as single source of truth
 * (4 tactile moods, 20 puzzle types, 5 curated Pocket Folio presets with phase1 fallbacks).
 */

import rawCatalog from '../../content/shared/game-mode-catalog.json';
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

const ALL_CATALOG_TYPES: CatalogPuzzleType[] = [
  ...GAME_MODE_CATALOG.puzzleTypes,
  ...SPRINT3_CATALOG_TYPES.filter(
    (extra) => !GAME_MODE_CATALOG.puzzleTypes.some((e) => e.type === extra.type),
  ),
  ...SPRINT4_CATALOG_TYPES.filter(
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
