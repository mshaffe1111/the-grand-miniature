/**
 * Visual Collector's How-to-Play Sheet (`?` button on every puzzle page).
 * Features bespoke inline SVG visual mini-diagrams for every puzzle family,
 * 3 crisp mobile-first steps (<= 14 words each), and device-appropriate control tips.
 * Strictly Zero-BBB (no speech bubbles, no card-in-card soup, >= 44px close).
 */

import React, { useEffect, useRef } from 'react';
import type { PuzzleKind, ViewportMode } from '../contracts/puzzle';
import { OriginalRuleDiagram } from '../puzzles/originals/shared/OriginalRuleDiagrams';
import { isFeaturedOriginalKind } from './gameModeCatalog';
import { getGenreTheme } from './genreTheme';
import { getHowToPlayGuide, getVolumeTipHeading } from './howToPlayGuides';
import { Sprint4HowToPlayDiagram, isSprint4PrestageKind } from './sprint4GuidesPrestage';

export interface HowToPlaySheetProps {
  puzzleKind: PuzzleKind;
  viewportMode: ViewportMode;
  volumeId?: string;
  issueNumber?: number;
  pageTitle?: string;
  pageId?: string;
  onClose: () => void;
}

const HowToPlayDiagram: React.FC<{ kind: PuzzleKind; primaryHex: string }> = ({
  kind,
  primaryHex,
}) => {
  if (isFeaturedOriginalKind(String(kind))) {
    return <OriginalRuleDiagram kind={kind} />;
  }
  if (isSprint4PrestageKind(kind)) {
    return <Sprint4HowToPlayDiagram kind={kind} primaryHex={primaryHex} />;
  }
  switch (kind) {
    case 'nonogram':
      return (
        <svg viewBox="0 0 280 84" className="fb-howto-diagram-svg" aria-hidden="true">
          <text x="16" y="47" fill="#1C1B19" fontFamily="'IBM Plex Sans', sans-serif" fontSize="14" fontWeight="800">
            2  1
          </text>
          {/* Row of 5 squares showing 2 filled, 1 blank (×), 1 filled, 1 blank */}
          {[
            { state: 'fill', label: '' },
            { state: 'fill', label: '' },
            { state: 'mark', label: '×' },
            { state: 'fill', label: '' },
            { state: 'empty', label: '' },
          ].map((c, i) => (
            <g key={i} transform={`translate(${62 + i * 40}, 20)`}>
              <rect
                width="36"
                height="36"
                rx="3"
                fill={c.state === 'fill' ? '#1A6B6A' : '#FFFDF8'}
                stroke="#1C1B19"
                strokeWidth="1.6"
              />
              {c.state === 'mark' && (
                <text x="18" y="24" textAnchor="middle" fill="#C23B2B" fontSize="18" fontWeight="700">
                  ×
                </text>
              )}
            </g>
          ))}
          <text x="100" y="74" textAnchor="middle" fill="#1A6B6A" fontSize="12" fontWeight="700">
            Run of 2
          </text>
          <text x="160" y="74" textAnchor="middle" fill="#C23B2B" fontSize="12" fontWeight="700">
            Gap
          </text>
          <text x="200" y="74" textAnchor="middle" fill="#1A6B6A" fontSize="12" fontWeight="700">
            Run of 1
          </text>
        </svg>
      );

    case 'wordle':
      return (
        <svg viewBox="0 0 280 86" className="fb-howto-diagram-svg" aria-hidden="true">
          {[
            { ch: 'C', bg: '#266541', fg: '#FAF7F0', tag: 'Exact ✓' },
            { ch: 'H', bg: '#E0A128', fg: '#1C1B19', tag: 'Moved ◆' },
            { ch: 'A', bg: '#4A4E54', fg: '#FAF7F0', tag: 'Absent ×' },
            { ch: 'I', bg: '#266541', fg: '#FAF7F0', tag: 'Exact ✓' },
            { ch: 'R', bg: '#4A4E54', fg: '#FAF7F0', tag: 'Absent ×' },
          ].map((t, i) => (
            <g key={i} transform={`translate(${16 + i * 52}, 10)`}>
              <rect width="42" height="42" rx="3" fill={t.bg} stroke="#1C1B19" strokeWidth="1.5" />
              <text x="21" y="28" textAnchor="middle" fill={t.fg} fontSize="20" fontWeight="800">
                {t.ch}
              </text>
              <text x="21" y="68" textAnchor="middle" fill="#1C1B19" fontSize="11.5" fontWeight="700">
                {t.tag}
              </text>
            </g>
          ))}
        </svg>
      );

    case 'dot-to-dot':
      return (
        <svg viewBox="0 0 280 86" className="fb-howto-diagram-svg" aria-hidden="true">
          {/* Stage 1: Connect numbered Bezier dots */}
          <path d="M22 56 Q52 14 84 40 T116 24" fill="none" stroke="#1C1B19" strokeWidth="2.2" strokeDasharray="5 3" />
          {[
            { x: 22, y: 56, n: '1' },
            { x: 54, y: 31, n: '2' },
            { x: 86, y: 40, n: '3' },
            { x: 116, y: 24, n: '4' },
          ].map((d) => (
            <g key={d.n}>
              <circle cx={d.x} cy={d.y} r="9.5" fill="#FFFDF8" stroke="#266541" strokeWidth="1.9" />
              <text x={d.x} y={d.y + 3.5} textAnchor="middle" fill="#1C1B19" fontSize="10.5" fontWeight="800">
                {d.n}
              </text>
            </g>
          ))}
          <text x="138" y="44" textAnchor="middle" fill="#9A7228" fontSize="17" fontWeight="800">
            →
          </text>
          {/* Stage 2: Adult Coloring Studio — Stained glass + 5 tactile studio brushes */}
          <polygon points="154,50 176,16 212,26 198,58" fill="#F0B841" stroke="#1C1B19" strokeWidth="1.8" />
          <polygon points="176,16 212,26 202,42 172,34" fill="#1B6B6E" opacity="0.82" stroke="#1C1B19" strokeWidth="1.2" />
          {/* Mini studio brush strokes (Pencil, Crayon, Watercolor, Smudger, Blender) */}
          {[
            { y: 18, color: '#C23B2B', w: 36, op: 0.95 },
            { y: 28, color: '#D49A2A', w: 40, op: 0.85 },
            { y: 38, color: '#1D4E89', w: 42, op: 0.55 },
            { y: 48, color: '#653C78', w: 34, op: 0.45 },
            { y: 58, color: '#266541', w: 38, op: 0.72 },
          ].map((b, i) => (
            <line
              key={i}
              x1="222"
              y1={b.y}
              x2={222 + b.w}
              y2={b.y}
              stroke={b.color}
              strokeWidth="4.2"
              strokeLinecap="round"
              opacity={b.op}
            />
          ))}
          <text x="68" y="78" textAnchor="middle" fill="#4A4E54" fontSize="11" fontWeight="700">
            1 → 2 → 3 Ink Trace
          </text>
          <text x="208" y="78" textAnchor="middle" fill="#4A4E54" fontSize="11" fontWeight="700">
            Pencil · Crayon · Watercolor
          </text>
        </svg>
      );

    case 'coloring':
      return (
        <svg viewBox="0 0 280 86" className="fb-howto-diagram-svg" aria-hidden="true">
          {/* True Adult Coloring Book Studio: 5 tactile brush instruments + stained-glass swatch */}
          {[
            { label: 'Pencil', color: '#C23B2B', x: 14, strokeW: 3, op: 0.95 },
            { label: 'Crayon', color: '#D49A2A', x: 64, strokeW: 5, op: 0.86 },
            { label: 'Water', color: '#1B6B6E', x: 114, strokeW: 7, op: 0.48 },
            { label: 'Smudge', color: '#653C78', x: 164, strokeW: 6, op: 0.42 },
            { label: 'Blend', color: '#1D4E89', x: 214, strokeW: 5.5, op: 0.68 },
          ].map((tool) => (
            <g key={tool.label} transform={`translate(${tool.x}, 10)`}>
              <rect
                width="44"
                height="44"
                rx="4"
                fill="#FFFDF8"
                stroke="#9A7228"
                strokeWidth="1.3"
              />
              <path
                d="M8 31 Q18 13 24 23 T37 15"
                fill="none"
                stroke={tool.color}
                strokeWidth={tool.strokeW}
                strokeLinecap="round"
                opacity={tool.op}
              />
              <text x="22" y="61" textAnchor="middle" fill="#1C1B19" fontSize="10.5" fontWeight="700">
                {tool.label}
              </text>
            </g>
          ))}
          <text x="140" y="83" textAnchor="middle" fill="#4A4E54" fontSize="10" fontWeight="700">
            By Number or Free Color · 5 Brushes · Ink Guard
          </text>
        </svg>
      );

    case 'spot-the-difference':
      return (
        <svg viewBox="0 0 280 86" className="fb-howto-diagram-svg" aria-hidden="true">
          <rect x="18" y="10" width="104" height="54" rx="3" fill="#EFE8D7" stroke="#9A7228" strokeWidth="1.5" />
          <circle cx="52" cy="36" r="10" fill="#D49A2A" stroke="#1C1B19" strokeWidth="1.3" />
          <rect x="78" y="26" width="26" height="20" fill="#1D4E89" stroke="#1C1B19" strokeWidth="1.3" />
          <text x="140" y="42" textAnchor="middle" fill="#9A7228" fontSize="14" fontWeight="800">
            VS
          </text>
          <rect x="158" y="10" width="104" height="54" rx="3" fill="#EFE8D7" stroke="#9A7228" strokeWidth="1.5" />
          <circle cx="192" cy="36" r="10" fill="#D49A2A" stroke="#1C1B19" strokeWidth="1.3" />
          <circle cx="231" cy="36" r="15" fill="none" stroke="#C23B2B" strokeWidth="2.8" strokeDasharray="70 7" />
          <text x="231" y="41" textAnchor="middle" fill="#C23B2B" fontSize="12" fontWeight="800">
            !
          </text>
          <text x="140" y="79" textAnchor="middle" fill="#4A4E54" fontSize="11.2" fontWeight="700">
            Compare twin plates &amp; tap differences on either
          </text>
        </svg>
      );

    case 'whats-wrong':
    case 'hidden-pictures':
      return (
        <svg viewBox="0 0 280 86" className="fb-howto-diagram-svg" aria-hidden="true">
          <rect x="20" y="12" width="110" height="60" rx="3" fill="#EFE8D7" stroke="#9A7228" strokeWidth="1.5" />
          <circle cx="75" cy="42" r="19" fill="none" stroke="#C23B2B" strokeWidth="3" strokeDasharray="88 8" />
          <text x="75" y="47" textAnchor="middle" fill="#C23B2B" fontSize="13" fontWeight="800">
            TAP!
          </text>
          <text x="150" y="48" textAnchor="middle" fill="#9A7228" fontSize="18" fontWeight="800">
            +
          </text>
          <circle cx="212" cy="40" r="22" fill="#FFFDF8" stroke="#1C1B19" strokeWidth="2.2" />
          <line x1="228" y1="56" x2="246" y2="74" stroke="#1C1B19" strokeWidth="4.5" strokeLinecap="round" />
          <text x="212" y="45" textAnchor="middle" fill="#1D4E89" fontSize="13" fontWeight="800">
            2×
          </text>
        </svg>
      );

    case 'word-search':
      return (
        <svg viewBox="0 0 280 86" className="fb-howto-diagram-svg" aria-hidden="true">
          {/* 4x3 miniature letter grid with golden highlighter swipe across C-O-G-S */}
          <line
            x1="34"
            y1="20"
            x2="130"
            y2="56"
            stroke="#F0B841"
            strokeWidth="16"
            strokeLinecap="round"
            opacity="0.72"
          />
          {[
            ['C', 'R', 'A', 'T'],
            ['B', 'O', 'P', 'E'],
            ['L', 'N', 'G', 'S'],
          ].map((row, r) =>
            row.map((ch, c) => (
              <text
                key={`${r}-${c}`}
                x={34 + c * 32}
                y={24 + r * 20}
                textAnchor="middle"
                fill="#1C1B19"
                fontSize="13"
                fontWeight={r === c || (r === 2 && c === 3) ? '800' : '600'}
              >
                {ch}
              </text>
            )),
          )}
          <line x1="168" y1="14" x2="168" y2="68" stroke="#D5CCB8" strokeWidth="1.2" />
          <text x="184" y="30" fill="#266541" fontSize="12.5" fontWeight="800" textDecoration="line-through">
            ✓ COGS
          </text>
          <text x="184" y="50" fill="#1C1B19" fontSize="12.5" fontWeight="700">
            • BRASS
          </text>
          <text x="140" y="81" textAnchor="middle" fill="#4A4E54" fontSize="11.2" fontWeight="700">
            Drag straight across, down, or diagonally
          </text>
        </svg>
      );

    case 'hangman':
      return (
        <svg viewBox="0 0 280 86" className="fb-howto-diagram-svg" aria-hidden="true">
          {/* Brass beam + 6 safety bolt indicators */}
          <rect x="18" y="14" width="84" height="7" rx="2" fill="#9A7228" stroke="#1C1B19" strokeWidth="1.2" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <circle
              key={i}
              cx={26 + i * 13.5}
              cy="17.5"
              r="3"
              fill={i < 4 ? '#F0B841' : '#C23B2B'}
              stroke="#1C1B19"
              strokeWidth="0.9"
            />
          ))}
          <text x="60" y="39" textAnchor="middle" fill="#4A4E54" fontSize="10.5" fontWeight="700">
            6 Bolts Hold!
          </text>
          {/* Letter slots for C L O C K */}
          {['C', 'L', '_', 'C', 'K'].map((ch, i) => (
            <g key={i} transform={`translate(${122 + i * 28}, 14)`}>
              <text x="11" y="21" textAnchor="middle" fill="#1C1B19" fontSize="16" fontWeight="800">
                {ch === '_' ? '' : ch}
              </text>
              <line x1="2" y1="26" x2="20" y2="26" stroke="#1C1B19" strokeWidth="2" />
            </g>
          ))}
          {/* Right/wrong keycap preview */}
          <rect x="44" y="50" width="44" height="24" rx="3" fill="#266541" stroke="#1C1B19" strokeWidth="1.3" />
          <text x="66" y="66" textAnchor="middle" fill="#FAF7F0" fontSize="12" fontWeight="800">
            C ✓
          </text>
          <rect x="102" y="50" width="44" height="24" rx="3" fill="#C23B2B" stroke="#1C1B19" strokeWidth="1.3" />
          <text x="124" y="66" textAnchor="middle" fill="#FAF7F0" fontSize="12" fontWeight="800">
            Z ×
          </text>
          <text x="208" y="66" textAnchor="middle" fill="#4A4E54" fontSize="11.2" fontWeight="700">
            Guess before 6 slips!
          </text>
        </svg>
      );

    case 'connections':
      return (
        <svg viewBox="0 0 280 86" className="fb-howto-diagram-svg" aria-hidden="true">
          {/* Solved top category band */}
          <rect x="24" y="8" width="232" height="24" rx="4" fill="#F0B841" stroke="#1C1B19" strokeWidth="1.4" />
          <text x="140" y="24" textAnchor="middle" fill="#1C1B19" fontSize="9.8" fontWeight="800">
            WATCH PARTS · GEAR · SPRING · DIAL · HAND
          </text>
          {/* 4 selected matching tiles below */}
          {['CROWN', 'JEWEL', 'CHAIN', 'CHIME'].map((w, i) => (
            <g key={w} transform={`translate(${24 + i * 59}, 40)`}>
              <rect width="54" height="24" rx="3" fill="#1D4E89" stroke="#1C1B19" strokeWidth="1.3" />
              <text x="27" y="16" textAnchor="middle" fill="#FAF7F0" fontSize="10" fontWeight="800">
                {w}
              </text>
            </g>
          ))}
          <text x="140" y="80" textAnchor="middle" fill="#4A4E54" fontSize="11.2" fontWeight="700">
            Pick 4 linked words &amp; tap Submit
          </text>
        </svg>
      );

    case 'rebus':
      return (
        <svg viewBox="0 0 280 86" className="fb-howto-diagram-svg" aria-hidden="true">
          {/* Classic typographic sight-pun box: STAND over I => I UNDERSTAND */}
          <rect x="20" y="10" width="96" height="54" rx="3" fill="#FFFDF8" stroke="#1C1B19" strokeWidth="1.6" />
          <text x="68" y="33" textAnchor="middle" fill="#C23B2B" fontSize="15" fontWeight="800">
            STAND
          </text>
          <line x1="36" y1="39" x2="100" y2="39" stroke="#9A7228" strokeWidth="1.4" />
          <text x="68" y="55" textAnchor="middle" fill="#1C1B19" fontSize="15" fontWeight="800">
            I
          </text>
          <text x="136" y="43" textAnchor="middle" fill="#9A7228" fontSize="18" fontWeight="800">
            →
          </text>
          <rect x="156" y="18" width="106" height="38" rx="3" fill="#FBF1D4" stroke="#9A7228" strokeWidth="1.5" />
          <text x="209" y="42" textAnchor="middle" fill="#1C1B19" fontSize="12.5" fontWeight="800">
            I UNDERSTAND
          </text>
          <text x="140" y="80" textAnchor="middle" fill="#4A4E54" fontSize="11.2" fontWeight="700">
            Read position, size, or split as a phrase!
          </text>
        </svg>
      );

    case 'sudoku':
      return (
        <svg viewBox="0 0 280 86" className="fb-howto-diagram-svg" aria-hidden="true">
          {/* 3x3 sub-box showing given digits + penciled candidate notes */}
          {[
            ['5', '3', ''],
            ['6', '', '1'],
            ['', '9', '8'],
          ].map((row, r) =>
            row.map((val, c) => (
              <g key={`${r}-${c}`} transform={`translate(${44 + c * 24}, ${6 + r * 22})`}>
                <rect
                  width="24"
                  height="22"
                  fill={r === 1 && c === 1 ? '#F7E5B4' : '#FFFDF8'}
                  stroke="#1C1B19"
                  strokeWidth="1.2"
                />
                {val ? (
                  <text x="12" y="15.5" textAnchor="middle" fill="#1C1B19" fontSize="13" fontWeight="800">
                    {val}
                  </text>
                ) : r === 1 && c === 1 ? (
                  <text x="12" y="15" textAnchor="middle" fill="#1D4E89" fontSize="9.5" fontWeight="700">
                    4 · 7
                  </text>
                ) : null}
              </g>
            )),
          )}
          <rect x="44" y="6" width="72" height="66" fill="none" stroke="#1C1B19" strokeWidth="2.4" />
          <text x="196" y="29" textAnchor="middle" fill="#1C1B19" fontSize="12" fontWeight="800">
            1–9 Once Each
          </text>
          <text x="196" y="47" textAnchor="middle" fill="#1D4E89" fontSize="11.2" fontWeight="700">
            Row · Column · Box
          </text>
          <text x="196" y="65" textAnchor="middle" fill="#4A4E54" fontSize="10.8" fontWeight="600">
            Use Pencil for notes
          </text>
        </svg>
      );

    case 'maze-zip':
      return (
        <svg viewBox="0 0 280 86" className="fb-howto-diagram-svg" aria-hidden="true">
          {/* Left Panel: Classic Maze (Anchor -> Lighthouse through brass walls) */}
          <text x="68" y="10" textAnchor="middle" fill="#735318" fontSize="8.8" fontWeight="800" letterSpacing="0.06em">
            MAZE
          </text>
          <rect x="16" y="14" width="104" height="50" rx="3" fill="#FFFDF8" stroke="#1C1B19" strokeWidth="1.5" />
          {/* Internal brass maze walls */}
          <path d="M50 14 V44 M84 34 V64 M50 30 H72" fill="none" stroke="#1C1B19" strokeWidth="2.2" strokeLinecap="round" />
          {/* Continuous inked path from Start Anchor (S) to Lighthouse Goal (G) */}
          <path
            d="M32 28 V52 H67 V24 H103 V48"
            fill="none"
            stroke="#1D4E89"
            strokeWidth="4.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="32" cy="28" r="8" fill="#1D4E89" stroke="#1C1B19" strokeWidth="1.3" />
          <text x="32" y="31.5" textAnchor="middle" fill="#FFFDF8" fontSize="9.5" fontWeight="800">
            A
          </text>
          <polygon points="103,40 110,54 96,54" fill="#F0B841" stroke="#1C1B19" strokeWidth="1.3" />
          <circle cx="103" cy="40" r="2.6" fill="#C23B2B" />

          {/* Vertical brass divider */}
          <line x1="136" y1="8" x2="136" y2="66" stroke="#CBB78E" strokeWidth="1" strokeDasharray="3 2" />

          {/* Right Panel: Zip Path (continuous unbroken path through 1 -> 2 -> 3) */}
          <text x="208" y="10" textAnchor="middle" fill="#735318" fontSize="8.8" fontWeight="800" letterSpacing="0.06em">
            ZIP PATH
          </text>
          {[0, 1].map((r) =>
            [0, 1, 2].map((c) => (
              <rect
                key={`${r}-${c}`}
                x={152 + c * 37}
                y={14 + r * 25}
                width="35"
                height="24"
                rx="2.5"
                fill="#FFFDF8"
                stroke="#9A7228"
                strokeWidth="1.2"
              />
            )),
          )}
          <path
            d="M170 26 H207 V51 H244 V26"
            fill="none"
            stroke="#266541"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {[
            { x: 170, y: 26, n: '1' },
            { x: 207, y: 51, n: '2' },
            { x: 244, y: 26, n: '3' },
          ].map((wp) => (
            <g key={wp.n}>
              <circle cx={wp.x} cy={wp.y} r="8" fill="#F0B841" stroke="#1C1B19" strokeWidth="1.4" />
              <text x={wp.x} y={wp.y + 3.2} textAnchor="middle" fill="#1C1B19" fontSize="9.8" fontWeight="800">
                {wp.n}
              </text>
            </g>
          ))}

          <text x="140" y="81" textAnchor="middle" fill="#4A4E54" fontSize="10" fontWeight="700">
            Maze: Anchor → Lighthouse · Zip: link 1 → 2 → 3
          </text>
        </svg>
      );

    case 'word-ladder':
      return (
        <svg viewBox="0 0 280 86" className="fb-howto-diagram-svg" aria-hidden="true">
          {/* 3-rung transformation: CAT -> COT -> COG */}
          {[
            { word: ['C', 'A', 'T'], hi: -1, x: 16 },
            { word: ['C', 'O', 'T'], hi: 1, x: 106 },
            { word: ['C', 'O', 'G'], hi: 2, x: 196 },
          ].map((rung, idx) => (
            <g key={idx}>
              {rung.word.map((ch, i) => (
                <g key={i} transform={`translate(${rung.x + i * 22}, 18)`}>
                  <rect
                    width="20"
                    height="28"
                    rx="2"
                    fill={i === rung.hi ? '#FBF1D4' : '#FFFDF8'}
                    stroke={i === rung.hi ? '#C23B2B' : '#1C1B19'}
                    strokeWidth={i === rung.hi ? '2' : '1.3'}
                  />
                  <text
                    x="10"
                    y="19"
                    textAnchor="middle"
                    fill={i === rung.hi ? '#C23B2B' : '#1C1B19'}
                    fontSize="13.5"
                    fontWeight="800"
                  >
                    {ch}
                  </text>
                </g>
              ))}
              {idx < 2 && (
                <text x={rung.x + 78} y="37" textAnchor="middle" fill="#9A7228" fontSize="16" fontWeight="800">
                  →
                </text>
              )}
            </g>
          ))}
          <text x="140" y="72" textAnchor="middle" fill="#4A4E54" fontSize="11.2" fontWeight="700">
            Swap exactly 1 letter per rung to reach the goal
          </text>
        </svg>
      );

    case 'cryptogram':
      return (
        <svg viewBox="0 0 280 86" className="fb-howto-diagram-svg" aria-hidden="true">
          {[
            { plain: 'T', code: 'X', hi: true },
            { plain: 'I', code: 'Q', hi: false },
            { plain: 'M', code: 'Z', hi: false },
            { plain: 'E', code: 'V', hi: true },
          ].map((pair, i) => (
            <g key={pair.code} transform={`translate(${36 + i * 54}, 10)`}>
              <rect
                width="36"
                height="28"
                rx="3"
                fill={pair.hi ? '#F7E5B4' : '#FFFDF8'}
                stroke={pair.hi ? '#9A7228' : '#1C1B19'}
                strokeWidth="1.5"
              />
              <text x="18" y="19" textAnchor="middle" fill="#1C1B19" fontSize="15" fontWeight="800">
                {pair.plain}
              </text>
              <line x1="18" y1="30" x2="18" y2="40" stroke="#9A7228" strokeWidth="1.4" strokeDasharray="2 2" />
              <text x="18" y="54" textAnchor="middle" fill="#C23B2B" fontSize="13.5" fontWeight="800">
                {pair.code}
              </text>
            </g>
          ))}
          <text x="140" y="80" textAnchor="middle" fill="#4A4E54" fontSize="10.4" fontWeight="700">
            Each cipher letter maps to one true letter
          </text>
        </svg>
      );

    case 'codeword':
      return (
        <svg viewBox="0 0 280 86" className="fb-howto-diagram-svg" aria-hidden="true">
          {/* Codeword squares showing shared code number 14 filling both tiles with E (E-A-S-E) */}
          {[
            { num: '14', ch: 'E', hi: true },
            { num: '7', ch: 'A', hi: false },
            { num: '19', ch: 'S', hi: false },
            { num: '14', ch: 'E', hi: true },
          ].map((cell, i) => (
            <g key={i} transform={`translate(${38 + i * 52}, 14)`}>
              <rect
                width="42"
                height="42"
                rx="2"
                fill={cell.hi ? '#F7E5B4' : '#FFFDF8'}
                stroke={cell.hi ? '#C23B2B' : '#1C1B19'}
                strokeWidth={cell.hi ? '2' : '1.4'}
              />
              <text x="6" y="13" fill="#4A4E54" fontSize="9.5" fontWeight="800">
                {cell.num}
              </text>
              <text x="22" y="33" textAnchor="middle" fill="#1C1B19" fontSize="17" fontWeight="800">
                {cell.ch}
              </text>
            </g>
          ))}
          <text x="140" y="76" textAnchor="middle" fill="#4A4E54" fontSize="10.4" fontWeight="700">
            Crack 14 once — every 14 fills automatically
          </text>
        </svg>
      );

    case 'queens':
      return (
        <svg viewBox="0 0 280 86" className="fb-howto-diagram-svg" aria-hidden="true">
          {[0, 1, 2].map((r) =>
            [0, 1, 2].map((c) => {
              const isCenter = r === 1 && c === 1;
              return (
                <g key={`${r}-${c}`} transform={`translate(${96 + c * 28}, ${4 + r * 26})`}>
                  <rect
                    width="26"
                    height="24"
                    fill={isCenter ? '#F7E5B4' : '#FFFDF8'}
                    stroke="#1C1B19"
                    strokeWidth="1.3"
                  />
                  <text
                    x="13"
                    y="17"
                    textAnchor="middle"
                    fill={isCenter ? '#64316B' : '#C23B2B'}
                    fontSize={isCenter ? '15' : '13'}
                    fontWeight="800"
                  >
                    {isCenter ? '♛' : '×'}
                  </text>
                </g>
              );
            }),
          )}
          <text x="140" y="84" textAnchor="middle" fill="#4A4E54" fontSize="11.5" fontWeight="700">
            No two ♛ may touch—even diagonally!
          </text>
        </svg>
      );

    case 'murdle':
      return (
        <svg viewBox="0 0 280 86" className="fb-howto-diagram-svg" aria-hidden="true">
          {[
            ['×', '✓', '×'],
            ['✓', '×', '×'],
            ['×', '×', '✓'],
          ].map((row, r) =>
            row.map((mark, c) => (
              <g key={`${r}-${c}`} transform={`translate(${96 + c * 30}, ${6 + r * 24})`}>
                <rect
                  width="28"
                  height="22"
                  fill={mark === '✓' ? '#E4F0E7' : '#FFFDF8'}
                  stroke="#1C1B19"
                  strokeWidth="1.3"
                />
                <text
                  x="14"
                  y="16"
                  textAnchor="middle"
                  fill={mark === '✓' ? '#266541' : '#C23B2B'}
                  fontSize="14"
                  fontWeight="800"
                >
                  {mark}
                </text>
              </g>
            )),
          )}
          <text x="48" y="44" textAnchor="middle" fill="#4A4E54" fontSize="12" fontWeight="700">
            1 ✓ per row
          </text>
          <text x="234" y="44" textAnchor="middle" fill="#4A4E54" fontSize="12" fontWeight="700">
            &amp; column
          </text>
        </svg>
      );

    case 'clockwork-bridges':
      return (
        <svg viewBox="0 0 280 86" className="fb-howto-diagram-svg" aria-hidden="true">
          {/* Double brass bridge between island 2 and island 3 */}
          <line x1="66" y1="30" x2="134" y2="30" stroke="#1E5B63" strokeWidth="2.6" />
          <line x1="66" y1="38" x2="134" y2="38" stroke="#1E5B63" strokeWidth="2.6" />
          {/* Single brass bridge between island 3 and island 1 */}
          <line x1="166" y1="34" x2="218" y2="34" stroke="#9A7228" strokeWidth="2.8" />
          {/* Brass gear islands */}
          {[
            { cx: 52, cy: 34, n: '2', hi: false },
            { cx: 150, cy: 34, n: '3', hi: true },
            { cx: 230, cy: 34, n: '1', hi: false },
          ].map((isl) => (
            <g key={isl.n}>
              <circle
                cx={isl.cx}
                cy={isl.cy}
                r="16"
                fill={isl.hi ? '#FBF1D4' : '#FFFDF8'}
                stroke={isl.hi ? '#1E5B63' : '#1C1B19'}
                strokeWidth="2.1"
              />
              <circle
                cx={isl.cx}
                cy={isl.cy}
                r="12.5"
                fill="none"
                stroke="#9A7228"
                strokeWidth="0.9"
                strokeDasharray="3 2"
              />
              <text
                x={isl.cx}
                y={isl.cy + 5.5}
                textAnchor="middle"
                fill="#1C1B19"
                fontSize="15"
                fontWeight="800"
              >
                {isl.n}
              </text>
            </g>
          ))}
          <text x="100" y="21" textAnchor="middle" fill="#1E5B63" fontSize="10.5" fontWeight="800">
            2 bridges
          </text>
          <text x="192" y="21" textAnchor="middle" fill="#9A7228" fontSize="10.5" fontWeight="800">
            1 bridge
          </text>
          <text x="140" y="77" textAnchor="middle" fill="#4A4E54" fontSize="11.2" fontWeight="700">
            Match every island count · Zero crossing spans
          </text>
        </svg>
      );

    case 'gilded-calcudoku':
      return (
        <svg viewBox="0 0 280 86" className="fb-howto-diagram-svg" aria-hidden="true">
          {/* Mathematically valid 3x3 gilded brass-cage Calcudoku ([2,3,1],[1,2,3],[3,1,2]) */}
          {[
            ['2', '3', '1'],
            ['1', '2', '3'],
            ['3', '1', '2'],
          ].map((row, r) =>
            row.map((val, c) => (
              <g key={`${r}-${c}`} transform={`translate(${40 + c * 28}, ${7 + r * 23})`}>
                <rect
                  width="28"
                  height="23"
                  fill={r === 0 && c < 2 ? '#FBF1D4' : r === 1 && c > 0 ? '#EAF3F0' : '#FFFDF8'}
                  stroke="#B8AE9A"
                  strokeWidth="1"
                />
                <text x="16" y="18" textAnchor="middle" fill="#1C1B19" fontSize="12.5" fontWeight="800">
                  {val}
                </text>
              </g>
            )),
          )}
          {/* Bold brass cage borders & arithmetic target labels */}
          <rect x="40" y="7" width="56" height="23" fill="none" stroke="#734B16" strokeWidth="2.3" />
          <text x="43" y="16" fill="#734B16" fontSize="8.5" fontWeight="800">6×</text>
          <rect x="96" y="7" width="28" height="23" fill="none" stroke="#1C1B19" strokeWidth="2.1" />
          <text x="99" y="16" fill="#1C1B19" fontSize="8.5" fontWeight="800">1</text>
          <rect x="68" y="30" width="56" height="23" fill="none" stroke="#1E5B63" strokeWidth="2.3" />
          <text x="71" y="39" fill="#1E5B63" fontSize="8.5" fontWeight="800">5+</text>
          <rect x="40" y="53" width="56" height="23" fill="none" stroke="#1D4E89" strokeWidth="2.3" />
          <text x="43" y="62" fill="#1D4E89" fontSize="8.5" fontWeight="800">2−</text>
          <rect x="40" y="7" width="84" height="69" fill="none" stroke="#1C1B19" strokeWidth="2.2" />
          <text x="200" y="29" textAnchor="middle" fill="#734B16" fontSize="12" fontWeight="800">
            2 × 3 = 6×
          </text>
          <text x="200" y="48" textAnchor="middle" fill="#1E5B63" fontSize="11.5" fontWeight="700">
            2 + 3 = 5+
          </text>
          <text x="200" y="67" textAnchor="middle" fill="#4A4E54" fontSize="10.8" fontWeight="700">
            1–3 once per row &amp; col
          </text>
        </svg>
      );

    case 'lantern-gallery':
      return (
        <svg viewBox="0 0 280 86" className="fb-howto-diagram-svg" aria-hidden="true">
          {/* 5x3 corridor showing lit golden cross-beams & numbered wall '2' */}
          {[0, 1, 2].map((r) =>
            [0, 1, 2, 3, 4].map((c) => {
              const isWall = r === 1 && c === 2;
              const isLamp = (r === 1 && c === 1) || (r === 0 && c === 2);
              const isLit =
                !isWall && ((r === 1 && c <= 1) || c === 1 || r === 0);
              return (
                <g key={`${r}-${c}`} transform={`translate(${48 + c * 36}, ${6 + r * 20})`}>
                  <rect
                    width="34"
                    height="19"
                    rx="2"
                    fill={isWall ? '#1C1B19' : isLit ? '#FBE9B2' : '#FFFDF8'}
                    stroke="#9A7228"
                    strokeWidth="1.2"
                  />
                  {isWall && (
                    <text x="17" y="14" textAnchor="middle" fill="#F7F3E9" fontSize="12" fontWeight="800">
                      2
                    </text>
                  )}
                  {isLamp && (
                    <g>
                      <circle cx="17" cy="9.5" r="5.5" fill="#F0B841" stroke="#8B4513" strokeWidth="1.5" />
                      <circle cx="17" cy="9.5" r="2.1" fill="#FFFDF8" />
                    </g>
                  )}
                </g>
              );
            }),
          )}
          <text x="140" y="80" textAnchor="middle" fill="#4A4E54" fontSize="10.2" fontWeight="700">
            Light every tile · Match walls · No glare
          </text>
        </svg>
      );

    case 'cross-wordle':
      return (
        <svg viewBox="0 0 280 86" className="fb-howto-diagram-svg" aria-hidden="true">
          {/* Intersecting CLOCK (across) x GLASS (down) sharing emerald 'L' */}
          {[
            { ch: 'C', bg: '#266541', fg: '#FAF7F0', c: 0 },
            { ch: 'L', bg: '#266541', fg: '#FAF7F0', c: 1 },
            { ch: 'O', bg: '#E0A128', fg: '#1C1B19', c: 2 },
            { ch: 'C', bg: '#266541', fg: '#FAF7F0', c: 3 },
            { ch: 'K', bg: '#4A4E54', fg: '#FAF7F0', c: 4 },
          ].map((t) => (
            <g key={`ac-${t.c}`} transform={`translate(${36 + t.c * 24}, 24)`}>
              <rect width="22" height="22" rx="2.5" fill={t.bg} stroke="#1C1B19" strokeWidth="1.3" />
              <text x="11" y="15.5" textAnchor="middle" fill={t.fg} fontSize="12.5" fontWeight="800">
                {t.ch}
              </text>
            </g>
          ))}
          {[
            { ch: 'G', bg: '#266541', fg: '#FAF7F0', r: 0 },
            { ch: 'A', bg: '#E0A128', fg: '#1C1B19', r: 2 },
          ].map((t) => (
            <g key={`dn-${t.r}`} transform={`translate(60, ${t.r === 0 ? 1 : 47})`}>
              <rect width="22" height="22" rx="2.5" fill={t.bg} stroke="#1C1B19" strokeWidth="1.3" />
              <text x="11" y="15.5" textAnchor="middle" fill={t.fg} fontSize="12.5" fontWeight="800">
                {t.ch}
              </text>
            </g>
          ))}
          <text x="214" y="28" textAnchor="middle" fill="#266541" fontSize="11.5" fontWeight="800">
            ⇄ Swap Tiles
          </text>
          <text x="214" y="47" textAnchor="middle" fill="#1C1B19" fontSize="11" fontWeight="700">
            6 Crossing Words
          </text>
          <text x="140" y="81" textAnchor="middle" fill="#4A4E54" fontSize="10.2" fontWeight="700">
            Swap tiles to lock every crossing word green!
          </text>
        </svg>
      );

    case 'letter-wheel':
      return (
        <svg viewBox="0 0 280 86" className="fb-howto-diagram-svg" aria-hidden="true">
          {/* 7-tile brass honeycomb wheel: central gold hub 'C' + 6 surrounding petals */}
          {[
            { cx: 74, cy: 16, ch: 'L' },
            { cx: 98, cy: 29, ch: 'O' },
            { cx: 98, cy: 55, ch: 'K' },
            { cx: 74, cy: 68, ch: 'W' },
            { cx: 50, cy: 55, ch: 'A' },
            { cx: 50, cy: 29, ch: 'T' },
          ].map((p) => (
            <g key={p.ch}>
              <circle cx={p.cx} cy={p.cy} r="11.5" fill="#FFFDF8" stroke="#653C78" strokeWidth="1.5" />
              <text x={p.cx} y={p.cy + 4} textAnchor="middle" fill="#1C1B19" fontSize="12" fontWeight="800">
                {p.ch}
              </text>
            </g>
          ))}
          <circle cx="74" cy="42" r="13" fill="#F0B841" stroke="#1C1B19" strokeWidth="1.9" />
          <text x="74" y="47" textAnchor="middle" fill="#1C1B19" fontSize="14" fontWeight="800">
            C
          </text>
          <text x="194" y="25" textAnchor="middle" fill="#653C78" fontSize="12" fontWeight="800">
            CLOCK · WATCH
          </text>
          <text x="194" y="45" textAnchor="middle" fill="#1C1B19" fontSize="11.5" fontWeight="700">
            Must include hub C
          </text>
          <text x="194" y="65" textAnchor="middle" fill="#9A7228" fontSize="11" fontWeight="800">
            ✦ Use all 7 = Pangram!
          </text>
        </svg>
      );

    case 'clockwork-jumble':
      return (
        <svg viewBox="0 0 280 86" className="fb-howto-diagram-svg" aria-hidden="true">
          {/* Scrambled brass letter tiles: R A E G -> G E A R with circled gear indices */}
          {['R', 'A', 'E', 'G'].map((ch, i) => (
            <g key={`scr-${i}`} transform={`translate(${14 + i * 24}, 10)`}>
              <rect width="21" height="24" rx="3" fill="#EFE8D7" stroke="#9A7228" strokeWidth="1.2" />
              <text x="10.5" y="16.5" textAnchor="middle" fill="#4A4E54" fontSize="12.5" fontWeight="700">
                {ch}
              </text>
            </g>
          ))}
          <text x="122" y="27" textAnchor="middle" fill="#9A7228" fontSize="15" fontWeight="800">
            →
          </text>
          {[
            { ch: 'G', gear: true },
            { ch: 'E', gear: false },
            { ch: 'A', gear: true },
            { ch: 'R', gear: false },
          ].map((t, i) => (
            <g key={`sol-${i}`} transform={`translate(${136 + i * 28}, 8)`}>
              <rect
                width="24"
                height="26"
                rx="3"
                fill={t.gear ? '#FBF1D4' : '#FFFDF8'}
                stroke={t.gear ? '#9A3424' : '#1C1B19'}
                strokeWidth={t.gear ? '1.8' : '1.3'}
              />
              {t.gear && (
                <circle cx="12" cy="13" r="10.5" fill="none" stroke="#D49A2A" strokeWidth="1.3" strokeDasharray="3 1.5" />
              )}
              <text x="12" y="17.5" textAnchor="middle" fill={t.gear ? '#9A3424' : '#1C1B19'} fontSize="13" fontWeight="800">
                {t.ch}
              </text>
            </g>
          ))}
          {/* Brass dashed connectors dropping circled gear letters into punchline tray */}
          <path d="M148 35 V47 H108 V53" fill="none" stroke="#9A3424" strokeWidth="1.4" strokeDasharray="3 2" />
          <path d="M204 35 V47 H136 V53" fill="none" stroke="#9A3424" strokeWidth="1.4" strokeDasharray="3 2" />
          {/* Punchline phrase strip */}
          {['G', 'A', 'G', 'S'].map((ch, i) => (
            <g key={`pun-${i}`} transform={`translate(${96 + i * 28}, 53)`}>
              <rect
                width="24"
                height="22"
                rx="3"
                fill={i < 2 ? '#FBF1D4' : '#FFFDF8'}
                stroke="#9A7228"
                strokeWidth="1.4"
              />
              <text x="12" y="15.5" textAnchor="middle" fill={i < 2 ? '#9A3424' : '#1C1B19'} fontSize="12" fontWeight="800">
                {i < 2 ? ch : '_'}
              </text>
            </g>
          ))}
          <text x="236" y="68" textAnchor="middle" fill="#9A3424" fontSize="10.8" fontWeight="800">
            Punchline!
          </text>
        </svg>
      );

    case 'mini-crossword':
    case 'classic-crossword':
    default:
      return (
        <svg viewBox="0 0 280 86" className="fb-howto-diagram-svg" aria-hidden="true">
          {[
            { ch: 'T', hi: true },
            { ch: 'I', hi: true },
            { ch: 'M', hi: true },
            { ch: 'E', hi: true },
          ].map((t, i) => (
            <g key={i} transform={`translate(${30 + i * 38}, 16)`}>
              <rect
                width="36"
                height="36"
                fill={i === 0 ? '#F7E5B4' : '#FFFDF8'}
                stroke={primaryHex}
                strokeWidth={i === 0 ? '2.4' : '1.4'}
              />
              <text x="18" y="24" textAnchor="middle" fill="#1C1B19" fontSize="17" fontWeight="800">
                {t.ch}
              </text>
            </g>
          ))}
          <rect x="200" y="16" width="54" height="36" rx="4" fill="#FFFDF8" stroke="#1C1B19" strokeWidth="1.6" />
          <text x="227" y="40" textAnchor="middle" fill={primaryHex} fontSize="18" fontWeight="800">
            ⇄
          </text>
          <text x="106" y="72" textAnchor="middle" fill="#4A4E54" fontSize="11.5" fontWeight="700">
            Tap square to focus word
          </text>
          <text x="227" y="72" textAnchor="middle" fill="#4A4E54" fontSize="11.5" fontWeight="700">
            Pivot dir
          </text>
        </svg>
      );
  }
};

