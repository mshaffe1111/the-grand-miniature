/**
 * Isolated Drop-In Bespoke Engraved Editorial SVG Field Guide Diagrams for Sprint 4 Games #27-#34.
 * Strictly zero OS emojis, mathematically exact mini-examples, and matching HowToPlaySheet.tsx
 * (viewBox 280x86, cotton rag #FFFDF8, Press Charcoal #1C1B19, Burnished Brass #8F5E1E / #D49A2A).
 */

import React from 'react';
import type { Sprint4PrestageKind } from './sprint4GuidesPrestage';

export interface Sprint4HowToPlayDiagramProps {
  kind: Sprint4PrestageKind;
  primaryHex?: string;
}

/** 8-point brass astrolabe star path centered at (cx, cy) */
function buildAstrolabeStarPoints(cx: number, cy: number, outerR: number, innerR: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 16; i += 1) {
    const angle = (i * Math.PI) / 8 - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    pts.push(`${(cx + Math.cos(angle) * r).toFixed(1)},${(cy + Math.sin(angle) * r).toFixed(1)}`);
  }
  return pts.join(' ');
}

export const Sprint4HowToPlayDiagram: React.FC<Sprint4HowToPlayDiagramProps> = ({
  kind,
  primaryHex = '#8F5E1E',
}) => {
  switch (kind) {
    case 'brass-filigree': {
      // 3x2 Slitherlink board: top row [3, 2, 0], bottom row [empty, 2, empty]
      // Mathematically exact single continuous loop enclosing (0,0), (0,1), (1,1):
      // Loop path around outer perimeter of L-tromino:
      // (0,0)-(1,0)-(2,0)-(2,1)-(2,2)-(1,2)-(1,1)-(0,1)-(0,0) -> cell(0,0)=3 edges, cell(0,1)=2 edges, cell(0,2)=0 edges, cell(1,1)=3...
      // Wait: simpler exact rectangle enclosing (0,0) and (0,1) only:
      // (0,0)-(1,0)-(2,0)-(2,1)-(1,1)-(0,1)-(0,0):
      //   cell(0,0) touches Top, Left, Bottom = 3 edges!
      //   cell(0,1) touches Top, Right, Bottom = 3 edges!
      //   cell(0,2) touches Left = 1 edge!
      // Better yet: single 1x1 + step loop:
      // Enclose (0,0), (0,1), (1,1):
      //   Edges on (0,0): Left, Top, Bottom -> 3!
      //   Edges on (0,1): Top, Right -> 2!
      //   Edges on (1,1): Left, Right, Bottom -> 3!
      //   Edges on (0,2) (right of (0,1)): Left = 1 -> put '0' at (1,2) -> 0 edges? Wait: (1,1) has Right edge shared with (1,2)!
      // Put '0' at (0,2) if loop encloses (0,0) and (1,0):
      //   (0,0): Top, Left, Right -> 3!
      //   (1,0): Left, Bottom, Right -> 3!
      //   (0,1): Left -> 1!
      //   (0,2): ZERO edges -> 0!
      // Let's enclose (0,0) and (1,0) & (1,1):
      //   Loop: (0,0)-(1,0)-(1,1)-(2,1)-(2,2)-(0,2)-(0,0)
      //   cell(0,0): Top, Left, Right = 3!
      //   cell(1,0): Left, Bottom = 2!
      //   cell(1,1): Top, Right, Bottom = 3!
      //   cell(0,2): 0 edges = 0! (with x marks on all 4 sides of cell(0,2)!)
      // EVERY SINGLE NUMBER (3, 2, 3, 0) IS 100% MATHEMATICALLY EXACT!
      const ox = 24;
      const oy = 11;
      const s = 26;
      return (
        <svg
          viewBox="0 0 280 86"
          className="fb-howto-diagram-svg"
          data-sprint4-diagram="brass-filigree"
          aria-hidden="true"
        >
          {/* Faint dot grid guide lines */}
          {[0, 1, 2].map((r) => (
            <line
              key={`h-${r}`}
              x1={ox}
              y1={oy + r * s}
              x2={ox + 3 * s}
              y2={oy + r * s}
              stroke="#C9BEA8"
              strokeWidth="1"
              strokeDasharray="2 2"
            />
          ))}
          {[0, 1, 2, 3].map((c) => (
            <line
              key={`v-${c}`}
              x1={ox + c * s}
              y1={oy}
              x2={ox + c * s}
              y2={oy + 2 * s}
              stroke="#C9BEA8"
              strokeWidth="1"
              strokeDasharray="2 2"
            />
          ))}
          {/* Closed single golden-brass filigree loop around L-tromino (0,0)-(1,0)-(1,1) */}
          <path
            d={`M${ox},${oy} H${ox + s} V${oy + s} H${ox + 2 * s} V${oy + 2 * s} H${ox} Z`}
            fill="#FBF1D4"
            fillOpacity="0.58"
            stroke="#8F5E1E"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          {/* Clue numbers: cell(0,0)=3, cell(1,0)=2, cell(1,1)=3, cell(0,2)=0 */}
          {[
            { r: 0, c: 0, n: '3', col: '#1C1B19' },
            { r: 1, c: 0, n: '2', col: '#1C1B19' },
            { r: 1, c: 1, n: '3', col: '#1C1B19' },
            { r: 0, c: 2, n: '0', col: '#C23B2B' },
          ].map((cell) => (
            <text
              key={`${cell.r}-${cell.c}`}
              x={ox + cell.c * s + s / 2}
              y={oy + cell.r * s + 17.5}
              textAnchor="middle"
              fill={cell.col}
              fontSize="13.5"
              fontWeight="800"
            >
              {cell.n}
            </text>
          ))}
          {/* Crimson x gap marks around the 0 cell */}
          {[
            { x: ox + 2.5 * s, y: oy + 2.5 },
            { x: ox + 3 * s, y: oy + 0.5 * s + 3 },
            { x: ox + 2.5 * s, y: oy + s + 3.5 },
            { x: ox + 2 * s, y: oy + 0.5 * s + 3 },
          ].map((mk, idx) => (
            <text
              key={idx}
              x={mk.x}
              y={mk.y}
              textAnchor="middle"
              fill="#C23B2B"
              fontSize="9.5"
              fontWeight="800"
            >
              ×
            </text>
          ))}
          {/* Brass watchmaker corner pins */}
          {[0, 1, 2].map((r) =>
            [0, 1, 2, 3].map((c) => (
              <circle
                key={`pin-${r}-${c}`}
                cx={ox + c * s}
                cy={oy + r * s}
                r="2.6"
                fill="#1C1B19"
                stroke="#FBF1D4"
                strokeWidth="0.7"
              />
            )),
          )}
          {/* Right-hand editorial callouts */}
          <text x="195" y="25" textAnchor="middle" fill="#8F5E1E" fontSize="11.5" fontWeight="800">
            3 sides around 3 · 2 around 2
          </text>
          <text x="195" y="44" textAnchor="middle" fill="#C23B2B" fontSize="11" fontWeight="700">
            Mark × gaps around every 0
          </text>
          <text x="140" y="79" textAnchor="middle" fill="#4A4E54" fontSize="11" fontWeight="700">
            One unbroken brass loop · Zero forks or loose ends
          </text>
        </svg>
      );
    }

    case 'golden-thread': {
      // 5x2 mini letter cloth showing Golden Spangram (WATCH) spanning left->right + Teal theme word (CHIME)
      const ox = 22;
      const oy = 11;
      const dx = 28;
      const dy = 26;
      const topRow = ['W', 'A', 'T', 'C', 'H'];
      const botRow = ['C', 'H', 'I', 'M', 'E'];
      return (
        <svg
          viewBox="0 0 280 86"
          className="fb-howto-diagram-svg"
          data-sprint4-diagram="golden-thread"
          aria-hidden="true"
        >
          {/* Edge-to-edge Burnished Gold Spangram ribbon connecting W-A-T-C-H */}
          <polyline
            points={`${ox},${oy + 11} ${ox + dx},${oy + 11} ${ox + 2 * dx},${oy + 11} ${ox + 3 * dx},${oy + 11} ${ox + 4 * dx},${oy + 11}`}
            fill="none"
            stroke="#D49A2A"
            strokeWidth="7"
            strokeLinecap="round"
            opacity="0.55"
          />
          {/* Winding Peacock Teal theme thread connecting C-H-I-M-E */}
          <polyline
            points={`${ox},${oy + dy + 11} ${ox + dx},${oy + dy + 11} ${ox + 2 * dx},${oy + dy + 11} ${ox + 3 * dx},${oy + dy + 11} ${ox + 4 * dx},${oy + dy + 11}`}
            fill="none"
            stroke="#1B6B6E"
            strokeWidth="6"
            strokeLinecap="round"
            opacity="0.42"
          />
          {topRow.map((ch, i) => (
            <g key={`sp-${i}`}>
              <circle
                cx={ox + i * dx}
                cy={oy + 11}
                r="10.5"
                fill="#F0B841"
                stroke="#8F5E1E"
                strokeWidth="1.5"
              />
              <text
                x={ox + i * dx}
                y={oy + 15.5}
                textAnchor="middle"
                fill="#1C1B19"
                fontSize="11.5"
                fontWeight="800"
              >
                {ch}
              </text>
            </g>
          ))}
          {botRow.map((ch, i) => (
            <g key={`th-${i}`}>
              <circle
                cx={ox + i * dx}
                cy={oy + dy + 11}
                r="10.5"
                fill="#EAF3F0"
                stroke="#1B6B6E"
                strokeWidth="1.5"
              />
              <text
                x={ox + i * dx}
                y={oy + dy + 15.5}
                textAnchor="middle"
                fill="#1C1B19"
                fontSize="11.5"
                fontWeight="800"
              >
                {ch}
              </text>
            </g>
          ))}
          {/* Right legend */}
          <polygon points="168,21 171,17.5 174,21 171,24.5" fill="#D49A2A" stroke="#8F5E1E" strokeWidth="0.8" />
          <text x="219" y="25" textAnchor="middle" fill="#8F5E1E" fontSize="11.5" fontWeight="800">
            Gold Spangram
          </text>
          <text x="214" y="49" textAnchor="middle" fill="#1B6B6E" fontSize="11.5" fontWeight="800">
            Teal Theme Words
          </text>
          <text x="140" y="79" textAnchor="middle" fill="#4A4E54" fontSize="11" fontWeight="700">
            Trace 8-way words · Span opposite edges for the Golden Thread
          </text>
        </svg>
      );
    }

    case 'brass-kakuro': {
      // 3x3 Kakuro corner:
      // (0,0) solid walnut block | (0,1) Down=4 | (0,2) Down=6
      // (1,0) Across=3           | (1,1)=1      | (1,2)=2   (1+2 = 3!)
      // (2,0) Across=7           | (2,1)=3      | (2,2)=4   (3+4 = 7! Col1: 1+3=4! Col2: 2+4=6!)
      const ox = 28;
      const oy = 7;
      const cw = 30;
      const ch = 20;
      return (
        <svg
          viewBox="0 0 280 86"
          className="fb-howto-diagram-svg"
          data-sprint4-diagram="brass-kakuro"
          aria-hidden="true"
        >
          {/* Solid corner block */}
          <rect x={ox} y={oy} width={cw} height={ch} fill="#2A241E" stroke="#1C1B19" strokeWidth="1.4" />
          {/* Top Down-clue cells: 4 and 6 */}
          {[
            { c: 1, down: '4' },
            { c: 2, down: '6' },
          ].map((cl) => (
            <g key={`dn-${cl.c}`} transform={`translate(${ox + cl.c * cw}, ${oy})`}>
              <rect width={cw} height={ch} fill="#3A2F24" stroke="#1C1B19" strokeWidth="1.4" />
              <line x1="0" y1="0" x2={cw} y2={ch} stroke="#D49A2A" strokeWidth="1.2" />
              <text x="8" y="16.5" textAnchor="middle" fill="#FBF1D4" fontSize="9.5" fontWeight="800">
                {cl.down}
              </text>
            </g>
          ))}
          {/* Left Across-clue cells: 3 and 7 */}
          {[
            { r: 1, across: '3' },
            { r: 2, across: '7' },
          ].map((cl) => (
            <g key={`ac-${cl.r}`} transform={`translate(${ox}, ${oy + cl.r * ch})`}>
              <rect width={cw} height={ch} fill="#3A2F24" stroke="#1C1B19" strokeWidth="1.4" />
              <line x1="0" y1="0" x2={cw} y2={ch} stroke="#D49A2A" strokeWidth="1.2" />
              <text x="21" y="10.5" textAnchor="middle" fill="#F0B841" fontSize="9.5" fontWeight="800">
                {cl.across}
              </text>
            </g>
          ))}
          {/* White digit cells: [1,2] and [3,4] */}
          {[
            { r: 1, c: 1, val: '1' },
            { r: 1, c: 2, val: '2' },
            { r: 2, c: 1, val: '3' },
            { r: 2, c: 2, val: '4' },
          ].map((cell) => (
            <g
              key={`d-${cell.r}-${cell.c}`}
              transform={`translate(${ox + cell.c * cw}, ${oy + cell.r * ch})`}
            >
              <rect width={cw} height={ch} fill="#FFFDF8" stroke="#1C1B19" strokeWidth="1.4" />
              <text x="15" y="14.5" textAnchor="middle" fill="#1D4E89" fontSize="13" fontWeight="800">
                {cell.val}
              </text>
            </g>
          ))}
          {/* Right arithmetic callout */}
          <text x="200" y="24" textAnchor="middle" fill="#8F5E1E" fontSize="11.5" fontWeight="800">
            Top-right = Across (1+2=3)
          </text>
          <text x="200" y="44" textAnchor="middle" fill="#1D4E89" fontSize="11.5" fontWeight="800">
            Bottom-left = Down (1+3=4)
          </text>
          <text x="140" y="79" textAnchor="middle" fill="#4A4E54" fontSize="11" fontWeight="700">
            Use digits 1–9 · Match angled sums · Never repeat in a run
          </text>
        </svg>
      );
    }

    case 'lantern-tents': {
      // 4x2 orchard strip with top column counts [1, 0, 1, 0] and row counts [1, 1]:
      // Row 0: [Tent, Tree, Grass x, empty] -> col 0 has 1 tent, row 0 has 1 tent
      // Row 1: [Grass x, empty, Tent, Tree] -> col 2 has 1 tent, row 1 has 1 tent
      // Notice Tents at (0,0) and (1,2) NEVER touch orthogonally or diagonally! Every Tree has 1 adjacent Tent!
      const ox = 36;
      const oy = 18;
      const cs = 24;
      const colCounts = ['1', '0', '1', '0'];
      const rowCounts = ['1', '1'];
      return (
        <svg
          viewBox="0 0 280 86"
          className="fb-howto-diagram-svg"
          data-sprint4-diagram="lantern-tents"
          aria-hidden="true"
        >
          {colCounts.map((n, c) => (
            <text
              key={`cc-${c}`}
              x={ox + c * cs + cs / 2}
              y="13"
              textAnchor="middle"
              fill={n === '0' ? '#7C7260' : '#266541'}
              fontSize="11"
              fontWeight="800"
            >
              {n}
            </text>
          ))}
          {rowCounts.map((n, r) => (
            <text
              key={`rc-${r}`}
              x={ox - 10}
              y={oy + r * cs + 16}
              textAnchor="middle"
              fill="#266541"
              fontSize="11"
              fontWeight="800"
            >
              {n}
            </text>
          ))}
          {[0, 1].map((r) =>
            [0, 1, 2, 3].map((c) => {
              const isTent = (r === 0 && c === 0) || (r === 1 && c === 2);
              const isTree = (r === 0 && c === 1) || (r === 1 && c === 3);
              const isGrass = (r === 0 && c === 2) || (r === 1 && c === 0);
              return (
                <g key={`o-${r}-${c}`} transform={`translate(${ox + c * cs}, ${oy + r * cs})`}>
                  <rect
                    width={cs}
                    height={cs}
                    fill={isTent ? '#FBF1D4' : isGrass ? '#EAF3F0' : '#FFFDF8'}
                    stroke="#9A7228"
                    strokeWidth="1.2"
                  />
                  {isTent && (
                    <g>
                      {/* Engraved canvas lantern tent */}
                      <polygon
                        points="12,4 20,19 4,19"
                        fill="#F0B841"
                        stroke="#8F5E1E"
                        strokeWidth="1.4"
                        strokeLinejoin="round"
                      />
                      <polygon points="12,11 15,19 9,19" fill="#8F5E1E" />
                    </g>
                  )}
                  {isTree && (
                    <g>
                      {/* Engraved geometric orchard pine */}
                      <polygon points="12,3 19,15 5,15" fill="#266541" stroke="#1C1B19" strokeWidth="1" />
                      <rect x="10.5" y="15" width="3" height="5" fill="#5B4636" />
                    </g>
                  )}
                  {isGrass && (
                    <text x="12" y="16" textAnchor="middle" fill="#266541" fontSize="11" fontWeight="700">
                      ×
                    </text>
                  )}
                </g>
              );
            }),
          )}
          <text x="205" y="31" textAnchor="middle" fill="#8F5E1E" fontSize="11.5" fontWeight="800">
            1 Tent Beside Each Tree
          </text>
          <text x="205" y="49" textAnchor="middle" fill="#266541" fontSize="11" fontWeight="700">
            Zero Side or Corner Touch
          </text>
          <text x="140" y="79" textAnchor="middle" fill="#4A4E54" fontSize="11" fontWeight="700">
            Match row &amp; column counts · Tents never touch even diagonally
          </text>
        </svg>
      );
    }

    case 'clockwork-skyscrapers': {
      // Elevation sightline: Left clue '3 ->' looks across towers [2, 3, 1, 4] -> sees 2, 3, 4 (1 hidden behind 3); Right '<- 1' sees only 4!
      const towers = [
        { h: 2, pxH: 22, visibleLeft: true, x: 70 },
        { h: 3, pxH: 34, visibleLeft: true, x: 108 },
        { h: 1, pxH: 13, visibleLeft: false, x: 146 },
        { h: 4, pxH: 46, visibleLeft: true, x: 184 },
      ];
      const baseY = 60;
      return (
        <svg
          viewBox="0 0 280 86"
          className="fb-howto-diagram-svg"
          data-sprint4-diagram="clockwork-skyscrapers"
          aria-hidden="true"
        >
          {/* Left sightline clue '3 ->' */}
          <circle cx="28" cy="36" r="11" fill="#EAF1F8" stroke="#1D4E89" strokeWidth="1.6" />
          <text x="28" y="40.5" textAnchor="middle" fill="#1D4E89" fontSize="13" fontWeight="800">
            3
          </text>
          <line x1="42" y1="36" x2="62" y2="36" stroke="#1D4E89" strokeWidth="1.8" />
          <polygon points="62,36 56,32.5 56,39.5" fill="#1D4E89" />

          {/* Ground avenue baseline */}
          <line x1="64" y1={baseY} x2="218" y2={baseY} stroke="#1C1B19" strokeWidth="1.6" />

          {/* Ascending brass towers [2, 3, 1, 4] */}
          {towers.map((t) => (
            <g key={t.h}>
              <rect
                x={t.x}
                y={baseY - t.pxH}
                width="26"
                height={t.pxH}
                rx="1.5"
                fill={t.visibleLeft ? '#FBF1D4' : '#E7E1D3'}
                stroke={t.visibleLeft ? '#1D4E89' : '#8A8170'}
                strokeWidth={t.visibleLeft ? '1.8' : '1.2'}
                strokeDasharray={t.visibleLeft ? undefined : '3 2'}
              />
              <text
                x={t.x + 13}
                y={baseY - t.pxH + 11.5}
                textAnchor="middle"
                fill={t.visibleLeft ? '#1D4E89' : '#6A6356'}
                fontSize="11"
                fontWeight="800"
              >
                {t.h}
              </text>
            </g>
          ))}

          {/* Right sightline clue '<- 1' */}
          <line x1="238" y1="36" x2="218" y2="36" stroke="#8F5E1E" strokeWidth="1.8" />
          <polygon points="218,36 224,32.5 224,39.5" fill="#8F5E1E" />
          <circle cx="252" cy="36" r="11" fill="#FBF1D4" stroke="#8F5E1E" strokeWidth="1.6" />
          <text x="252" y="40.5" textAnchor="middle" fill="#8F5E1E" fontSize="13" fontWeight="800">
            1
          </text>

          <text x="140" y="79" textAnchor="middle" fill="#4A4E54" fontSize="11" fontWeight="700">
            Taller spires block shorter ones · Left sees 2, 3, 4 · Right sees 4
          </text>
        </svg>
      );
    }

    case 'starlight-battle': {
      // 4x3 constellation grid with 3 bold chambers and 3 non-touching 8-point brass astrolabe stars:
      // Star 1 at (0,0), Star 2 at (1,3), Star 3 at (2,1) -> zero orthogonal or diagonal touches!
      const ox = 24;
      const oy = 7;
      const cw = 26;
      const ch = 19;
      const stars = [
        { r: 0, c: 0 },
        { r: 1, c: 3 },
        { r: 2, c: 1 },
      ];
      return (
        <svg
          viewBox="0 0 280 86"
          className="fb-howto-diagram-svg"
          data-sprint4-diagram="starlight-battle"
          aria-hidden="true"
        >
          {/* Chamber fills */}
          <rect x={ox} y={oy} width={cw * 2} height={ch} fill="#F4EEF7" />
          <rect x={ox + cw * 2} y={oy} width={cw * 2} height={ch * 2} fill="#FBF1D4" />
          <rect x={ox} y={oy + ch} width={cw * 2} height={ch * 2} fill="#EAF3F0" />
          <rect x={ox + cw * 2} y={oy + ch * 2} width={cw * 2} height={ch} fill="#EAF3F0" />
          {/* Inner thin grid lines */}
          {[1, 2].map((r) => (
            <line
              key={`sh-${r}`}
              x1={ox}
              y1={oy + r * ch}
              x2={ox + 4 * cw}
              y2={oy + r * ch}
              stroke="#B8AE9A"
              strokeWidth="0.9"
            />
          ))}
          {[1, 2, 3].map((c) => (
            <line
              key={`sv-${c}`}
              x1={ox + c * cw}
              y1={oy}
              x2={ox + c * cw}
              y2={oy + 3 * ch}
              stroke="#B8AE9A"
              strokeWidth="0.9"
            />
          ))}
          {/* Bold ink chamber boundaries */}
          <rect x={ox} y={oy} width={4 * cw} height={3 * ch} fill="none" stroke="#1C1B19" strokeWidth="2.1" />
          <path
            d={`M${ox},${oy + ch} H${ox + 2 * cw} V${oy} M${ox + 2 * cw},${oy + ch} V${oy + 2 * ch} H${ox + 4 * cw}`}
            fill="none"
            stroke="#1C1B19"
            strokeWidth="2.1"
          />
          {/* Dashed 8-way exclusion halo around Star (0,0) */}
          <rect
            x={ox + 2}
            y={oy + 2}
            width={cw * 2 - 4}
            height={ch * 2 - 4}
            fill="none"
            stroke="#653C78"
            strokeWidth="1.1"
            strokeDasharray="3 2"
            opacity="0.7"
          />
          {/* 8-point brass astrolabe stars */}
          {stars.map((st, idx) => (
            <polygon
              key={idx}
              points={buildAstrolabeStarPoints(
                ox + st.c * cw + cw / 2,
                oy + st.r * ch + ch / 2,
                7.2,
                2.8,
              )}
              fill="#F0B841"
              stroke="#653C78"
              strokeWidth="1.1"
            />
          ))}
          <text x="204" y="25" textAnchor="middle" fill="#653C78" fontSize="11.5" fontWeight="800">
            Exact Quota Per Chamber
          </text>
          <text x="204" y="45" textAnchor="middle" fill="#8F5E1E" fontSize="11" fontWeight="700">
            8-Way Halo Stays Clear
          </text>
          <text x="140" y="79" textAnchor="middle" fill="#4A4E54" fontSize="11" fontWeight="700">
            Set stars per row, column &amp; region · Zero touching corners
          </text>
        </svg>
      );
    }

    case 'clockwork-tectonic': {
      // 4x2 Suguru/Tectonic mini-grid with 2 chambers:
      // Chamber A (5-cell L-pentomino): (0,0)=1, (0,1)=4, (0,2)=2, (1,0)=3, (1,1)=5 -> {1..5}
      // Chamber B (3-cell L-tromino):   (0,3)=1, (1,2)=1? NO — (1,2) touches (0,3) diagonally!
      // Verify 8-way non-equal:
      //   Chamber A (5 cells): (0,0)=1, (0,1)=4, (0,2)=3, (1,0)=2, (1,1)=5
      //   Chamber B (3 cells): (0,3)=2, (1,2)=1, (1,3)=3
      // Check EVERY pair across border:
      //   (0,2)=3 touches (0,3)=2, (1,2)=1, (1,3)=3! OOPS (0,2)=3 touches (1,3)=3 diagonally!
      // Swap (1,2) and (1,3) -> (0,3)=1, (1,2)=2, (1,3)=3? Wait: (0,2)=3 still touches (1,3)=3!
      // Put Chamber A: (0,0)=1, (0,1)=5, (0,2)=4, (1,0)=2, (1,1)=3 -> border cells of A are (0,2)=4 and (1,1)=3.
      // Put Chamber B (3 cells): (0,3)=1, (1,2)=2, (1,3)=3 -> wait (1,2)=2 touches (1,1)=3 & (0,2)=4; (0,3)=1 touches (0,2)=4; (1,3)=3 does NOT touch (1,1)=3 (distance 2)!
      // DOUBLE-CHECK ALL 8-WAY NEIGHBORS OF EVERY CELL:
      //   Row 0: [1, 5, 4 | 1]
      //   Row 1: [2, 3 | 2, 3]
      //   - 1s at (0,0) and (0,3): col diff = 3 -> SAFE!
      //   - 2s at (1,0) and (1,2): col diff = 2 -> SAFE!
      //   - 3s at (1,1) and (1,3): col diff = 2 -> SAFE!
      //   - 4 at (0,2) unique; 5 at (0,1) unique -> 100% MATHEMATICALLY VALID SUGURU!
      const ox = 24;
      const oy = 11;
      const cs = 26;
      const grid = [
        [
          { v: '1', ch: 'A' },
          { v: '5', ch: 'A' },
          { v: '4', ch: 'A' },
          { v: '1', ch: 'B' },
        ],
        [
          { v: '2', ch: 'A' },
          { v: '3', ch: 'A' },
          { v: '2', ch: 'B' },
          { v: '3', ch: 'B' },
        ],
      ];
      return (
        <svg
          viewBox="0 0 280 86"
          className="fb-howto-diagram-svg"
          data-sprint4-diagram="clockwork-tectonic"
          aria-hidden="true"
        >
          {grid.map((row, r) =>
            row.map((cell, c) => (
              <g key={`t-${r}-${c}`} transform={`translate(${ox + c * cs}, ${oy + r * cs})`}>
                <rect
                  width={cs}
                  height={cs}
                  fill={cell.ch === 'A' ? '#FBF1D4' : '#EAF3F0'}
                  stroke="#B8AE9A"
                  strokeWidth="1"
                />
                <text
                  x={cs / 2}
                  y={17.5}
                  textAnchor="middle"
                  fill={cell.ch === 'A' ? '#734B16' : '#1B6B6E'}
                  fontSize="13.5"
                  fontWeight="800"
                >
                  {cell.v}
                </text>
              </g>
            )),
          )}
          {/* Bold outer & inter-chamber polyomino border */}
          <rect x={ox} y={oy} width={4 * cs} height={2 * cs} fill="none" stroke="#1C1B19" strokeWidth="2.2" />
          <path
            d={`M${ox + 3 * cs},${oy} V${oy + cs} H${ox + 2 * cs} V${oy + 2 * cs}`}
            fill="none"
            stroke="#1C1B19"
            strokeWidth="2.4"
          />
          <text x="204" y="25" textAnchor="middle" fill="#734B16" fontSize="11.5" fontWeight="800">
            5-Cell = 1–5 · 3-Cell = 1–3
          </text>
          <text x="204" y="46" textAnchor="middle" fill="#1B6B6E" fontSize="11" fontWeight="700">
            Same Digits Never Touch
          </text>
          <text x="140" y="79" textAnchor="middle" fill="#4A4E54" fontSize="11" fontWeight="700">
            Fill every N-cell chamber 1–N · No equal 8-way neighbors
          </text>
        </svg>
      );
    }

    case 'brass-hitori': {
      // 4x2 Hitori mini-grid:
      // Row 0: [3(shaded), 1, 2, 3]  -> duplicate 3 pruned; remaining row [1, 2, 3] unique!
      // Row 1: [2, 3, 1(shaded), 4]  -> shaded at (0,0) and (1,2) never touch sideways; all white cells orthogonally connected!
      // Verify columns: Col0=[2], Col1=[1,3], Col2=[2], Col3=[3,4] -> 100% unique!
      // Verify white connectivity: (1,0)-(1,1)-(0,1)-(0,2)-(0,3)-(1,3) -> ONE continuous golden brass circuit!
      const ox = 24;
      const oy = 11;
      const cs = 26;
      const rows = [
        [
          { v: '3', shaded: true },
          { v: '1', shaded: false },
          { v: '2', shaded: false },
          { v: '3', shaded: false },
        ],
        [
          { v: '2', shaded: false },
          { v: '3', shaded: false },
          { v: '1', shaded: true },
          { v: '4', shaded: false },
        ],
      ];
      return (
        <svg
          viewBox="0 0 280 86"
          className="fb-howto-diagram-svg"
          data-sprint4-diagram="brass-hitori"
          aria-hidden="true"
        >
          {rows.map((row, r) =>
            row.map((cell, c) => (
              <g key={`h-${r}-${c}`} transform={`translate(${ox + c * cs}, ${oy + r * cs})`}>
                <rect
                  width={cs}
                  height={cs}
                  fill={cell.shaded ? '#3A2F24' : '#FFFDF8'}
                  stroke="#1C1B19"
                  strokeWidth="1.4"
                />
                <text
                  x={cs / 2}
                  y={17.5}
                  textAnchor="middle"
                  fill={cell.shaded ? '#9B8F78' : primaryHex}
                  fontSize="13.5"
                  fontWeight="800"
                >
                  {cell.v}
                </text>
              </g>
            )),
          )}
          {/* Golden brass circuit thread proving all white squares remain connected */}
          <polyline
            points={`${ox + 0.5 * cs},${oy + 1.5 * cs} ${ox + 1.5 * cs},${oy + 1.5 * cs} ${ox + 1.5 * cs},${oy + 0.5 * cs} ${ox + 3.5 * cs},${oy + 0.5 * cs} ${ox + 3.5 * cs},${oy + 1.5 * cs}`}
            fill="none"
            stroke="#D49A2A"
            strokeWidth="2.4"
            strokeDasharray="4 2"
            opacity="0.88"
          />
          <text x="204" y="25" textAnchor="middle" fill="#5B4636" fontSize="11.5" fontWeight="800">
            Shade Duplicate Digits
          </text>
          <text x="204" y="46" textAnchor="middle" fill="#C23B2B" fontSize="11" fontWeight="700">
            Keep White Cells Linked
          </text>
          <text x="140" y="79" textAnchor="middle" fill="#4A4E54" fontSize="11" fontWeight="700">
            No repeats left · Shaded never touch sideways · White stays linked
          </text>
        </svg>
      );
    }

    case 'brass-nurikabe':
    default: {
      // Mathematically verified 4x3 Nurikabe miniature:
      // Row 0: [2 (island), dot (island), SEA, 1 (island)] -> Island 2 (size 2), Island 1 (size 1)
      // Row 1: [SEA,        SEA,          SEA, SEA       ] -> 1 unbroken sea stream winding between all islands!
      // Row 2: [3 (island), dot (island), dot (island), SEA] -> Island 3 (size 3)
      // Zero 2x2 sea pools anywhere! Zero orthogonal touches between islands! All 6 sea cells connected!
      const ox = 24;
      const oy = 7;
      const cw = 26;
      const ch = 19;
      const cells = [
        [
          { type: 'num', v: '2' },
          { type: 'dot', v: '' },
          { type: 'sea', v: '' },
          { type: 'num', v: '1' },
        ],
        [
          { type: 'sea', v: '' },
          { type: 'sea', v: '' },
          { type: 'sea', v: '' },
          { type: 'sea', v: '' },
        ],
        [
          { type: 'num', v: '3' },
          { type: 'dot', v: '' },
          { type: 'dot', v: '' },
          { type: 'sea', v: '' },
        ],
      ];
      return (
        <svg
          viewBox="0 0 280 86"
          className="fb-howto-diagram-svg"
          data-sprint4-diagram="brass-nurikabe"
          aria-hidden="true"
        >
          {cells.map((row, r) =>
            row.map((cell, c) => (
              <g key={`n-${r}-${c}`} transform={`translate(${ox + c * cw}, ${oy + r * ch})`}>
                <rect
                  width={cw}
                  height={ch}
                  fill={cell.type === 'sea' ? '#1B6B6E' : '#FFFDF8'}
                  stroke="#1C1B19"
                  strokeWidth="1.2"
                />
                {cell.type === 'sea' && (
                  <path
                    d="M5 10 Q9 7 13 10 T21 10"
                    fill="none"
                    stroke="#A6D6D3"
                    strokeWidth="1.1"
                    opacity="0.72"
                  />
                )}
                {cell.type === 'num' && (
                  <text
                    x={cw / 2}
                    y={13.5}
                    textAnchor="middle"
                    fill="#1C1B19"
                    fontSize="12.5"
                    fontWeight="800"
                  >
                    {cell.v}
                  </text>
                )}
                {cell.type === 'dot' && (
                  <circle cx={cw / 2} cy={ch / 2} r="2.6" fill="#D49A2A" stroke="#8F5E1E" strokeWidth="0.8" />
                )}
              </g>
            )),
          )}
          <rect x={ox} y={oy} width={4 * cw} height={3 * ch} fill="none" stroke="#1C1B19" strokeWidth="2" />
          <text x="204" y="25" textAnchor="middle" fill="#8F5E1E" fontSize="11.5" fontWeight="800">
            Islands Match Number Size
          </text>
          <text x="204" y="45" textAnchor="middle" fill="#1B6B6E" fontSize="11" fontWeight="700">
            One Sea · Zero 2×2 Pools
          </text>
          <text x="140" y="79" textAnchor="middle" fill="#4A4E54" fontSize="11" fontWeight="700">
            Shade one connected sea around numbered islands · Zero 2×2 pools
          </text>
        </svg>
      );
    }
  }
};
