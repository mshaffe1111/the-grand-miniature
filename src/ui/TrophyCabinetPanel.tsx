/**
 * Sprint 7 Standalone Trophy Cabinet UI — Royal Collector's Medallions (`120` Engraved Plaques).
 *
 * Strictly zero OS emojis, zero plastic pill radii, zero tiny copy (<13px),
 * zero Vault password spoilers (`ST-12`), and dual-coded shape + archival metallic ink for 100%
 * colorblind & High-Contrast AAA legibility:
 *  - Bronze (`#7D4722` / rim `#B57342`): 8-Facet Octagon Coin + engraved Roman `I`
 *  - Silver (`#4A5662` / rim `#8D99A6`): 12-Scallop Rosette Seal + engraved Roman `II`
 *  - Gold   (`#75520A` / rim `#D4A438`): Sunburst Laurel Crown Coin + engraved 4-point star
 *  - Locked (`none`): Dashed engraved brass socket with hairline crosshair
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { PuzzleKind } from '../contracts';
import {
  type OverallMilestoneId,
  type TrophyEvaluationSnapshot,
  type TrophyTier,
  type TrophyTierOrNone,
} from '../puzzles/shared/trophyEngine';
import {
  TROPHY_CABINET_CATALOG,
  hydrateGenreTrophyPlaques,
  hydrateOverallMilestonePlaques,
  type HydratedGenreTrophy,
  type HydratedOverallMilestone,
  type HydratedTrophyPlaqueTier,
} from '../puzzles/shared/trophyCatalogAdapter';
import { isFeaturedOriginalKind } from '../shell/gameModeCatalog';
import './trophyCabinet.css';

export type TrophyFilterMode = 'all' | 'gold' | 'silver' | 'bronze' | 'locked';

export interface TrophyMedallionSvgProps {
  tier: TrophyTierOrNone;
  size?: number;
  className?: string;
  decorative?: boolean;
  label?: string;
}

const TIER_DISPLAY_LABEL: Record<TrophyTier, string> = {
  bronze: 'Bronze',
  silver: 'Silver',
  gold: 'Gold',
};

/**
 * Engraved archival metallic SVG medallion with distinct geometric silhouettes per tier
 * so Bronze (Octagon), Silver (Rosette), Gold (Laurel Star), and Locked (Dashed Socket)
 * are unmistakable even in grayscale or High-Contrast Ink mode.
 */
