/**
 * Pure, zero-JSON-import Playable Board Count Catalog (`+0 kB` initial boot bloat!).
 *
 * Powers honest Puzzle Gallery playable-board badges (e.g., `74 puzzles`, `68 puzzles`,
 * `60 puzzles`, `46 cases`, `159 words`, `1 art plate`) AND exact deduped Anthology
 * totals without importing any JSON or eager puzzle payload!
 *
 * Permanently locked to exact live runtime pool lengths by
 * `tests/puzzles/board-count-catalog.test.ts` (zero drift / zero inflated counts).
 */

import type { PuzzleKind } from '../../contracts';

export type BoardCountUnit =
  | 'puzzles'
  | 'boards'
  | 'cases'
  | 'sets'
  | 'words'
  | 'rounds'
  | 'plate';

export interface PlayableBoardCount {
  total: number;
  unit: BoardCountUnit;
}

interface CatalogPageMeta {
  /** Exact total playable items when a player opens this page (base + lazy deduped). */
  total: number;
  /** Human-friendly unit for Gallery pills & subtitle copy. */
  unit: BoardCountUnit;
  /** Primary + volume-local items unique to THIS page (not shared across other pages). */
  uniqueLocal: number;
  /** Optional shared pool key so `getAnthologyTotalPlayableBoards` counts shared pools ONCE. */
  sharedPoolKey?: SharedPoolKey;
}

type SharedPoolKey =
  | 'mini-crossword'
  | 'classic-crossword'
  | 'nonogram'
  | 'word-search'
  | 'connections'
  | 'murdle'
  | 'rebus'
  | 'wordle'
  | 'hangman'
  | 'sudoku-6'
  | 'sudoku-9'
  | 'queens-6'
  | 'queens-7'
  | 'cryptogram'
  | 'codeword'
  | 'word-ladder'
  | 'letter-wheel'
  | 'maze'
  | 'zip'
  | 'clockwork-bridges'
  | 'gilded-calcudoku'
  | 'lantern-gallery'
  | 'cross-wordle'
  | 'clockwork-jumble'
  | 'brass-filigree'
  | 'golden-thread'
  | 'brass-kakuro'
  | 'lantern-tents'
  | 'clockwork-skyscrapers'
  | 'starlight-battle'
  | 'clockwork-tectonic'
  | 'brass-hitori'
  | 'brass-nurikabe'
  | 'leap-spell'
  | 'ortho-twins'
  | 'bit-cascade'
  | 'brass-tension'
  | 'stride-sort'
  | 'self-count'
  | 'twin-press'
  | 'sum-twin';

/**
 * Exact unique item counts inside each shared lazy / Arcade pool.
 * Counted AT MOST ONCE when computing `getAnthologyTotalPlayableBoards(pages)`.
 */
