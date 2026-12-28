/**
 * Back-Cover Keepsake & Progress Folio for THE GRAND MINIATURE.
 * Accessible from Cover and TOC:
 *  - Unlocks illustrated Issue Master Solver Certificate & Gold-Vermilion Wax Seal at 100% completion
 *  - Displays Studio Keepsake Thumbnail progress for Issue No. 1 dot-to-dot / coloring plates
 *  - Renders miniature genre-tinted SOLVED seals, play ledger, and Dog-Ear Bookmark quick-jumps
 * Zero SaaS cards, zero <13px labels, zero ellipsis truncation.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { FoleyCueId, FoleyPlayOptions } from '../contracts/audio';
import {
  resolveAssetUrl,
  type ColoringSwatch,
  type PuzzleKind,
  type VolumeManifest,
  type VolumePageRef,
} from '../contracts/puzzle';
import type { TrophyEvaluationSnapshot } from '../puzzles/shared/trophyEngine';
import { TrophyCabinetPanel } from '../ui/TrophyCabinetPanel';
import type { CrossVolumePageEntry } from './curatedPlaylists';
import { getGenreTheme } from './genreTheme';
import {
  ISSUE_SHELF_COPY,
  getAnthologyUpcomingEditions,
  getArcadeVolumeMeta,
  getIssueRomanNumeral,
  getIssueShelfEntry,
  getVerifiedShelfCoverUrl,
  isArcadeVolume,
} from './issueShelfCopy';
import {
  EXPANDED_COLLECTOR_AWARDS_CATALOG,
  KEEPSAKE_AWARDS_CATALOG,
  evaluateExpandedCollectorAwards,
  evaluateKeepsakeAwards,
  getLegibleParchmentInk,
  type EvaluatedKeepsakeAward,
} from './keepsakeAwards';
import {
  isOriginalsVolume,
  resolveVolumeThumbSrcSet,
  resolveVolumeThumbUrl,
  type LibraryVolumeRef,
} from './libraryCatalog';
import {
  countSolvedPagesForVolume,
  isPageStamped,
  loadBookSave,
  type PageSaveRecord,
} from './storage';
import {
  findPageForBrassSeal,
  formatFullIssueHonorsLabel,
  getDynamicIssuePageCount,
  getOrderedDialSeals,
  getVolumeMarginaliaAndVault,
} from './vaultContent';

export interface MetaVaultSymbol {
  /** Collectible icon / sigil earned by solving this page */
  glyph: string;
  /** Short secret key token or letter revealed inside the back-cover vault */
  codeToken: string;
  /** Optional fragment caption shown once unlocked */
  clueFragment?: string;
}

export interface KeepsakeDrawerProps {
  manifest: VolumeManifest;
  puzzles: Record<string, PageSaveRecord<unknown>>;
  bookmarks: Record<string, boolean>;
  /** Optional cached puzzle JSON map (used to resolve dynamic completedInkUrl / palette) */
  puzzleCache?: Record<string, unknown>;
  /** Optional per-page secret symbols for the Back-Cover Meta-Puzzle Vault */
  metaSymbols?: Record<string, MetaVaultSymbol>;
  /** Published anthology volumes from library.json (activates Royal Collector's Shelf buttons only when live!) */
  publishedVolumes?: LibraryVolumeRef[];
  /** Loaded cross-volume page entries powering the All-Volumes Hand-Colored Keepsakes Gallery */
  allVolumeEntries?: CrossVolumePageEntry[];
  /** Loaded manifests keyed by volumeId powering exact cross-volume Almanac Ledger tallies */
  loadedVolumeManifests?: Record<string, VolumeManifest>;
  activeVolumeId?: string;
  onSelectVolume?: (volumeId: string) => void;
  /** Optional handler fired when tapping a volume row in the Almanac Progress Ledger (opens that volume's Gallery) */
  onOpenAlmanacVolume?: (volumeId: string) => void;
  /** Optional handler fired from Custom Folio Press CTA (jumps straight to Gallery with Pick ▾ drawer open!) */
  onOpenCustomFolio?: () => void;
  /** Whether the Watchmaker's Back-Cover Meta-Vault riddle has already been cracked */
  vaultCracked?: boolean;
  /** True when the player has blended art with Paper Smudger or Colorless Blender Marker */
  blenderToolUsed?: boolean;
  /** Count of puzzles solved in the current sitting (for Midnight Chime Streak award) */
  sessionSolvedCount?: number;
  /** Permanently latched Collector Stamp IDs persisted across reloads */
  earnedStampIds?: readonly string[];
  /** Optional celebratory chime callback triggered once when opening an unsealed 5/5 Vault */
  onVaultUnsealedOpen?: () => void;
  /** Optional callback fired when player taps the 5-letter riddle to crack a Back-Cover Vault (passes target volumeId) */
  onVaultCracked?: (targetVolumeId?: string) => void;
  /** Live 120-Medallion Trophy Cabinet snapshot (enables 3-tab drawer with Trophies as Tab 1 default!) */
  trophySnapshot?: TrophyEvaluationSnapshot | null;
  /** Initial active tab inside the 3-tab drawer (defaults to 'trophies' whenever trophySnapshot is provided) */
  initialDrawerTab?: 'trophies' | 'stamps' | 'vaults';
  /** Optional deep-link family ID focused when opening directly from a live Trophy Unlock Toast */
  initialFocusedTrophyFamilyId?: string | null;
  /** Canonical unified Books-of-Puzzles totals for crisp 1-line Stamps tab header */
  anthologyBookCount?: number;
  anthologySolvedCount?: number;
  anthologyTotalCount?: number;
  /** Optional jump handler from an inspected genre trophy plaque directly into that Book */
  onJumpToGenreBook?: (kind: PuzzleKind | 'maze' | 'zip') => void;
  /** Optional tactile foley trigger for brass dial taps */
  onPlayFoley?: (cue: FoleyCueId, options?: FoleyPlayOptions) => void;
  onSelectPage: (page: VolumePageRef, targetVolumeId?: string) => void;
  onClose: () => void;
}

/** Engraved 8-tooth Watchmaker's Gear-Glyph SVG for unlocked Meta-Puzzle Vault seals */
const WatchmakerGearGlyph: React.FC<{ inkHex: string; glyph: string; engaged?: boolean }> = ({
  inkHex,
  glyph,
  engaged = false,
}) => (
  <svg
    className="fb-vault-gear-svg"
    viewBox="0 0 44 44"
    width="40"
    height="40"
    aria-hidden="true"
  >
    {/* 8 precision watchmaker gear teeth */}
    {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
      <rect
        key={deg}
        x="19.5"
        y="1.5"
        width="5"
        height="5.5"
        rx="0.8"
        fill={engaged ? '#C23B2B' : '#9A7228'}
        transform={`rotate(${deg} 22 22)`}
      />
    ))}
    {/* Outer engraved brass bezel & inner jewel ring */}
    <circle
      cx="22"
      cy="22"
      r="16.2"
      fill={engaged ? '#FBF1D4' : '#FFFDF8'}
      stroke={engaged ? '#C23B2B' : '#9A7228'}
      strokeWidth={engaged ? '2' : '1.6'}
    />
    <circle
      cx="22"
      cy="22"
      r="13.2"
      fill="none"
      stroke={engaged ? '#C23B2B' : inkHex}
      strokeWidth="1.2"
      strokeDasharray="3 1.5"
    />
    <text
      x="22"
      y="27"
      textAnchor="middle"
      fill={engaged ? '#C23B2B' : '#1C1B19'}
      fontFamily="'Fraunces Variable', 'Fraunces', Georgia, serif"
      fontSize="16"
      fontWeight="800"
    >
      {glyph}
    </text>
  </svg>
);

/** Engraved Golden Collector Keepsake Stamp SVG unlocked when an issue's 5-letter Back-Cover Vault chimes (Vol 1..10: CHIME..MIRTH) */
const GoldenEscapementStamp: React.FC<{
  label: string;
  answerWord?: string;
  issueNumber?: number;
}> = ({ label, answerWord = 'CHIME', issueNumber = 1 }) => {
  const centerEmblem =
    issueNumber === 2
      ? 'N·E·S'
      : issueNumber === 3
        ? '4 / 4'
        : issueNumber === 4
          ? 'NO. 04'
          : issueNumber === 5
            ? 'DOME'
            : issueNumber === 6
              ? 'PRISM'
              : issueNumber === 7
                ? '3 / 4'
                : issueNumber === 8
                  ? 'NO. 08'
                  : issueNumber === 9
                    ? 'NO. 09'
                    : issueNumber === 10
                      ? 'NO. 10'
                      : '12:15';
  // Sprint 5 SVG chord clearance lock: keep inner medallion header <= 11 chars (or step fontSize to 5.8) so 0 glyphs touch the r=28 ring!
  const shortHeader =
    issueNumber === 2
      ? 'ASTROLABE'
      : issueNumber === 3
        ? 'NEEDLE'
        : issueNumber === 4
          ? 'TICKET'
          : issueNumber === 5
            ? 'GLASSHOUSE'
            : issueNumber === 6
              ? 'FRESNEL'
              : issueNumber === 7
                ? 'BATON'
                : issueNumber === 8
                  ? 'CROISSANT'
                  : issueNumber === 9
                    ? 'SNOWGLOBE'
                    : issueNumber === 10
                      ? 'CAROUSEL'
                      : label.length > 11
                        ? 'ESCAPEMENT'
                        : label;
  return (
    <svg
      className="fb-escapement-stamp-svg"
      viewBox="0 0 112 112"
      width="96"
      height="96"
      aria-hidden="true"
    >
      {/* 12 precision ratchet escapement teeth */}
      {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
        <polygon
          key={deg}
          points="53,3 59,3 61,11 51,11"
          fill="#D49A2A"
          stroke="#1C1B19"
          strokeWidth="1"
          transform={`rotate(${deg} 56 56)`}
        />
      ))}
      {/* Outer brass gear ring & ruby jewel track */}
      <circle cx="56" cy="56" r="44" fill="#FBF3DC" stroke="#9A7228" strokeWidth="2.4" />
      <circle cx="56" cy="56" r="38" fill="none" stroke="#C23B2B" strokeWidth="1.4" strokeDasharray="5 2" />
      {/* Four engraved brass clockwork spokes */}
      <line x1="56" y1="18" x2="56" y2="94" stroke="#9A7228" strokeWidth="1.2" opacity="0.45" />
      <line x1="18" y1="56" x2="94" y2="56" stroke="#9A7228" strokeWidth="1.2" opacity="0.45" />
      {/* Inner parchment medallion */}
      <circle cx="56" cy="56" r="28" fill="#FFFDF8" stroke="#1C1B19" strokeWidth="1.4" />
      <circle cx="56" cy="24" r="3.2" fill="#C23B2B" />
      <text
        x="56"
        y="45"
        textAnchor="middle"
        fill="#735318"
        fontFamily="'IBM Plex Sans', sans-serif"
        fontSize={shortHeader.length > 10 ? '5.8' : '6.6'}
        fontWeight="700"
        letterSpacing="0.45"
      >
        {shortHeader}
      </text>
      <text
        x="56"
        y="62"
        textAnchor="middle"
        fill="#C23B2B"
        fontFamily="'Fraunces Variable', 'Fraunces', Georgia, serif"
        fontSize="15"
        fontWeight="800"
        letterSpacing="0.5"
      >
        {centerEmblem}
      </text>
      <text
        x="56"
        y="75"
        textAnchor="middle"
        fill="#1C1B19"
        fontFamily="'IBM Plex Sans', sans-serif"
        fontSize="9"
        fontWeight="700"
        letterSpacing="1.6"
      >
        {answerWord}
      </text>
    </svg>
  );
};