export const HowToPlaySheet: React.FC<HowToPlaySheetProps> = ({
  puzzleKind,
  viewportMode,
  volumeId,
  issueNumber,
  pageTitle,
  pageId,
  onClose,
}) => {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const guide = getHowToPlayGuide(puzzleKind, { volumeId, issueNumber, pageTitle, pageId });
  const tipHeading = getVolumeTipHeading(volumeId, issueNumber);
  const theme = getGenreTheme(puzzleKind);

  useEffect(() => {
    closeBtnRef.current?.focus({ preventScroll: true });
  }, []);

  const isDesktop = viewportMode === 'desktop';

  return (
    <div
      className="fb-sheet-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <section
        className="fb-prefs-sheet fb-howto-sheet fb-paper-surface"
        role="dialog"
        aria-modal="true"
        aria-label={`How to Play ${guide.title}`}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="fb-keepsake-header">
          <div>
            <p className="fb-howto-kicker" style={{ color: theme.primary }}>
              Field Guide · {theme.badge}
            </p>
            <h2 className="fb-keepsake-title">{guide.title}</h2>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="fb-btn fb-sheet-close-btn"
            aria-label="Close How to Play"
            onClick={onClose}
          >
            Got It
          </button>
        </header>

        <div className="fb-prefs-body fb-howto-body">
          <div className="fb-howto-visual-col">
            <div className="fb-howto-diagram-stage">
              <HowToPlayDiagram kind={puzzleKind} primaryHex={theme.primary} />
            </div>

            <div className="fb-howto-protip">
              <span className="fb-howto-protip-label">{tipHeading}</span>
              <p className="fb-howto-protip-text">{guide.proTip}</p>
            </div>
          </div>

          <div className="fb-howto-steps-col">
            <ol className="fb-howto-steps">
              {guide.steps.map((step, idx) => (
                <li key={idx} className="fb-howto-step">
                  <span
                    className="fb-howto-step-num fb-tabular"
                    style={{ color: theme.primary }}
                  >
                    0{idx + 1}
                  </span>
                  <span className="fb-howto-step-text">{step}</span>
                </li>
              ))}
            </ol>

            <div className="fb-howto-tip-row">
              <span className="fb-howto-tip-label">
                {isDesktop ? 'Keyboard & Mouse' : 'Touch Controls'}
              </span>
              <p className="fb-howto-tip-text">
                {isDesktop ? guide.desktopTip : guide.touchTip}
              </p>
            </div>
          </div>
        </div>

        {isDesktop && (
          <footer
            className="fb-howto-kbd-bar"
            data-testid="howto-desktop-kbd-bar"
            aria-label="Desktop Keyboard Shortcuts"
          >
            <span className="fb-howto-kbd-item">
              <kbd className="fb-kbd">?</kbd> Guide
            </span>
            <span className="fb-howto-kbd-item">
              <kbd className="fb-kbd">[</kbd> <kbd className="fb-kbd">]</kbd> /{' '}
              <kbd className="fb-kbd">Alt+←</kbd> <kbd className="fb-kbd">Alt+→</kbd> Flip Page
            </span>
            <span className="fb-howto-kbd-item">
              <kbd className="fb-kbd">Alt+H</kbd> Hint
            </span>
            <span className="fb-howto-kbd-item">
              <kbd className="fb-kbd">Ctrl+Z</kbd> Undo
            </span>
            <span className="fb-howto-kbd-item">
              <kbd className="fb-kbd">Esc</kbd> Close
            </span>
          </footer>
        )}
      </section>
    </div>
  );
};