const SHARED_POOL_SIZES: Record<SharedPoolKey, number> = {
  'mini-crossword': 54, // Packs #7 (6) + #12 (10) + #17 (12) + #25 (16) + #27b (10)
  'classic-crossword': 28, // Packs #7 (4) + #12 (6) + #17 (6) + #22 (12)
  nonogram: 54, // Packs #7 (8) + #12 (12) + #17 (12) + #23 (12) + #27b (10)
  'word-search': 46, // Packs #7 (8) + #12 (12) + #17 (14) + #23 (12)
  connections: 62, // Packs #9 (12) + #14 (12) + #19 (12) + #25 (16) + #27c (10)
  murdle: 46, // Packs #9 (8) + #14 (8) + #19 (8) + #23 (12) + #27c (10)
  rebus: 12, // Lazy sight-pun galleries (5-card sets across Packs #9/#14/#19/#22)
  wordle: 89, // Packs #9 (25) + #14 (24) + #19 (24) + #25 (16) — vault-guarded
  hangman: 86, // Packs #9 (20) + #14 (25) + #19 (25) + #25 (16) — vault-guarded
  'sudoku-6': 19, // Packs #11 + #16 + #23
  'sudoku-9': 29, // Packs #11 + #16 + #23 + #27b (10)
  'queens-6': 17, // Packs #11 + #16
  'queens-7': 31, // Packs #11 + #16 + #23 + #27b (10 incl. 5x 7x7 + 5x 8x8)
  cryptogram: 46, // Packs #8 + #13 + #18 + #22
  codeword: 46, // Packs #8 + #13 + #18 + #22
  'word-ladder': 46, // Packs #8 + #13 + #18 + #22
  'letter-wheel': 46, // Packs #8 + #13 + #18 + #22
  maze: 38, // Packs #7 (6) + #12 (12) + #17 (12) + #25 (8)
  zip: 32, // Packs #12 (12) + #17 (12) + #25 (8)
  'clockwork-bridges': 76, // Arcade I a01 (32) + Packs #21/#23/#26 (44)
  'gilded-calcudoku': 64, // Arcade I a02 (32) + Packs #21/#26 (32)
  'lantern-gallery': 64, // Arcade I a03 (32) + Packs #21/#26 (32)
  'cross-wordle': 88, // Arcade I a04 (50) + lazy incl. Pack #26 (38)
  'clockwork-jumble': 88, // Arcade I a05 (50) + lazy incl. Pack #26 (38)
  'brass-filigree': 44, // Arcade II a06 (28) + Packs #20/#24 (16)
  'golden-thread': 68, // Arcade II a07 (44) + Packs #20/#24 (24)
  'brass-kakuro': 44, // Arcade II a08 (28) + Packs #20/#24 (16)
  'lantern-tents': 44, // Arcade II a09 (28) + Packs #20/#24 (16)
  'clockwork-skyscrapers': 44, // Arcade II a10 (28) + Packs #20/#24 (16)
  'starlight-battle': 44, // Arcade II a11 (28) + Packs #20/#24 (16)
  'clockwork-tectonic': 44, // Arcade II a12 (28) + Packs #20/#24 (16)
  'brass-hitori': 44, // Arcade II a13 (28) + Packs #20/#24 (16)
  'brass-nurikabe': 44, // Arcade II a14 (28) + Packs #20/#24 (16)
  // === Flagship Originals — Only Here (8 × 64 = 512 Proven Boards!) ===
  'leap-spell': 64,
  'ortho-twins': 64,
  'bit-cascade': 64,
  'brass-tension': 64,
  'stride-sort': 64,
  'self-count': 64,
  'twin-press': 64,
  'sum-twin': 64,
};

const ART_PLATE_META: CatalogPageMeta = {
  total: 1,
  unit: 'plate',
  uniqueLocal: 1,
};

/**
 * Exact per-page catalog verified by `tests/puzzles/board-count-catalog.test.ts`
 * against every live compiled + lazy runtime pool across Vol. 01–06, Arcade I & Arcade II.
 */