export const TrophyMedallionSvg: React.FC<TrophyMedallionSvgProps> = ({
  tier,
  size = 36,
  className,
  decorative = true,
  label,
}) => {
  const ariaProps = decorative
    ? { 'aria-hidden': true as const }
    : {
        role: 'img' as const,
        'aria-label':
          label ??
          (tier === 'none'
            ? 'Unstruck medallion socket'
            : `${TIER_DISPLAY_LABEL[tier]} medallion earned`),
      };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      className={className ? `tc-medal-svg tc-medal-svg--${tier} ${className}` : `tc-medal-svg tc-medal-svg--${tier}`}
      data-trophy-tier={tier}
      {...ariaProps}
    >
      {tier === 'none' && (
        <>
          <circle
            cx="20"
            cy="20"
            r="15.5"
            className="tc-svg-socket-ring"
            strokeWidth="1.6"
            strokeDasharray="3.2 2.6"
          />
          <circle
            cx="20"
            cy="20"
            r="10.5"
            className="tc-svg-socket-inner"
            strokeWidth="1"
            strokeDasharray="2 2.5"
          />
          <line x1="20" y1="14.5" x2="20" y2="25.5" className="tc-svg-socket-inner" strokeWidth="1.2" />
          <line x1="14.5" y1="20" x2="25.5" y2="20" className="tc-svg-socket-inner" strokeWidth="1.2" />
        </>
      )}

      {tier === 'bronze' && (
        <>
          {/* 8-Facet Antique Bronze Octagon Coin */}
          <polygon
            points="13.8,4 26.2,4 36,13.8 36,26.2 26.2,36 13.8,36 4,26.2 4,13.8"
            className="tc-svg-bronze-fill tc-svg-bronze-rim"
            strokeWidth="2"
            strokeLinejoin="miter"
          />
          <polygon
            points="15.2,7.4 24.8,7.4 32.6,15.2 32.6,24.8 24.8,32.6 15.2,32.6 7.4,24.8 7.4,15.2"
            className="tc-svg-engraved-stroke"
            strokeWidth="1.15"
            fill="none"
          />
          {/* Engraved Roman I */}
          <line x1="16" y1="13.5" x2="24" y2="13.5" className="tc-svg-engraved-stroke" strokeWidth="2" strokeLinecap="square" />
          <line x1="20" y1="13.5" x2="20" y2="26.5" className="tc-svg-engraved-stroke" strokeWidth="2.4" strokeLinecap="square" />
          <line x1="16" y1="26.5" x2="24" y2="26.5" className="tc-svg-engraved-stroke" strokeWidth="2" strokeLinecap="square" />
        </>
      )}

      {tier === 'silver' && (
        <>
          {/* 12-Point Brushed Sterling Rosette Seal */}
          <polygon
            points="20,3 23.6,6.4 28.5,5.3 30.1,10 34.7,11.5 33.6,16.4 37,20 33.6,23.6 34.7,28.5 30.1,30 28.5,34.7 23.6,33.6 20,37 16.4,33.6 11.5,34.7 10,30.1 5.3,28.5 6.4,23.6 3,20 6.4,16.4 5.3,11.5 9.9,10 11.5,5.3 16.4,6.4"
            className="tc-svg-silver-fill tc-svg-silver-rim"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle
            cx="20"
            cy="20"
            r="11.6"
            className="tc-svg-engraved-stroke"
            strokeWidth="1.15"
            fill="none"
          />
          {/* Engraved Roman II */}
          <line x1="13.8" y1="13.6" x2="26.2" y2="13.6" className="tc-svg-engraved-stroke" strokeWidth="1.8" strokeLinecap="square" />
          <line x1="17.2" y1="13.6" x2="17.2" y2="26.4" className="tc-svg-engraved-stroke" strokeWidth="2.2" strokeLinecap="square" />
          <line x1="22.8" y1="13.6" x2="22.8" y2="26.4" className="tc-svg-engraved-stroke" strokeWidth="2.2" strokeLinecap="square" />
          <line x1="13.8" y1="26.4" x2="26.2" y2="26.4" className="tc-svg-engraved-stroke" strokeWidth="1.8" strokeLinecap="square" />
        </>
      )}

      {tier === 'gold' && (
        <>
          {/* Burnished 24k Gold Sunburst Laurel Crown Coin */}
          <polygon
            points="20,2.2 22.8,6.5 27.6,4.2 28.3,9.2 33.7,9.3 32.1,14.2 37.2,16.5 33.8,20.5 37.2,24.5 32.1,26.8 33.7,31.7 28.3,31.8 27.6,36.8 22.8,34.5 20,38.8 17.2,34.5 12.4,36.8 11.7,31.8 6.3,31.7 7.9,26.8 2.8,24.5 6.2,20.5 2.8,16.5 7.9,14.2 6.3,9.3 11.7,9.2 12.4,4.2 17.2,6.5"
            className="tc-svg-gold-fill tc-svg-gold-rim"
            strokeWidth="1.6"
            strokeLinejoin="miter"
          />
          <circle
            cx="20"
            cy="20"
            r="12"
            className="tc-svg-gold-rim"
            strokeWidth="1.35"
            fill="none"
          />
          {/* Engraved 4-Point Archival Laurel Star */}
          <path
            d="M20 10.6 L22.4 17.6 L29.4 20 L22.4 22.4 L20 29.4 L17.6 22.4 L10.6 20 L17.6 17.6 Z"
            className="tc-svg-engraved-fill"
          />
          <circle cx="20" cy="20" r="2.2" className="tc-svg-gold-fill" />
        </>
      )}
    </svg>
  );
};

export interface TrophyTierPipProps {
  tier: TrophyTier;
  size?: number;
  testId?: string;
}

