import { describe, expect, it } from 'vitest';
import type { PuzzleKind } from '../../src/contracts';
import catalogSourceRaw from '../../src/puzzles/content/boardCountCatalog.ts?raw';
import {
  formatPlayableBoardCountLabel,
  getAnthologyTotalPlayableBoards,
  getPlayableBoardCountForPage,
} from '../../src/puzzles/content/boardCountCatalog';
import {
  formatNextSmoothBoardCta,
  pickNextSmoothBoardIndex,
} from '../../src/puzzles/shared/saveHygiene';
import {
  getConnectionsReplayPool,
  getHangmanReplayData,
  getMiniCrosswordReplayPool,
  getMurdleReplayPool,
  getNonogramReplayPool,
  getRebusReplayPool,
  getWordleReplayData,
  getWordSearchReplayPool,
} from '../../src/puzzles/shared/vol1ReplayBank';
import {
  getVol2CodewordReplayPool,
  getVol2CryptogramData,
  getVol2MazeZipReplayPool,
  getVol2QueensReplayPool,
  getVol2SudokuReplayPool,
  getVol2WordLadderReplayPool,
} from '../../src/puzzles/shared/vol2ReplayBank';
import { getLetterWheelSeedData } from '../../src/puzzles/letter-wheel/engine';
import { getClockworkBridgesSeedPool } from '../../src/puzzles/clockwork-bridges/engine';
import { getGildedCalcudokuSeedPool } from '../../src/puzzles/gilded-calcudoku/engine';
import { getLanternGallerySeedPool } from '../../src/puzzles/lantern-gallery/engine';
import { getCrossWordleSeedPool } from '../../src/puzzles/cross-wordle/engine';
import { getClockworkJumbleSeedPool } from '../../src/puzzles/clockwork-jumble/engine';
import { getBrassFiligreeSeedPool } from '../../src/puzzles/brass-filigree/engine';
import { getGoldenThreadSeedPool } from '../../src/puzzles/golden-thread/engine';
import { getBrassKakuroSeedPool } from '../../src/puzzles/brass-kakuro/engine';
import { getLanternTentsSeedPool } from '../../src/puzzles/lantern-tents/engine';
import { getClockworkSkyscrapersSeedPool } from '../../src/puzzles/clockwork-skyscrapers/engine';
import { getStarlightBattleSeedPool } from '../../src/puzzles/starlight-battle/engine';
import { getClockworkTectonicSeedPool } from '../../src/puzzles/clockwork-tectonic/engine';
import { getBrassHitoriSeedPool } from '../../src/puzzles/brass-hitori/engine';
import { getBrassNurikabeSeedPool } from '../../src/puzzles/brass-nurikabe/engine';
import {
  loadLazyBrassFiligree,
  loadLazyBrassHitori,
  loadLazyBrassKakuro,
  loadLazyBrassNurikabe,
  loadLazyClockworkBridges,
  loadLazyClockworkJumbles,
  loadLazyClockworkSkyscrapers,
  loadLazyClockworkTectonic,
  loadLazyCodewords,
  loadLazyConnections,
  loadLazyCrosswords,
  loadLazyCrossWordles,
  loadLazyCryptograms,
  loadLazyGildedCalcudoku,
  loadLazyGoldenThread,
  loadLazyHangmanEntries,
  loadLazyLanternGallery,
  loadLazyLanternTents,
  loadLazyLetterWheelHives,
  loadLazyMazeZip,
  loadLazyMurdles,
  loadLazyNonograms,
  loadLazyQueensBoards,
  loadLazyRebusGalleries,
  loadLazyStarlightBattle,
  loadLazySudokuBoards,
  loadLazyWordLadders,
  loadLazyWordleEntries,
  loadLazyWordSearches,
} from '../../src/puzzles/content/lazyReplayLoader';

const ALL_PUBLIC_PUZZLE_JSONS = import.meta.glob<{ default: unknown }>(
  '../../public/puzzles/**/*.json',
  { eager: true },
);

const ALL_ORIGINAL_64PACKS = import.meta.glob<{
  default: { boards: Array<{ id: string }> };
}>('../../content/shared/originals/*-64pack.json', { eager: true });