const PAGE_COUNT_CATALOG: Record<string, CatalogPageMeta> = {
  // === Volume 01: The Watchmaker's Parlor ===
  'p01-mini-crossword': { total: 67, unit: 'puzzles', uniqueLocal: 13, sharedPoolKey: 'mini-crossword' },
  'p02-whats-wrong': ART_PLATE_META,
  'p03-dot-to-dot-moth': ART_PLATE_META,
  'p04-nonogram-watch': { total: 65, unit: 'puzzles', uniqueLocal: 11, sharedPoolKey: 'nonogram' },
  'p05-wordle': { total: 159, unit: 'words', uniqueLocal: 70, sharedPoolKey: 'wordle' },
  'p06-word-search': { total: 57, unit: 'puzzles', uniqueLocal: 11, sharedPoolKey: 'word-search' },
  'p07-hangman': { total: 113, unit: 'rounds', uniqueLocal: 27, sharedPoolKey: 'hangman' },
  'p08-connections': { total: 75, unit: 'puzzles', uniqueLocal: 13, sharedPoolKey: 'connections' },
  'p09-rebus': { total: 16, unit: 'sets', uniqueLocal: 4, sharedPoolKey: 'rebus' },
  'p10-murdle': { total: 56, unit: 'cases', uniqueLocal: 10, sharedPoolKey: 'murdle' },
  'p11-classic-crossword': { total: 34, unit: 'puzzles', uniqueLocal: 6, sharedPoolKey: 'classic-crossword' },
  'p12-showcase-coloring': ART_PLATE_META,
  'p13-spot-diff': ART_PLATE_META,

  // === Volume 02: The Tidal Glass Conservatory ===
  'v2-p01-spot-diff': ART_PLATE_META,
  'v2-p02-hidden-pictures': ART_PLATE_META,
  'v2-p03-sudoku-6x6': { total: 29, unit: 'puzzles', uniqueLocal: 10, sharedPoolKey: 'sudoku-6' },
  'v2-p04-sudoku-9x9': { total: 38, unit: 'puzzles', uniqueLocal: 9, sharedPoolKey: 'sudoku-9' },
  'v2-p05-queens-6x6': { total: 27, unit: 'puzzles', uniqueLocal: 10, sharedPoolKey: 'queens-6' },
  'v2-p05b-queens-7x7': { total: 40, unit: 'puzzles', uniqueLocal: 9, sharedPoolKey: 'queens-7' },
  'v2-p06-cryptogram': { total: 69, unit: 'puzzles', uniqueLocal: 23, sharedPoolKey: 'cryptogram' },
  'v2-p07-codeword': { total: 56, unit: 'puzzles', uniqueLocal: 10, sharedPoolKey: 'codeword' },
  'v2-p08-word-ladder': { total: 68, unit: 'puzzles', uniqueLocal: 22, sharedPoolKey: 'word-ladder' },
  'v2-p09-letter-wheel': { total: 63, unit: 'puzzles', uniqueLocal: 17, sharedPoolKey: 'letter-wheel' },
  'v2-p10-maze': { total: 39, unit: 'puzzles', uniqueLocal: 1, sharedPoolKey: 'maze' },
  'v2-p10b-zip': { total: 43, unit: 'puzzles', uniqueLocal: 11, sharedPoolKey: 'zip' },
  'v2-p11-coloring-jellyfish': ART_PLATE_META,

  // === Volume 03: The Brass Gramophone Conservatory ===
  'v3-p01-mini-crossword': { total: 57, unit: 'puzzles', uniqueLocal: 3, sharedPoolKey: 'mini-crossword' },
  'v3-p02-whats-wrong': ART_PLATE_META,
  'v3-p03-dot-to-dot-dragonfly': ART_PLATE_META,
  'v3-p04-nonogram': { total: 57, unit: 'puzzles', uniqueLocal: 3, sharedPoolKey: 'nonogram' },
  'v3-p05-wordle': { total: 105, unit: 'words', uniqueLocal: 16, sharedPoolKey: 'wordle' },
  'v3-p06-connections': { total: 65, unit: 'puzzles', uniqueLocal: 3, sharedPoolKey: 'connections' },
  'v3-p07-murdle': { total: 49, unit: 'cases', uniqueLocal: 3, sharedPoolKey: 'murdle' },
  'v3-p08-hangman': { total: 105, unit: 'rounds', uniqueLocal: 10, sharedPoolKey: 'hangman' },
  'v3-p09-rebus': { total: 14, unit: 'sets', uniqueLocal: 2, sharedPoolKey: 'rebus' },
  'v3-p10-classic-crossword': { total: 30, unit: 'puzzles', uniqueLocal: 2, sharedPoolKey: 'classic-crossword' },
  'v3-p11-spot-diff': ART_PLATE_META,
  'v3-p12-word-search': { total: 49, unit: 'puzzles', uniqueLocal: 3, sharedPoolKey: 'word-search' },

  // === Volume 04: The Midnight Express ===
  'v4-p01-mini-crossword': { total: 59, unit: 'puzzles', uniqueLocal: 5, sharedPoolKey: 'mini-crossword' },
  'v4-p02-whats-wrong': ART_PLATE_META,
  'v4-p03-dot-to-dot-locomotive': ART_PLATE_META,
  'v4-p03-clockwork-bridges': { total: 77, unit: 'puzzles', uniqueLocal: 1, sharedPoolKey: 'clockwork-bridges' },
  'v4-p04-nonogram': { total: 55, unit: 'puzzles', uniqueLocal: 1, sharedPoolKey: 'nonogram' },
  'v4-p05-wordle': { total: 94, unit: 'words', uniqueLocal: 5, sharedPoolKey: 'wordle' },
  'v4-p06-connections': { total: 67, unit: 'puzzles', uniqueLocal: 5, sharedPoolKey: 'connections' },
  'v4-p07-murdle': { total: 50, unit: 'cases', uniqueLocal: 4, sharedPoolKey: 'murdle' },
  'v4-p08-word-search': { total: 47, unit: 'puzzles', uniqueLocal: 1, sharedPoolKey: 'word-search' },
  'v4-p09-lantern-gallery': { total: 65, unit: 'puzzles', uniqueLocal: 1, sharedPoolKey: 'lantern-gallery' },
  'v4-p10-cross-wordle': { total: 90, unit: 'puzzles', uniqueLocal: 2, sharedPoolKey: 'cross-wordle' },
  'v4-p11-classic-crossword': { total: 29, unit: 'puzzles', uniqueLocal: 1, sharedPoolKey: 'classic-crossword' },
  'v4-p12-clockwork-jumble': { total: 82, unit: 'puzzles', uniqueLocal: 1, sharedPoolKey: 'clockwork-jumble' },
  'v4-p13-rebus': { total: 13, unit: 'sets', uniqueLocal: 2, sharedPoolKey: 'rebus' },
  'v4-p14-hangman': { total: 99, unit: 'rounds', uniqueLocal: 9, sharedPoolKey: 'hangman' },
  'v4-p15-spot-diff': ART_PLATE_META,

  // === Brass Arcade I: Clockwork Classics ===
  'a01-clockwork-bridges': { total: 76, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'clockwork-bridges' },
  'a02-gilded-calcudoku': { total: 64, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'gilded-calcudoku' },
  'a03-lantern-gallery': { total: 64, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'lantern-gallery' },
  'a04-cross-wordle': { total: 88, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'cross-wordle' },
  'a05-clockwork-jumble': { total: 88, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'clockwork-jumble' },

  // === Brass Arcade II: Horologist's Atelier ===
  'a06-brass-filigree': { total: 44, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'brass-filigree' },
  'a07-golden-thread': { total: 68, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'golden-thread' },
  'a08-brass-kakuro': { total: 44, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'brass-kakuro' },
  'a09-lantern-tents': { total: 44, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'lantern-tents' },
  'a10-clockwork-skyscrapers': { total: 44, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'clockwork-skyscrapers' },
  'a11-starlight-battle': { total: 44, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'starlight-battle' },
  'a12-clockwork-tectonic': { total: 44, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'clockwork-tectonic' },
  'a13-brass-hitori': { total: 44, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'brass-hitori' },
  'a14-brass-nurikabe': { total: 44, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'brass-nurikabe' },

  // === Volume 05: The Cloud-Top Botanical Observatory ===
  'v5-p01-mini-crossword': { total: 58, unit: 'puzzles', uniqueLocal: 4, sharedPoolKey: 'mini-crossword' },
  'v5-p02-whats-wrong': ART_PLATE_META,
  'v5-p03-dot-to-dot-star-chart': ART_PLATE_META,
  'v5-p04-nonogram': { total: 55, unit: 'puzzles', uniqueLocal: 1, sharedPoolKey: 'nonogram' },
  'v5-p05-wordle': { total: 94, unit: 'words', uniqueLocal: 5, sharedPoolKey: 'wordle' },
  'v5-p06-word-search': { total: 47, unit: 'puzzles', uniqueLocal: 1, sharedPoolKey: 'word-search' },
  'v5-p07-hangman': { total: 99, unit: 'rounds', uniqueLocal: 10, sharedPoolKey: 'hangman' },
  'v5-p08-connections': { total: 66, unit: 'puzzles', uniqueLocal: 4, sharedPoolKey: 'connections' },
  'v5-p09-rebus': { total: 14, unit: 'sets', uniqueLocal: 2, sharedPoolKey: 'rebus' },
  'v5-p10-murdle': { total: 50, unit: 'cases', uniqueLocal: 4, sharedPoolKey: 'murdle' },
  'v5-p11-classic-crossword': { total: 29, unit: 'puzzles', uniqueLocal: 1, sharedPoolKey: 'classic-crossword' },
  'v5-p12-spot-diff': ART_PLATE_META,
  'v5-p13-hidden-pictures': ART_PLATE_META,
  'v5-p14-coloring-starchart': ART_PLATE_META,

  // === Volume 06: The Sunken Lighthouse Library ===
  'v6-p01-mini-crossword': { total: 58, unit: 'puzzles', uniqueLocal: 4, sharedPoolKey: 'mini-crossword' },
  'v6-p02-whats-wrong': ART_PLATE_META,
  'v6-p02b-hidden-pictures': ART_PLATE_META,
  'v6-p03-coloring-nautilus-sextant': ART_PLATE_META,
  'v6-p04-nonogram': { total: 55, unit: 'puzzles', uniqueLocal: 1, sharedPoolKey: 'nonogram' },
  'v6-p05-wordle': { total: 94, unit: 'words', uniqueLocal: 5, sharedPoolKey: 'wordle' },
  'v6-p06-word-search': { total: 47, unit: 'puzzles', uniqueLocal: 1, sharedPoolKey: 'word-search' },
  'v6-p07-hangman': { total: 99, unit: 'rounds', uniqueLocal: 13, sharedPoolKey: 'hangman' },
  'v6-p08-connections': { total: 66, unit: 'puzzles', uniqueLocal: 4, sharedPoolKey: 'connections' },
  'v6-p09-rebus': { total: 14, unit: 'sets', uniqueLocal: 2, sharedPoolKey: 'rebus' },
  'v6-p10-murdle': { total: 50, unit: 'cases', uniqueLocal: 4, sharedPoolKey: 'murdle' },
  'v6-p11-classic-crossword': { total: 29, unit: 'puzzles', uniqueLocal: 1, sharedPoolKey: 'classic-crossword' },
  'v6-p12-spot-diff': ART_PLATE_META,

  // === Featured Originals — Only Here (8 Flagship 64-Board Books = 512 Proven Boards!) ===
  'o01-leap-spell': { total: 64, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'leap-spell' },
  'o02-ortho-twins': { total: 64, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'ortho-twins' },
  'o03-bit-cascade': { total: 64, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'bit-cascade' },
  'o04-brass-tension': { total: 64, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'brass-tension' },
  'o05-stride-sort': { total: 64, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'stride-sort' },
  'o06-self-count': { total: 64, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'self-count' },
  'o07-twin-press': { total: 64, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'twin-press' },
  'o08-sum-twin': { total: 64, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'sum-twin' },
};