/** Compact geometric metallic pip suitable for Gallery cards, filter strips, and tier ladders. */
export const TrophyTierPip: React.FC<TrophyTierPipProps> = ({
  tier,
  size = 14,
  testId,
}) => (
  <span
    className={`tc-tier-pip tc-tier-pip--${tier}`}
    data-testid={testId}
    data-trophy-tier={tier}
    role="img"
    aria-label={`${TIER_DISPLAY_LABEL[tier]} Medallion earned`}
  >
    <TrophyMedallionSvg tier={tier} size={size} decorative />
  </span>
);

interface TierTrioPipsProps {
  bronzeUnlocked: boolean;
  silverUnlocked: boolean;
  goldUnlocked: boolean;
  size?: number;
}

const TierTrioPips: React.FC<TierTrioPipsProps> = ({
  bronzeUnlocked,
  silverUnlocked,
  goldUnlocked,
  size = 14,
}) => (
  <span className="tc-tier-trio" aria-hidden="true">
    <span className="tc-trio-slot" data-unlocked={bronzeUnlocked ? 'true' : 'false'}>
      <TrophyMedallionSvg tier={bronzeUnlocked ? 'bronze' : 'none'} size={size} decorative />
    </span>
    <span className="tc-trio-slot" data-unlocked={silverUnlocked ? 'true' : 'false'}>
      <TrophyMedallionSvg tier={silverUnlocked ? 'silver' : 'none'} size={size} decorative />
    </span>
    <span className="tc-trio-slot" data-unlocked={goldUnlocked ? 'true' : 'false'}>
      <TrophyMedallionSvg tier={goldUnlocked ? 'gold' : 'none'} size={size} decorative />
    </span>
  </span>
);

function resolveCollectorRank(earned: number, total: number): { title: string; nextRankNote: string } {
  const safeTotal = Math.max(1, total);
  if (earned >= safeTotal) {
    return {
      title: 'Sovereign of the Miniature',
      nextRankNote: `Complete archive mastered — all ${safeTotal} medallions struck.`,
    };
  }
  if (earned >= 80) {
    return {
      title: 'Grand Laureate',
      nextRankNote: `${safeTotal - earned} medallions from Sovereign of the Miniature`,
    };
  }
  if (earned >= 50) {
    return {
      title: 'Royal Fellow',
      nextRankNote: `${80 - earned} medallions to Grand Laureate`,
    };
  }
  if (earned >= 25) {
    return {
      title: 'Master Horologist',
      nextRankNote: `${50 - earned} medallions to Royal Fellow`,
    };
  }
  if (earned >= 10) {
    return {
      title: 'Cabinet Curator',
      nextRankNote: `${25 - earned} medallions to Master Horologist`,
    };
  }
  if (earned >= 1) {
    return {
      title: 'Journeyman Archivist',
      nextRankNote: `${10 - earned} medallions to Cabinet Curator`,
    };
  }
  return {
    title: 'Apprentice Collector',
    nextRankNote: TROPHY_CABINET_CATALOG.cabinetUiCopy.emptyCabinetLine,
  };
}

function getNextActiveTier(plaque: {
  bronze: HydratedTrophyPlaqueTier;
  silver: HydratedTrophyPlaqueTier;
  gold: HydratedTrophyPlaqueTier;
}): HydratedTrophyPlaqueTier | null {
  if (!plaque.bronze.unlocked) return plaque.bronze;
  if (!plaque.silver.unlocked) return plaque.silver;
  if (!plaque.gold.unlocked) return plaque.gold;
  return null;
}

/** Pass 52 [P1-TROPHY]: Strict disjoint highest-tier partition so Gold + Silver + Bronze + Locked === All ALWAYS! */
function matchesFilterMode(
  plaque: {
    highestTier: TrophyTierOrNone;
  },
  mode: TrophyFilterMode,
): boolean {
  if (mode === 'all') return true;
  if (mode === 'locked') return plaque.highestTier === 'none';
  return plaque.highestTier === mode;
}

type SelectedPlaqueRef =
  | { scope: 'overall'; id: OverallMilestoneId }
  | { scope: 'genre'; kind: string }
  | null;

export interface TrophyCabinetPanelProps {
  snapshot: TrophyEvaluationSnapshot;
  /** Optional deep-link focus when opening from a live unlock toast */
  initialFocusedFamilyId?: string | null;
  onPlayFoley?: (cue: 'ui_click' | 'hint_rustle') => void;
  /** Optional jump handler from an inspected genre plaque into the Puzzle Gallery */
  onJumpToGenre?: (kind: PuzzleKind | 'maze' | 'zip') => void;
}

