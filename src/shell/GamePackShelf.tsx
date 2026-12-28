/**
 * Unified Game Pack Shelf (`#1..#N` Direct Picker) for THE GRAND MINIATURE.
 *
 * Powers BOTH:
 *  1. `Play by Game` -> tap any of the 35 games -> pick any board `#1..#N` or 1-tap `Play Next <Game> (#k)`!
 *  2. In-game top header pill (`Sudoku · #5 of 57 ▾`) -> jump straight to any board mid-session!
 *
 * Zero "Bonus" labels, zero native `<input>`s (`ST-01` clean), >=44px tap targets, WCAG AA / HC AAA.
 */

import React, { useEffect, useMemo, useState } from 'react';
import type { SavedPuzzleEnvelope } from '../contracts/puzzle';
import { subscribeBoardPoolSummary } from '../puzzles/shared/boardSessionBridge';
import type { CrossVolumePageEntry } from './curatedPlaylists';
import {
  getPlainEnglishGameMeta,
  getPuzzleKindForBookKey,
  type BookCatalogKey,
} from './gameModeCatalog';
import {
  buildUnifiedGamePackItems,
  type GamePackItem,
  type PackDifficultyBucket,
  type PlayableBoardCountResolver,
} from './galleryBoardCounts';
import { getGenreTheme } from './genreTheme';
import { PuzzleStagePreview } from './puzzleArtwork';
import type { PageSaveRecord } from './storage';

export type PackFilterMode = 'all' | 'unsolved' | PackDifficultyBucket;

export interface GamePackShelfProps {
  kind: BookCatalogKey;
  entries: ReadonlyArray<CrossVolumePageEntry>;
  getSavedForEntry: (entry: CrossVolumePageEntry) => PageSaveRecord<unknown> | SavedPuzzleEnvelope<unknown> | undefined;
  /** Optional currently open page & board index to highlight the live board */
  activePuzzleId?: string | null;
  activeReplayIndex?: number;
  /** Optional cached puzzle payload map for illustrated scene previews */
  puzzleCache?: Record<string, unknown>;
  currentVolId?: string;
  /** Render style: inline inside Gallery or sheet dialog over an active game page */
  variant?: 'inline' | 'modal';
  backLabel?: string;
  onBack: () => void;
  onSelectBoard: (item: GamePackItem) => void;
  onPlayClick?: () => void;
  getPageBoardCount?: PlayableBoardCountResolver;
}

const DIFF_LABELS: Record<PackDifficultyBucket, string> = {
  breezy: 'Breezy',
  standard: 'Standard',
  spicy: 'Spicy',
};