/** Engraved Circular Brass Wax-and-Ink Collector Stamp Medallion (12 bespoke geometric motifs, zero emojis!) */
const CollectorStampMedallion: React.FC<{
  award: EvaluatedKeepsakeAward;
}> = ({ award }) => {
  const { stamp, unlocked } = award;
  const bezelColor = unlocked ? '#D49A2A' : '#9B8F78';
  const waxFill = unlocked ? stamp.accentHex : '#EFE8D7';
  const motifStroke = unlocked ? stamp.textOnAccentHex : '#7C7260';

  const renderMotif = () => {
    switch (stamp.id) {
      case 'award-01-first-stamp':
        // Open pocket folio with fresh wax press
        return (
          <g stroke={motifStroke} strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M16 21 Q22 19 28 22 Q34 19 40 21 V36 Q34 34 28 37 Q22 34 16 36 Z" />
            <line x1="28" y1="22" x2="28" y2="37" />
            <circle cx="34" cy="28" r="2.2" fill={motifStroke} />
          </g>
        );
      case 'award-02-zero-hint':
        // Precision watchmaker calipers & escapement crown
        return (
          <g stroke={motifStroke} strokeWidth="1.6" fill="none" strokeLinecap="round">
            <circle cx="28" cy="20" r="3" />
            <path d="M26 23 L19 37 M30 23 L37 37" />
            <path d="M21 31 Q28 35 35 31" />
          </g>
        );
      case 'award-03-glass-artisan':
        // Gothic stained-glass arch window with leading mullions
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinejoin="round">
            <path d="M19 37 V26 Q19 18 28 15 Q37 18 37 26 V37 Z" />
            <line x1="28" y1="15" x2="28" y2="37" />
            <line x1="19" y1="27" x2="37" y2="27" />
            <circle cx="28" cy="22" r="2.2" />
          </g>
        );
      case 'award-04-piano-eagle':
        // Watchmaker's loupe framing concert piano harp strings
        return (
          <g stroke={motifStroke} strokeWidth="1.6" fill="none" strokeLinecap="round">
            <circle cx="26" cy="26" r="8.5" />
            <line x1="32.5" y1="32.5" x2="39" y2="39" strokeWidth="2.4" />
            <line x1="22" y1="22" x2="22" y2="30" strokeWidth="1.2" />
            <line x1="26" y1="20" x2="26" y2="31" strokeWidth="1.2" />
            <line x1="30" y1="22" x2="30" y2="29" strokeWidth="1.2" />
          </g>
        );
      case 'award-05-octopus-dodger':
        // Ringmaster's brass-trimmed top hat above 6 held bolts
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinejoin="round">
            <path d="M21 29 L22.5 18 H33.5 L35 29" />
            <line x1="17" y1="29" x2="39" y2="29" strokeWidth="2" />
            {[19, 22.6, 26.2, 29.8, 33.4, 37].map((x) => (
              <circle key={x} cx={x} cy="35" r="1.3" fill={motifStroke} stroke="none" />
            ))}
          </g>
        );
      case 'award-06-vault-cracker':
        // Golden belltower chiming at 12:15
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 35 H35 L33 24 Q33 18 28 16 Q23 18 23 24 Z" />
            <circle cx="28" cy="37.5" r="1.8" fill={motifStroke} stroke="none" />
            <path d="M16 24 Q14 27 16 30 M40 24 Q42 27 40 30" />
          </g>
        );
      case 'award-07-full-issue':
        // Laurel-wreathed pocket watch showing 12:15 sharp
        return (
          <g stroke={motifStroke} strokeWidth="1.6" fill="none" strokeLinecap="round">
            <circle cx="28" cy="29" r="9.5" />
            <path d="M25 18 H31 M28 18 V19.5" />
            <line x1="28" y1="29" x2="28" y2="23" strokeWidth="1.8" />
            <line x1="28" y1="29" x2="34" y2="29" strokeWidth="1.8" />
          </g>
        );
      case 'award-08-blender-virtuoso':
        // Crossed paper tortillon & blender over prism diamond
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <polygon points="28,16 37,28 28,40 19,28" opacity="0.55" />
            <line x1="18" y1="36" x2="37" y2="19" strokeWidth="2.1" />
            <line x1="19" y1="20" x2="36" y2="36" strokeWidth="1.7" />
          </g>
        );
      case 'award-09-midnight-streak':
        // Crescent moon cradling five gleaming pendulum weights
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinecap="round">
            <path d="M32 17 A9 9 0 1 0 36 33 A7 7 0 1 1 32 17 Z" />
            {[21, 24.5, 28, 31.5, 35].map((x) => (
              <circle key={x} cx={x} cy="37" r="1.35" fill={motifStroke} stroke="none" />
            ))}
          </g>
        );
      case 'award-10-replay-enthusiast':
        // Double-winding brass pocket key encircled by fleuron stars
        return (
          <g stroke={motifStroke} strokeWidth="1.6" fill="none" strokeLinecap="round">
            <circle cx="22" cy="28" r="5" />
            <line x1="27" y1="28" x2="39" y2="28" />
            <line x1="34" y1="28" x2="34" y2="33" />
            <line x1="38" y1="28" x2="38" y2="32" />
          </g>
        );
      case 'award-11-murdle-inspector':
        // Monocled watchmaker crest & miniature wrench
        return (
          <g stroke={motifStroke} strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="24" cy="25" r="6.5" />
            <path d="M29 30 Q33 34 34 39" strokeDasharray="2 2" />
            <path d="M34 18 L39 23 M33 23 L38 18" />
          </g>
        );
      case 'award-13-harbor-skipper':
        // Miniature brass compass rose & bottle-clipper sails
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18 33 Q28 38 38 33 L35 37 H21 Z" />
            <line x1="28" y1="16" x2="28" y2="33" />
            <polygon points="28,17 36,29 28,29" />
            <polygon points="28,20 21,29 28,29" />
          </g>
        );
      case 'award-14-bridge-builder':
        // Arched Alpine viaduct linking twin numbered hubs
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="18" cy="27" r="3.5" />
            <circle cx="38" cy="27" r="3.5" />
            <line x1="21.5" y1="25.5" x2="34.5" y2="25.5" />
            <line x1="21.5" y1="28.5" x2="34.5" y2="28.5" />
            <path d="M18 35 Q28 28 38 35" />
          </g>
        );
      case 'award-15-gilded-arithmetist':
        // Brass balance scale framed by + and x
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <line x1="28" y1="16" x2="28" y2="38" />
            <line x1="17" y1="22" x2="39" y2="22" />
            <path d="M17 22 L14 30 H20 Z" />
            <path d="M39 22 L36 30 H42 Z" />
            <line x1="23" y1="38" x2="33" y2="38" />
          </g>
        );
      case 'award-16-lantern-keeper':
        // Faceted corridor lantern radiating four crisp golden beams
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <polygon points="28,17 34,24 32,34 24,34 22,24" />
            <line x1="28" y1="13" x2="28" y2="16" />
            <line x1="15" y1="27" x2="19" y2="27" />
            <line x1="37" y1="27" x2="41" y2="27" />
            <line x1="28" y1="37" x2="28" y2="40" />
          </g>
        );
      case 'award-17-cross-wordle-ace':
        // Interlocking waffle-grid serving tray
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinejoin="round">
            <rect x="17" y="17" width="22" height="22" rx="2" />
            <line x1="24.3" y1="17" x2="24.3" y2="39" />
            <line x1="31.6" y1="17" x2="31.6" y2="39" />
            <line x1="17" y1="24.3" x2="39" y2="24.3" />
            <line x1="17" y1="31.6" x2="39" y2="31.6" />
          </g>
        );
      case 'award-18-jumble-wit':
        // Four aligned rotary brass letter tumblers
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinecap="round">
            <rect x="15" y="21" width="6" height="14" rx="1.5" />
            <rect x="22" y="21" width="6" height="14" rx="1.5" />
            <rect x="29" y="21" width="6" height="14" rx="1.5" />
            <rect x="36" y="21" width="5" height="14" rx="1.5" />
          </g>
        );
      case 'award-19-filigree-smith':
        // Continuous golden wire loop encircling four watch pins
        return (
          <g stroke={motifStroke} strokeWidth="1.6" fill="none" strokeLinejoin="round">
            <path d="M19 21 H31 V27 H37 V35 H25 V29 H19 Z" />
            <circle cx="22" cy="24" r="1.2" fill={motifStroke} stroke="none" />
            <circle cx="34" cy="24" r="1.2" fill={motifStroke} stroke="none" />
            <circle cx="22" cy="32" r="1.2" fill={motifStroke} stroke="none" />
            <circle cx="34" cy="32" r="1.2" fill={motifStroke} stroke="none" />
          </g>
        );
      case 'award-20-golden-weaver':
        // Gilded embroidery needle trailing a glowing silk S-curve
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinecap="round">
            <line x1="17" y1="36" x2="36" y2="17" strokeWidth="2" />
            <path d="M18 22 C24 18, 24 31, 31 28 C35 26, 37 31, 39 35" />
          </g>
        );
      case 'award-21-kakuro-treasurer':
        // Diagonal-split brass ledger square
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinejoin="round">
            <rect x="17" y="17" width="22" height="22" />
            <line x1="17" y1="17" x2="39" y2="39" />
            <circle cx="32.5" cy="23.5" r="2" />
            <circle cx="23.5" cy="32.5" r="2" />
          </g>
        );
      case 'award-22-playlist-curator':
        // Pocket anthology with flowing silk ribbon bookmark
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinejoin="round">
            <rect x="18" y="16" width="20" height="23" rx="1.5" />
            <line x1="22" y1="16" x2="22" y2="39" />
            <path d="M30 16 V31 L33 28.5 L36 31 V16" />
          </g>
        );
      case 'award-23-folio-antiquarian':
        // Trio of interlocking skeleton keys
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinecap="round">
            <circle cx="28" cy="21" r="4.5" />
            <line x1="28" y1="25.5" x2="28" y2="39" />
            <line x1="28" y1="33" x2="33" y2="33" />
            <line x1="28" y1="37" x2="32" y2="37" />
            <path d="M23 24 L17 34 M33 24 L39 34" />
          </g>
        );
      case 'award-24-grand-omnibus':
        // Five fanned folio book spines crowned by a 4-point star
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M16 36 L19 23 M22 37 L23.5 22 M28 37 V21 M34 37 L32.5 22 M40 36 L37 23" />
            <path d="M28 13 L29.4 16.2 L32.6 17.5 L29.4 18.8 L28 21.6 L26.6 18.8 L23.4 17.5 L26.6 16.2 Z" />
          </g>
        );
      case 'award-25-conservatory-virtuoso':
        // Engraved brass morning-glory gramophone horn + turntable box
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <rect x="18" y="32" width="16" height="6" rx="1" />
            <path d="M22 32 V26 Q22 20 30 18 L38 15 Q39 22 34 27 L25 28" />
            <ellipse cx="36.5" cy="20.5" rx="2.8" ry="5.5" transform="rotate(-18 36.5 20.5)" />
          </g>
        );
      case 'award-26-conservatory-vault':
        // Antique pyramid brass metronome with swinging pendulum
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <polygon points="28,15 37,38 19,38" />
            <line x1="21" y1="32" x2="35" y2="32" />
            <line x1="28" y1="35" x2="35" y2="19" strokeWidth="1.7" />
            <circle cx="33.5" cy="22.5" r="2" fill={motifStroke} stroke="none" />
          </g>
        );
      case 'award-27-glass-dragonfly-painter':
        // Symmetrical clockwork stained-glass dragonfly
        return (
          <g stroke={motifStroke} strokeWidth="1.45" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <line x1="28" y1="16" x2="28" y2="39" strokeWidth="1.8" />
            <circle cx="28" cy="18" r="2.2" />
            <path d="M28 22 C22 17, 15 19, 16 24 C17 27, 23 26, 28 24" />
            <path d="M28 22 C34 17, 41 19, 40 24 C39 27, 33 26, 28 24" />
            <path d="M28 26 C23 26, 17 29, 19 32 C21 34, 25 31, 28 28" />
            <path d="M28 26 C33 26, 39 29, 37 32 C35 34, 31 31, 28 28" />
          </g>
        );
      case 'award-28-apothecary-hawkeye':
        // Engraved apothecary bottle & jeweler loupe
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <rect x="20" y="16" width="6" height="3.5" rx="0.8" />
            <path d="M21 19.5 V23 L17.5 27.5 V37 H28.5 V27.5 L25 23 V19.5" />
            <circle cx="34" cy="27" r="5" />
            <line x1="37.5" y1="30.5" x2="40.5" y2="35" strokeWidth="1.8" />
          </g>
        );
      case 'award-29-jazz-maestra-encore':
        // Concentric vinyl record & brass tonearm
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinecap="round">
            <circle cx="26.5" cy="27.5" r="10.5" />
            <circle cx="26.5" cy="27.5" r="6.2" strokeDasharray="5 3" />
            <circle cx="26.5" cy="27.5" r="2.2" fill={motifStroke} stroke="none" />
            <path d="M39 18 L38 29 L33.5 32.5" strokeWidth="1.7" />
          </g>
        );
      case 'award-30-arcade2-trailblazer':
        // Eight-point brass compass gear star
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinejoin="round">
            <polygon points="28,15 30.8,23.5 39.5,20.5 33,27.5 40,31 31.5,32 33.5,39.5 28,33.5 22.5,39.5 24.5,32 16,31 23,27.5 16.5,20.5 25.2,23.5" />
            <circle cx="28" cy="27.5" r="2.6" fill={motifStroke} stroke="none" />
          </g>
        );
      case 'award-31-logic-architect':
        // Architectural drafting set-square & brass dividers
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <polygon points="17,37 17,17 38,37" />
            <polygon points="20.5,33.5 20.5,24.5 29.5,33.5" />
            <path d="M29 16 L36 30 M29 16 L24 27" />
            <circle cx="29" cy="16" r="1.8" fill={motifStroke} stroke="none" />
          </g>
        );
      case 'award-32-grand-anthology-polymath':
        // Grand Anthology Polymath Crest Crown with 3 facets
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17 33 L15.5 21 L22.5 26 L28 16.5 L33.5 26 L40.5 21 L39 33 Z" />
            <line x1="17" y1="36.5" x2="39" y2="36.5" strokeWidth="1.8" />
            <circle cx="28" cy="27.5" r="2" fill={motifStroke} stroke="none" />
          </g>
        );
      case 'award-33-express-conductor':
        // Wing-crested brass conductor's cap & twin-tone whistle
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M16 26 L20 18 H36 L40 26 Z" />
            <path d="M15 26 Q28 31 41 26" strokeWidth="1.8" />
            <circle cx="28" cy="22" r="1.8" fill={motifStroke} stroke="none" />
            <rect x="22" y="33" width="12" height="4.5" rx="1.5" />
            <line x1="28" y1="33" x2="28" y2="37.5" />
          </g>
        );
      case 'award-34-dining-car-vault':
        // Perforated Art-Deco golden express ticket with side punch notches
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M16 20 H40 V25 A3 3 0 0 0 40 31 V36 H16 V31 A3 3 0 0 0 16 25 Z" />
            <line x1="22" y1="20" x2="22" y2="36" strokeDasharray="2 2" />
            <polygon points="31,24.5 32.3,27.3 35.3,27.6 33,29.5 33.7,32.5 31,31 28.3,32.5 29,29.5 26.7,27.6 29.7,27.3" />
          </g>
        );
      case 'award-35-art-deco-plate-artist':
        // Symmetrical Art-Deco sunburst arch framed in stained-glass ribs
        return (
          <g stroke={motifStroke} strokeWidth="1.45" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17 37 V27 A11 11 0 0 1 39 27 V37 Z" />
            <path d="M21 37 V28 A7 7 0 0 1 35 28 V37" />
            <line x1="28" y1="16" x2="28" y2="37" />
            <line x1="18.5" y1="22" x2="28" y2="28" />
            <line x1="37.5" y1="22" x2="28" y2="28" />
          </g>
        );
      case 'award-36-express-hawkeye':
        // Domed silver dining cloche inspected through a watchmaker loupe
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17 31 A11 11 0 0 1 39 31 Z" />
            <line x1="15" y1="34" x2="41" y2="34" strokeWidth="1.8" />
            <circle cx="28" cy="18.5" r="2" />
            <circle cx="34.5" cy="25.5" r="4.2" />
            <line x1="37.6" y1="28.6" x2="40.5" y2="32" strokeWidth="1.7" />
          </g>
        );
      case 'award-37-cloud-top-botanist':
        // Ribbed glasshouse observatory dome over cloud-deck arc + zenith star
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M16 34 A12 12 0 0 1 40 34 Z" />
            <path d="M22 34 A6 12 0 0 1 28 22 A6 12 0 0 1 34 34" />
            <line x1="28" y1="22" x2="28" y2="34" />
            <path d="M15 38 Q21 35 28 38 Q35 41 41 38" />
            <circle cx="28" cy="17.5" r="1.7" fill={motifStroke} stroke="none" />
          </g>
        );
      case 'award-38-observatory-vault':
        // Ornate brass skylight turn-key with star-notched bit (zero password letters!)
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="23" cy="26" r="5.5" />
            <circle cx="23" cy="26" r="2.1" />
            <line x1="28.5" y1="26" x2="40" y2="26" />
            <line x1="35" y1="26" x2="35" y2="31" />
            <line x1="39" y1="26" x2="39" y2="30" />
          </g>
        );
      case 'award-39-celestial-plate-artist':
        // Concentric brass astrolabe ring with diagonal alidade rule & star dots
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="28" cy="28" r="10.5" />
            <circle cx="28" cy="28" r="6" strokeDasharray="2.5 2" />
            <line x1="19" y1="35" x2="37" y2="21" />
            <circle cx="28" cy="28" r="1.8" fill={motifStroke} stroke="none" />
            <circle cx="24" cy="23.5" r="1.2" fill={motifStroke} stroke="none" />
            <circle cx="32.5" cy="32" r="1.2" fill={motifStroke} stroke="none" />
          </g>
        );
      case 'award-40-skyline-hawkeye':
        // Angled brass refractor telescope mounted on a tripod with objective glint
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18 29 L36 20 L38 24 L20 33 Z" />
            <line x1="28" y1="29" x2="23" y2="39" />
            <line x1="28" y1="29" x2="33" y2="39" />
            <line x1="28" y1="29" x2="28" y2="38.5" />
            <circle cx="39.5" cy="18.5" r="1.5" fill={motifStroke} stroke="none" />
          </g>
        );
      case 'award-41-sunken-archivist':
        // Engraved brass diving-bell helmet framing a chambered nautilus spiral
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 34 V26 A9 9 0 0 1 37 26 V34 Z" />
            <line x1="16" y1="34" x2="40" y2="34" />
            <circle cx="28" cy="27" r="4.5" />
            <path d="M28 24.5 A2.5 2.5 0 1 1 25.8 28.2" />
            <line x1="28" y1="14.5" x2="28" y2="17" />
          </g>
        );
      case 'award-42-fresnel-keeper':
        // Concentric Fresnel glass lens rings encircling Keeper's bronze key (zero vault words!)
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="28" cy="28" r="11" />
            <circle cx="28" cy="28" r="7" strokeDasharray="3 2" />
            <circle cx="25" cy="28" r="2.6" />
            <line x1="27.6" y1="28" x2="35.5" y2="28" />
            <line x1="32.5" y1="28" x2="32.5" y2="31.5" />
            <line x1="35" y1="28" x2="35" y2="30.8" />
          </g>
        );
      case 'award-43-fresnel-study-plate':
        // Watchmaker's brass loupe highlighting a miniature sextant arc & sea-star
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="26" cy="26" r="8.5" />
            <line x1="32.2" y1="32.2" x2="39" y2="39" strokeWidth="2.1" />
            <path d="M21 29 L26 20 L31 29" />
            <path d="M22.2 27.2 Q26 29.5 29.8 27.2" />
            <circle cx="26" cy="20" r="1.4" fill={motifStroke} stroke="none" />
          </g>
        );
      case 'award-44-trophy-pioneer':
        // Laurel-wreathed walnut cabinet medallion tray with three stepped stars
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 37 C15 32 15 24 20 19" />
            <path d="M37 37 C41 32 41 24 36 19" />
            <polygon points="28,18 29.4,21.2 32.8,21.5 30.2,23.7 31,27 28,25.2 25,27 25.8,23.7 23.2,21.5 26.6,21.2" />
            <circle cx="22.5" cy="32" r="1.6" fill={motifStroke} stroke="none" />
            <circle cx="28" cy="30.5" r="1.8" fill={motifStroke} stroke="none" />
            <circle cx="33.5" cy="32" r="1.6" fill={motifStroke} stroke="none" />
          </g>
        );
      case 'award-12-connections-master':
      default:
        // Four interlocked jewel letterpress blocks in symmetrical diamond
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinejoin="round">
            <polygon points="28,15 34,21 28,27 22,21" />
            <polygon points="35,22 41,28 35,34 29,28" />
            <polygon points="28,29 34,35 28,41 22,35" />
            <polygon points="21,22 27,28 21,34 15,28" />
          </g>
        );
    }
  };

  return (
    <svg
      className="fb-award-medallion-svg"
      viewBox="0 0 56 64"
      width="50"
      height="58"
      aria-hidden="true"
    >
      {/* Twin narrow cloth ribbons beneath unlocked seal */}
      {unlocked && (
        <g opacity="0.92">
          <polygon
            points="18,44 26,44 23,62 19,57 14,61"
            fill={stamp.accentHex}
            stroke="#1C1B19"
            strokeWidth="0.9"
          />
          <polygon
            points="30,44 38,44 42,61 37,57 33,62"
            fill="#D49A2A"
            stroke="#1C1B19"
            strokeWidth="0.9"
          />
        </g>
      )}
      {/* 12 subtle watchmaker bezel notches */}
      {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
        <rect
          key={deg}
          x="26.4"
          y="2.2"
          width="3.2"
          height="4.2"
          rx="0.6"
          fill={bezelColor}
          opacity={unlocked ? 0.95 : 0.45}
          transform={`rotate(${deg} 28 28)`}
        />
      ))}
      {/* Outer engraved brass bezel */}
      <circle
        cx="28"
        cy="28"
        r="21.5"
        fill={unlocked ? '#F6DFA8' : '#F4EFE3'}
        stroke={bezelColor}
        strokeWidth={unlocked ? '1.9' : '1.4'}
        strokeDasharray={unlocked ? undefined : '4 2.5'}
      />
      {/* Inner colored wax-and-ink disc */}
      <circle
        cx="28"
        cy="28"
        r="17.8"
        fill={waxFill}
        stroke={unlocked ? '#1C1B19' : '#B9AE96'}
        strokeWidth="1.1"
      />
      <circle
        cx="28"
        cy="28"
        r="15.2"
        fill="none"
        stroke={unlocked ? motifStroke : '#B9AE96'}
        strokeWidth="0.7"
        strokeDasharray="2.5 2"
        opacity={unlocked ? 0.55 : 0.4}
      />
      {/* Bespoke geometric motif */}
      <g opacity={unlocked ? 1 : 0.48}>{renderMotif()}</g>
    </svg>
  );
};

const STAMP_TILTS = [-7, 5, -5, 6, -6, 4];