/** Fallback defaults by kind for future Vol. 07–10 pages before per-page entries are added. */
const KIND_FALLBACK_META: Record<PuzzleKind, CatalogPageMeta> = {
  'whats-wrong': ART_PLATE_META,
  'spot-the-difference': ART_PLATE_META,
  'hidden-pictures': ART_PLATE_META,
  'dot-to-dot': ART_PLATE_META,
  coloring: ART_PLATE_META,
  'mini-crossword': { total: 55, unit: 'puzzles', uniqueLocal: 1, sharedPoolKey: 'mini-crossword' },
  'classic-crossword': { total: 29, unit: 'puzzles', uniqueLocal: 1, sharedPoolKey: 'classic-crossword' },
  nonogram: { total: 55, unit: 'puzzles', uniqueLocal: 1, sharedPoolKey: 'nonogram' },
  'word-search': { total: 47, unit: 'puzzles', uniqueLocal: 1, sharedPoolKey: 'word-search' },
  connections: { total: 63, unit: 'puzzles', uniqueLocal: 1, sharedPoolKey: 'connections' },
  murdle: { total: 47, unit: 'cases', uniqueLocal: 1, sharedPoolKey: 'murdle' },
  rebus: { total: 13, unit: 'sets', uniqueLocal: 1, sharedPoolKey: 'rebus' },
  wordle: { total: 90, unit: 'words', uniqueLocal: 1, sharedPoolKey: 'wordle' },
  hangman: { total: 87, unit: 'rounds', uniqueLocal: 1, sharedPoolKey: 'hangman' },
  sudoku: { total: 20, unit: 'puzzles', uniqueLocal: 1, sharedPoolKey: 'sudoku-6' },
  queens: { total: 18, unit: 'puzzles', uniqueLocal: 1, sharedPoolKey: 'queens-6' },
  cryptogram: { total: 47, unit: 'puzzles', uniqueLocal: 1, sharedPoolKey: 'cryptogram' },
  codeword: { total: 47, unit: 'puzzles', uniqueLocal: 1, sharedPoolKey: 'codeword' },
  'word-ladder': { total: 47, unit: 'puzzles', uniqueLocal: 1, sharedPoolKey: 'word-ladder' },
  'letter-wheel': { total: 47, unit: 'puzzles', uniqueLocal: 1, sharedPoolKey: 'letter-wheel' },
  'maze-zip': { total: 39, unit: 'puzzles', uniqueLocal: 1, sharedPoolKey: 'maze' },
  'clockwork-bridges': { total: 76, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'clockwork-bridges' },
  'gilded-calcudoku': { total: 64, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'gilded-calcudoku' },
  'lantern-gallery': { total: 64, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'lantern-gallery' },
  'cross-wordle': { total: 88, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'cross-wordle' },
  'clockwork-jumble': { total: 88, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'clockwork-jumble' },
  'brass-filigree': { total: 44, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'brass-filigree' },
  'golden-thread': { total: 68, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'golden-thread' },
  'brass-kakuro': { total: 44, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'brass-kakuro' },
  'lantern-tents': { total: 44, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'lantern-tents' },
  'clockwork-skyscrapers': { total: 44, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'clockwork-skyscrapers' },
  'starlight-battle': { total: 44, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'starlight-battle' },
  'clockwork-tectonic': { total: 44, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'clockwork-tectonic' },
  'brass-hitori': { total: 44, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'brass-hitori' },
  'brass-nurikabe': { total: 44, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'brass-nurikabe' },
  'leap-spell': { total: 64, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'leap-spell' },
  'ortho-twins': { total: 64, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'ortho-twins' },
  'bit-cascade': { total: 64, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'bit-cascade' },
  'brass-tension': { total: 64, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'brass-tension' },
  'stride-sort': { total: 64, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'stride-sort' },
  'self-count': { total: 64, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'self-count' },
  'twin-press': { total: 64, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'twin-press' },
  'sum-twin': { total: 64, unit: 'puzzles', uniqueLocal: 0, sharedPoolKey: 'sum-twin' },
};

