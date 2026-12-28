import { beforeEach, describe, expect, it } from 'vitest';
import type { PuzzleKind } from '../../src/contracts';
import trophyEngineSourceRaw from '../../src/puzzles/shared/trophyEngine.ts?raw';
import {
  markBoardIdSolved,
  resetBoardSessionBridgeForTests,
} from '../../src/puzzles/shared/boardSessionBridge';
import {
  ALL_44_TROPHY_DISCIPLINES,
  ILLUSTRATED_ART_KINDS,
  ORIGINAL_8_TROPHY_DISCIPLINES,
  buildInitialRetroactiveMeta,
  diffUnlockedTrophies,
  evaluateTrophyCabinet,
  getHighestTrophyTierForKind,
  mergeAcknowledgedTrophyIds,
  recordSolveForTrophyLedger,
  resolveTrophyDisciplineForPage,
  type TrophyDisciplineKey,
  type TrophyEvaluationInput,
  type TrophyPageDescriptor,
  type TrophyPageSaveLike,
  type TrophyVolumeProgressInput,
} from '../../src/puzzles/shared/trophyEngine';
import {
  TROPHY_CABINET_CATALOG,
  formatUnlockedTrophyToast,
  hydrateGenreTrophyPlaques,
  hydrateOverallMilestonePlaques,
} from '../../src/puzzles/shared/trophyCatalogAdapter';
import { ANTHOLOGY_VAULT_CODES } from '../../src/puzzles/shared/vaultWordGuard';

const ALL_MANIFESTS = import.meta.glob<{ default: { volumeId: string; pages: Array<{ puzzleId: string; kind: PuzzleKind; difficulty?: string }> } }>(
  '../../public/puzzles/*/manifest.json',
  { eager: true },
);

function loadPublishedManifestVolumes(): Array<{
  volumeId: string;
  pages: TrophyPageDescriptor[];
}> {
  const out: Array<{ volumeId: string; pages: TrophyPageDescriptor[] }> = [];
  for (const [k, mod] of Object.entries(ALL_MANIFESTS).sort(([a], [b]) => a.localeCompare(b))) {
    const m = mod.default ?? (mod as unknown as { volumeId?: string; pages: Array<{ puzzleId: string; kind: PuzzleKind; difficulty?: string }> });
    const volId = m.volumeId ?? k.split('/').slice(-2, -1)[0];
    out.push({
      volumeId: volId,
      pages: m.pages.map((p) => ({
        volumeId: volId,
        puzzleId: p.puzzleId,
        kind: p.kind,
        difficulty: p.difficulty,
      })),
    });
  }
  return out;
}