const FALLBACK_STUDIO_PALETTE = [
  '#F0B841',
  '#C23B2B',
  '#1B6B6E',
  '#1D4E89',
  '#266541',
  '#E8833A',
  '#653C78',
  '#8F5E1E',
];

function extractStudioMediaFromPuzzle(raw: unknown): {
  inkUrl: string | null;
  paletteHexes: string[] | null;
} {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { inkUrl: null, paletteHexes: null };
  }
  const obj = raw as Record<string, unknown>;
  let inkUrl: string | null = null;
  if (typeof obj.completedInkUrl === 'string' && obj.completedInkUrl.trim().length > 0) {
    inkUrl = obj.completedInkUrl.trim();
  } else if (typeof obj.inkOverlayUrl === 'string' && obj.inkOverlayUrl.trim().length > 0) {
    inkUrl = obj.inkOverlayUrl.trim();
  } else if (
    obj.coloringPlate &&
    typeof obj.coloringPlate === 'object' &&
    typeof (obj.coloringPlate as Record<string, unknown>).inkOverlayUrl === 'string'
  ) {
    inkUrl = String((obj.coloringPlate as Record<string, unknown>).inkOverlayUrl).trim();
  }

  let paletteHexes: string[] | null = null;
  const rawPalette =
    Array.isArray(obj.palette)
      ? obj.palette
      : obj.coloringPlate &&
          typeof obj.coloringPlate === 'object' &&
          Array.isArray((obj.coloringPlate as Record<string, unknown>).palette)
        ? (obj.coloringPlate as { palette: unknown[] }).palette
        : null;

  if (rawPalette && rawPalette.length > 0) {
    const hexes = rawPalette
      .map((s) => (s && typeof s === 'object' ? (s as ColoringSwatch).hex : null))
      .filter((h): h is string => typeof h === 'string' && h.length > 0);
    if (hexes.length > 0) {
      paletteHexes = hexes;
    }
  }

  return { inkUrl, paletteHexes };
}

function formatTotalTime(totalMs: number): string {
  const totalSec = Math.max(0, Math.floor(totalMs / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return `${hrs}h ${String(mins).padStart(2, '0')}m`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatCompletedDate(iso?: string): string {
  if (!iso) return 'Verified Edition';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return 'Verified Edition';
  return dt.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

interface StudioProgressSummary {
  page: VolumePageRef;
  dotsCompleted: boolean;
  connectedCount: number;
  coloredRegionCount: number;
  usedColorIndices: number[];
  artworkDataUrl: string | null;
  solved: boolean;
  progressPercent: number;
}

function extractDataImageUrl(obj: Record<string, unknown>): string | null {
  if (typeof obj.artworkDataUrl === 'string' && obj.artworkDataUrl.startsWith('data:image/')) {
    return obj.artworkDataUrl;
  }
  return null;
}

function extractFallbackPaintDataUrl(obj: Record<string, unknown>): string | null {
  if (typeof obj.freePaintDataUrl === 'string' && obj.freePaintDataUrl.startsWith('data:image/')) {
    return obj.freePaintDataUrl;
  }
  return null;
}

function readLocalStorageArtwork(id: string): string | null {
  if (!id) return null;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(`gm_artwork_${id}`);
      if (saved && saved.startsWith('data:image/')) {
        return saved;
      }
    }
  } catch {
    // Private browsing or unavailable localStorage
  }
  return null;
}

function readCustomArtworkDataUrl(
  puzzleId: string,
  rawState: unknown,
  cachedPuzzleData?: unknown,
): string | null {
  const rec =
    rawState && typeof rawState === 'object' && !Array.isArray(rawState)
      ? (rawState as Record<string, unknown>)
      : null;
  const nestedColoringState =
    rec?.coloringState && typeof rec.coloringState === 'object' && !Array.isArray(rec.coloringState)
      ? (rec.coloringState as Record<string, unknown>)
      : null;
  const nestedColoring =
    rec?.coloring && typeof rec.coloring === 'object' && !Array.isArray(rec.coloring)
      ? (rec.coloring as Record<string, unknown>)
      : null;

  // 1. Direct composited artworkDataUrl on root, coloringState, or coloring
  if (rec) {
    const direct =
      extractDataImageUrl(rec) ??
      (nestedColoringState ? extractDataImageUrl(nestedColoringState) : null) ??
      (nestedColoring ? extractDataImageUrl(nestedColoring) : null);
    if (direct) return direct;
  }

  // 2. Persistent gm_artwork_<id> in localStorage (checking page.puzzleId plus cached puzzle.id / coloringPlate.id)
  const candidateIds = new Set<string>([puzzleId]);
  if (cachedPuzzleData && typeof cachedPuzzleData === 'object' && !Array.isArray(cachedPuzzleData)) {
    const cRec = cachedPuzzleData as Record<string, unknown>;
    if (typeof cRec.id === 'string' && cRec.id.trim()) candidateIds.add(cRec.id.trim());
    if (
      cRec.coloringPlate &&
      typeof cRec.coloringPlate === 'object' &&
      !Array.isArray(cRec.coloringPlate)
    ) {
      const plateId = (cRec.coloringPlate as Record<string, unknown>).id;
      if (typeof plateId === 'string' && plateId.trim()) candidateIds.add(plateId.trim());
    }
  }
  for (const id of candidateIds) {
    const stored = readLocalStorageArtwork(id);
    if (stored) return stored;
  }

  // 3. Fallback to raw freePaintDataUrl when composited artworkDataUrl was omitted
  if (rec) {
    const fallbackPaint =
      extractFallbackPaintDataUrl(rec) ??
      (nestedColoringState ? extractFallbackPaintDataUrl(nestedColoringState) : null) ??
      (nestedColoring ? extractFallbackPaintDataUrl(nestedColoring) : null);
    if (fallbackPaint) return fallbackPaint;
  }

  return null;
}

/** Build a clean, MIME-accurate local filename for 1-tap Save Print export (zero network calls!) */
export function buildPrintDownloadFilename(shortTitle: string, dataUrl: string): string {
  const slug =
    shortTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'keepsake-plate';
  const ext = dataUrl.startsWith('data:image/webp')
    ? 'webp'
    : dataUrl.startsWith('data:image/jpeg') || dataUrl.startsWith('data:image/jpg')
      ? 'jpg'
      : 'png';
  return `the-grand-miniature-${slug}.${ext}`;
}

export interface ArchivalPrintMeta {
  title: string;
  volumeBadge: string;
  pageNumber: number;
  accentHex?: string;
}

export const ARCHIVAL_PRINT_WIDTH = 1200;
export const ARCHIVAL_PRINT_HEIGHT = 1560;

/**
 * Pure canvas renderer for the Archival Exhibition Framed Print:
 *  - #F7F3E9 cotton-rag mat sheet with subtle linen deckle margin
 *  - Engraved charcoal (#1C1B19) + antique-brass (#9A7228) double bevel frame
 *  - Centered aspect-preserving hand-colored plate
 *  - Fraunces serif titleplate + THE GRAND MINIATURE · VOL. XX · P. XX · ROYAL POCKET PRESS colophon
 */
export function renderArchivalPrintToContext(
  ctx: CanvasRenderingContext2D,
  artworkImg: CanvasImageSource & { naturalWidth?: number; naturalHeight?: number; width?: number; height?: number },
  width: number,
  height: number,
  meta: ArchivalPrintMeta,
): void {
  const padX = Math.round(width * 0.085);
  const padTop = Math.round(height * 0.068);
  const frameW = width - padX * 2;
  const frameH = Math.round(height * 0.72);
  const innerInset = 14;
  const accent = getLegibleParchmentInk(meta.accentHex ?? '#9A7228');

  // 1. Warm cotton-rag archival paper sheet
  ctx.fillStyle = '#F7F3E9';
  ctx.fillRect(0, 0, width, height);

  // Subtle archival outer deckle hairline
  ctx.strokeStyle = 'rgba(154, 114, 40, 0.36)';
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 28, width - 56, height - 56);

  // 2. Crisp ivory mat interior & double-bevel charcoal + antique-brass frame
  ctx.fillStyle = '#FFFDF8';
  ctx.fillRect(padX, padTop, frameW, frameH);

  ctx.strokeStyle = '#1C1B19';
  ctx.lineWidth = 3;
  ctx.strokeRect(padX, padTop, frameW, frameH);

  ctx.strokeStyle = '#9A7228';
  ctx.lineWidth = 2;
  ctx.strokeRect(padX + innerInset, padTop + innerInset, frameW - innerInset * 2, frameH - innerInset * 2);

  // 3. Draw artwork centered inside the inner mat opening with aspect preservation
  const artPad = innerInset + 18;
  const boxX = padX + artPad;
  const boxY = padTop + artPad;
  const boxW = frameW - artPad * 2;
  const boxH = frameH - artPad * 2;
  const srcW = Number(artworkImg.naturalWidth || artworkImg.width || boxW);
  const srcH = Number(artworkImg.naturalHeight || artworkImg.height || boxH);
  const scale = srcW > 0 && srcH > 0 ? Math.min(boxW / srcW, boxH / srcH) : 1;
  const drawW = Math.round(srcW * scale);
  const drawH = Math.round(srcH * scale);
  const drawX = boxX + Math.round((boxW - drawW) / 2);
  const drawY = boxY + Math.round((boxH - drawH) / 2);
  ctx.drawImage(artworkImg, drawX, drawY, drawW, drawH);

  // 4. Engraved Fraunces titleplate & Royal Pocket Press colophon below the frame
  const captionTop = padTop + frameH + 54;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  // Decorative brass diamond rule
  ctx.strokeStyle = '#9A7228';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 170, captionTop - 22);
  ctx.lineTo(width / 2 + 170, captionTop - 22);
  ctx.stroke();

  ctx.fillStyle = '#1C1B19';
  ctx.font = '700 40px "Fraunces Variable", "Fraunces", Georgia, serif';
  ctx.fillText(meta.title.trim() || 'Hand-Colored Keepsake Plate', width / 2, captionTop + 26, frameW);

  const volTag = meta.volumeBadge.trim().toUpperCase();
  const pageTag = `P. ${String(meta.pageNumber).padStart(2, '0')}`;
  ctx.fillStyle = accent;
  ctx.font = '700 20px "IBM Plex Sans", system-ui, sans-serif';
  ctx.fillText(
    `THE GRAND MINIATURE  ·  ${volTag}  ·  ${pageTag}  ·  ROYAL POCKET PRESS`,
    width / 2,
    captionTop + 72,
    frameW,
  );
}

/**
 * Client-side archival framed PNG composer (zero network calls!).
 * Composites a hand-colored data URL onto a 1200×1560 #F7F3E9 cotton-rag exhibition sheet
 * with engraved Fraunces titleplate and Royal Pocket Press colophon; gracefully returns the
 * raw artworkDataUrl immediately if canvas/Image decoding is unavailable (e.g. jsdom/offline).
 */
export async function composeArchivalPrintPng(
  params: ArchivalPrintMeta & { artworkDataUrl: string },
): Promise<string> {
  const { artworkDataUrl, title, volumeBadge, pageNumber, accentHex } = params;
  const isJsdom = typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent);
  if (
    isJsdom ||
    typeof document === 'undefined' ||
    typeof Image === 'undefined' ||
    !artworkDataUrl.startsWith('data:image/')
  ) {
    return artworkDataUrl;
  }

  try {
    const canvas = document.createElement('canvas');
    canvas.width = ARCHIVAL_PRINT_WIDTH;
    canvas.height = ARCHIVAL_PRINT_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) return artworkDataUrl;

    const loadedImg = await new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      let settled = false;
      const timer = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve(null);
        }
      }, 2000);
      img.onload = () => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          resolve(img);
        }
      };
      img.onerror = () => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          resolve(null);
        }
      };
      img.src = artworkDataUrl;
    });

    if (!loadedImg) return artworkDataUrl;
    renderArchivalPrintToContext(ctx, loadedImg, canvas.width, canvas.height, {
      title,
      volumeBadge,
      pageNumber,
      accentHex,
    });
    const pngUrl = canvas.toDataURL('image/png');
    return pngUrl.startsWith('data:image/png') ? pngUrl : artworkDataUrl;
  } catch {
    return artworkDataUrl;
  }
}

/** Trigger an instant local browser download directly from an artworkDataUrl (zero network call!) */
export function triggerLocalPrintDownload(dataUrl: string, filename: string): boolean {
  if (typeof document === 'undefined' || !dataUrl.startsWith('data:image/')) {
    return false;
  }
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return true;
}

export interface CrossVolumeStudioArtwork {
  volumeId: string;
  volumeBadge: string;
  volumeAccentHex?: string;
  page: VolumePageRef;
  artworkDataUrl: string;
  solved: boolean;
}

export interface AlmanacVolumeSummary {
  volumeId: string;
  shortBadge: string;
  shortSubtitle: string;
  accentHex: string;
  solvedCount: number;
  totalPages: number;
  completionPct: number;
  isActive: boolean;
}

export interface AlmanacProgressLedger {
  volumes: AlmanacVolumeSummary[];
  grandSolved: number;
  grandTotal: number;
  grandPct: number;
}

export function formatAlmanacShortSubtitle(
  vol: LibraryVolumeRef,
  loadedManifest?: VolumeManifest | null,
): string {
  if (isArcadeVolume(vol.volumeId, vol.editionLabel)) {
    return vol.volumeId === 'arcade2' ? 'Brass Arcade II' : 'Brass Arcade';
  }
  if (isOriginalsVolume(vol.volumeId, vol.editionLabel)) {
    return 'Only Here Originals';
  }
  const raw = (vol.subtitle || loadedManifest?.subtitle || vol.title || '').trim();
  if (!raw) return `Issue ${String(vol.issueNumber).padStart(2, '0')}`;
  if (/pocket watch/i.test(raw)) return 'Pocket Watch';
  if (/archipelago/i.test(raw)) return 'Archipelago';
  if (/conservatory|gramophone/i.test(raw)) return 'Conservatory';
  if (/dining car|midnight express/i.test(raw)) return 'Dining Car';
  if (/botanical|observatory/i.test(raw)) return 'Botanical Dome';
  if (/sunken|lighthouse|library/i.test(raw)) return 'Sunken Library';
  if (/cloud|ballroom/i.test(raw)) return 'Cloud Ballroom';
  if (/boulangerie|bakery/i.test(raw)) return 'Boulangerie';
  if (/pagoda|cedar/i.test(raw)) return 'Cedar Pagoda';
  if (/carnival|carousel/i.test(raw)) return 'Grand Carnival';
  return raw.replace(/^(Inside the|The)\s+/i, '').trim() || raw;
}

export function buildAlmanacProgressLedger(params: {
  publishedVolumes?: LibraryVolumeRef[];
  loadedVolumeManifests?: Record<string, VolumeManifest>;
  currentVolumeId: string;
  currentManifest: VolumeManifest;
  currentPuzzles: Record<string, PageSaveRecord<unknown>>;
}): AlmanacProgressLedger | null {
  const {
    publishedVolumes,
    loadedVolumeManifests,
    currentVolumeId,
    currentManifest,
    currentPuzzles,
  } = params;
  if (!publishedVolumes || publishedVolumes.length <= 1) return null;

  let grandSolved = 0;
  let grandTotal = 0;

  const volumes: AlmanacVolumeSummary[] = publishedVolumes.map((vol) => {
    const isActive = vol.volumeId === currentVolumeId;
    const isArc = isArcadeVolume(vol.volumeId, vol.editionLabel);
    const volManifest = isActive ? currentManifest : loadedVolumeManifests?.[vol.volumeId];
    const shortBadge =
      vol.shortBadge ??
      (isArc ? 'Arcade' : `Vol. ${String(vol.issueNumber).padStart(2, '0')}`);
    const totalPages = volManifest?.pages.length ?? vol.pageCount ?? 0;

    const solvedCount = countSolvedPagesForVolume({
      volumeId: vol.volumeId,
      puzzles: isActive ? currentPuzzles : undefined,
      manifest: volManifest,
      fallbackPageCount: totalPages,
    });

    const completionPct = totalPages > 0 ? Math.round((solvedCount / totalPages) * 100) : 0;
    grandSolved += solvedCount;
    grandTotal += totalPages;

    return {
      volumeId: vol.volumeId,
      shortBadge,
      shortSubtitle: formatAlmanacShortSubtitle(vol, volManifest),
      accentHex: vol.accentHex ?? (isArc ? '#B87A1F' : '#1B6B6E'),
      solvedCount,
      totalPages,
      completionPct,
      isActive,
    };
  });

  const grandPct = grandTotal > 0 ? Math.round((grandSolved / grandTotal) * 100) : 0;
  return { volumes, grandSolved, grandTotal, grandPct };
}