export const GamePackShelf: React.FC<GamePackShelfProps> = ({
  kind,
  entries,
  getSavedForEntry,
  activePuzzleId = null,
  activeReplayIndex = 0,
  puzzleCache,
  currentVolId,
  variant = 'inline',
  backLabel = '← All Books',
  onBack,
  onSelectBoard,
  onPlayClick,
  getPageBoardCount,
}) => {
  const [filterMode, setFilterMode] = useState<PackFilterMode>('all');
  const [bridgeTick, setBridgeTick] = useState(0);
  const meta = getPlainEnglishGameMeta(kind);
  const theme = getGenreTheme(getPuzzleKindForBookKey(kind));

  useEffect(() => {
    return subscribeBoardPoolSummary('*', () => setBridgeTick((n) => n + 1));
  }, []);

  const packModel = useMemo(
    () =>
      buildUnifiedGamePackItems(
        kind,
        entries,
        getSavedForEntry,
        activePuzzleId,
        activeReplayIndex,
        getPageBoardCount,
      ),
    [kind, entries, getSavedForEntry, activePuzzleId, activeReplayIndex, getPageBoardCount, bridgeTick],
  );

  const counts = useMemo(
    () => ({
      all: packModel.items.length,
      unsolved: packModel.items.filter((it) => !it.solved).length,
      breezy: packModel.items.filter((it) => it.difficulty === 'breezy').length,
      standard: packModel.items.filter((it) => it.difficulty === 'standard').length,
      spicy: packModel.items.filter((it) => it.difficulty === 'spicy').length,
    }),
    [packModel.items],
  );

  const filteredItems = useMemo(() => {
    if (filterMode === 'all') return packModel.items;
    if (filterMode === 'unsolved') return packModel.items.filter((it) => !it.solved);
    return packModel.items.filter((it) => it.difficulty === filterMode);
  }, [packModel.items, filterMode]);

  // DEF-S7-12B: Top "Play Next <Book> (#K)" CTA strictly targets the book's FIRST unsolved board
  // (never hijacked by an open #32 tile while #3 is unsolved!), falling back to #1 only if all boards are solved.
  const nextRec = useMemo(
    () => packModel.items.find((it) => !it.solved) ?? packModel.items[0] ?? null,
    [packModel.items],
  );
  const allSolved = packModel.totalCount > 0 && packModel.solvedCount >= packModel.totalCount;

  const primaryCtaLabel = nextRec
    ? allSolved
      ? `Replay ${meta.name} #${nextRec.globalNumber} ▸`
      : packModel.solvedCount > 0
        ? `Play Next ${meta.name} (#${nextRec.globalNumber}) ▸`
        : `Play ${meta.name} #${nextRec.globalNumber} ▸`
    : `Play ${meta.name} ▸`;

  const filterChips: ReadonlyArray<{ id: PackFilterMode; label: string; count: number }> =
    packModel.isIllustratedScenePack
      ? [
          { id: 'all', label: 'All Scenes', count: counts.all },
          { id: 'unsolved', label: 'Unsolved', count: counts.unsolved },
        ]
      : [
          { id: 'all', label: 'All', count: counts.all },
          { id: 'unsolved', label: 'Unsolved', count: counts.unsolved },
          ...(counts.breezy > 0
            ? [{ id: 'breezy' as const, label: 'Breezy', count: counts.breezy }]
            : []),
          ...(counts.standard > 0
            ? [{ id: 'standard' as const, label: 'Standard', count: counts.standard }]
            : []),
          ...(counts.spicy > 0
            ? [{ id: 'spicy' as const, label: 'Spicy', count: counts.spicy }]
            : []),
        ];

  return (
    <section
      className={`fb-pack-shelf fb-pack-shelf--${variant}`}
      data-testid="game-pack-shelf"
      data-puzzle-kind={kind}
      style={{ '--genre-primary': theme.primary } as React.CSSProperties}
      aria-label={`${meta.name} Puzzle Pack`}
    >
      <header className="fb-pack-head">
        <button
          type="button"
          data-testid="pack-back-btn"
          className="fb-btn fb-pack-back-btn"
          onClick={() => {
            onPlayClick?.();
            onBack();
          }}
        >
          {backLabel}
        </button>

        <span className="fb-pack-tally fb-tabular" data-testid="pack-progress-tally">
          {packModel.solvedCount} / {packModel.totalCount} Done
        </span>
      </header>

      <div className="fb-pack-hero">
        <div className="fb-pack-hero-copy">
          {meta.isOriginal ? (
            <span className="fb-original-stamp">
              ★ ONLY HERE · {meta.category.toUpperCase()}
            </span>
          ) : (
            <span className="fb-toc-genre-tag" style={{ color: theme.primary }}>
              {meta.category.toUpperCase()}
            </span>
          )}
          <h2 className="fb-pack-title" data-testid="pack-book-title">
            {meta.bookTitle}
          </h2>
          <p className="fb-pack-hook">{meta.oneLineHook}</p>
        </div>

        {nextRec && (
          <button
            type="button"
            data-testid="pack-play-next-btn"
            className="fb-btn fb-pack-play-next-btn fb-tabular"
            onClick={() => {
              onPlayClick?.();
              onSelectBoard(nextRec);
            }}
          >
            {primaryCtaLabel}
          </button>
        )}
      </div>

      {/* Filter Bar: All · Unsolved · Breezy · Standard · Spicy */}
      <div
        className="fb-pack-filter-bar"
        data-testid="pack-filter-bar"
        role="tablist"
        aria-label={`Filter ${meta.name} puzzles`}
      >
        {filterChips.map((chip) => {
          const isSelected = filterMode === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              data-testid={`pack-filter-${chip.id}`}
              data-active={isSelected ? 'true' : 'false'}
              className="fb-btn fb-pack-filter-chip fb-tabular"
              onClick={() => {
                onPlayClick?.();
                setFilterMode(chip.id);
              }}
            >
              <span>{chip.label}</span>
              <span className="fb-hub-filter-count fb-pack-filter-count">({chip.count})</span>
            </button>
          );
        })}
      </div>

      {/* Empty Filter Safe Fallback */}
      {filteredItems.length === 0 ? (
        <div className="fb-pack-empty" data-testid="pack-empty-state">
          <p className="fb-pack-empty-text">
            {filterMode === 'unsolved'
              ? `Every ${meta.name} puzzle is solved! Replay any board below.`
              : `No ${meta.name} puzzles match this filter.`}
          </p>
          <button
            type="button"
            className="fb-btn fb-hub-empty-reset-btn"
            onClick={() => {
              onPlayClick?.();
              setFilterMode('all');
            }}
          >
            Show All ({packModel.totalCount})
          </button>
        </div>
      ) : packModel.isIllustratedScenePack ? (
        /* Multi-Edition Illustrated Scenes Grid (Coloring, Spot the Difference, What's Wrong?, Hidden Pictures, Dot-to-Dot) */
        <ol className="fb-pack-scene-grid" data-testid="pack-scene-grid">
          {filteredItems.map((item, idx) => (
            <li key={`${item.volumeId}::${item.page.puzzleId}`}>
              <button
                type="button"
                data-testid={`pack-item-${item.globalNumber}`}
                data-board-id={item.boardId}
                data-local-index={item.localBoardIndex}
                data-solved={item.solved ? 'true' : 'false'}
                data-active={item.isActive ? 'true' : 'false'}
                className="fb-btn fb-hub-card fb-pack-scene-card"
                onClick={() => {
                  onPlayClick?.();
                  onSelectBoard(item);
                }}
              >
                <div className="fb-hub-card-visual">
                  <PuzzleStagePreview
                    page={item.page}
                    accentHex={theme.primary}
                    eager={idx < 4}
                    cachedPuzzleData={
                      item.volumeId === currentVolId
                        ? puzzleCache?.[item.page.puzzleId]
                        : undefined
                    }
                  />
                  <span className="fb-hub-page-num fb-tabular">
                    #{item.globalNumber} · {item.volumeBadge}
                  </span>
                  {item.solved && (
                    <span className="fb-hub-solved-seal" aria-label="Solved">
                      ✓
                    </span>
                  )}
                </div>
                <div className="fb-hub-card-copy">
                  <span className="fb-hub-card-title">{item.title}</span>
                  <div className="fb-hub-card-meta">
                    <span className={item.solved ? 'fb-hub-status-solved' : 'fb-hub-status-play'}>
                      {item.solved ? 'Solved ✓' : 'Play ▸'}
                    </span>
                    <span className="fb-toc-time-tag fb-tabular">
                      ~{item.page.estimatedMinutes} min
                    </span>
                  </div>
                </div>
              </button>
            </li>
          ))}
        </ol>
      ) : (
        /* Direct Numbered Grid (#1..#N) for Multi-Board Games (Sudoku, Wordle, Crosswords, Maze, Arcade Classics, etc.) */
        <ol className="fb-pack-number-grid" data-testid="pack-number-grid">
          {filteredItems.map((item) => (
            <li key={`${item.volumeId}::${item.page.puzzleId}::${item.localBoardIndex}`}>
              <button
                type="button"
                data-testid={`pack-item-${item.globalNumber}`}
                data-board-index={item.localBoardIndex}
                data-solved={item.solved ? 'true' : 'false'}
                data-active={item.isActive ? 'true' : 'false'}
                data-difficulty={item.difficulty}
                aria-label={`${meta.name} #${item.globalNumber}, ${DIFF_LABELS[item.difficulty]}${
                  item.solved ? ', solved' : ''
                }`}
                className="fb-btn fb-pack-num-tile fb-tabular"
                onClick={() => {
                  onPlayClick?.();
                  onSelectBoard(item);
                }}
              >
                <span className="fb-pack-num-label">#{item.globalNumber}</span>
                <span className="fb-pack-num-sub">
                  {item.solved ? (
                    <span className="fb-pack-num-check" aria-hidden="true">
                      ✓
                      {(item as GamePackItem & { parGold?: boolean }).parGold ? '★' : ''}
                    </span>
                  ) : (
                    <span className="fb-pack-num-diff">{DIFF_LABELS[item.difficulty]}</span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
};