export const TrophyCabinetPanel: React.FC<TrophyCabinetPanelProps> = ({
  snapshot,
  initialFocusedFamilyId = null,
  onPlayFoley,
  onJumpToGenre,
}) => {
  const [filterMode, setFilterMode] = useState<TrophyFilterMode>('all');
  const [selected, setSelected] = useState<SelectedPlaqueRef>(null);
  const detailSlipRef = useRef<HTMLDivElement | null>(null);

  const overallPlaques = useMemo(
    () => hydrateOverallMilestonePlaques(snapshot),
    [snapshot],
  );
  const genrePlaques = useMemo(
    () => hydrateGenreTrophyPlaques(snapshot),
    [snapshot],
  );

  // Honor deep-link focus when opened directly from an unlock toast
  useEffect(() => {
    if (!initialFocusedFamilyId) return;
    const msMatch = overallPlaques.find((m) => m.id === initialFocusedFamilyId);
    if (msMatch) {
      setFilterMode('all');
      setSelected({ scope: 'overall', id: msMatch.id });
      return;
    }
    const genreMatch = genrePlaques.find((g) => g.kind === initialFocusedFamilyId);
    if (genreMatch) {
      setFilterMode('all');
      setSelected({ scope: 'genre', kind: genreMatch.kind });
    }
  }, [initialFocusedFamilyId, overallPlaques, genrePlaques]);

  useEffect(() => {
    if (selected && detailSlipRef.current) {
      detailSlipRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [selected]);

  const filterCounts = useMemo(() => {
    const allFamilies = [...overallPlaques, ...genrePlaques];
    let gold = 0;
    let silver = 0;
    let bronze = 0;
    let locked = 0;
    for (const plaque of allFamilies) {
      if (plaque.highestTier === 'gold') gold += 1;
      else if (plaque.highestTier === 'silver') silver += 1;
      else if (plaque.highestTier === 'bronze') bronze += 1;
      else locked += 1;
    }
    return { all: allFamilies.length, gold, silver, bronze, locked };
  }, [overallPlaques, genrePlaques]);

  const filteredOverall = useMemo(
    () => overallPlaques.filter((m) => matchesFilterMode(m, filterMode)),
    [overallPlaques, filterMode],
  );
  const filteredGenres = useMemo(
    () => genrePlaques.filter((g) => matchesFilterMode(g, filterMode)),
    [genrePlaques, filterMode],
  );

  const selectedOverall: HydratedOverallMilestone | null =
    selected?.scope === 'overall'
      ? (overallPlaques.find((m) => m.id === selected.id) ?? null)
      : null;
  const selectedGenre: HydratedGenreTrophy | null =
    selected?.scope === 'genre'
      ? (genrePlaques.find((g) => g.kind === selected.kind) ?? null)
      : null;

  const { earned, total, bronzeEarned, silverEarned, goldEarned } = snapshot.counts;
  const progressPct = total > 0 ? Math.min(100, Math.round((earned / total) * 100)) : 0;
  const rank = resolveCollectorRank(earned, total);
  const uiCopy = TROPHY_CABINET_CATALOG.cabinetUiCopy;

  const filterButtons: ReadonlyArray<{
    id: TrophyFilterMode;
    label: string;
    count: number;
    testId: string;
  }> = [
    { id: 'all', label: 'All', count: filterCounts.all, testId: 'trophy-filter-all' },
    { id: 'gold', label: 'Gold', count: filterCounts.gold, testId: 'trophy-filter-gold' },
    { id: 'silver', label: 'Silver', count: filterCounts.silver, testId: 'trophy-filter-silver' },
    { id: 'bronze', label: 'Bronze', count: filterCounts.bronze, testId: 'trophy-filter-bronze' },
    { id: 'locked', label: 'Locked', count: filterCounts.locked, testId: 'trophy-filter-locked' },
  ];

  const renderTierDetailList = (
    bronze: HydratedTrophyPlaqueTier,
    silver: HydratedTrophyPlaqueTier,
    gold: HydratedTrophyPlaqueTier,
  ) => (
    <ol className="tc-detail-tiers">
      {[bronze, silver, gold].map((tierRow) => (
        <li
          key={tierRow.tierId}
          className="tc-detail-tier-row"
          data-tier={tierRow.tier}
          data-unlocked={tierRow.unlocked ? 'true' : 'false'}
        >
          <TrophyMedallionSvg
            tier={tierRow.unlocked ? tierRow.tier : 'none'}
            size={28}
            decorative
          />
          <div className="tc-detail-tier-body">
            <div className="tc-detail-tier-head">
              <span className="tc-detail-tier-rank">
                {TIER_DISPLAY_LABEL[tierRow.tier]} · {tierRow.title}
              </span>
              <span className="tc-detail-tier-status fb-tabular">
                {tierRow.unlocked
                  ? '✦ Struck'
                  : `${tierRow.progressCurrent}/${tierRow.progressTarget}`}
              </span>
            </div>
            <p className="tc-detail-tier-criteria">{tierRow.criteria}</p>
            {tierRow.unlocked && (
              <p className="tc-detail-tier-inscription">&ldquo;{tierRow.inscription}&rdquo;</p>
            )}
          </div>
        </li>
      ))}
    </ol>
  );

  return (
    <section
      className="tc-cabinet"
      data-testid="trophy-cabinet-section"
      aria-label={uiCopy.drawerHeading}
    >
      {/* Collector Rank & Engraved Ledger Summary */}
      <header className="tc-header" data-testid="trophy-collector-header">
        <div className="tc-header-top">
          <div className="tc-header-titles">
            <span className="tc-eyebrow">{uiCopy.drawerHeading}</span>
            <h3 className="tc-rank-title">{rank.title}</h3>
          </div>
          <span className="tc-earned-summary fb-tabular" data-testid="trophy-earned-summary">
            {earned} of {total} Medallions Struck
          </span>
        </div>

        <div
          className="tc-progress-track"
          role="progressbar"
          aria-label="Trophy cabinet completion"
          aria-valuenow={earned}
          aria-valuemin={0}
          aria-valuemax={total}
        >
          <span className="tc-progress-fill" style={{ width: `${progressPct}%` }} />
        </div>

        <div className="tc-header-bottom">
          <div className="tc-metal-tally fb-tabular" data-testid="trophy-metal-tally">
            <span className="tc-metal-prefix">Medals Struck:</span>
            <span className="tc-metal-item tc-metal-item--bronze">
              <TrophyMedallionSvg tier="bronze" size={16} decorative />
              <span>{bronzeEarned} Bronze</span>
            </span>
            <span className="tc-metal-sep" aria-hidden="true">·</span>
            <span className="tc-metal-item tc-metal-item--silver">
              <TrophyMedallionSvg tier="silver" size={16} decorative />
              <span>{silverEarned} Silver</span>
            </span>
            <span className="tc-metal-sep" aria-hidden="true">·</span>
            <span className="tc-metal-item tc-metal-item--gold">
              <TrophyMedallionSvg tier="gold" size={16} decorative />
              <span>{goldEarned} Gold</span>
            </span>
          </div>
          <p className="tc-rank-note">{rank.nextRankNote}</p>
        </div>
      </header>

      {/* 5-Mode Wrapping Filter Bar (Zero Horizontal Clipping at 360px, >=44px Tap Targets) */}
      <div
        className="tc-filter-bar"
        data-testid="trophy-filter-bar"
        role="tablist"
        aria-label="Filter trophy plaques by metal tier"
      >
        {filterButtons.map((btn) => {
          const isActive = filterMode === btn.id;
          return (
            <button
              key={btn.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              data-testid={btn.testId}
              data-active={isActive ? 'true' : 'false'}
              data-filter-tier={btn.id}
              className="tc-filter-btn fb-tabular"
              onClick={() => {
                onPlayFoley?.('ui_click');
                setFilterMode(btn.id);
              }}
            >
              <span>{btn.label}</span>
              <span className="tc-filter-count">({btn.count})</span>
            </button>
          );
        })}
      </div>

      {/* Tap-to-Inspect Archival Detail Slip (Zero Nested Buttons, No-Spoiler Locked Rows) */}
      {(selectedOverall || selectedGenre) && (
        <div
          ref={detailSlipRef}
          className="tc-detail-slip"
          data-testid="trophy-detail-slip"
          role="region"
          aria-label="Medallion detail ledger"
        >
          <div className="tc-detail-slip-head">
            <div className="tc-detail-slip-title-wrap">
              <span className="tc-detail-slip-kicker">
                {selectedOverall
                  ? selectedOverall.category
                  : selectedGenre && isFeaturedOriginalKind(String(selectedGenre.kind))
                    ? '★ Only Here Original'
                    : selectedGenre?.isIllustratedArtGenre
                      ? 'Illustrated Atelier Discipline'
                      : 'Anthology Discipline'}
              </span>
              <h4 className="tc-detail-slip-title">
                {selectedOverall ? selectedOverall.displayName : selectedGenre?.displayName}
              </h4>
            </div>
            <button
              type="button"
              className="tc-detail-close-btn"
              aria-label="Close medallion details"
              onClick={() => {
                onPlayFoley?.('ui_click');
                setSelected(null);
              }}
            >
              ×
            </button>
          </div>

          <p className="tc-detail-slip-desc">
            {selectedOverall
              ? selectedOverall.description
              : selectedGenre
                ? `${selectedGenre.totalSolved} ${
                    selectedGenre.totalSolved === 1 ? 'board' : 'boards'
                  } solved across the anthology.`
                : ''}
          </p>

          {selectedOverall &&
            renderTierDetailList(
              selectedOverall.bronze,
              selectedOverall.silver,
              selectedOverall.gold,
            )}

          {selectedGenre &&
            renderTierDetailList(
              selectedGenre.bronze,
              selectedGenre.silver,
              selectedGenre.gold,
            )}

          {selectedGenre && onJumpToGenre && (
            <div className="tc-detail-slip-actions">
              <button
                type="button"
                className="tc-jump-genre-btn"
                onClick={() => {
                  onPlayFoley?.('ui_click');
                  onJumpToGenre(selectedGenre.kind);
                }}
              >
                Browse {selectedGenre.displayName} in Gallery →
              </button>
            </div>
          )}
        </div>
      )}

      {/* Zero Dead-End Empty Filter State */}
      {filteredOverall.length === 0 && filteredGenres.length === 0 ? (
        <div className="tc-empty-filter" data-testid="trophy-empty-filter">
          <p className="tc-empty-filter-copy">
            No {filterMode} plaques struck yet — keep solving pages across any volume to fill this shelf.
          </p>
          <button
            type="button"
            className="tc-show-all-btn"
            onClick={() => {
              onPlayFoley?.('ui_click');
              setFilterMode('all');
            }}
          >
            Show All Plaques
          </button>
        </div>
      ) : (
        <>
          {/* Section A: Grand Anthology Milestones (5 Families x 3 Tiers = 15 Medallions) */}
          {filteredOverall.length > 0 && (
            <div className="tc-section">
              <div className="tc-section-head">
                <h4 className="tc-section-title">{uiCopy.overallSectionTitle}</h4>
                <span className="tc-section-meta fb-tabular">
                  {filteredOverall.length} of 5 Master Families
                </span>
              </div>
              <div className="tc-overall-grid" data-testid="trophy-overall-grid">
                {filteredOverall.map((ms) => {
                  const nextTier = getNextActiveTier(ms);
                  const isSelected = selected?.scope === 'overall' && selected.id === ms.id;
                  return (
                    <button
                      key={ms.id}
                      type="button"
                      className="tc-overall-card"
                      data-trophy-family-id={ms.id}
                      data-highest-tier={ms.highestTier}
                      data-selected={isSelected ? 'true' : 'false'}
                      aria-pressed={isSelected}
                      onClick={() => {
                        onPlayFoley?.('hint_rustle');
                        setSelected(isSelected ? null : { scope: 'overall', id: ms.id });
                      }}
                    >
                      <span className="tc-overall-medal">
                        <TrophyMedallionSvg tier={ms.highestTier} size={42} decorative />
                      </span>
                      <span className="tc-overall-copy">
                        <span className="tc-overall-name">{ms.displayName}</span>
                        <span className="tc-overall-progress fb-tabular">
                          {nextTier
                            ? `${nextTier.progressCurrent}/${nextTier.progressTarget} toward ${TIER_DISPLAY_LABEL[nextTier.tier]}`
                            : '✦ All 3 Tiers Struck'}
                        </span>
                      </span>
                      <TierTrioPips
                        bronzeUnlocked={ms.bronze.unlocked}
                        silverUnlocked={ms.silver.unlocked}
                        goldUnlocked={ms.gold.unlocked}
                        size={14}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Section B: Featured Originals (8 Disciplines) + Classic Puzzle Books (36 Disciplines) */}
          {filteredGenres.length > 0 && (() => {
            const filteredOriginals = filteredGenres.filter((g) =>
              isFeaturedOriginalKind(String(g.kind)),
            );
            const filteredClassics = filteredGenres.filter(
              (g) => !isFeaturedOriginalKind(String(g.kind)),
            );
            const totalOriginalsCount = genrePlaques.filter((g) =>
              isFeaturedOriginalKind(String(g.kind)),
            ).length;
            const totalClassicsCount = genrePlaques.length - totalOriginalsCount;

            const renderGenreCard = (genre: HydratedGenreTrophy, isOrig: boolean) => {
              const nextTier = getNextActiveTier(genre);
              const isSelected = selected?.scope === 'genre' && selected.kind === genre.kind;
              return (
                <button
                  key={genre.kind}
                  type="button"
                  className="tc-genre-card"
                  data-trophy-kind={genre.kind}
                  data-original={isOrig ? 'true' : 'false'}
                  data-highest-tier={genre.highestTier}
                  data-selected={isSelected ? 'true' : 'false'}
                  aria-pressed={isSelected}
                  onClick={() => {
                    onPlayFoley?.('hint_rustle');
                    setSelected(isSelected ? null : { scope: 'genre', kind: genre.kind });
                  }}
                >
                  <span className="tc-genre-top">
                    <TrophyMedallionSvg tier={genre.highestTier} size={32} decorative />
                    <TierTrioPips
                      bronzeUnlocked={genre.bronze.unlocked}
                      silverUnlocked={genre.silver.unlocked}
                      goldUnlocked={genre.gold.unlocked}
                      size={12}
                    />
                  </span>
                  {isOrig && <span className="tc-original-kicker">★ ONLY HERE</span>}
                  <span className="tc-genre-name">{genre.displayName}</span>
                  <span
                    className="tc-genre-progress fb-tabular"
                    data-complete={nextTier === null ? 'true' : 'false'}
                  >
                    {nextTier
                      ? `${nextTier.progressCurrent}/${nextTier.progressTarget} → ${TIER_DISPLAY_LABEL[nextTier.tier]}`
                      : '✦ Solid Gold'}
                  </span>
                </button>
              );
            };

            return (
              <>
                {filteredOriginals.length > 0 && (
                  <div className="tc-section tc-section--originals">
                    <div className="tc-section-head">
                      <h4 className="tc-section-title">★ Original Puzzles</h4>
                      <span className="tc-section-meta fb-tabular">
                        {filteredOriginals.length} of {totalOriginalsCount} Only Here
                      </span>
                    </div>
                    <div className="tc-genre-grid" data-testid="trophy-originals-grid">
                      {filteredOriginals.map((genre) => renderGenreCard(genre, true))}
                    </div>
                  </div>
                )}

                {filteredClassics.length > 0 && (
                  <div className="tc-section">
                    <div className="tc-section-head">
                      <h4 className="tc-section-title">
                        {totalOriginalsCount > 0 ? 'Classic Puzzle Books' : uiCopy.genreSectionTitle}
                      </h4>
                      <span className="tc-section-meta fb-tabular">
                        {filteredClassics.length} of {totalClassicsCount} Disciplines
                      </span>
                    </div>
                    <div className="tc-genre-grid" data-testid="trophy-genre-grid">
                      {filteredClassics.map((genre) => renderGenreCard(genre, false))}
                    </div>
                  </div>
                )}
              </>
            );
          })()}
        </>
      )}
    </section>
  );
};