export function inspectCrossVolumeStudioArtworks(params: {
  currentVolumeId: string;
  currentManifest: VolumeManifest;
  currentPuzzles: Record<string, PageSaveRecord<unknown>>;
  puzzleCache?: Record<string, unknown>;
  allVolumeEntries?: CrossVolumePageEntry[];
  publishedVolumes?: LibraryVolumeRef[];
}): CrossVolumeStudioArtwork[] {
  const {
    currentVolumeId,
    currentManifest,
    currentPuzzles,
    puzzleCache,
    allVolumeEntries,
    publishedVolumes,
  } = params;

  const activeVolRef = publishedVolumes?.find((v) => v.volumeId === currentVolumeId);
  const activeIsArcade = isArcadeVolume(currentVolumeId, currentManifest.editionLabel);
  const activeBadge =
    activeVolRef?.shortBadge ??
    (activeIsArcade ? 'Arcade' : `Vol. ${String(currentManifest.issueNumber).padStart(2, '0')}`);

  const candidatePool: CrossVolumePageEntry[] = [];
  const seenKeys = new Set<string>();

  const pushEntry = (entry: CrossVolumePageEntry) => {
    if (entry.page.kind !== 'dot-to-dot' && entry.page.kind !== 'coloring') return;
    const key = `${entry.volumeId}::${entry.page.puzzleId}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    candidatePool.push(entry);
  };

  if (allVolumeEntries && allVolumeEntries.length > 0) {
    for (const entry of allVolumeEntries) {
      pushEntry(entry);
    }
  }

  for (const page of currentManifest.pages) {
    pushEntry({
      volumeId: currentVolumeId,
      volumeBadge: activeBadge,
      volumeAccentHex: activeVolRef?.accentHex,
      page,
    });
  }

  const siblingSaveCache = new Map<string, Record<string, PageSaveRecord<unknown>>>();
  const results: CrossVolumeStudioArtwork[] = [];

  for (const entry of candidatePool) {
    const isCurrent = entry.volumeId === currentVolumeId;
    let env: PageSaveRecord<unknown> | undefined;
    if (isCurrent) {
      env = currentPuzzles[entry.page.puzzleId];
    } else {
      let volPuzzles = siblingSaveCache.get(entry.volumeId);
      if (!volPuzzles) {
        volPuzzles = loadBookSave(entry.volumeId).puzzles;
        siblingSaveCache.set(entry.volumeId, volPuzzles);
      }
      env = volPuzzles[entry.page.puzzleId];
    }

    const dataUrl = readCustomArtworkDataUrl(
      entry.page.puzzleId,
      env?.data,
      isCurrent ? puzzleCache?.[entry.page.puzzleId] : undefined,
    );
    if (dataUrl) {
      results.push({
        volumeId: entry.volumeId,
        volumeBadge: entry.volumeBadge,
        volumeAccentHex: entry.volumeAccentHex,
        page: entry.page,
        artworkDataUrl: dataUrl,
        solved: isPageStamped(env),
      });
    }
  }

  return results;
}

function inspectStudioProgress(
  pages: VolumePageRef[],
  puzzles: Record<string, PageSaveRecord<unknown>>,
): StudioProgressSummary | null {
  const studioPage = pages.find(
    (p) => p.kind === 'dot-to-dot' || p.kind === 'coloring',
  );
  if (!studioPage) return null;

  const env = puzzles[studioPage.puzzleId];
  const raw = env?.data;
  let dotsCompleted = false;
  let connectedCount = 0;
  let coloredRegionCount = 0;
  const usedSet = new Set<number>();

  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const rec = raw as Record<string, unknown>;
    if (typeof rec.dotsCompleted === 'boolean') dotsCompleted = rec.dotsCompleted;
    if (typeof rec.connectedCount === 'number' && Number.isFinite(rec.connectedCount)) {
      connectedCount = rec.connectedCount;
    }

    const coloringObj =
      rec.coloringState && typeof rec.coloringState === 'object'
        ? (rec.coloringState as Record<string, unknown>)
        : rec;

    if (
      coloringObj.filledRegions &&
      typeof coloringObj.filledRegions === 'object' &&
      !Array.isArray(coloringObj.filledRegions)
    ) {
      const entries = Object.values(coloringObj.filledRegions as Record<string, unknown>);
      coloredRegionCount = entries.length;
      for (const val of entries) {
        if (typeof val === 'number' && Number.isFinite(val)) {
          usedSet.add(val);
        }
      }
    }
  }

  return {
    page: studioPage,
    dotsCompleted,
    connectedCount,
    coloredRegionCount,
    usedColorIndices: Array.from(usedSet).sort((a, b) => a - b),
    artworkDataUrl: readCustomArtworkDataUrl(studioPage.puzzleId, raw),
    solved: isPageStamped(env),
    progressPercent: env?.progressPercent ?? 0,
  };
}

const ARCADE2_KEEPSAKE_META = {
  editionStamp: 'ARCADE EDITION · VOL. II',
  title: 'THE BRASS ARCADE II',
  tagline: 'Nine classic logic & word presses—420 solver-proven boards.',
  teaserNote:
    'Filigree, Golden Thread, Kakuro, Tents, Skyscrapers, Starlight, Tectonic, Hitori & Nurikabe.',
  grandCompletePostscript:
    'All nine Brass Arcade Vol. 2 classics mastered—the Watchmaker awards you the Master Folio Seal!',
  totalGames: 9,
} as const;

export const KeepsakeDrawer: React.FC<KeepsakeDrawerProps> = ({
  manifest,
  puzzles,
  bookmarks,
  puzzleCache,
  metaSymbols,
  publishedVolumes,
  allVolumeEntries,
  loadedVolumeManifests,
  activeVolumeId,
  onSelectVolume,
  onOpenAlmanacVolume,
  onOpenCustomFolio,
  vaultCracked = false,
  blenderToolUsed = false,
  sessionSolvedCount = 0,
  earnedStampIds,
  onVaultUnsealedOpen,
  onVaultCracked,
  trophySnapshot = null,
  initialDrawerTab,
  initialFocusedTrophyFamilyId = null,
  anthologyBookCount,
  anthologySolvedCount,
  anthologyTotalCount,
  onJumpToGenreBook,
  onPlayFoley,
  onSelectPage,
  onClose,
}) => {
  const hasTrophyCabinet = Boolean(trophySnapshot);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [drawerTab, setDrawerTab] = useState<'trophies' | 'stamps' | 'vaults'>(
    () => initialDrawerTab ?? (trophySnapshot ? 'trophies' : 'vaults'),
  );
  useEffect(() => {
    if (initialDrawerTab) {
      setDrawerTab(initialDrawerTab);
    }
  }, [initialDrawerTab]);
  // Pass 51C [P1-UX]: Always reset drawer scroll position to top when switching Trophies / Stamps / Vaults
  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [drawerTab]);
  const [thumbFailed, setThumbFailed] = useState(false);
  const [failedShelfSlugs, setFailedShelfSlugs] = useState<Record<string, boolean>>({});
  const [savedPrintId, setSavedPrintId] = useState<string | null>(null);
  const [printLiveStatus, setPrintLiveStatus] = useState('');
  const [artworkFilter, setArtworkFilter] = useState<'all' | 'current'>('all');
  const savedPrintTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (savedPrintTimerRef.current !== null) {
        window.clearTimeout(savedPrintTimerRef.current);
      }
    };
  }, []);

  const handleSavePrint = (
    puzzleId: string,
    shortTitle: string,
    artworkDataUrl: string,
    volumeBadge: string,
    pageNumber: number,
    accentHex?: string,
  ) => {
    const finalizeDownload = (exportDataUrl: string) => {
      const filename = buildPrintDownloadFilename(shortTitle, exportDataUrl);
      const ok = triggerLocalPrintDownload(exportDataUrl, filename);
      if (!ok) return;
      onPlayFoley?.('pencil_tap', { pitchRate: 1.08 });
      setSavedPrintId(puzzleId);
      setPrintLiveStatus(`Archival framed print saved for ${shortTitle}.`);
      if (savedPrintTimerRef.current !== null) {
        window.clearTimeout(savedPrintTimerRef.current);
      }
      savedPrintTimerRef.current = window.setTimeout(() => {
        setSavedPrintId((prev) => (prev === puzzleId ? null : prev));
      }, 2800);
    };

    // Fast synchronous fallback in jsdom/environments without Canvas 2D, and archival 1200x1560 PNG mat in live browsers
    const isJsdom = typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent);
    const canComposeCanvas =
      !isJsdom &&
      typeof document !== 'undefined' &&
      typeof Image !== 'undefined' &&
      (() => {
        try {
          return Boolean(document.createElement('canvas').getContext('2d'));
        } catch {
          return false;
        }
      })();

    if (!canComposeCanvas) {
      finalizeDownload(artworkDataUrl);
      return;
    }

    void composeArchivalPrintPng({
      artworkDataUrl,
      title: shortTitle,
      volumeBadge,
      pageNumber,
      accentHex,
    }).then((composedUrl) => {
      finalizeDownload(composedUrl);
    });
  };
  const chimeFiredRef = useRef(false);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const [inspectedAwardId, setInspectedAwardId] = useState<string | null>(null);
  const [almanacExpanded, setAlmanacExpanded] = useState(false);
  const awardDetailRef = useRef<HTMLDivElement | null>(null);
  const [fetchedStudioMedia, setFetchedStudioMedia] = useState<{
    puzzleId: string;
    inkUrl: string | null;
    paletteHexes: string[] | null;
  } | null>(null);

  // Per-volume interactive Back-Cover Meta-Vault (Vol 1 CHIME .. Vol 6 FLARE — switches IN-PLACE inside modal!)
  const currentVolId = activeVolumeId ?? manifest.volumeId;
  const vaultSwitchVolumes = useMemo(
    () =>
      (publishedVolumes ?? []).filter(
        (v) =>
          !isArcadeVolume(v.volumeId, v.editionLabel) &&
          !isOriginalsVolume(v.volumeId, v.editionLabel) &&
          Boolean(getVolumeMarginaliaAndVault(v.issueNumber, v.volumeId, v.editionLabel)),
      ),
    [publishedVolumes],
  );
  const totalLiveVaultsCount = vaultSwitchVolumes.length > 0 ? vaultSwitchVolumes.length : 5;
  const [selectedVaultVolId, setSelectedVaultVolId] = useState<string>(() => {
    if (getVolumeMarginaliaAndVault(manifest.issueNumber, currentVolId, manifest.editionLabel)) {
      return currentVolId;
    }
    if (hasTrophyCabinet && vaultSwitchVolumes.length > 0) {
      return vaultSwitchVolumes[0]!.volumeId;
    }
    return currentVolId;
  });

  useEffect(() => {
    if (getVolumeMarginaliaAndVault(manifest.issueNumber, currentVolId, manifest.editionLabel)) {
      setSelectedVaultVolId(currentVolId);
    } else if (hasTrophyCabinet && vaultSwitchVolumes.length > 0) {
      setSelectedVaultVolId((prev) =>
        vaultSwitchVolumes.some((v) => v.volumeId === prev) ? prev : vaultSwitchVolumes[0]!.volumeId,
      );
    } else {
      setSelectedVaultVolId(currentVolId);
    }
  }, [currentVolId, manifest.issueNumber, manifest.editionLabel, hasTrophyCabinet, vaultSwitchVolumes]);

  // In unified Trophy Cabinet mode, allow switching Vaults IN-PLACE; in legacy single-issue mode, bind strictly to active volume
  const effectiveVaultVolId = hasTrophyCabinet ? selectedVaultVolId : currentVolId;
  const isViewingActiveVolVault = effectiveVaultVolId === currentVolId;
  const displayedVaultVolRef = useMemo(
    () => vaultSwitchVolumes.find((v) => v.volumeId === effectiveVaultVolId) ?? null,
    [vaultSwitchVolumes, effectiveVaultVolId],
  );
  const displayedVaultManifest = useMemo(
    () =>
      isViewingActiveVolVault
        ? manifest
        : (loadedVolumeManifests?.[effectiveVaultVolId] ?? null),
    [isViewingActiveVolVault, manifest, loadedVolumeManifests, effectiveVaultVolId],
  );
  const displayedVaultIssueNum =
    displayedVaultManifest?.issueNumber ??
    displayedVaultVolRef?.issueNumber ??
    manifest.issueNumber;
  const displayedVaultEditionLabel =
    displayedVaultManifest?.editionLabel ??
    displayedVaultVolRef?.editionLabel ??
    manifest.editionLabel;
  const displayedVaultSaved = useMemo(
    () => (isViewingActiveVolVault ? null : loadBookSave(effectiveVaultVolId)),
    [isViewingActiveVolVault, effectiveVaultVolId],
  );
  const displayedVaultPuzzles = isViewingActiveVolVault
    ? puzzles
    : (displayedVaultSaved?.puzzles ?? {});
  const displayedVaultPages = displayedVaultManifest?.pages ?? (isViewingActiveVolVault ? manifest.pages : []);
  const displayedVaultCrackedFromStore = isViewingActiveVolVault
    ? vaultCracked
    : Boolean(displayedVaultSaved?.vaultCracked);

  const volumeVaultBundle = useMemo(
    () =>
      getVolumeMarginaliaAndVault(
        displayedVaultIssueNum,
        effectiveVaultVolId,
        displayedVaultEditionLabel,
      ),
    [displayedVaultIssueNum, effectiveVaultVolId, displayedVaultEditionLabel],
  );
  const vaultConfig = volumeVaultBundle?.backCoverMetaVault ?? null;
  const orderedDialSeals = useMemo(
    () => (vaultConfig ? getOrderedDialSeals(vaultConfig) : []),
    [vaultConfig],
  );
  const [dialSequence, setDialSequence] = useState<number[]>([]);
  const [dialFeedback, setDialFeedback] = useState<string | null>(null);
  const [dialWrong, setDialWrong] = useState(false);
  const [showRiddleHint, setShowRiddleHint] = useState(false);
  const [inspectedSealIndex, setInspectedSealIndex] = useState<number | null>(null);
  const [crackedVaultIdsSession, setCrackedVaultIdsSession] = useState<Record<string, boolean>>({});
  const [justCrackedAnim, setJustCrackedAnim] = useState(false);

  // Reset dial state cleanly whenever switching displayed Vault in-place so Vol 1 CHIME never leaks into Vol 6 FLARE!
  useEffect(() => {
    setDialSequence([]);
    setDialFeedback(null);
    setDialWrong(false);
    setShowRiddleHint(false);
    setInspectedSealIndex(null);
    setJustCrackedAnim(false);
  }, [vaultConfig?.vaultId, effectiveVaultVolId]);

  const pages = manifest.pages;
  const totalPages = pages.length;

  let solvedCount = 0;
  let totalElapsedMs = 0;
  let totalHints = 0;
  let latestSolvedIso: string | undefined;
  const bookmarkedPages: VolumePageRef[] = [];

  for (const page of pages) {
    const env = puzzles[page.puzzleId];
    if (isPageStamped(env)) {
      solvedCount += 1;
      if (env?.solvedAtIso && (!latestSolvedIso || env.solvedAtIso > latestSolvedIso)) {
        latestSolvedIso = env.solvedAtIso;
      }
    }
    if (env?.elapsedMs) totalElapsedMs += env.elapsedMs;
    if (env?.hintsUsed) totalHints += env.hintsUsed;
    if (bookmarks[page.puzzleId] || env?.bookmarked) {
      bookmarkedPages.push(page);
    }
  }

  const completionPct = totalPages > 0 ? Math.round((solvedCount / totalPages) * 100) : 0;
  const isIssueComplete = totalPages > 0 && solvedCount >= totalPages;
  const issueNumPadded = String(manifest.issueNumber).padStart(2, '0');
  const isArcade = isArcadeVolume(currentVolId, manifest.editionLabel);
  const isArcade2 = currentVolId === 'arcade2';
  const arcadeMeta = getArcadeVolumeMeta();
  const currentIssueShelf = isArcade ? null : getIssueShelfEntry(manifest.issueNumber);
  const currentPostscript = isArcade
    ? isArcade2
      ? ARCADE2_KEEPSAKE_META.grandCompletePostscript
      : arcadeMeta?.grandCompletePostscript
    : currentIssueShelf?.grandCompletePostscript;
  const shelfIssues = useMemo(() => {
    const pubList = publishedVolumes ?? [];
    if (pubList.length > 0) {
      const matched = pubList
        .filter(
          (v) => v.volumeId !== currentVolId && !isArcadeVolume(v.volumeId, v.editionLabel),
        )
        .map((v) => getIssueShelfEntry(v.issueNumber))
        .filter((entry): entry is NonNullable<typeof entry> => entry !== null);
      return matched.sort((a, b) => a.issueNumber - b.issueNumber);
    }
    return ISSUE_SHELF_COPY.issues
      .filter((i) => (isArcade ? true : i.issueNumber !== manifest.issueNumber))
      .sort((a, b) => a.issueNumber - b.issueNumber);
  }, [publishedVolumes, currentVolId, isArcade, manifest.issueNumber]);
  const upcomingAnthologyIssues = useMemo(
    () =>
      (publishedVolumes?.length ?? 0) > 0
        ? getAnthologyUpcomingEditions(publishedVolumes)
        : [],
    [publishedVolumes],
  );
  const hasOtherPublishedVolumes = useMemo(
    () => (publishedVolumes ?? []).some((v) => v.volumeId !== currentVolId),
    [publishedVolumes, currentVolId],
  );
  const studio = inspectStudioProgress(pages, puzzles);
  const customArtworks = useMemo(
    () =>
      inspectCrossVolumeStudioArtworks({
        currentVolumeId: currentVolId,
        currentManifest: manifest,
        currentPuzzles: puzzles,
        puzzleCache,
        allVolumeEntries,
        publishedVolumes,
      }),
    [currentVolId, manifest, puzzles, puzzleCache, allVolumeEntries, publishedVolumes],
  );
  const almanacLedger = useMemo(
    () =>
      buildAlmanacProgressLedger({
        publishedVolumes,
        loadedVolumeManifests,
        currentVolumeId: currentVolId,
        currentManifest: manifest,
        currentPuzzles: puzzles,
      }),
    [publishedVolumes, loadedVolumeManifests, currentVolId, manifest, puzzles],
  );

  const handleOpenAlmanacRow = (row: AlmanacVolumeSummary) => {
    onPlayFoley?.('page_flip', { pitchRate: 0.98 });
    if (onOpenAlmanacVolume) {
      onOpenAlmanacVolume(row.volumeId);
      return;
    }
    if (!row.isActive && onSelectVolume) {
      onSelectVolume(row.volumeId);
      return;
    }
    onClose();
  };

  // Resolve 5 Brass Dial Seals against the displayed Vault volume's manifest pages & save state (sticky everSolved!)
  const sealEntries = useMemo(
    () =>
      orderedDialSeals.map((seal) => {
        const matchedPage = findPageForBrassSeal(seal, displayedVaultPages);
        const unlocked = Boolean(
          (matchedPage && isPageStamped(displayedVaultPuzzles[matchedPage.puzzleId])) ||
            isPageStamped(displayedVaultPuzzles[seal.sourcePageId]),
        );
        const customSym =
          isViewingActiveVolVault && matchedPage ? metaSymbols?.[matchedPage.puzzleId] : undefined;
        return {
          seal,
          matchedPage,
          unlocked,
          displayLetter: seal.engravedLetter,
          customGlyph: customSym?.glyph,
          customToken: customSym?.codeToken,
        };
      }),
    [orderedDialSeals, displayedVaultPages, displayedVaultPuzzles, isViewingActiveVolVault, metaSymbols],
  );

  const unlockedSealsCount = sealEntries.filter((e) => e.unlocked).length;
  const allSealsUnlocked =
    Boolean(vaultConfig) &&
    orderedDialSeals.length > 0 &&
    unlockedSealsCount >= (vaultConfig?.requiredSealsCount ?? 5);
  const isVaultCracked =
    displayedVaultCrackedFromStore ||
    Boolean(vaultConfig?.vaultId && crackedVaultIdsSession[vaultConfig.vaultId]);
  const displayedVaultTotalPages =
    displayedVaultPages.length > 0
      ? displayedVaultPages.length
      : (displayedVaultVolRef?.pageCount ?? totalPages);
  const displayedVaultSolvedCount = isViewingActiveVolVault
    ? solvedCount
    : countSolvedPagesForVolume({
        volumeId: effectiveVaultVolId,
        puzzles: displayedVaultPuzzles,
        manifest: displayedVaultManifest,
        fallbackPageCount: displayedVaultTotalPages,
      });
  const dynamicIssueTotal = vaultConfig
    ? getDynamicIssuePageCount(displayedVaultTotalPages, vaultConfig)
    : displayedVaultTotalPages;
  const earnedFullHorologist =
    Boolean(vaultConfig) &&
    displayedVaultTotalPages > 0 &&
    displayedVaultSolvedCount >= dynamicIssueTotal;
  const fullHonorsStampLabel = vaultConfig
    ? formatFullIssueHonorsLabel(displayedVaultTotalPages, vaultConfig)
    : '';

  const [awardsTab, setAwardsTab] = useState<'issue1' | 'omnibus'>(() =>
    currentVolId === 'vol1' && manifest.issueNumber === 1 ? 'issue1' : 'omnibus',
  );

  useEffect(() => {
    setAwardsTab(currentVolId === 'vol1' && manifest.issueNumber === 1 ? 'issue1' : 'omnibus');
    setInspectedAwardId(null);
  }, [currentVolId, manifest.issueNumber]);

  const persistedEarnedStampIds = useMemo(() => {
    const merged = new Set<string>(earnedStampIds ?? []);
    const vol1SavedStamps = loadBookSave('vol1').earnedStampIds;
    if (Array.isArray(vol1SavedStamps)) {
      for (const id of vol1SavedStamps) merged.add(id);
    }
    if (currentVolId !== 'vol1') {
      const curSavedStamps = loadBookSave(currentVolId).earnedStampIds;
      if (Array.isArray(curSavedStamps)) {
        for (const id of curSavedStamps) merged.add(id);
      }
    }
    return Array.from(merged);
  }, [earnedStampIds, currentVolId]);

  // Pass 19 [P1]: Always evaluate Issue No. 01 collector stamps against Vol. 1's own save & manifest
  // (never the active sibling volume's save!), so opening Keepsake from Vol. 02 or Arcade still shows true 12/12!
  const issue1Awards = useMemo(() => {
    const isOnVol1 = currentVolId === 'vol1' && manifest.issueNumber === 1;
    if (isOnVol1) {
      return evaluateKeepsakeAwards({
        pages,
        puzzles,
        vaultCracked: isVaultCracked,
        blenderToolUsed,
        sessionSolvedCount,
        earnedStampIds: persistedEarnedStampIds,
      });
    }
    const vol1Save = loadBookSave('vol1');
    const vol1Manifest = loadedVolumeManifests?.vol1;
    const vol1PagesFromEntries =
      allVolumeEntries?.filter((e) => e.volumeId === 'vol1').map((e) => e.page) ?? [];
    const vol1Pages: VolumePageRef[] =
      vol1Manifest?.pages && vol1Manifest.pages.length > 0
        ? vol1Manifest.pages
        : vol1PagesFromEntries.length > 0
          ? vol1PagesFromEntries
          : Object.values(vol1Save.puzzles).map((env, idx) => ({
              pageNumber: idx + 1,
              puzzleId: env.puzzleId,
              kind: env.kind,
              title: env.puzzleId,
              shortTitle: env.puzzleId,
              subtitle: '',
              estimatedMinutes: 3,
              difficulty: 'easy',
              dataUrl: '',
            }));
    return evaluateKeepsakeAwards({
      pages: vol1Pages,
      puzzles: vol1Save.puzzles,
      vaultCracked: Boolean(vol1Save.vaultCracked),
      blenderToolUsed,
      sessionSolvedCount,
      earnedStampIds: persistedEarnedStampIds,
    });
  }, [
    currentVolId,
    manifest,
    loadedVolumeManifests,
    allVolumeEntries,
    pages,
    puzzles,
    isVaultCracked,
    blenderToolUsed,
    sessionSolvedCount,
    persistedEarnedStampIds,
  ]);
  const omnibusAwards = useMemo(
    () =>
      evaluateExpandedCollectorAwards({
        activeVolumeId: currentVolId,
        activeManifest: manifest,
        activePuzzles: puzzles,
        activeVaultCracked: isVaultCracked,
        publishedVolumes,
        loadedVolumeManifests,
        allVolumeEntries,
        earnedStampIds: persistedEarnedStampIds,
        earnedTrophyMedalsCount: trophySnapshot?.counts.earned ?? 0,
      }),
    [
      currentVolId,
      manifest,
      puzzles,
      isVaultCracked,
      publishedVolumes,
      loadedVolumeManifests,
      allVolumeEntries,
      persistedEarnedStampIds,
      trophySnapshot?.counts.earned,
    ],
  );

  const earnedIssue1Count = issue1Awards.filter((a) => a.unlocked).length;
  const earnedOmnibusCount = omnibusAwards.filter((a) => a.unlocked).length;
  const activeAwardsCatalog =
    awardsTab === 'omnibus' ? EXPANDED_COLLECTOR_AWARDS_CATALOG : KEEPSAKE_AWARDS_CATALOG;
  const collectorAwards = awardsTab === 'omnibus' ? omnibusAwards : issue1Awards;
  const earnedAwardsCount =
    awardsTab === 'omnibus' ? earnedOmnibusCount : earnedIssue1Count;
  const inspectedAward =
    [...issue1Awards, ...omnibusAwards].find((a) => a.stamp.id === inspectedAwardId) ?? null;

  const acceptedNormalizedAnswers = useMemo(() => {
    const set = new Set<string>();
    if (!vaultConfig) return set;
    set.add(vaultConfig.finalRiddle.answer.replace(/\s+/g, '').toUpperCase());
    for (const ans of vaultConfig.finalRiddle.acceptedAnswers) {
      set.add(ans.replace(/\s+/g, '').toUpperCase());
    }
    return set;
  }, [vaultConfig]);

  const handleDialSealTap = (entry: (typeof sealEntries)[number]) => {
    if (!vaultConfig) return;
    // Locked seal: jump straight to its source page in the displayed Vault volume so the player can unlock it
    if (!entry.unlocked) {
      if (entry.matchedPage) {
        onSelectPage(entry.matchedPage, effectiveVaultVolId);
      }
      return;
    }

    // Fewer than 5 seals unlocked: inspect this seal's engraved clue line
    if (!allSealsUnlocked) {
      onPlayFoley?.('pencil_tap', { pitchRate: 1.02 });
      setInspectedSealIndex((prev) =>
        prev === entry.seal.sealIndex ? null : entry.seal.sealIndex,
      );
      return;
    }

    // Already cracked: inspect clue line cleanly
    if (isVaultCracked) {
      onPlayFoley?.('ui_click');
      setInspectedSealIndex((prev) =>
        prev === entry.seal.sealIndex ? null : entry.seal.sealIndex,
      );
      return;
    }

    // All 5 unlocked & winding the Watchmaker's Riddle (M · C · E · I · H -> CHIME)
    const id = entry.seal.sealIndex;
    let nextSeq: number[];
    if (dialWrong) {
      nextSeq = [id];
      setDialWrong(false);
      setDialFeedback(null);
    } else if (dialSequence.includes(id)) {
      nextSeq = dialSequence.filter((item) => item !== id);
      setDialFeedback(null);
    } else {
      nextSeq = [...dialSequence, id];
    }

    setDialSequence(nextSeq);
    onPlayFoley?.('pencil_tap', { pitchRate: 0.94 + nextSeq.length * 0.06 });

    if (nextSeq.length === orderedDialSeals.length) {
      const candidate = nextSeq
        .map(
          (sealId) =>
            orderedDialSeals.find((s) => s.sealIndex === sealId)?.engravedLetter ?? '',
        )
        .join('')
        .toUpperCase();

      if (acceptedNormalizedAnswers.has(candidate)) {
        if (vaultConfig.vaultId) {
          setCrackedVaultIdsSession((prev) => ({ ...prev, [vaultConfig.vaultId]: true }));
        }
        setJustCrackedAnim(true);
        setDialWrong(false);
        setDialFeedback(null);
        onVaultCracked?.(effectiveVaultVolId);
      } else {
        setDialWrong(true);
        if (vaultConfig.dialNudges) {
          const targetWord = vaultConfig.finalRiddle.answer.replace(/\s+/g, '').toUpperCase();
          let aligned = 0;
          for (let i = 0; i < Math.min(candidate.length, targetWord.length); i += 1) {
            if (candidate[i] === targetWord[i]) aligned += 1;
          }
          const nudge =
            aligned === 0
              ? vaultConfig.dialNudges.zeroAligned
              : aligned >= 3
                ? vaultConfig.dialNudges.threeAligned
                : vaultConfig.dialNudges.oneOrTwoAligned;
          setDialFeedback(`“${candidate}” — ${nudge}`);
        } else {
          setDialFeedback(
            `“${candidate}” clicks short of 12:15 — tap any brass seal or Reset Dial to wind again.`,
          );
        }
        onPlayFoley?.('error_thud');
      }
    }
  };

  // Move keyboard focus cleanly into dialog on open
  useEffect(() => {
    closeBtnRef.current?.focus({ preventScroll: true });
  }, []);

  // Celebratory chime once when opening an unsealed 5/5 Meta-Puzzle Vault
  useEffect(() => {
    if ((allSealsUnlocked || isIssueComplete) && !chimeFiredRef.current) {
      chimeFiredRef.current = true;
      onVaultUnsealedOpen?.();
    }
  }, [allSealsUnlocked, isIssueComplete, onVaultUnsealedOpen]);

  const cachedStudioData = studio ? puzzleCache?.[studio.page.puzzleId] : undefined;
  const cachedMedia = extractStudioMediaFromPuzzle(cachedStudioData);

  // If the Studio plate hasn't been opened yet, dynamically inspect its puzzle JSON for completedInkUrl & palette
  useEffect(() => {
    if (!studio) return;
    if (cachedMedia.inkUrl) return;
    if (fetchedStudioMedia?.puzzleId === studio.page.puzzleId) return;
    if (typeof fetch !== 'function') return;

    let cancelled = false;
    fetch(resolveAssetUrl(studio.page.dataUrl), { cache: 'default' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: unknown) => {
        if (cancelled || !data) return;
        const parsed = extractStudioMediaFromPuzzle(data);
        setFetchedStudioMedia({
          puzzleId: studio.page.puzzleId,
          inkUrl: parsed.inkUrl,
          paletteHexes: parsed.paletteHexes,
        });
      })
      .catch(() => {
        // Silent graceful fallback to typographic page badge if offline
      });

    return () => {
      cancelled = true;
    };
  }, [studio?.page.puzzleId, studio?.page.dataUrl, cachedMedia.inkUrl, fetchedStudioMedia?.puzzleId]);

  const matchedFetched =
    studio && fetchedStudioMedia && fetchedStudioMedia.puzzleId === studio.page.puzzleId
      ? fetchedStudioMedia
      : null;
  const rawInkUrl = cachedMedia.inkUrl ?? matchedFetched?.inkUrl ?? null;
  const studioThumbSrc = rawInkUrl ? resolveAssetUrl(rawInkUrl) : null;
  const studioPaletteHexes =
    cachedMedia.paletteHexes ?? matchedFetched?.paletteHexes ?? FALLBACK_STUDIO_PALETTE;

  return (
    <div
      className="fb-sheet-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <section
        className="fb-keepsake-sheet fb-paper-surface"
        role="dialog"
        aria-modal="true"
        aria-label="Back-Cover Keepsake and Progress Folio"
        onClick={(e) => e.stopPropagation()}
        onScroll={(e) => {
          if (e.currentTarget.scrollTop !== 0) {
            e.currentTarget.scrollTop = 0;
          }
        }}
      >
        <header className="fb-keepsake-header" data-testid="keepsake-header">
          <div>
            <h2 className="fb-keepsake-title">
              {hasTrophyCabinet ? 'Trophy Cabinet & Vaults' : 'Back-Cover Keepsake'}
            </h2>
            <p className="fb-keepsake-sub fb-tabular">
              {hasTrophyCabinet && trophySnapshot
                ? `${trophySnapshot.counts.earned} / ${trophySnapshot.counts.total} Medallions · ${issue1Awards.length + omnibusAwards.length} Stamps · ${totalLiveVaultsCount} Vaults`
                : `${isArcade ? 'Arcade Edition' : `Issue No. ${issueNumPadded}`} · ${manifest.editionLabel}`}
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="fb-btn fb-sheet-close-btn"
            aria-label="Close Keepsake"
            onClick={onClose}
          >
            Close
          </button>
        </header>

        {hasTrophyCabinet && trophySnapshot && (
          <nav
            className="fb-drawer-top-tabs"
            role="tablist"
            aria-label="Trophy Cabinet Sections"
            data-testid="keepsake-drawer-tabs"
          >
            <button
              type="button"
              role="tab"
              data-testid="drawer-tab-trophies"
              aria-selected={drawerTab === 'trophies'}
              data-active={drawerTab === 'trophies' ? 'true' : 'false'}
              className="fb-btn fb-drawer-top-tab fb-tabular"
              onClick={() => {
                onPlayFoley?.('ui_click');
                setDrawerTab('trophies');
              }}
            >
              Trophies ({trophySnapshot.counts.earned}/{trophySnapshot.counts.total})
            </button>
            <button
              type="button"
              role="tab"
              data-testid="drawer-tab-stamps"
              aria-selected={drawerTab === 'stamps'}
              data-active={drawerTab === 'stamps' ? 'true' : 'false'}
              className="fb-btn fb-drawer-top-tab fb-tabular"
              onClick={() => {
                onPlayFoley?.('ui_click');
                setDrawerTab('stamps');
              }}
            >
              Stamps ({earnedIssue1Count + earnedOmnibusCount}/{issue1Awards.length + omnibusAwards.length})
            </button>
            <button
              type="button"
              role="tab"
              data-testid="drawer-tab-vaults"
              aria-selected={drawerTab === 'vaults'}
              data-active={drawerTab === 'vaults' ? 'true' : 'false'}
              className="fb-btn fb-drawer-top-tab fb-tabular"
              onClick={() => {
                onPlayFoley?.('ui_click');
                setDrawerTab('vaults');
              }}
            >
              Vaults ({totalLiveVaultsCount})
            </button>
          </nav>
        )}

        <div ref={scrollContainerRef} className="fb-keepsake-scroll" data-testid="keepsake-scroll">
          {hasTrophyCabinet && trophySnapshot && drawerTab === 'trophies' && (
            <TrophyCabinetPanel
              snapshot={trophySnapshot}
              initialFocusedFamilyId={initialFocusedTrophyFamilyId}
              onPlayFoley={(cue) => onPlayFoley?.(cue)}
              onJumpToGenre={
                onJumpToGenreBook
                  ? (kind) => {
                      onJumpToGenreBook(kind);
                    }
                  : undefined
              }
            />
          )}

          {hasTrophyCabinet && drawerTab === 'stamps' && (
            <div
              className="fb-stamps-unified-header fb-tabular"
              data-testid="stamps-unified-header"
            >
              <span>{anthologyBookCount ?? 36} Puzzle Books</span>
              <span aria-hidden="true">·</span>
              <span>
                {(anthologySolvedCount ?? trophySnapshot?.stats.totalSolvedPuzzles ?? solvedCount).toLocaleString()} /{' '}
                {(anthologyTotalCount ?? totalPages).toLocaleString()} Done
              </span>
              <span aria-hidden="true">·</span>
              <strong>
                {earnedIssue1Count + earnedOmnibusCount} / {issue1Awards.length + omnibusAwards.length} Stamps Earned
              </strong>
            </div>
          )}

          {!hasTrophyCabinet && (
          <>
          {/* Grand Master Solver Certificate & Gold-Vermilion Wax Seal (Legacy single-volume view only!) */}
          {isIssueComplete ? (
            <div
              className="fb-certificate-card"
              role="region"
              aria-label={
                isArcade
                  ? 'The Brass Arcade Master Solver Certificate'
                  : `Issue No. ${issueNumPadded} Master Solver Certificate`
              }
            >
              <div className="fb-certificate-inner">
                <div className="fb-certificate-copy">
                  <p className="fb-certificate-kicker fb-tabular">
                    {isArcade ? 'Arcade Edition' : `Issue No. ${issueNumPadded}`} · Complete Edition
                  </p>
                  <h3 className="fb-certificate-heading">Master Solver Certificate</h3>
                  <p className="fb-certificate-body">
                    Every puzzle in <strong>{manifest.title}</strong> has been solved and verified
                    in ink ({formatTotalTime(totalElapsedMs)} · {formatCompletedDate(latestSolvedIso)}).
                  </p>
                  {currentPostscript && (
                    <p className="fb-certificate-postscript">
                      ✦ &ldquo;{currentPostscript}&rdquo;
                    </p>
                  )}
                </div>

                {/* Illustrated Gold-Vermilion Scalloped Wax Seal */}
                <div className="fb-wax-seal" aria-hidden="true">
                  <svg viewBox="0 0 92 108" width="84" height="98">
                    {/* Twin trailing editorial gold-vermilion ribbons */}
                    <polygon points="28,68 42,68 38,104 31,96 22,102" fill="#C23B2B" stroke="#1C1B19" strokeWidth="1.2" />
                    <polygon points="50,68 64,68 70,102 61,96 54,104" fill="#D49A2A" stroke="#1C1B19" strokeWidth="1.2" />
                    {/* Gold starburst scalloped outer wax collar */}
                    <polygon
                      points="46,4 53,12 63,8 66,18 77,19 76,29 85,35 80,45 85,55 76,61 77,71 66,72 63,82 53,78 46,86 39,78 29,82 26,72 15,71 16,61 7,55 12,45 7,35 16,29 15,19 26,18 29,8 39,12"
                      fill="#D49A2A"
                      stroke="#1C1B19"
                      strokeWidth="1.5"
                      strokeLinejoin="round"
                    />
                    {/* Deep vermilion embossed inner wax disc */}
                    <circle cx="46" cy="45" r="27" fill="#C23B2B" stroke="#FAF7F0" strokeWidth="1.6" />
                    <circle cx="46" cy="45" r="22" fill="none" stroke="#F6DFA8" strokeWidth="1" strokeDasharray="3 2" />
                    <text
                      x="46"
                      y="42"
                      textAnchor="middle"
                      fill="#FAF7F0"
                      fontFamily="'Fraunces Variable', 'Fraunces', Georgia, serif"
                      fontSize="14"
                      fontWeight="800"
                    >
                      100%
                    </text>
                    <text
                      x="46"
                      y="55"
                      textAnchor="middle"
                      fill="#F6DFA8"
                      fontFamily="'IBM Plex Sans', sans-serif"
                      fontSize="8.5"
                      fontWeight="700"
                      letterSpacing="0.8"
                    >
                      MASTER
                    </text>
                  </svg>
                </div>
              </div>
            </div>
          ) : (
            <div className="fb-certificate-teaser">
              <span className="fb-certificate-teaser-title">
                Master Solver Certificate
              </span>
              <span className="fb-certificate-teaser-sub fb-tabular">
                {isArcade
                  ? `Stamp all ${totalPages} games to earn The Brass Arcade Gold-Vermilion Wax Seal.`
                  : `Stamp all ${totalPages} pages to earn the Issue No. ${issueNumPadded} Gold-Vermilion Wax Seal.`}
              </span>
            </div>
          )}

          {/* Editorial Issue Completion Bar & Ledger */}
          <div className="fb-keepsake-ledger">
            <div className="fb-keepsake-progress-head">
              <span className="fb-keepsake-ratio fb-tabular">
                {solvedCount} of {totalPages} Pages Stamped
              </span>
              <span className="fb-keepsake-pct fb-tabular">{completionPct}%</span>
            </div>
            <div className="fb-keepsake-rule-track" aria-hidden="true">
              <div
                className="fb-keepsake-rule-fill"
                style={{ width: `${completionPct}%` }}
              />
            </div>

            <dl className="fb-keepsake-stats">
              <div className="fb-keepsake-stat-item">
                <dt>Play Time</dt>
                <dd className="fb-tabular">{formatTotalTime(totalElapsedMs)}</dd>
              </div>
              <div className="fb-keepsake-stat-item">
                <dt>Dog-Eared</dt>
                <dd className="fb-tabular">{bookmarkedPages.length}</dd>
              </div>
              <div className="fb-keepsake-stat-item">
                <dt>Hints Used</dt>
                <dd className="fb-tabular">{totalHints}</dd>
              </div>
            </dl>
          </div>

          {/* Cross-Volume Collector's Almanac Progress Ledger (Frameless editorial strip across all published volumes!) */}
          {almanacLedger && almanacLedger.volumes.length > 1 && (
            <div
              className="fb-keepsake-section fb-almanac-ledger"
              role="region"
              aria-label="Cross-Volume Almanac Progress Ledger"
            >
              <div className="fb-vault-header">
                <h3
                  className="fb-keepsake-section-heading"
                  style={{ borderBottom: 'none', paddingBottom: 0 }}
                >
                  Almanac Progress Ledger
                </h3>
                <span
                  className="fb-almanac-grand-total fb-tabular"
                  data-testid="almanac-grand-total"
                >
                  Grand Total · {almanacLedger.grandSolved} / {almanacLedger.grandTotal} (
                  {almanacLedger.grandPct}%)
                </span>
              </div>

              <div className="fb-almanac-grand-track" aria-hidden="true">
                <div
                  className="fb-almanac-grand-fill"
                  style={{ width: `${almanacLedger.grandPct}%` }}
                />
              </div>

              <div className="fb-almanac-rows">
                {(() => {
                  const allRows = almanacLedger.volumes;
                  const canCollapse = allRows.length >= 7;
                  const visibleRows = (() => {
                    if (!canCollapse || almanacExpanded) return allRows;
                    const topFive = allRows.slice(0, 5);
                    if (topFive.some((r) => r.isActive)) return topFive;
                    const activeRow = allRows.find((r) => r.isActive);
                    return activeRow ? [...allRows.slice(0, 4), activeRow] : topFive;
                  })();
                  return (
                    <>
                      {visibleRows.map((row) =>
                        hasTrophyCabinet ? (
                          <div
                            key={row.volumeId}
                            className="fb-almanac-row fb-almanac-row--readonly"
                            data-almanac-volume={row.volumeId}
                            data-active={row.isActive ? 'true' : 'false'}
                            style={
                              {
                                '--almanac-accent': row.accentHex,
                                '--almanac-ink': getLegibleParchmentInk(row.accentHex),
                              } as React.CSSProperties
                            }
                            aria-label={`${row.shortBadge} ${row.shortSubtitle}: ${row.solvedCount} of ${row.totalPages} solved`}
                          >
                            <span className="fb-almanac-row-top">
                              <span className="fb-almanac-row-label">
                                <span className="fb-almanac-row-badge fb-tabular">{row.shortBadge}</span>
                                <span className="fb-almanac-row-dot" aria-hidden="true">·</span>
                                <span className="fb-almanac-row-sub">{row.shortSubtitle}</span>
                              </span>
                              <span className="fb-almanac-row-meta fb-tabular">
                                <span className="fb-almanac-row-tally">
                                  {row.solvedCount}/{row.totalPages}
                                </span>
                              </span>
                            </span>
                            <span className="fb-almanac-row-track" aria-hidden="true">
                              <span
                                className="fb-almanac-row-fill"
                                style={{ width: `${row.completionPct}%` }}
                              />
                            </span>
                          </div>
                        ) : (
                          <button
                            key={row.volumeId}
                            type="button"
                            className="fb-btn fb-almanac-row"
                            data-almanac-volume={row.volumeId}
                            data-active={row.isActive ? 'true' : 'false'}
                            style={
                              {
                                '--almanac-accent': row.accentHex,
                                '--almanac-ink': getLegibleParchmentInk(row.accentHex),
                              } as React.CSSProperties
                            }
                            aria-label={`${row.shortBadge} ${row.shortSubtitle}: ${row.solvedCount} of ${row.totalPages} solved. ${row.isActive ? 'Open Gallery' : 'Switch to volume gallery'}`}
                            onClick={() => handleOpenAlmanacRow(row)}
                          >
                            <span className="fb-almanac-row-top">
                              <span className="fb-almanac-row-label">
                                <span className="fb-almanac-row-badge fb-tabular">{row.shortBadge}</span>
                                <span className="fb-almanac-row-dot" aria-hidden="true">·</span>
                                <span className="fb-almanac-row-sub">{row.shortSubtitle}</span>
                              </span>
                              <span className="fb-almanac-row-meta fb-tabular">
                                <span className="fb-almanac-row-tally">
                                  {row.solvedCount}/{row.totalPages}
                                </span>
                                <span className="fb-almanac-row-cta">
                                  {row.isActive ? 'Gallery ▸' : 'Open ▸'}
                                </span>
                              </span>
                            </span>
                            <span className="fb-almanac-row-track" aria-hidden="true">
                              <span
                                className="fb-almanac-row-fill"
                                style={{ width: `${row.completionPct}%` }}
                              />
                            </span>
                          </button>
                        ),
                      )}
                      {canCollapse && (
                        <button
                          type="button"
                          data-testid="almanac-ledger-show-all-btn"
                          className="fb-btn fb-almanac-toggle-btn fb-tabular"
                          aria-expanded={almanacExpanded}
                          onClick={() => {
                            onPlayFoley?.('ui_click');
                            setAlmanacExpanded((prev) => !prev);
                          }}
                        >
                          {almanacExpanded
                            ? 'Show Fewer ▴'
                            : `Show All (${allRows.length}) ▾`}
                        </button>
                      )}
                    </>
                  );
                })()}
              </div>
            </div>
          )}

          </>
          )}

          {(!hasTrophyCabinet || drawerTab === 'vaults') && (
          <>
          {/* Multi-Volume Vault Switcher inside Vaults tab: switches displayed Vault IN-PLACE without closing modal! */}
          {hasTrophyCabinet && vaultSwitchVolumes.length > 1 && (
            <div className="fb-vault-vol-switcher" role="group" aria-label="Choose Volume Vault">
              {vaultSwitchVolumes.map((v) => {
                const active = v.volumeId === effectiveVaultVolId;
                return (
                  <button
                    key={v.volumeId}
                    type="button"
                    data-testid={`vault-switch-${v.volumeId}`}
                    data-active={active ? 'true' : 'false'}
                    aria-pressed={active}
                    className="fb-btn fb-vault-vol-chip fb-tabular"
                    onClick={() => {
                      onPlayFoley?.('ui_click');
                      setSelectedVaultVolId(v.volumeId);
                    }}
                  >
                    {v.shortBadge ?? `Vol. ${String(v.issueNumber).padStart(2, '0')}`}
                  </button>
                );
              })}
            </div>
          )}

          {/* Per-Volume Interactive Back-Cover Meta-Vault (Vol 1 CHIME / Vol 2 CHART / Vol 3 TEMPO — zero native text fields!) */}
          {vaultConfig && (
          <div className="fb-keepsake-section">
            <div className="fb-vault-header">
              <h3
                className="fb-keepsake-section-heading"
                style={{ borderBottom: 'none', paddingBottom: 0 }}
              >
                {vaultConfig.vaultTitle}
              </h3>
              <span className="fb-vault-count fb-tabular">
                {isVaultCracked
                  ? vaultConfig.collectorEpilogue.keepsakeStampLabel
                  : `${unlockedSealsCount} / ${vaultConfig.requiredSealsCount} Brass Seals`}
              </span>
            </div>

            <div
              className="fb-vault-box"
              data-vault-id={vaultConfig.vaultId}
              data-unlocked={allSealsUnlocked ? 'true' : 'false'}
              data-cracked={isVaultCracked ? 'true' : 'false'}
              role="region"
              aria-label="Back-Cover Meta-Puzzle Vault"
            >
              {/* Golden Collector Keepsake Stamp & Epilogue once the 5-letter riddle is dialed */}
              {isVaultCracked && (
                <div
                  className="fb-escapement-epilogue"
                  role="region"
                  aria-label={`${vaultConfig.collectorEpilogue.keepsakeStampLabel} Keepsake Stamp`}
                >
                  <div className="fb-escapement-copy">
                    <p className="fb-escapement-kicker fb-tabular">
                      <span>{vaultConfig.collectorEpilogue.keepsakeStampLabel}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="fb-escapement-kicker-word">
                        {vaultConfig.finalRiddle.answer.split('').join('·')}
                      </span>
                    </p>
                    <h4 className="fb-escapement-headline">
                      {vaultConfig.collectorEpilogue.headline}
                    </h4>
                    {vaultConfig.collectorEpilogue.keepsakeRewardTitle && (
                      <p className="fb-escapement-reward" data-testid="vault-keepsake-reward">
                        <strong>✦ {vaultConfig.collectorEpilogue.keepsakeRewardTitle}</strong>
                        {vaultConfig.collectorEpilogue.keepsakeRewardSubtitle
                          ? ` — ${vaultConfig.collectorEpilogue.keepsakeRewardSubtitle}`
                          : ''}
                      </p>
                    )}
                    <p className="fb-escapement-note">
                      {vaultConfig.collectorEpilogue.epilogueNote}
                    </p>
                  </div>
                  <div
                    className="fb-escapement-stamp"
                    data-just-cracked={justCrackedAnim ? 'true' : 'false'}
                  >
                    {justCrackedAnim && (
                      <div className="fb-vault-chime-burst" aria-hidden="true">
                        {[
                          { dx: -56, dy: -28, rot: -25, color: '#D49A2A', sym: '✦' },
                          { dx: -32, dy: -52, rot: 20, color: '#C23B2B', sym: '◆' },
                          { dx: 12, dy: -56, rot: 45, color: '#D49A2A', sym: '✦' },
                          { dx: 48, dy: -36, rot: -35, color: '#266541', sym: '◆' },
                          { dx: 58, dy: 8, rot: 30, color: '#D49A2A', sym: '✦' },
                          { dx: 44, dy: 46, rot: -40, color: '#C23B2B', sym: '◆' },
                          { dx: -8, dy: 56, rot: 15, color: '#D49A2A', sym: '✦' },
                          { dx: -48, dy: 38, rot: -20, color: '#1D4E89', sym: '◆' },
                        ].map((sp, i) => (
                          <span
                            key={i}
                            className="fb-vault-chime-spark"
                            style={
                              {
                                '--dx': `${sp.dx}px`,
                                '--dy': `${sp.dy}px`,
                                '--rot': `${sp.rot}deg`,
                                color: sp.color,
                                animationDelay: `${i * 26}ms`,
                              } as React.CSSProperties
                            }
                          >
                            {sp.sym}
                          </span>
                        ))}
                      </div>
                    )}
                    <GoldenEscapementStamp
                      label={vaultConfig.collectorEpilogue.keepsakeStampLabel}
                      answerWord={vaultConfig.finalRiddle.answer}
                      issueNumber={displayedVaultIssueNum}
                    />
                  </div>
                </div>
              )}

              {/* Watchmaker's Riddle Prompt & Hairline 5-Letter Brass Winding Tray (zero native text fields!) */}
              {allSealsUnlocked && !isVaultCracked && (
                <div className="fb-vault-riddle">
                  <p className="fb-vault-riddle-prompt">{vaultConfig.finalRiddle.prompt}</p>
                  <div
                    className="fb-vault-tray"
                    data-wrong={dialWrong ? 'true' : 'false'}
                    role="status"
                    aria-live="polite"
                    aria-label="Dialed Watchmaker word"
                  >
                    {orderedDialSeals.map((_, slotIdx) => {
                      const chosenSealId = dialSequence[slotIdx];
                      const chosenLetter =
                        chosenSealId !== undefined
                          ? (orderedDialSeals.find((s) => s.sealIndex === chosenSealId)
                              ?.engravedLetter ?? '')
                          : '';
                      return (
                        <span
                          key={slotIdx}
                          className="fb-vault-tray-slot"
                          data-filled={chosenLetter ? 'true' : 'false'}
                        >
                          {chosenLetter || '·'}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 5 Engraved Brass Dial Seal Medallions in Scrambled Dial Order (M · C · E · I · H) */}
              <div className="fb-vault-slots">
                {sealEntries.map((entry) => {
                  const { seal, matchedPage, unlocked, displayLetter } = entry;
                  const pageNum = String(matchedPage?.pageNumber ?? seal.sealIndex).padStart(
                    2,
                    '0',
                  );
                  const theme = matchedPage ? getGenreTheme(matchedPage.kind) : null;
                  const engagedIdx = dialSequence.indexOf(seal.sealIndex);
                  const isEngaged = allSealsUnlocked && !isVaultCracked && engagedIdx >= 0;

                  return (
                    <button
                      key={seal.sourcePageId}
                      type="button"
                      className="fb-btn fb-vault-slot"
                      data-unlocked={unlocked ? 'true' : 'false'}
                      data-engaged={isEngaged ? 'true' : 'false'}
                      data-seal-letter={displayLetter}
                      aria-pressed={allSealsUnlocked && !isVaultCracked ? isEngaged : undefined}
                      style={
                        unlocked
                          ? ({
                              '--vault-ink': theme?.primary ?? '#9A7228',
                            } as React.CSSProperties)
                          : undefined
                      }
                      aria-label={
                        !unlocked
                          ? `Locked brass seal ${seal.romanNumeral} from page ${pageNum}, tap to play`
                          : allSealsUnlocked && !isVaultCracked
                            ? `Brass dial seal ${displayLetter} (${seal.romanNumeral})${isEngaged ? `, dialed position ${engagedIdx + 1}` : ', tap to wind'}`
                            : `Unlocked brass seal ${seal.romanNumeral}, letter ${displayLetter}`
                      }
                      onClick={() => handleDialSealTap(entry)}
                    >
                      {unlocked ? (
                        <WatchmakerGearGlyph
                          inkHex={theme?.primary ?? '#9A7228'}
                          glyph={displayLetter}
                          engaged={isEngaged}
                        />
                      ) : (
                        <svg
                          className="fb-vault-socket-svg"
                          viewBox="0 0 44 44"
                          width="40"
                          height="40"
                          aria-hidden="true"
                        >
                          <circle
                            cx="22"
                            cy="22"
                            r="15"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.2"
                            strokeDasharray="3 3"
                          />
                          <line
                            x1="22"
                            y1="11"
                            x2="22"
                            y2="33"
                            stroke="currentColor"
                            strokeWidth="0.8"
                            opacity="0.45"
                          />
                          <line
                            x1="11"
                            y1="22"
                            x2="33"
                            y2="22"
                            stroke="currentColor"
                            strokeWidth="0.8"
                            opacity="0.45"
                          />
                          <text
                            x="22"
                            y="26"
                            textAnchor="middle"
                            fill="currentColor"
                            fontSize="13"
                            fontWeight="700"
                          >
                            ?
                          </text>
                        </svg>
                      )}
                      <span className="fb-vault-token fb-tabular">
                        {isEngaged
                          ? `#${engagedIdx + 1}`
                          : unlocked
                            ? seal.romanNumeral
                            : `p.${pageNum}`}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Frameless Dial Controls while Winding (Reset Dial + Riddle Nudge, >=44px) */}
              {allSealsUnlocked && !isVaultCracked && (
                <div className="fb-vault-controls">
                  <button
                    type="button"
                    className="fb-btn fb-vault-action-link"
                    disabled={dialSequence.length === 0}
                    onClick={() => {
                      onPlayFoley?.('ui_click');
                      setDialSequence([]);
                      setDialWrong(false);
                      setDialFeedback(null);
                    }}
                  >
                    Reset Dial
                  </button>
                  <button
                    type="button"
                    className="fb-btn fb-vault-action-link"
                    aria-expanded={showRiddleHint}
                    onClick={() => {
                      onPlayFoley?.('hint_rustle');
                      setShowRiddleHint((prev) => !prev);
                    }}
                  >
                    {showRiddleHint ? 'Hide Nudge' : 'Riddle Nudge'}
                  </button>
                </div>
              )}

              {dialFeedback && (
                <p className="fb-vault-feedback" role="status" aria-live="polite">
                  {dialFeedback}
                </p>
              )}

              {allSealsUnlocked && !isVaultCracked && showRiddleHint && (
                <p className="fb-vault-hint">
                  ☞ {vaultConfig.finalRiddle.hint}
                </p>
              )}

              {/* Inspected Seal Clue Line when tapping an unlocked seal */}
              {inspectedSealIndex !== null && (!allSealsUnlocked || isVaultCracked) && (() => {
                const inspected = sealEntries.find(
                  (e) => e.seal.sealIndex === inspectedSealIndex,
                );
                if (!inspected || !inspected.unlocked) return null;
                return (
                  <p className="fb-vault-clue-note">
                    <strong>
                      Seal {inspected.seal.romanNumeral} ({inspected.displayLetter}):
                    </strong>{' '}
                    {inspected.seal.clueLine}
                  </p>
                );
              })()}

              {/* Full Issue Honors Banner once every Issue No. 1 page is stamped (dynamic X/X) */}
              {earnedFullHorologist && (
                <div className="fb-vault-horologist-honors">
                  <span className="fb-vault-horologist-label fb-tabular">
                    ✦ {fullHonorsStampLabel}
                  </span>
                  <p className="fb-vault-caption">
                    {vaultConfig.collectorEpilogue.fullIssueHonors.note}
                  </p>
                </div>
              )}

              <p className="fb-vault-caption">
                {isVaultCracked
                  ? manifest.issueNumber === 1
                    ? 'Vault unsealed — the Watchmaker’s escapement keeps perfect 12:15 time.'
                    : `Vault unsealed — ${vaultConfig.collectorEpilogue.keepsakeStampLabel} stamped in gold.`
                  : allSealsUnlocked
                    ? 'Vault unsealed — tap the five brass seal medallions in order to wind the riddle.'
                    : vaultConfig.vaultSubtitle}
              </p>
            </div>
          </div>
          )}

          </>
          )}

          {(!hasTrophyCabinet || drawerTab === 'stamps') && (
          <>
          {/* Watchmaker's & Grand Omnibus Collector Brass Stamps (40 bespoke seals across 2 frameless folio tabs — zero bubbles/boxes!) */}
          <div
            className="fb-keepsake-section"
            role="region"
            aria-label={activeAwardsCatalog.galleryTitle}
          >
            <div className="fb-vault-header">
              <h3
                className="fb-keepsake-section-heading"
                style={{ borderBottom: 'none', paddingBottom: 0 }}
              >
                {activeAwardsCatalog.galleryTitle}
              </h3>
              <span className="fb-vault-count fb-tabular" data-testid="awards-earned-count">
                {earnedAwardsCount} / {collectorAwards.length} Earned
              </span>
            </div>

            <div
              className="fb-awards-tabs"
              role="tablist"
              aria-label="Collector Stamp Folio"
            >
              <button
                type="button"
                role="tab"
                data-testid="awards-tab-issue1"
                aria-selected={awardsTab === 'issue1'}
                data-active={awardsTab === 'issue1' ? 'true' : 'false'}
                className="fb-btn fb-awards-tab fb-tabular"
                onClick={() => {
                  onPlayFoley?.('ui_click');
                  setAwardsTab('issue1');
                  setInspectedAwardId(null);
                }}
              >
                Issue No. 01 ({earnedIssue1Count}/12)
              </button>
              <button
                type="button"
                role="tab"
                data-testid="awards-tab-omnibus"
                aria-selected={awardsTab === 'omnibus'}
                data-active={awardsTab === 'omnibus' ? 'true' : 'false'}
                className="fb-btn fb-awards-tab fb-tabular"
                onClick={() => {
                  onPlayFoley?.('ui_click');
                  setAwardsTab('omnibus');
                  setInspectedAwardId(null);
                }}
              >
                Almanac &amp; Arcade ({earnedOmnibusCount}/{omnibusAwards.length})
              </button>
            </div>

            <p className="fb-awards-subtitle">
              {awardsTab === 'omnibus'
                ? (() => {
                    const liveVolCount = publishedVolumes?.length ?? 6;
                    const livePages =
                      almanacLedger && almanacLedger.grandTotal > 0
                        ? almanacLedger.grandTotal
                        : liveVolCount >= 7
                          ? 80
                          : 68;
                    const hasVol5 = publishedVolumes?.some((v) => v.volumeId === 'vol5');
                    const hasVol6 = publishedVolumes?.some((v) => v.volumeId === 'vol6');
                    const hasOriginals = publishedVolumes?.some((v) => isOriginalsVolume(v.volumeId, v.editionLabel));
                    const totalBooksCount = hasOriginals ? 44 : 36;
                    return `${omnibusAwards.length} brass folio seals across ${livePages} pages, ${liveVolCount} volumes, and all ${totalBooksCount} puzzle books—including Conservatory, Midnight Express${hasVol5 ? ', Cloud-Top Observatory' : ''}${hasVol6 ? ', Sunken Lighthouse Library' : ''}${hasOriginals ? ', Featured Originals' : ''}, and Brass Arcade. Tap any seal to inspect unlock criteria.`;
                  })()
                : `${activeAwardsCatalog.gallerySubtitle} Tap any seal to inspect unlock criteria.`}
            </p>

            {inspectedAward && (
              <div
                ref={awardDetailRef}
                data-testid="award-detail-caption"
                className="fb-award-detail-slip"
                data-unlocked={inspectedAward.unlocked ? 'true' : 'false'}
                style={
                  {
                    '--award-accent': inspectedAward.parchmentInkHex,
                  } as React.CSSProperties
                }
                role="status"
                aria-live="polite"
              >
                <div className="fb-award-detail-head">
                  <span className="fb-award-detail-title">{inspectedAward.stamp.title}</span>
                  <span className="fb-award-detail-badge fb-tabular">
                    {inspectedAward.unlocked
                      ? '✦ Stamped'
                      : `${inspectedAward.progressCurrent} / ${inspectedAward.progressTarget}`}
                  </span>
                  <button
                    type="button"
                    className="fb-btn fb-award-detail-dismiss"
                    aria-label="Close stamp criteria"
                    onClick={() => setInspectedAwardId(null)}
                  >
                    ×
                  </button>
                </div>
                <p className="fb-award-detail-criteria">{inspectedAward.stamp.criteria}</p>
                {inspectedAward.unlocked && (
                  <p className="fb-award-detail-quip">
                    &ldquo;{inspectedAward.stamp.ribbonQuip}&rdquo;
                  </p>
                )}
              </div>
            )}

            <div className="fb-awards-grid">
              {collectorAwards.map((award) => {
                const isSelected = inspectedAwardId === award.stamp.id;
                return (
                  <button
                    key={award.stamp.id}
                    type="button"
                    className="fb-btn fb-award-plaque"
                    data-award-id={award.stamp.id}
                    data-unlocked={award.unlocked ? 'true' : 'false'}
                    data-selected={isSelected ? 'true' : 'false'}
                    aria-pressed={isSelected}
                    aria-label={`${award.stamp.title} — ${award.unlocked ? 'Earned' : `Locked (${award.progressLabel})`}: ${award.stamp.criteria}`}
                    style={
                      {
                        '--award-accent': award.parchmentInkHex,
                      } as React.CSSProperties
                    }
                    onClick={() => {
                      onPlayFoley?.(award.unlocked ? 'pencil_tap' : 'ui_click', {
                        pitchRate: award.unlocked ? 1.06 : 0.96,
                      });
                      setInspectedAwardId((prev) =>
                        prev === award.stamp.id ? null : award.stamp.id,
                      );
                    }}
                  >
                    <CollectorStampMedallion award={award} />
                    <span className="fb-award-title">{award.stamp.title}</span>
                    <span className="fb-award-status fb-tabular">
                      {award.unlocked ? '✦ Earned' : award.progressLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Cross-Volume Hand-Colored Studio Keepsake Masterpiece Gallery (aggregates gm_artwork_* across ALL published volumes!) */}
          {customArtworks.length > 0 && (() => {
            const visibleArtworks =
              artworkFilter === 'current' && customArtworks.length >= 6
                ? customArtworks.filter((a) => a.volumeId === currentVolId)
                : customArtworks;
            const currentIssuePlateCount = customArtworks.filter((a) => a.volumeId === currentVolId).length;
            return (
            <div
              className="fb-keepsake-section"
              role="region"
              aria-label="Your Hand-Colored Keepsakes"
            >
              <span className="fb-sr-only" role="status" aria-live="polite" aria-atomic="true">
                {printLiveStatus}
              </span>
              <div className="fb-vault-header">
                <h3
                  className="fb-keepsake-section-heading"
                  style={{ borderBottom: 'none', paddingBottom: 0 }}
                >
                  Your Hand-Colored Keepsakes
                </h3>
                <span
                  className="fb-vault-count fb-tabular"
                  data-testid="keepsake-artworks-count"
                >
                  {customArtworks.length}{' '}
                  {customArtworks.length === 1 ? 'Framed Print' : 'Framed Prints'}
                </span>
              </div>
              {customArtworks.length >= 6 && currentIssuePlateCount > 0 && (
                <div className="fb-art-filter-bar" role="tablist" aria-label="Filter hand-colored prints">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={artworkFilter === 'all'}
                    className="fb-btn fb-art-filter-tab fb-tabular"
                    onClick={() => setArtworkFilter('all')}
                  >
                    All Prints ({customArtworks.length})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={artworkFilter === 'current'}
                    className="fb-btn fb-art-filter-tab fb-tabular"
                    onClick={() => setArtworkFilter('current')}
                  >
                    This Issue ({currentIssuePlateCount})
                  </button>
                </div>
              )}
              <div
                className="fb-studio-masterpiece-gallery"
                data-plate-count={visibleArtworks.length}
              >
                {visibleArtworks.map((item) => {
                  const itemKey = `${item.volumeId}::${item.page.puzzleId}`;
                  const isSaved = savedPrintId === itemKey;
                  const pagePadded = String(item.page.pageNumber).padStart(2, '0');
                  return (
                    <div
                      key={itemKey}
                      className="fb-studio-masterpiece-card"
                      data-artwork-volume={item.volumeId}
                      data-artwork-puzzle={item.page.puzzleId}
                    >
                      <button
                        type="button"
                        className="fb-btn fb-studio-masterpiece-btn"
                        aria-label={`Open hand-colored masterpiece: ${item.page.shortTitle} (${item.volumeBadge}, page ${pagePadded})`}
                        onClick={() => onSelectPage(item.page, item.volumeId)}
                      >
                        <span className="fb-studio-masterpiece-frame">
                          {item.artworkDataUrl.trim().length > 0 && (
                            <img
                              src={item.artworkDataUrl}
                              alt={`Hand-colored ${item.page.shortTitle}`}
                              className="fb-studio-masterpiece-img"
                            />
                          )}
                        </span>
                        <span className="fb-studio-masterpiece-caption">
                          <span
                            className="fb-studio-masterpiece-vol fb-tabular"
                            style={
                              item.volumeAccentHex
                                ? { color: getLegibleParchmentInk(item.volumeAccentHex) }
                                : undefined
                            }
                          >
                            {item.volumeBadge} · p. {pagePadded}
                          </span>
                          <span className="fb-studio-thumb-title">{item.page.shortTitle}</span>
                        </span>
                      </button>
                      <div className="fb-studio-masterpiece-actions">
                        <button
                          type="button"
                          className="fb-btn fb-save-print-btn"
                          data-saved={isSaved ? 'true' : 'false'}
                          aria-label={
                            isSaved
                              ? `Print saved for ${item.page.shortTitle}`
                              : `Save print of ${item.page.shortTitle}`
                          }
                          onClick={() =>
                            handleSavePrint(
                              itemKey,
                              item.page.shortTitle,
                              item.artworkDataUrl,
                              item.volumeBadge,
                              item.page.pageNumber,
                              item.volumeAccentHex,
                            )
                          }
                        >
                          {isSaved ? (
                            <span>✓ Print saved!</span>
                          ) : (
                            <>
                              <svg
                                width="15"
                                height="15"
                                viewBox="0 0 16 16"
                                aria-hidden="true"
                              >
                                <path
                                  d="M8 2.2v7.6m0 0l-2.8-2.8M8 9.8l2.8-2.8M2.8 12.6h10.4"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="1.6"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              </svg>
                              <span>Save Print</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          className="fb-btn fb-reopen-plate-btn"
                          data-reopen-volume={item.volumeId}
                          data-reopen-page={item.page.pageNumber}
                          aria-label={`Reopen plate ${item.page.shortTitle} in ${item.volumeBadge}, page ${pagePadded}`}
                          onClick={() => onSelectPage(item.page, item.volumeId)}
                        >
                          Reopen Plate ▸
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            );
          })()}

          {/* Studio Keepsake Plate Progress */}
          {studio && (
            <div className="fb-keepsake-section">
              <h3 className="fb-keepsake-section-heading">Studio Keepsake Plate</h3>
              <button
                type="button"
                className="fb-btn fb-studio-thumb-card"
                onClick={() => onSelectPage(studio.page)}
              >
                <span className="fb-studio-thumb-frame" aria-hidden="true">
                  {studio.artworkDataUrl && studio.artworkDataUrl.trim().length > 0 ? (
                    <img
                      src={studio.artworkDataUrl}
                      alt=""
                      className="fb-studio-thumb-img fb-studio-thumb-img--colored"
                    />
                  ) : studioThumbSrc && studioThumbSrc.trim().length > 0 && !thumbFailed ? (
                    <img
                      src={studioThumbSrc}
                      alt=""
                      className="fb-studio-thumb-img"
                      style={{
                        opacity: studio.dotsCompleted || studio.coloredRegionCount > 0 || studio.solved ? 1 : 0.42,
                      }}
                      onError={() => setThumbFailed(true)}
                    />
                  ) : (
                    <span className="fb-studio-thumb-fallback fb-tabular">
                      p. {String(studio.page.pageNumber).padStart(2, '0')}
                    </span>
                  )}
                </span>

                <span className="fb-studio-thumb-meta">
                  <span className="fb-studio-thumb-title">{studio.page.shortTitle}</span>
                  <span className="fb-studio-thumb-status fb-tabular">
                    {studio.solved
                      ? 'Ink & color studio complete!'
                      : studio.coloredRegionCount > 0
                        ? `${studio.coloredRegionCount} regions colored (${Math.round(studio.progressPercent)}%)`
                        : studio.dotsCompleted
                          ? 'Outline traced — ready to color!'
                          : studio.connectedCount > 0
                            ? `${studio.connectedCount} dots connected`
                            : 'Tap to trace dots or color plate'}
                  </span>
                  <span className="fb-studio-swatches" aria-hidden="true">
                    {studioPaletteHexes.map((hex, i) => {
                      const idx = i + 1;
                      const filled = studio.solved || studio.usedColorIndices.includes(idx);
                      return (
                        <span
                          key={`${idx}-${hex}`}
                          className="fb-studio-swatch-dot"
                          data-filled={filled ? 'true' : 'false'}
                          style={{ backgroundColor: filled ? hex : 'transparent', borderColor: hex }}
                        />
                      );
                    })}
                  </span>
                </span>

                <span style={{ color: '#266541', fontWeight: 700, fontSize: 16 }} aria-hidden="true">
                  ▸
                </span>
              </button>
            </div>
          )}

          {/* Miniature Genre-Tinted SOLVED Stamp Gallery */}
          <div className="fb-keepsake-section">
            <h3 className="fb-keepsake-section-heading">Issue Stamp Folio</h3>
            <div className="fb-keepsake-stamps">
              {pages.map((page, idx) => {
                const env = puzzles[page.puzzleId];
                const isSolved = isPageStamped(env);
                const isLost =
                  !isSolved &&
                  Boolean(
                    env?.data &&
                      typeof env.data === 'object' &&
                      !Array.isArray(env.data) &&
                      (env.data as Record<string, unknown>).status === 'lost',
                  );
                const progress = isSolved ? 100 : isLost ? 0 : Math.min(99, env?.progressPercent ?? 0);
                const tilt = STAMP_TILTS[idx % STAMP_TILTS.length] ?? -6;
                const pageNum = String(page.pageNumber).padStart(2, '0');
                const theme = getGenreTheme(page.kind);

                return (
                  <button
                    key={page.puzzleId}
                    type="button"
                    className="fb-btn fb-keepsake-stamp-cell"
                    data-solved={isSolved ? 'true' : 'false'}
                    onClick={() => onSelectPage(page)}
                  >
                    {isSolved ? (
                      <span
                        className="fb-mini-seal"
                        style={{ transform: `rotate(${tilt}deg)` }}
                        aria-hidden="true"
                      >
                        <svg viewBox="0 0 72 72" width="58" height="58">
                          <circle
                            cx="36"
                            cy="36"
                            r="31"
                            fill="rgba(247, 243, 233, 0.45)"
                            stroke={theme.primary}
                            strokeWidth="2.8"
                            strokeDasharray="12 1.6 24 1.4"
                          />
                          <circle
                            cx="36"
                            cy="36"
                            r="26"
                            fill="none"
                            stroke={theme.primary}
                            strokeWidth="1.2"
                          />
                          <text
                            x="36"
                            y="33"
                            textAnchor="middle"
                            fill={theme.primary}
                            fontFamily="'Fraunces Variable', 'Fraunces', Georgia, serif"
                            fontSize="12"
                            fontWeight="800"
                          >
                            SOLVED
                          </text>
                          <text
                            x="36"
                            y="47"
                            textAnchor="middle"
                            fill={theme.primary}
                            fontFamily="'IBM Plex Sans', sans-serif"
                            fontSize="10"
                            fontWeight="700"
                          >
                            p. {pageNum}
                          </text>
                        </svg>
                      </span>
                    ) : (
                      <span
                        className="fb-mini-seal-empty fb-tabular"
                        style={{ borderColor: theme.primary, color: theme.primary }}
                        aria-hidden="true"
                      >
                        p. {pageNum}
                      </span>
                    )}

                    <span className="fb-keepsake-cell-title">{page.shortTitle}</span>
                    <span className="fb-keepsake-cell-meta fb-tabular">
                      {isSolved && env
                        ? formatTotalTime(env.elapsedMs)
                        : progress > 0
                          ? `${Math.round(progress)}% in progress`
                          : theme.badge}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dog-Ear Bookmarks Quick-Jump */}
          <div className="fb-keepsake-section">
            <h3 className="fb-keepsake-section-heading">Dog-Ear Bookmarks</h3>
            {bookmarkedPages.length === 0 ? (
              <p className="fb-keepsake-empty-note">
                Fold the top-right corner of any puzzle page to pin a quick bookmark here.
              </p>
            ) : (
              <ul className="fb-keepsake-bookmarks">
                {bookmarkedPages.map((page) => (
                  <li key={page.puzzleId}>
                    <button
                      type="button"
                      className="fb-btn fb-keepsake-bookmark-btn"
                      onClick={() => onSelectPage(page)}
                    >
                      <span className="fb-toc-dogear-tag" aria-hidden="true">
                        <svg width="16" height="16" viewBox="0 0 16 16">
                          <path d="M3 2h10v12l-5-3.4L3 14V2z" fill="currentColor" />
                        </svg>
                      </span>
                      <span className="fb-tabular" style={{ color: 'var(--graphite)' }}>
                        p. {String(page.pageNumber).padStart(2, '0')}
                      </span>
                      <span style={{ flex: 1, textAlign: 'left', fontWeight: 600 }}>
                        {page.shortTitle}
                      </span>
                      <span aria-hidden="true">▸</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          </>
          )}

          {!hasTrophyCabinet && (
          <>
          {/* The Royal Collector's Shelf — Legacy single-volume view only (retired in unified 36-Book + 3-Tab Trophy Drawer!) */}
          <div
            className="fb-keepsake-section"
            role="region"
            aria-label={ISSUE_SHELF_COPY.shelfTitle}
          >
            <div className="fb-vault-header">
              <h3
                className="fb-keepsake-section-heading"
                style={{ borderBottom: 'none', paddingBottom: 0 }}
              >
                {ISSUE_SHELF_COPY.shelfTitle}
              </h3>
              <span className="fb-vol2-kicker fb-tabular">
                {hasOtherPublishedVolumes ? 'Anthology Shelf' : 'Coming Next'}
              </span>
            </div>
            <p className="fb-awards-subtitle">{ISSUE_SHELF_COPY.shelfSubtitle}</p>

            <div className="fb-shelf-spine-list">
              {shelfIssues.map((issue) => {
                const pubVol = publishedVolumes?.find(
                  (v) =>
                    !isArcadeVolume(v.volumeId, v.editionLabel) &&
                    v.issueNumber === issue.issueNumber &&
                    v.volumeId !== currentVolId,
                );
                const coverPath =
                  (pubVol ? resolveVolumeThumbUrl(pubVol) : null) ??
                  getVerifiedShelfCoverUrl(issue.coverAssetSlug) ??
                  pubVol?.coverArtUrl ??
                  null;
                const coverSrcSet = pubVol ? resolveVolumeThumbSrcSet(pubVol) : undefined;
                const showCover = Boolean(coverPath && !failedShelfSlugs[issue.coverAssetSlug]);
                const pubManifest = pubVol ? loadedVolumeManifests?.[pubVol.volumeId] : undefined;
                const pubTotal = pubManifest?.pages.length ?? pubVol?.pageCount ?? issue.pageCount ?? 0;
                const pubSolvedCount = pubVol
                  ? countSolvedPagesForVolume({
                      volumeId: pubVol.volumeId,
                      manifest: pubManifest,
                      fallbackPageCount: pubTotal,
                    })
                  : 0;
                const pubTally = pubTotal > 0 ? `${pubSolvedCount}/${pubTotal}` : `${pubSolvedCount} stamped`;
                return (
                  <div
                    key={issue.id}
                    className="fb-vol2-teaser"
                    style={{ '--shelf-accent': issue.accentHex } as React.CSSProperties}
                  >
                    <div
                      className="fb-vol2-cover-plate"
                      style={{ backgroundColor: issue.accentHex }}
                      aria-hidden="true"
                    >
                      {showCover && coverPath && resolveAssetUrl(coverPath).trim().length > 0 ? (
                        <img
                          src={resolveAssetUrl(coverPath)}
                          srcSet={coverSrcSet}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          className="fb-vol2-cover-img"
                          onError={() =>
                            setFailedShelfSlugs((prev) => ({
                              ...prev,
                              [issue.coverAssetSlug]: true,
                            }))
                          }
                        />
                      ) : (
                        <span
                          className="fb-vol2-cover-fallback"
                          style={{ color: issue.textOnAccentHex }}
                        >
                          {getIssueRomanNumeral(issue.issueNumber)}
                        </span>
                      )}
                    </div>
                    <div className="fb-vol2-copy">
                      <p
                        className="fb-vol2-issue-tag fb-tabular"
                        style={{ color: getLegibleParchmentInk(issue.accentHex) }}
                      >
                        {issue.editionStamp}
                        {pubVol ? ` · ${pubTally}` : ''}
                      </p>
                      <h4 className="fb-vol2-title">{issue.title}</h4>
                      <p className="fb-vol2-tagline">{issue.tagline}</p>
                      <p className="fb-vol2-desc">{issue.teaserNote}</p>
                      {pubVol && onSelectVolume && (
                        <button
                          type="button"
                          className="fb-btn fb-shelf-open-vol-btn fb-tabular"
                          data-open-volume={pubVol.volumeId}
                          onClick={() => onSelectVolume(pubVol.volumeId)}
                        >
                          Open {pubVol.shortBadge ?? `Issue No. ${String(issue.issueNumber).padStart(2, '0')}`} ({pubTally}) ▸
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Any extra published volumes (e.g. The Brass Arcade / Arcade II) not matched by numbered shelf issues */}
              {(publishedVolumes ?? [])
                .filter(
                  (v) =>
                    v.volumeId !== currentVolId &&
                    (isArcadeVolume(v.volumeId, v.editionLabel) ||
                      !getIssueShelfEntry(v.issueNumber)),
                )
                .map((extraVol) => {
                  const slugKey = `extra-${extraVol.volumeId}`;
                  const isExtraArcade = isArcadeVolume(extraVol.volumeId, extraVol.editionLabel);
                  const isExtraArcade2 = extraVol.volumeId === 'arcade2';
                  const extraThumbUrl = resolveVolumeThumbUrl(extraVol);
                  const extraThumbSrcSet = resolveVolumeThumbSrcSet(extraVol);
                  const showCover = Boolean(extraThumbUrl && !failedShelfSlugs[slugKey]);
                  const accent =
                    extraVol.accentHex ?? (isExtraArcade ? arcadeMeta?.accentHex : undefined) ?? '#653C78';
                  const extraManifest = loadedVolumeManifests?.[extraVol.volumeId];
                  const totalNum =
                    extraManifest?.pages.length ??
                    extraVol.pageCount ??
                    (isExtraArcade2
                      ? ARCADE2_KEEPSAKE_META.totalGames
                      : isExtraArcade
                        ? arcadeMeta?.totalGames
                        : undefined) ??
                    0;
                  const solvedNum = countSolvedPagesForVolume({
                    volumeId: extraVol.volumeId,
                    manifest: extraManifest,
                    fallbackPageCount: totalNum,
                  });
                  const tally = totalNum > 0 ? `${solvedNum}/${totalNum}` : `${solvedNum} stamped`;
                  const openLabel =
                    extraVol.shortBadge ??
                    (isExtraArcade ? 'Arcade' : `Vol. ${String(extraVol.issueNumber).padStart(2, '0')}`);
                  return (
                    <div
                      key={slugKey}
                      className="fb-vol2-teaser"
                      style={{ '--shelf-accent': accent } as React.CSSProperties}
                    >
                      <div
                        className="fb-vol2-cover-plate"
                        style={{ backgroundColor: accent }}
                        aria-hidden="true"
                      >
                        {showCover &&
                        extraThumbUrl &&
                        resolveAssetUrl(extraThumbUrl).trim().length > 0 ? (
                          <img
                            src={resolveAssetUrl(extraThumbUrl)}
                            srcSet={extraThumbSrcSet}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            className="fb-vol2-cover-img"
                            onError={() =>
                              setFailedShelfSlugs((prev) => ({ ...prev, [slugKey]: true }))
                            }
                          />
                        ) : (
                          <span className="fb-vol2-cover-fallback" style={{ color: '#FAF7F0' }}>
                            {isExtraArcade ? '★' : getIssueRomanNumeral(extraVol.issueNumber)}
                          </span>
                        )}
                      </div>
                      <div className="fb-vol2-copy">
                        <p
                          className="fb-vol2-issue-tag fb-tabular"
                          style={{ color: getLegibleParchmentInk(accent) }}
                        >
                          {(isExtraArcade2
                            ? ARCADE2_KEEPSAKE_META.editionStamp
                            : isExtraArcade
                              ? arcadeMeta?.editionStamp
                              : null) ?? extraVol.editionLabel}{' '}
                          · {tally}
                        </p>
                        <h4 className="fb-vol2-title">
                          {isExtraArcade2
                            ? extraVol.subtitle || ARCADE2_KEEPSAKE_META.title
                            : isExtraArcade
                              ? extraVol.subtitle || arcadeMeta?.title || extraVol.title
                              : extraVol.subtitle || extraVol.title}
                        </h4>
                        {isExtraArcade2 ? (
                          <>
                            <p className="fb-vol2-tagline">{ARCADE2_KEEPSAKE_META.tagline}</p>
                            <p className="fb-vol2-desc">{ARCADE2_KEEPSAKE_META.teaserNote}</p>
                          </>
                        ) : (
                          isExtraArcade &&
                          arcadeMeta && (
                            <>
                              <p className="fb-vol2-tagline">{arcadeMeta.tagline}</p>
                              <p className="fb-vol2-desc">{arcadeMeta.teaserNote}</p>
                            </>
                          )
                        )}
                        {onSelectVolume && (
                          <button
                            type="button"
                            className="fb-btn fb-shelf-open-vol-btn fb-tabular"
                            data-open-volume={extraVol.volumeId}
                            onClick={() => onSelectVolume(extraVol.volumeId)}
                          >
                            Open {openLabel} ({tally}) ▸
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}

              {hasOtherPublishedVolumes && upcomingAnthologyIssues.length > 0 && (
                <div
                  className="fb-upcoming-editions-block"
                  data-testid="keepsake-upcoming-editions"
                  aria-label="Forthcoming Anthology Editions"
                >
                  <div className="fb-upcoming-editions-header">
                    <h4 className="fb-upcoming-editions-heading">Forthcoming Editions</h4>
                    <span className="fb-vol2-kicker fb-tabular">
                      Issues {getIssueRomanNumeral(upcomingAnthologyIssues[0]!.issueNumber)}–
                      {getIssueRomanNumeral(
                        upcomingAnthologyIssues[upcomingAnthologyIssues.length - 1]!.issueNumber,
                      )}
                    </span>
                  </div>
                  <div className="fb-upcoming-editions-list">
                    {upcomingAnthologyIssues.map((upcoming) => (
                      <div
                        key={upcoming.id}
                        className="fb-upcoming-edition-card"
                        data-upcoming-issue={upcoming.issueNumber}
                        style={{ '--shelf-accent': upcoming.accentHex } as React.CSSProperties}
                      >
                        <div
                          className="fb-upcoming-edition-spine"
                          style={{
                            backgroundColor: upcoming.accentHex,
                            color: upcoming.textOnAccentHex,
                          }}
                          aria-hidden="true"
                        >
                          {getIssueRomanNumeral(upcoming.issueNumber)}
                        </div>
                        <div className="fb-upcoming-edition-copy">
                          <span
                            className="fb-upcoming-edition-stamp fb-tabular"
                            style={{ color: getLegibleParchmentInk(upcoming.accentHex) }}
                          >
                            {upcoming.editionStamp}
                          </span>
                          <h5 className="fb-upcoming-edition-title">{upcoming.title}</h5>
                          <p className="fb-upcoming-edition-tagline">{upcoming.tagline}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div
                className="fb-shelf-custom-note"
                style={
                  {
                    '--shelf-accent': ISSUE_SHELF_COPY.customFolioShelfCard.accentHex,
                  } as React.CSSProperties
                }
              >
                <span className="fb-vol2-issue-tag fb-tabular">
                  {ISSUE_SHELF_COPY.customFolioShelfCard.editionStamp}
                </span>
                <span className="fb-shelf-custom-title">
                  {ISSUE_SHELF_COPY.customFolioShelfCard.title}
                </span>
                <span className="fb-vol2-desc">
                  {(publishedVolumes?.length ?? 0) >= 7 &&
                  almanacLedger &&
                  almanacLedger.grandTotal > 68
                    ? `Mix and match ${almanacLedger.grandTotal} pages across ${publishedVolumes!.length} volumes and all ${publishedVolumes?.some((v) => isOriginalsVolume(v.volumeId, v.editionLabel)) ? 44 : 36} puzzle books.`
                    : ISSUE_SHELF_COPY.customFolioShelfCard.tagline}{' '}
                  {ISSUE_SHELF_COPY.customFolioShelfCard.teaserNote}
                </span>
                {onOpenCustomFolio && (
                  <button
                    type="button"
                    data-testid="keepsake-open-custom-folio-btn"
                    className="fb-btn fb-shelf-open-vol-btn fb-tabular"
                    onClick={() => {
                      onPlayFoley?.('page_flip', { pitchRate: 1.02 });
                      onOpenCustomFolio();
                    }}
                  >
                    Open Custom Folio Picker →
                  </button>
                )}
              </div>
            </div>
          </div>
          </>
          )}
        </div>
      </section>
    </div>
  );
};