describe('Sprint 7 Collector Trophy Cabinet Engine (`trophyEngine.ts` + `trophyCatalogAdapter.ts`)', () => {
  beforeEach(() => {
    resetBoardSessionBridgeForTests();
  });

  it('1. guarantees ZERO JSON imports and ZERO localStorage access inside trophyEngine.ts (+0 kB boot)', () => {
    const codeOnly = trophyEngineSourceRaw.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
    expect(codeOnly).not.toMatch(/\.json['"]/);
    expect(codeOnly).not.toMatch(/from\s+['"]\.\.\/\.\.\/\.\.\/content/);
    expect(codeOnly).not.toMatch(/\blocalStorage\b/);
    expect(codeOnly).not.toMatch(/from\s+['"]\.\.\/\.\.\/shell/);
  });

  it('2. proves 100% 1-to-1 catalog bijection (5 overall + 44 disciplines incl. split maze/zip & 8 Flagship Originals = 147 unique tier IDs), zero Vault words, zero OS emojis', () => {
    const emptySnap = evaluateTrophyCabinet({ volumes: [] });
    expect(emptySnap.counts.total).toBe(147);
    expect(emptySnap.counts.earned).toBe(0);

    // 5 overall milestones match 1-to-1
    const overallPlaques = hydrateOverallMilestonePlaques(emptySnap);
    expect(overallPlaques).toHaveLength(5);
    const catalogIds = new Set<string>();
    const engineIds = new Set<string>();

    for (const ms of TROPHY_CABINET_CATALOG.overallMilestones) {
      const ev = emptySnap.overall[ms.id];
      expect(ev).toBeDefined();
      for (const t of ['bronze', 'silver', 'gold'] as const) {
        expect(ev[t].tierId).toBe(ms.tiers[t].id);
        expect(ev[t].progressTarget).toBe(ms.tiers[t].threshold);
        catalogIds.add(ms.tiers[t].id);
        engineIds.add(ev[t].tierId);
      }
    }

    // All 44 Trophy disciplines (34 classics + standalone `maze` & `zip` + 8 Flagship Originals) match 1-to-1!
    const genrePlaques = hydrateGenreTrophyPlaques(emptySnap);
    expect(genrePlaques).toHaveLength(44);
    expect(ORIGINAL_8_TROPHY_DISCIPLINES).toHaveLength(8);
    expect(Object.keys(TROPHY_CABINET_CATALOG.genreTrophies).sort()).toEqual(
      [...ALL_44_TROPHY_DISCIPLINES].sort(),
    );
    for (const kind of ALL_44_TROPHY_DISCIPLINES) {
      const cat = TROPHY_CABINET_CATALOG.genreTrophies[kind];
      const ev = emptySnap.genres[kind];
      expect(ev.isIllustratedArtGenre).toBe(cat.isIllustratedArtGenre);
      expect(ILLUSTRATED_ART_KINDS.has(kind)).toBe(cat.isIllustratedArtGenre);
      for (const t of ['bronze', 'silver', 'gold'] as const) {
        expect(ev[t].tierId).toBe(cat[t].id);
        catalogIds.add(cat[t].id);
        engineIds.add(ev[t].tierId);
      }
    }

    expect(catalogIds.size).toBe(147);
    expect(engineIds).toEqual(catalogIds);

    // Zero Anthology Vault code leaks & zero OS emojis across all catalog copy
    const serialized = JSON.stringify(TROPHY_CABINET_CATALOG);
    for (const code of ANTHOLOGY_VAULT_CODES) {
      expect(new RegExp(`\\b${code}\\b`, 'i').test(serialized)).toBe(false);
    }
    for (const ch of serialized) {
      const cp = ch.codePointAt(0) ?? 0;
      expect(cp >= 0x1f300 && cp <= 0x1faff).toBe(false);
    }
  });

  it('3. delivers 100% retroactive Bronze/Silver/Gold credit for a returning 101/101 (9 live volumes incl. Originals) player with ZERO boot toast spam', () => {
    const publishedVols = loadPublishedManifestVolumes();
    expect(publishedVols).toHaveLength(9);
    const totalPages = publishedVols.reduce((acc, v) => acc + v.pages.length, 0);
    expect(totalPages).toBe(101); // Vol 1 (13) + Vol 2 (13) + Vol 3 (12) + Vol 4 (16) + Vol 5 (12) + Vol 6 (13) + Arcade I (5) + Arcade II (9) + Originals (8)

    // Build realistic pre-Sprint-7 BookSaveState (ZERO solvedDifficultyTally fields!)
    const volumes: TrophyVolumeProgressInput[] = publishedVols.map((v) => {
      const puzzles: Record<string, TrophyPageSaveLike<unknown>> = {};
      for (const page of v.pages) {
        const isArcadeBridges = page.puzzleId === 'a01-clockwork-bridges';
        puzzles[page.puzzleId] = {
          puzzleId: page.puzzleId,
          kind: page.kind,
          solved: true,
          everSolved: true,
          hintsUsed: 0,
          progressPercent: 100,
          // Arcade I already persisted solvedBoardIds in Sprint 6A!
          data: isArcadeBridges
            ? { solvedBoardIds: ['cb-01-escapement', 'cb-02-pendulum', 'cb-04-tourbillon'] }
            : {},
        };
      }
      return {
        volumeId: v.volumeId,
        vaultCracked: ['vol1', 'vol2', 'vol3', 'vol4'].includes(v.volumeId),
        pages: v.pages,
        puzzles,
      };
    });

    const snap = evaluateTrophyCabinet({ volumes });
    expect(snap.stats.totalSolvedPuzzles).toBe(103); // 101 pages + 2 extra Arcade I boards
    expect(snap.stats.distinctGenresSolved).toBe(44);
    expect(snap.stats.backCoverVaultsUnsealed).toBe(4);
    expect(snap.stats.illustratedArtPlatesCompleted).toBe(20);

    // Overall milestones light up immediately on Day 1!
    expect(snap.overall['total-puzzles-solved'].highestTier).toBe('silver'); // 103 >= 60
    expect(snap.overall['genre-variety-explorer'].highestTier).toBe('gold'); // 44/44!
    expect(snap.overall['atelier-art-patron'].highestTier).toBe('gold'); // 13 >= 12!
    expect(snap.overall['vault-archivist'].highestTier).toBe('silver'); // 4 >= 3 (5th vault arrives in Vol 5!)

    // Retroactive Arcade I `solvedBoardIds` (4 boards total incl. 2 spicy -> Silver II, NOT premature Gold!)
    expect(getHighestTrophyTierForKind('clockwork-bridges', snap)).toBe('silver');

    // Pristine single-plate `hidden-pictures` (1/1 published, 0 hints) and 2/2 `coloring` earn GOLD (zero deadlock!)
    expect(getHighestTrophyTierForKind('hidden-pictures', snap)).toBe('gold');
    expect(getHighestTrophyTierForKind('coloring', snap)).toBe('gold');

    // Anti-spam returning-player baseline sync: zero boot toasts!
    const meta = buildInitialRetroactiveMeta(snap, '2026-12-28T13:40:00Z');
    expect(meta.acknowledgedTrophyIds.length).toBe(snap.counts.earned);
    const acknowledged = new Set(meta.acknowledgedTrophyIds);
    const bootToasts = diffUnlockedTrophies(
      evaluateTrophyCabinet({ volumes: [] }),
      snap,
      acknowledged,
    );
    expect(bootToasts).toHaveLength(0);
  });

  it('4. proves ALL 147/147 medallions are legitimately reachable across the 44 disciplines and 5 overall milestones', () => {
    const publishedVols = loadPublishedManifestVolumes();
    // Simulate a grandmaster player who cleared all 5+ vaults, 5+ easy, 15+ medium, 15+ hard, 150+ boards, and mastered all 44 disciplines
    const volumes: TrophyVolumeProgressInput[] = publishedVols.map((v) => {
      const puzzles: Record<string, TrophyPageSaveLike<unknown>> = {};
      for (const page of v.pages) {
        const isArt = ILLUSTRATED_ART_KINDS.has(page.kind);
        puzzles[page.puzzleId] = {
          puzzleId: page.puzzleId,
          kind: page.kind,
          solved: true,
          everSolved: true,
          hintsUsed: 0,
          progressPercent: 100,
          everPristineSolved: true,
          ...(isArt
            ? {}
            : {
                everSolvedBoardIds: Array.from({ length: 8 }, (_, i) => `${page.puzzleId}-b${i + 1}`),
                solvedDifficultyTally: { easy: 3, medium: 3, hard: 2 },
              }),
        };
      }
      return {
        volumeId: v.volumeId,
        vaultCracked: true,
        pages: v.pages,
        puzzles,
      };
    });

    const grandmasterSnap = evaluateTrophyCabinet({ volumes });
    expect(grandmasterSnap.counts.earned).toBe(147);
    expect(grandmasterSnap.counts.bronzeEarned).toBe(49);
    expect(grandmasterSnap.counts.silverEarned).toBe(49);
    expect(grandmasterSnap.counts.goldEarned).toBe(49);
    for (const kind of ALL_44_TROPHY_DISCIPLINES) {
      expect(getHighestTrophyTierForKind(kind, grandmasterSnap)).toBe('gold');
    }
  });

  it('5. [Pass 51C P0-LOGIC] strictly enforces count + difficulty thresholds: 1 Easy OR 1 Medium solve awards Bronze ONLY across ALL 44 disciplines (zero premature Silver/Gold!)', () => {
    const makeSingleKindInput = (
      kind: PuzzleKind,
      rec: TrophyPageSaveLike<unknown>,
      manifestDiff = 'medium',
    ): TrophyEvaluationInput => ({
      volumes: [
        {
          volumeId: 'test',
          vaultCracked: false,
          pages: [{ volumeId: 'test', puzzleId: `p1-${kind}`, kind, difficulty: manifestDiff }],
          puzzles: { [`p1-${kind}`]: rec },
        },
      ],
    });

    // Across ALL 39 non-art trophy disciplines (incl. split maze & zip + 8 Flagship Originals): solving 1 Easy OR 1 Medium board awards BRONZE ONLY!
    // And across ALL 5 illustrated art genres: 1 solve when >=2 plates exist awards BRONZE ONLY!
    for (const discipline of ALL_44_TROPHY_DISCIPLINES) {
      const isArt = ILLUSTRATED_ART_KINDS.has(discipline);
      const pageKind: PuzzleKind = discipline === 'maze' || discipline === 'zip' ? 'maze-zip' : discipline;
      const modeOpt: { mode?: 'maze' | 'zip' } =
        discipline === 'maze' ? { mode: 'maze' } : discipline === 'zip' ? { mode: 'zip' } : {};
      const oneEasy: TrophyEvaluationInput = {
        volumes: [
          {
            volumeId: 'test',
            vaultCracked: false,
            pages: isArt
              ? [
                  { volumeId: 'test', puzzleId: `p1-${discipline}`, kind: pageKind, difficulty: 'medium' },
                  { volumeId: 'test', puzzleId: `p2-${discipline}`, kind: pageKind, difficulty: 'medium' },
                ]
              : [{ volumeId: 'test', puzzleId: `p1-${discipline}`, kind: pageKind, ...modeOpt, difficulty: 'medium' }],
            puzzles: {
              [`p1-${discipline}`]: {
                solved: true,
                everSolved: true,
                hintsUsed: 0,
                everSolvedBoardIds: [`${discipline}-b1`],
                solvedDifficultyTally: { easy: 1, medium: 0, hard: 0 },
              },
            },
          },
        ],
      };
      const snapEasy = evaluateTrophyCabinet(oneEasy);
      expect(getHighestTrophyTierForKind(discipline, snapEasy), `${discipline} 1 Easy`).toBe('bronze');
      expect(snapEasy.genres[discipline].bronze.unlocked, `${discipline} 1 Easy bronze`).toBe(true);
      expect(snapEasy.genres[discipline].silver.unlocked, `${discipline} 1 Easy silver`).toBe(false);
      expect(snapEasy.genres[discipline].gold.unlocked, `${discipline} 1 Easy gold`).toBe(false);

      if (!isArt) {
        const oneMed: TrophyEvaluationInput = {
          volumes: [
            {
              volumeId: 'test',
              vaultCracked: false,
              pages: [{ volumeId: 'test', puzzleId: `p1-${discipline}`, kind: pageKind, ...modeOpt, difficulty: 'medium' }],
              puzzles: {
                [`p1-${discipline}`]: {
                  solved: true,
                  everSolved: true,
                  hintsUsed: 0,
                  everSolvedBoardIds: [`${discipline}-m1`],
                  solvedDifficultyTally: { easy: 0, medium: 1, hard: 0 },
                },
              },
            },
          ],
        };
        const snapMed = evaluateTrophyCabinet(oneMed);
        expect(getHighestTrophyTierForKind(discipline, snapMed), `${discipline} 1 Medium`).toBe('bronze');
        expect(snapMed.genres[discipline].silver.unlocked, `${discipline} 1 Medium silver`).toBe(false);
        expect(snapMed.genres[discipline].gold.unlocked, `${discipline} 1 Medium gold`).toBe(false);
      }
    }

    // [Pass 52 P1-TROPHY] Standalone `maze` vs `zip` isolation:
    // Solving Maze #1 awards Bronze to `maze` ONLY and leaves untouched `zip` (0/43) with `none` / 0 medals!
    expect(resolveTrophyDisciplineForPage({ kind: 'maze-zip', puzzleId: 'v2-p10-maze' })).toBe('maze');
    expect(resolveTrophyDisciplineForPage({ kind: 'maze-zip', puzzleId: 'v2-p10b-zip' })).toBe('zip');
    const mazeOnlySnap = evaluateTrophyCabinet({
      volumes: [
        {
          volumeId: 'vol2',
          vaultCracked: false,
          pages: [
            { volumeId: 'vol2', puzzleId: 'v2-p10-maze', kind: 'maze-zip', difficulty: 'easy' },
            { volumeId: 'vol2', puzzleId: 'v2-p10b-zip', kind: 'maze-zip', difficulty: 'easy' },
          ],
          puzzles: {
            'v2-p10-maze': {
              puzzleId: 'v2-p10-maze',
              kind: 'maze-zip',
              solved: true,
              everSolved: true,
              everSolvedBoardIds: ['v2-p10-maze'],
              solvedDifficultyTally: { easy: 1, medium: 0, hard: 0 },
            },
          },
        },
      ],
    });
    expect(getHighestTrophyTierForKind('maze', mazeOnlySnap)).toBe('bronze');
    expect(mazeOnlySnap.genres.maze.totalSolved).toBe(1);
    expect(getHighestTrophyTierForKind('zip', mazeOnlySnap)).toBe('none');
    expect(mazeOnlySnap.genres.zip.totalSolved).toBe(0);
    expect(mazeOnlySnap.genres.zip.bronze.unlocked).toBe(false);
    expect(mazeOnlySnap.stats.distinctGenresSolved).toBe(1);

    // Conversely, solving Zip #1 awards Bronze to `zip` ONLY and leaves untouched `maze` at `none`!
    const zipOnlySnap = evaluateTrophyCabinet({
      volumes: [
        {
          volumeId: 'vol2',
          vaultCracked: false,
          pages: [
            { volumeId: 'vol2', puzzleId: 'v2-p10-maze', kind: 'maze-zip', difficulty: 'easy' },
            { volumeId: 'vol2', puzzleId: 'v2-p10b-zip', kind: 'maze-zip', difficulty: 'easy' },
          ],
          puzzles: {
            'v2-p10b-zip': {
              puzzleId: 'v2-p10b-zip',
              kind: 'maze-zip',
              solved: true,
              everSolved: true,
              everSolvedBoardIds: ['v2-p10b-zip'],
              solvedDifficultyTally: { easy: 1, medium: 0, hard: 0 },
            },
          },
        },
      ],
    });
    expect(getHighestTrophyTierForKind('zip', zipOnlySnap)).toBe('bronze');
    expect(getHighestTrophyTierForKind('maze', zipOnlySnap)).toBe('none');
    const _typeCheckDiscipline: TrophyDisciplineKey = 'zip';
    expect(_typeCheckDiscipline).toBe('zip');

    // 3 Easy solves (0 Medium/Hard) -> STILL Bronze (missing >=1 Medium or Sharp!)
    const easy3 = makeSingleKindInput('clockwork-skyscrapers', {
      solved: true,
      everSolvedBoardIds: ['cs-1', 'cs-2', 'cs-3'],
      solvedDifficultyTally: { easy: 3, medium: 0, hard: 0 },
    });
    expect(getHighestTrophyTierForKind('clockwork-skyscrapers', easy3)).toBe('bronze');

    // 3 solves including 1 Medium -> Silver!
    const med3 = makeSingleKindInput('clockwork-skyscrapers', {
      solved: true,
      everSolvedBoardIds: ['cs-1', 'cs-2', 'cs-3'],
      solvedDifficultyTally: { easy: 2, medium: 1, hard: 0 },
    });
    const medSnap = evaluateTrophyCabinet(med3);
    expect(getHighestTrophyTierForKind('clockwork-skyscrapers', medSnap)).toBe('silver');
    expect(medSnap.genres['clockwork-skyscrapers'].bronze.unlocked).toBe(true);
    expect(medSnap.genres['clockwork-skyscrapers'].silver.unlocked).toBe(true);
    expect(medSnap.genres['clockwork-skyscrapers'].gold.unlocked).toBe(false);

    // 2 Spicy solves alone (< 3) -> Bronze; 7 solves incl. 2 Spicy (< 8) -> Silver; 8 solves incl. 1 Spicy -> Gold!
    const hard2 = makeSingleKindInput('sudoku', {
      solved: true,
      everSolvedBoardIds: ['s-spicy-1', 's-master-2'],
      solvedDifficultyTally: { easy: 0, medium: 0, hard: 2 },
    });
    expect(getHighestTrophyTierForKind('sudoku', hard2)).toBe('bronze');

    const hard7 = makeSingleKindInput('sudoku', {
      solved: true,
      everSolvedBoardIds: ['s1', 's2', 's3', 's4', 's5', 's6', 's7'],
      solvedDifficultyTally: { easy: 3, medium: 2, hard: 2 },
    });
    expect(getHighestTrophyTierForKind('sudoku', hard7)).toBe('silver');

    const hard8 = makeSingleKindInput('sudoku', {
      solved: true,
      everSolvedBoardIds: ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8'],
      solvedDifficultyTally: { easy: 4, medium: 3, hard: 1 },
    });
    expect(getHighestTrophyTierForKind('sudoku', hard8)).toBe('gold');

    // [Pass 51C P1-STATE] Canonical union with boardSessionBridge (`getSolvedBoardIdsForPuzzle`)
    // aligns Trophy Cabinet `totalSolvedPuzzles` 1-to-1 with Cover & Gallery!
    markBoardIdSolved('a13-brass-hitori', 'bh-01');
    markBoardIdSolved('a13-brass-hitori', 'bh-02');
    markBoardIdSolved('a13-brass-hitori', 'bh-03-medium');
    const bridgeSnap = evaluateTrophyCabinet({
      volumes: [
        {
          volumeId: 'arcade2',
          vaultCracked: false,
          pages: [{ volumeId: 'arcade2', puzzleId: 'a13-brass-hitori', kind: 'brass-hitori', difficulty: 'easy' }],
          puzzles: {
            'a13-brass-hitori': {
              puzzleId: 'a13-brass-hitori',
              kind: 'brass-hitori',
              solved: true,
              everSolvedBoardIds: ['bh-01'],
              solvedDifficultyTally: { easy: 1, medium: 0, hard: 0 },
            },
          },
        },
      ],
    });
    expect(bridgeSnap.stats.totalSolvedPuzzles).toBe(3);
    expect(getHighestTrophyTierForKind('brass-hitori', bridgeSnap)).toBe('silver');
  });

  it('6. recordSolveForTrophyLedger is strictly idempotent per boardId and diffUnlockedTrophies sorts Gold > Silver > Bronze', () => {
    let rec: TrophyPageSaveLike<unknown> = {
      puzzleId: 'a04-cross-wordle',
      kind: 'cross-wordle',
      solved: true,
      hintsUsed: 0,
    };

    // Solving same boardId 3 times only counts ONCE!
    rec = recordSolveForTrophyLedger(rec, { puzzleId: 'a04-cross-wordle', boardId: 'cw24-04-latte-logic', difficulty: 'spicy', hintsUsed: 0 });
    rec = recordSolveForTrophyLedger(rec, { puzzleId: 'a04-cross-wordle', boardId: 'cw24-04-latte-logic', difficulty: 'spicy', hintsUsed: 0 });
    rec = recordSolveForTrophyLedger(rec, { puzzleId: 'a04-cross-wordle', boardId: 'cw24-04-latte-logic', difficulty: 'spicy', hintsUsed: 0 });
    expect(rec.everSolvedBoardIds).toEqual(['cw24-04-latte-logic']);
    expect(rec.solvedDifficultyTally).toEqual({ easy: 0, medium: 0, hard: 1 });

    // Record 6 more boards (7 total incl. 1 spicy -> Silver!)
    for (let i = 1; i <= 6; i++) {
      rec = recordSolveForTrophyLedger(rec, {
        puzzleId: 'a04-cross-wordle',
        boardId: `cw24-extra-${i}`,
        difficulty: i <= 3 ? 'easy' : 'medium',
        hintsUsed: 0,
      });
    }
    const prevInput: TrophyEvaluationInput = {
      volumes: [
        {
          volumeId: 'arcade',
          vaultCracked: false,
          pages: [{ volumeId: 'arcade', puzzleId: 'a04-cross-wordle', kind: 'cross-wordle', difficulty: 'medium' }],
          puzzles: { 'a04-cross-wordle': rec },
        },
      ],
    };
    const prevSnap = evaluateTrophyCabinet(prevInput);
    expect(getHighestTrophyTierForKind('cross-wordle', prevSnap)).toBe('silver');

    // Solving an 8th distinct board (with >= 1 spicy) unlocks Gold on cross-wordle + overall Vault Bronze!
    const nextRec = recordSolveForTrophyLedger(rec, {
      puzzleId: 'a04-cross-wordle',
      boardId: 'cw24-12-obsidian',
      difficulty: 'master',
      hintsUsed: 0,
    });
    const nextSnap = evaluateTrophyCabinet({
      volumes: [
        {
          volumeId: 'arcade',
          vaultCracked: true, // Also unseal 1st vault simultaneously to verify overall vs genre ordering!
          pages: [{ volumeId: 'arcade', puzzleId: 'a04-cross-wordle', kind: 'cross-wordle', difficulty: 'medium' }],
          puzzles: { 'a04-cross-wordle': nextRec },
        },
      ],
    });

    const events = diffUnlockedTrophies(prevSnap, nextSnap);
    expect(events.map((e) => e.tierId)).toEqual(['tr-cross-wordle-gold', 'ms-vault-bronze']);
    expect(events[0].tier).toBe('gold');
    expect(events[0].foleyCue).toBe('vault_unlock');
    expect(events[1].tier).toBe('bronze');
    expect(events[1].foleyCue).toBe('success_chime');

    // Toast formatter selects highest-prestige medallion + reports extraCount!
    const toast = formatUnlockedTrophyToast(events);
    expect(toast).not.toBeNull();
    expect(toast?.tier).toBe('gold');
    expect(toast?.foleyCue).toBe('vault_unlock');
    expect(toast?.extraCount).toBe(1);
    expect(toast?.headline).toContain('Gold Medallion struck:');

    // Merging acknowledged IDs suppresses duplicate toasts forever
    const nextMeta = mergeAcknowledgedTrophyIds(undefined, events.map((e) => e.tierId));
    expect(diffUnlockedTrophies(prevSnap, nextSnap, new Set(nextMeta.acknowledgedTrophyIds))).toEqual([]);
  });
});