function readOriginal64Pack(slug: string): Array<{ id: string }> {
  const key = `../../content/shared/originals/${slug}-64pack.json`;
  const mod = ALL_ORIGINAL_64PACKS[key];
  if (!mod) throw new Error(`Missing Flagship Original 64-board pack: ${key}`);
  const parsed = (mod.default ?? mod) as { boards: Array<{ id: string }> };
  return parsed.boards;
}

function readJson(rel: string): Record<string, unknown> {
  const norm = rel.replace(/\\/g, '/').replace(/^public\//, '');
  const key = `../../public/${norm}`;
  const mod = ALL_PUBLIC_PUZZLE_JSONS[key];
  if (!mod) throw new Error(`Missing public puzzle fixture: ${key}`);
  return (mod.default ?? mod) as Record<string, unknown>;
}

function mergeById<T extends { id: string }>(base: readonly T[], extras: readonly T[]): T[] {
  const seen = new Set(base.map((b) => b.id));
  return [...base, ...extras.filter((b) => !seen.has(b.id))];
}

describe('Puzzle Gallery Board Count Catalog (Zero-Boot-Bloat Accuracy Guard)', () => {
  it('contains ZERO JSON imports so initial boot pays +0 kB', () => {
    expect(catalogSourceRaw).not.toMatch(/\.json['"]/);
    expect(catalogSourceRaw).not.toMatch(/from\s+['"]\.\.\/\.\.\/\.\.\/content/);
  });

  it('matches EVERY SINGLE published + Vol. 5 + Vol. 6 page runtime pool length with ZERO drift and exact deduped anthology total', async () => {
    const [
      lazyMini,
      lazyClassic,
      lazyWs,
      lazyNono,
      lazyMaze,
      lazyZip,
      lazyCodeword,
      lazyWheel,
      lazyLadder,
      lazyCrypto,
      lazyCrossWordle,
      lazyJumble,
      lazyConn,
      lazyMurdle,
      lazyRebus,
      lazyHangman,
      lazyWordle,
      lazyBridges,
      lazyCalc,
      lazyLantern,
      lazySud6,
      lazySud9,
      lazyQ6,
      lazyQ7,
      lazyBf,
      lazyGt,
      lazyBk,
      lazyLt,
      lazyCs,
      lazySb,
      lazyCt,
      lazyBh,
      lazyBn,
    ] = await Promise.all([
      loadLazyCrosswords('mini-crossword'),
      loadLazyCrosswords('classic-crossword'),
      loadLazyWordSearches(),
      loadLazyNonograms(),
      loadLazyMazeZip('maze'),
      loadLazyMazeZip('zip'),
      loadLazyCodewords(),
      loadLazyLetterWheelHives(),
      loadLazyWordLadders([]),
      loadLazyCryptograms(),
      loadLazyCrossWordles(),
      loadLazyClockworkJumbles(),
      loadLazyConnections(),
      loadLazyMurdles(),
      loadLazyRebusGalleries(),
      loadLazyHangmanEntries(),
      loadLazyWordleEntries(),
      loadLazyClockworkBridges(),
      loadLazyGildedCalcudoku(),
      loadLazyLanternGallery(),
      loadLazySudokuBoards(6),
      loadLazySudokuBoards(9),
      loadLazyQueensBoards(6),
      loadLazyQueensBoards(7),
      loadLazyBrassFiligree(),
      loadLazyGoldenThread(),
      loadLazyBrassKakuro(),
      loadLazyLanternTents(),
      loadLazyClockworkSkyscrapers(),
      loadLazyStarlightBattle(),
      loadLazyClockworkTectonic(),
      loadLazyBrassHitori(),
      loadLazyBrassNurikabe(),
    ]);

    const lib = readJson('public/puzzles/library.json') as {
      volumes: Array<{ volumeId: string; manifestUrl: string }>;
    };
    const vols: Array<{ id: string; pages: Array<{ puzzleId: string; kind: PuzzleKind; dataUrl: string }> }> = [];
    for (const v of lib.volumes) {
      const m = readJson('public/' + v.manifestUrl.replace(/^\.\//, '')) as {
        pages: Array<{ puzzleId: string; kind: PuzzleKind; dataUrl: string }>;
      };
      vols.push({ id: v.volumeId, pages: m.pages });
    }
    if (!vols.some((v) => v.id === 'vol5')) {
      const v5Keys = Object.keys(ALL_PUBLIC_PUZZLE_JSONS)
        .filter((k) => k.startsWith('../../public/puzzles/vol5/') && !k.endsWith('/manifest.json'))
        .sort();
      const v5Pages = v5Keys.map((k) => {
        const file = k.slice('../../public/puzzles/vol5/'.length);
        const d = readJson('public/puzzles/vol5/' + file);
        return { puzzleId: d.id as string, kind: d.kind as PuzzleKind, dataUrl: './puzzles/vol5/' + file };
      });
      vols.push({ id: 'vol5', pages: v5Pages });
    }

    if (!vols.some((v) => v.id === 'vol6')) {
      const m6 = readJson('public/puzzles/vol6/manifest.json') as {
        pages: Array<{ puzzleId: string; kind: PuzzleKind; dataUrl: string }>;
      };
      vols.push({ id: 'vol6', pages: m6.pages });
    }

    const allPagesForTotal: Array<{ puzzleId: string; kind: PuzzleKind; volumeId: string }> = [];
    const globalUniqueIds = new Set<string>();

    for (const vol of vols) {
      for (const p of vol.pages) {
        allPagesForTotal.push({ puzzleId: p.puzzleId, kind: p.kind, volumeId: vol.id });
        const raw = readJson('public/' + p.dataUrl.replace(/^\.\//, '')) as any;
        let expectedTotal = 1;
        let ids: string[] = [raw.id];

        switch (p.kind) {
          case 'mini-crossword': {
            const all = mergeById(getMiniCrosswordReplayPool(raw), lazyMini);
            expectedTotal = all.length;
            ids = all.map((x) => `mini:${x.id}`);
            break;
          }
          case 'classic-crossword': {
            const all = mergeById(getMiniCrosswordReplayPool(raw), lazyClassic);
            expectedTotal = all.length;
            ids = all.map((x) => `classic:${x.id}`);
            break;
          }
          case 'nonogram': {
            const all = mergeById(getNonogramReplayPool(raw), lazyNono);
            expectedTotal = all.length;
            ids = all.map((x) => `nono:${x.id}`);
            break;
          }
          case 'word-search': {
            const all = mergeById(getWordSearchReplayPool(raw), lazyWs);
            expectedTotal = all.length;
            ids = all.map((x) => `ws:${x.id}`);
            break;
          }
          case 'connections': {
            const all = mergeById(getConnectionsReplayPool(raw), lazyConn);
            expectedTotal = all.length;
            ids = all.map((x) => `conn:${x.id}`);
            break;
          }
          case 'murdle': {
            const all = mergeById(getMurdleReplayPool(raw), lazyMurdle);
            expectedTotal = all.length;
            ids = all.map((x) => `murdle:${x.id}`);
            break;
          }
          case 'rebus': {
            const base = getRebusReplayPool(raw);
            const normAns = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
            const seenG = new Set(base.map((g) => g.id));
            const seenI = new Set<string>();
            const seenA = new Set<string>();
            for (const g of base) {
              for (const it of g.items) {
                seenI.add(it.id);
                for (const a of it.acceptedAnswers) {
                  const k = normAns(a);
                  if (k) seenA.add(k);
                }
              }
            }
            const fresh: unknown[] = [];
            for (const g of lazyRebus) {
              if (seenG.has(g.id)) continue;
              for (const it of g.items) {
                if (seenI.has(it.id)) continue;
                const ks = it.acceptedAnswers.map(normAns).filter(Boolean);
                if (ks.some((k) => seenA.has(k))) continue;
                seenI.add(it.id);
                for (const k of ks) seenA.add(k);
                fresh.push(it);
              }
            }
            let leftover = fresh.length;
            for (const g of base) {
              if (g.id === 'v4-rebus-midnight-express-encore' && g.items.length < 5) {
                leftover = Math.max(0, leftover - (5 - g.items.length));
              }
            }
            expectedTotal = base.length + Math.ceil(leftover / 5);
            ids = [...base.map((g) => `rebus:${g.id}`), ...lazyRebus.map((g) => `rebus:${g.id}`)];
            break;
          }
          case 'wordle': {
            const base = getWordleReplayData(raw);
            const seen = new Set(base.entries.map((e) => e.word.toUpperCase()));
            const extras = lazyWordle.filter((e) => {
              const up = e.word.toUpperCase();
              if (up.length !== base.wordLength || seen.has(up)) return false;
              seen.add(up);
              return true;
            });
            expectedTotal = base.entries.length + extras.length;
            ids = [...base.entries, ...extras].map((e) => `wordle:${e.word.toUpperCase()}`);
            break;
          }
          case 'hangman': {
            const base = getHangmanReplayData(raw);
            const seen = new Set(base.entries.map((e) => e.phrase.trim().toUpperCase()));
            const extras = lazyHangman.filter((e) => {
              const k = e.phrase.trim().toUpperCase();
              if (seen.has(k)) return false;
              seen.add(k);
              return true;
            });
            expectedTotal = base.entries.length + extras.length;
            ids = [...base.entries, ...extras].map((e) => `hm:${e.phrase.trim().toUpperCase()}`);
            break;
          }
          case 'sudoku': {
            const all = mergeById(getVol2SudokuReplayPool(raw), raw.size === 6 ? lazySud6 : lazySud9);
            expectedTotal = all.length;
            ids = all.map((x) => `sud:${x.id}`);
            break;
          }
          case 'queens': {
            const all = mergeById(getVol2QueensReplayPool(raw), raw.size === 6 ? lazyQ6 : lazyQ7);
            expectedTotal = all.length;
            ids = all.map((x) => `q:${x.id}`);
            break;
          }
          case 'cryptogram': {
            const base = getVol2CryptogramData(raw);
            const seen = new Set(base.entries.map((e) => e.id));
            const extras = lazyCrypto.filter((e) => !seen.has(e.id));
            expectedTotal = base.entries.length + extras.length;
            ids = [...base.entries, ...extras].map((e) => `cry:${e.id}`);
            break;
          }
          case 'codeword': {
            const all = mergeById(getVol2CodewordReplayPool(raw), lazyCodeword);
            expectedTotal = all.length;
            ids = all.map((x) => `cw:${x.id}`);
            break;
          }
          case 'word-ladder': {
            const all = mergeById(getVol2WordLadderReplayPool(raw), lazyLadder);
            expectedTotal = all.length;
            ids = all.map((x) => `wl:${x.id}`);
            break;
          }
          case 'letter-wheel': {
            const all = mergeById(getLetterWheelSeedData(raw).hives, lazyWheel);
            expectedTotal = all.length;
            ids = all.map((x) => `lw:${x.id}`);
            break;
          }
          case 'maze-zip': {
            const all = mergeById(getVol2MazeZipReplayPool(raw), raw.mode === 'zip' ? lazyZip : lazyMaze);
            expectedTotal = all.length;
            ids = all.map((x) => `mz:${x.id}`);
            break;
          }
          case 'clockwork-bridges': {
            const all = mergeById(getClockworkBridgesSeedPool(raw), lazyBridges);
            expectedTotal = all.length;
            ids = all.map((x) => `cb:${x.id}`);
            break;
          }
          case 'gilded-calcudoku': {
            const all = mergeById(getGildedCalcudokuSeedPool(raw), lazyCalc);
            expectedTotal = all.length;
            ids = all.map((x) => `gc:${x.id}`);
            break;
          }
          case 'lantern-gallery': {
            const all = mergeById(getLanternGallerySeedPool(raw), lazyLantern);
            expectedTotal = all.length;
            ids = all.map((x) => `lg:${x.id}`);
            break;
          }
          case 'cross-wordle': {
            const all = mergeById(getCrossWordleSeedPool(raw), lazyCrossWordle);
            expectedTotal = all.length;
            ids = all.map((x) => `xw:${x.id}`);
            break;
          }
          case 'clockwork-jumble': {
            const all = mergeById(getClockworkJumbleSeedPool(raw), lazyJumble);
            expectedTotal = all.length;
            ids = all.map((x) => `cj:${x.id}`);
            break;
          }
          case 'brass-filigree': {
            const all = mergeById(getBrassFiligreeSeedPool(raw), lazyBf);
            expectedTotal = all.length;
            ids = all.map((x) => `bf:${x.id}`);
            break;
          }
          case 'golden-thread': {
            const all = mergeById(getGoldenThreadSeedPool(raw), lazyGt);
            expectedTotal = all.length;
            ids = all.map((x) => `gt:${x.id}`);
            break;
          }
          case 'brass-kakuro': {
            const all = mergeById(getBrassKakuroSeedPool(raw), lazyBk);
            expectedTotal = all.length;
            ids = all.map((x) => `bk:${x.id}`);
            break;
          }
          case 'lantern-tents': {
            const all = mergeById(getLanternTentsSeedPool(raw), lazyLt);
            expectedTotal = all.length;
            ids = all.map((x) => `lt:${x.id}`);
            break;
          }
          case 'clockwork-skyscrapers': {
            const all = mergeById(getClockworkSkyscrapersSeedPool(raw), lazyCs);
            expectedTotal = all.length;
            ids = all.map((x) => `cs:${x.id}`);
            break;
          }
          case 'starlight-battle': {
            const all = mergeById(getStarlightBattleSeedPool(raw), lazySb);
            expectedTotal = all.length;
            ids = all.map((x) => `sb:${x.id}`);
            break;
          }
          case 'clockwork-tectonic': {
            const all = mergeById(getClockworkTectonicSeedPool(raw), lazyCt);
            expectedTotal = all.length;
            ids = all.map((x) => `ct:${x.id}`);
            break;
          }
          case 'brass-hitori': {
            const all = mergeById(getBrassHitoriSeedPool(raw), lazyBh);
            expectedTotal = all.length;
            ids = all.map((x) => `bh:${x.id}`);
            break;
          }
          case 'brass-nurikabe': {
            const all = mergeById(getBrassNurikabeSeedPool(raw), lazyBn);
            expectedTotal = all.length;
            ids = all.map((x) => `bn:${x.id}`);
            break;
          }
          case 'leap-spell':
          case 'ortho-twins':
          case 'bit-cascade':
          case 'brass-tension':
          case 'stride-sort':
          case 'self-count':
          case 'twin-press':
          case 'sum-twin': {
            const boards = readOriginal64Pack(p.kind);
            expectedTotal = boards.length;
            ids = boards.map((b) => `orig:${p.kind}:${b.id}`);
            break;
          }
          default:
            break;
        }

        const catalogResult = getPlayableBoardCountForPage({ puzzleId: p.puzzleId, kind: p.kind }, vol.id);
        expect(catalogResult.total, `${vol.id}/${p.puzzleId}`).toBe(expectedTotal);
        for (const id of ids) globalUniqueIds.add(id);
      }
    }

    // Spot-check formatted labels for UI Director (Sprint 7.3 Flagship Originals + Wave 10 + Vol. 06)
    expect(formatPlayableBoardCountLabel(getPlayableBoardCountForPage({ puzzleId: 'o01-leap-spell', kind: 'leap-spell' }))).toBe('64 puzzles');
    expect(formatPlayableBoardCountLabel(getPlayableBoardCountForPage({ puzzleId: 'o02-ortho-twins', kind: 'ortho-twins' }))).toBe('64 puzzles');
    expect(formatPlayableBoardCountLabel(getPlayableBoardCountForPage({ puzzleId: 'o08-sum-twin', kind: 'sum-twin' }))).toBe('64 puzzles');
    expect(formatPlayableBoardCountLabel(getPlayableBoardCountForPage({ puzzleId: 'a04-cross-wordle', kind: 'cross-wordle' }))).toBe('88 puzzles');
    expect(formatPlayableBoardCountLabel(getPlayableBoardCountForPage({ puzzleId: 'a07-golden-thread', kind: 'golden-thread' }))).toBe('68 puzzles');
    expect(formatPlayableBoardCountLabel(getPlayableBoardCountForPage({ puzzleId: 'a01-clockwork-bridges', kind: 'clockwork-bridges' }))).toBe('76 puzzles');
    expect(formatPlayableBoardCountLabel(getPlayableBoardCountForPage({ puzzleId: 'p02-whats-wrong', kind: 'whats-wrong' }))).toBe('1 art plate');
    expect(formatPlayableBoardCountLabel(getPlayableBoardCountForPage({ puzzleId: 'p10-murdle', kind: 'murdle' }))).toBe('56 cases');
    expect(formatPlayableBoardCountLabel(getPlayableBoardCountForPage({ puzzleId: 'v6-p02b-hidden-pictures', kind: 'hidden-pictures' }))).toBe('1 art plate');
    expect(formatPlayableBoardCountLabel(getPlayableBoardCountForPage({ puzzleId: 'v6-p03-coloring-nautilus-sextant', kind: 'coloring' }))).toBe('1 art plate');

    // Exact deduped Anthology total (no shared-pool double counting!) — Sprint 7.3 = 2,596 unique puzzles!
    const catalogTotal = getAnthologyTotalPlayableBoards(allPagesForTotal);
    expect(catalogTotal).toBe(globalUniqueIds.size);
    expect(catalogTotal).toBe(2596);
  });

  it('[Round 46 UX + P2-LOGIC-A1-P05-NEXT-INDEX] pickNextSmoothBoardIndex advances #3/88 -> #4/88 on a05 Jumble and clarifies wrapped warm-up jumps', async () => {
    // 1. Solving #3/5 (easy) when #2 (easy) & #4 (easy) are unsolved advances forward to #4 (index 3), NOT backward to #2!
    const sameTierPool = [
      { id: 'b1', difficulty: 'easy' },
      { id: 'b2', difficulty: 'easy' },
      { id: 'b3', difficulty: 'easy' },
      { id: 'b4', difficulty: 'easy' },
      { id: 'b5', difficulty: 'medium' },
    ];
    const nextAfter3 = pickNextSmoothBoardIndex(sameTierPool, 2, ['b3']);
    expect(nextAfter3).toBe(3);
    expect(formatNextSmoothBoardCta(sameTierPool, 2, nextAfter3, 1, false)).toBe('Next Board (4/5) →');

    // 2. [P2-LOGIC-A1-P05-NEXT-INDEX] Exact live a05-clockwork-jumble scenario (88 boards w/ Wave 10A Pack #26):
    // Solving #3/88 (cj-03-take-five, sharp) advances intuitively forward to #4/88 (cj-04-high-note, spicy),
    // wrapping back to unsolved warm-up #1/88 (Next Breezy (#1/88) →) ONLY when #4 is already solved!
    const a05Raw = readJson('public/puzzles/arcade/a05-clockwork-jumble.json') as {
      boards: Array<{ id: string; difficulty?: string }>;
    };
    const lazyJumbles = await loadLazyClockworkJumbles();
    const seenJ = new Set(a05Raw.boards.map((b) => b.id));
    const fullJumblePool = [...a05Raw.boards, ...lazyJumbles.filter((b) => !seenJ.has(b.id))];
    expect(fullJumblePool).toHaveLength(88);

    const nextAfter3Jumble = pickNextSmoothBoardIndex(fullJumblePool, 2, [fullJumblePool[2].id]);
    expect(nextAfter3Jumble).toBe(3);
    expect(fullJumblePool[nextAfter3Jumble].id).toBe('cj-04-high-note');
    expect(formatNextSmoothBoardCta(fullJumblePool, 2, nextAfter3Jumble, 1, false)).toBe(
      'Next Board (4/88) →',
    );

    // When #4 is already solved, wraps cleanly to unsolved breezy #1 with explicit tier label!
    const wrappedToWarmup = pickNextSmoothBoardIndex(fullJumblePool, 2, [
      fullJumblePool[2].id,
      fullJumblePool[3].id,
    ]);
    expect(wrappedToWarmup).toBe(0);
    expect(formatNextSmoothBoardCta(fullJumblePool, 2, wrappedToWarmup, 2, false)).toBe(
      'Next Breezy (#1/88) →',
    );

    // 3. Board #0 first-solve preserves 'Next Board (2/N) →' for first-time players
    expect(formatNextSmoothBoardCta(fullJumblePool, 0, 1, 1, false)).toBe('Next Board (2/88) →');
  });
});