function resolveMeta(page: { puzzleId: string; kind: PuzzleKind }): CatalogPageMeta {
  return PAGE_COUNT_CATALOG[page.puzzleId] ?? KIND_FALLBACK_META[page.kind] ?? ART_PLATE_META;
}

/**
 * Returns the exact playable count and semantic unit for an individual Gallery card.
 */
export function getPlayableBoardCountForPage(
  page: { puzzleId: string; kind: PuzzleKind },
  _volumeId?: string,
): PlayableBoardCount {
  const meta = resolveMeta(page);
  return { total: meta.total, unit: meta.unit };
}

/**
 * Formats a concise, human-friendly Gallery pill label (e.g., `74 puzzles`, `46 cases`, `1 art plate`).
 */
export function formatPlayableBoardCountLabel(count: PlayableBoardCount): string {
  if (count.unit === 'plate' || count.total === 1) {
    return count.unit === 'plate' ? '1 art plate' : `1 ${count.unit.replace(/s$/, '')}`;
  }
  return `${count.total} ${count.unit}`;
}

/**
 * Computes the EXACT unique playable board total across any list of Anthology pages
 * without double-counting shared lazy replay pools across volumes!
 */
export function getAnthologyTotalPlayableBoards(
  pages: ReadonlyArray<{ puzzleId: string; kind: PuzzleKind; volumeId?: string }>,
): number {
  let total = 0;
  const seenSharedPools = new Set<SharedPoolKey>();

  for (const page of pages) {
    const meta = resolveMeta(page);
    total += meta.uniqueLocal;
    if (meta.sharedPoolKey && !seenSharedPools.has(meta.sharedPoolKey)) {
      seenSharedPools.add(meta.sharedPoolKey);
      total += SHARED_POOL_SIZES[meta.sharedPoolKey];
    }
  }

  return total;
}
