import React from 'react';
import { PRINT_PALETTE, PRINT_TYPOGRAPHY, type PuzzleKind } from '../../../contracts';

/**
 * Unclipped inline SVG worked-example diagrams for all 8 promoted Flagship Originals.
 * Shared contract consumed by `src/shell/HowToPlaySheet.tsx`:
 *   `<OriginalRuleDiagram kind={kind} />` renders `<svg data-rule-diagram={kind}>` for the 8 originals,
 *   or `null` for classic puzzles.
 * Every label & `<tspan>` is audited for generous side margins across 360px, 390px, 844x390 & Desktop.
 */
export const OriginalRuleDiagram: React.FC<{
  kind: PuzzleKind;
  selfCountMaxDigit?: number;
}> = ({ kind, selfCountMaxDigit = 5 }) => {
  const figureStyle: React.CSSProperties = {
    margin: '0 0 12px',
    padding: '10px',
    backgroundColor: '#F3ECDD',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: '#C9A045',
  };

  if (kind === 'brass-tension') {
    return (
      <figure style={figureStyle}>
        <svg
          data-rule-diagram="brass-tension"
          viewBox="0 0 400 158"
          width="100%"
          role="img"
          aria-label="Brass Tension worked example: Top big number is the required Row plus Col gauge target; bottom +1 Gold Circle or -1 Copper Octagon shifts both rails; green border means ready to press now."
          style={{ display: 'block', maxHeight: '158px' }}
        >
          <rect x="6" y="6" width="144" height="144" fill="#FAF5E8" stroke="#9B7426" strokeWidth="1.5" />
          <text x="24" y="29" textAnchor="middle" fontSize="11" fontWeight="800" fill="#735318" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            R+C
          </text>
          <rect x="44" y="12" width="44" height="24" fill="#F4E3BA" stroke="#9B7426" strokeWidth="1.2" />
          <text x="66" y="29" textAnchor="middle" fontSize="12" fontWeight="800" fill="#5A3E10" fontFamily={PRINT_TYPOGRAPHY.displayFamily}>
            +1
          </text>
          <rect x="96" y="12" width="44" height="24" fill="#EDE6D6" stroke="#BDB39E" strokeWidth="1.2" />
          <text x="118" y="29" textAnchor="middle" fontSize="12" fontWeight="800" fill="#4A4E54" fontFamily={PRINT_TYPOGRAPHY.displayFamily}>
            0
          </text>
          <rect x="12" y="44" width="26" height="44" fill="#EDE6D6" stroke="#BDB39E" strokeWidth="1.2" />
          <text x="25" y="71" textAnchor="middle" fontSize="12" fontWeight="800" fill="#4A4E54" fontFamily={PRINT_TYPOGRAPHY.displayFamily}>
            0
          </text>
          <rect x="12" y="96" width="26" height="44" fill="#E4DFEC" stroke="#8B4A2B" strokeWidth="1.2" />
          <text x="25" y="123" textAnchor="middle" fontSize="12" fontWeight="800" fill="#7D3018" fontFamily={PRINT_TYPOGRAPHY.displayFamily}>
            -1
          </text>

          <rect x="44" y="44" width="44" height="44" fill="rgba(38,101,65,0.16)" stroke={PRINT_PALETTE.pressGreen} strokeWidth="2.4" />
          <circle cx="66" cy="66" r="18" fill="#DFAA35" stroke="#735318" strokeWidth="1.4" />
          <text x="66" y="64" textAnchor="middle" fontSize="13" fontWeight="900" fill="#1C1B19" fontFamily={PRINT_TYPOGRAPHY.displayFamily}>
            +1
          </text>
          <text x="66" y="77" textAnchor="middle" fontSize="10" fontWeight="800" fill="#1C1B19" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            +1
          </text>

          <rect x="96" y="96" width="44" height="44" fill="#F5EFE1" stroke="#C9A045" strokeWidth="1" />
          <polygon
            points="111,100 125,100 135,110 135,124 125,134 111,134 101,124 101,110"
            fill="#A85537"
            stroke="#5E2311"
            strokeWidth="1.2"
          />
          <text x="118" y="116" textAnchor="middle" fontSize="12" fontWeight="900" fill="#FAF7F0" fontFamily={PRINT_TYPOGRAPHY.displayFamily}>
            -2
          </text>
          <text x="118" y="128" textAnchor="middle" fontSize="10" fontWeight="800" fill="#FAF7F0" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            -1
          </text>

          <line x1="88" y1="58" x2="160" y2="28" stroke={PRINT_PALETTE.pressGreen} strokeWidth="1.4" strokeDasharray="3 2" />
          <text x="166" y="24" fontSize="12" fontWeight="800" fill={PRINT_PALETTE.pressGreen} fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            Green Glow = Ready Now!
          </text>
          <text x="166" y="40" fontSize="11.5" fontWeight="600" fill="#1C1B19" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            Row (0) + Col (+1) = +1 match
          </text>
          <text x="166" y="66" fontSize="12" fontWeight="800" fill="#5A3E10" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            Top Number = Target (Row + Col)
          </text>
          <text x="166" y="84" fontSize="12" fontWeight="800" fill="#735318" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            Bottom Number = Rail Shift:
          </text>
          <circle cx="174" cy="101" r="7" fill="#DFAA35" stroke="#735318" strokeWidth="1.2" />
          <text x="187" y="105" fontSize="11.5" fontWeight="700" fill="#1C1B19" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            Gold Circle: Row &amp; Col +1
          </text>
          <polygon
            points="171,115 177,115 181,119 181,125 177,129 171,129 167,125 167,119"
            fill="#A85537"
            stroke="#5E2311"
            strokeWidth="1.1"
          />
          <text x="187" y="126" fontSize="11.5" fontWeight="700" fill="#1C1B19" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            Copper Octagon: Row &amp; Col -1
          </text>
          <text x="166" y="146" fontSize="11" fontWeight="700" fill="#4A4E54" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            Dim pin = Locked until gauges match.
          </text>
        </svg>
      </figure>
    );
  }

  if (kind === 'self-count') {
    return (
      <figure style={figureStyle}>
        <svg
          data-rule-diagram="self-count"
          viewBox="0 0 388 148"
          width="100%"
          role="img"
          aria-label="Self-Count 3x3 sightline worked example: Highlighted center 3 counts three 3s across its row and column, counting itself once, earning a green checkmark badge; 1/4 corner badge shows live progress."
          style={{ display: 'block', maxHeight: '148px' }}
        >
          <rect x="10" y="10" width="124" height="124" fill="#735318" />
          <rect x="12" y="12" width="38" height="38" fill="#FAF6EC" />
          <text x="31" y="36" textAnchor="middle" fontSize="16" fontWeight="800" fill="#4A4E54" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            1
          </text>
          <rect x="53" y="12" width="38" height="38" fill="#F4E3BA" />
          <text x="72" y="36" textAnchor="middle" fontSize="17" fontWeight="900" fill={PRINT_PALETTE.pressGreen} fontFamily={PRINT_TYPOGRAPHY.displayFamily}>
            3
          </text>
          <rect x="94" y="12" width="38" height="38" fill="#FAF6EC" />
          <text x="113" y="34" textAnchor="middle" fontSize="15" fontWeight="800" fill={PRINT_PALETTE.cobalt} fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            4
          </text>
          <text x="129" y="47" textAnchor="end" fontSize="10" fontWeight="800" fill="#7A6747" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            1/4
          </text>
          <rect x="12" y="53" width="38" height="38" fill="#F4E3BA" />
          <text x="31" y="77" textAnchor="middle" fontSize="17" fontWeight="900" fill={PRINT_PALETTE.pressGreen} fontFamily={PRINT_TYPOGRAPHY.displayFamily}>
            3
          </text>
          <rect x="53" y="53" width="38" height="38" fill="#E2EFE7" stroke={PRINT_PALETTE.cobalt} strokeWidth="2.6" />
          <text x="72" y="76" textAnchor="middle" fontSize="18" fontWeight="900" fill={PRINT_PALETTE.pressGreen} fontFamily={PRINT_TYPOGRAPHY.displayFamily}>
            3
          </text>
          <text x="88" y="88" textAnchor="end" fontSize="11" fontWeight="900" fill={PRINT_PALETTE.pressGreen} fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            ✓
          </text>
          <rect x="94" y="53" width="38" height="38" fill="#F4E3BA" />
          <text x="113" y="77" textAnchor="middle" fontSize="16" fontWeight="800" fill="#4A4E54" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            2
          </text>
          <rect x="12" y="94" width="38" height="38" fill="#FAF6EC" />
          <text x="31" y="118" textAnchor="middle" fontSize="16" fontWeight="800" fill="#4A4E54" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            2
          </text>
          <rect x="53" y="94" width="38" height="38" fill="#F4E3BA" />
          <text x="72" y="118" textAnchor="middle" fontSize="16" fontWeight="800" fill="#4A4E54" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            1
          </text>
          <rect x="94" y="94" width="38" height="38" fill="#FAF6EC" />
          <text x="113" y="118" textAnchor="middle" fontSize="16" fontWeight="800" fill="#4A4E54" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            2
          </text>

          <text x="148" y="28" fontSize="12" fontWeight="800" fill={PRINT_PALETTE.cobalt} fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            Sightline Cross (Row + Col)
          </text>
          <text x="148" y="46" fontSize="11.5" fontWeight="600" fill="#1C1B19" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            Center 3 sees three 3s total —
          </text>
          <text x="148" y="61" fontSize="11.5" fontWeight="700" fill="#5A3E10" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            counting itself strictly ONCE!
          </text>
          <text x="148" y="86" fontSize="12" fontWeight="800" fill={PRINT_PALETTE.pressGreen} fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            Green ✓ = Exact census match
          </text>
          <text x="148" y="105" fontSize="12" fontWeight="800" fill="#7A6747" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            Corner 1/4 = Live count (1 of 4)
          </text>
          <text x="148" y="124" fontSize="11.5" fontWeight="700" fill={PRINT_PALETTE.vermilion} fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            Red tint = Over count (digits 1–{selfCountMaxDigit})
          </text>
        </svg>
      </figure>
    );
  }

  if (kind === 'twin-press') {
    return (
      <figure style={figureStyle}>
        <svg
          data-rule-diagram="twin-press"
          viewBox="0 0 388 156"
          width="100%"
          role="img"
          aria-label="Twin-Press 2x2 double-strike worked example: Carving top-left and top-right hits upright in blue and rotated 90 degrees in gold; overlapping hits print dark II; green corner dot means matched and hollow ring means mismatched."
          style={{ display: 'block', maxHeight: '156px' }}
        >
          <text x="48" y="16" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#5A3E10" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            1. CARVE STAMP
          </text>
          <rect x="12" y="22" width="72" height="72" fill="#3B2418" stroke="#C9A045" strokeWidth="1.8" />
          <rect x="16" y="26" width="30" height="30" fill="#D49A2A" stroke="#EAD07E" strokeWidth="1.4" />
          <text x="31" y="46" textAnchor="middle" fontSize="13" fontWeight="900" fill="#1C1B19">◆</text>
          <rect x="50" y="26" width="30" height="30" fill="#D49A2A" stroke="#EAD07E" strokeWidth="1.4" />
          <text x="65" y="46" textAnchor="middle" fontSize="13" fontWeight="900" fill="#1C1B19">◆</text>
          <rect x="16" y="60" width="30" height="30" fill="#FAF6EC" />
          <rect x="50" y="60" width="30" height="30" fill="#FAF6EC" />

          <text x="116" y="54" textAnchor="middle" fontSize="11" fontWeight="800" fill={PRINT_PALETTE.cobalt} fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            + ↻ 90°
          </text>
          <text x="116" y="70" textAnchor="middle" fontSize="16" fontWeight="900" fill="#735318">→</text>

          <text x="184" y="16" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#5A3E10" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            2. LIVE PROOF
          </text>
          <rect x="148" y="22" width="72" height="72" fill="#EDE6D6" stroke="#9B7426" strokeWidth="1.6" />
          <rect x="152" y="26" width="30" height="30" fill="#DFC389" stroke={PRINT_PALETTE.cobalt} strokeWidth="2.2" />
          <text x="167" y="46" textAnchor="middle" fontSize="12" fontWeight="900" fill="#2E1F10">I</text>
          <circle cx="177" cy="31" r="3.5" fill={PRINT_PALETTE.pressGreen} stroke="#FAF6EC" strokeWidth="1" />
          <rect x="186" y="26" width="30" height="30" fill="#3B2418" stroke="#D49A2A" strokeWidth="2.2" />
          <text x="201" y="46" textAnchor="middle" fontSize="12" fontWeight="900" fill="#FAF6EC">II</text>
          <circle cx="211" cy="31" r="3.5" fill={PRINT_PALETTE.pressGreen} stroke="#FAF6EC" strokeWidth="1" />
          <rect x="152" y="60" width="30" height="30" fill="#FAF6EC" stroke="#C9A045" strokeWidth="1" />
          <text x="167" y="79" textAnchor="middle" fontSize="12" fontWeight="900" fill="#6C6458">·</text>
          <circle cx="177" cy="65" r="3.5" fill="none" stroke={PRINT_PALETTE.vermilion} strokeWidth="1.6" />
          <rect x="186" y="60" width="30" height="30" fill="#DFC389" stroke="#C9A045" strokeWidth="1" />
          <text x="201" y="79" textAnchor="middle" fontSize="12" fontWeight="900" fill="#2E1F10">I</text>
          <circle cx="211" cy="65" r="3.5" fill={PRINT_PALETTE.pressGreen} stroke="#FAF6EC" strokeWidth="1" />

          <text x="234" y="36" fontSize="11.5" fontWeight="800" fill="#3B2418" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            II = Hit Twice (Dark)
          </text>
          <text x="234" y="54" fontSize="11.5" fontWeight="800" fill="#735318" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            I  = Hit Once (Light)
          </text>
          <text x="234" y="72" fontSize="11.5" fontWeight="700" fill="#6C6458" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            ·  = Missed (Blank)
          </text>

          <rect x="12" y="104" width="364" height="44" fill="#FAF6EC" stroke="#C9A045" strokeWidth="1" />
          <text x="22" y="121" fontSize="11.5" fontWeight="800" fill={PRINT_PALETTE.cobalt} fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            Blue frame = Upright hit
          </text>
          <text x="180" y="121" fontSize="11.5" fontWeight="800" fill="#9B7426" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            · Gold frame = Rotated hit
          </text>
          <circle cx="27" cy="136" r="4" fill={PRINT_PALETTE.pressGreen} />
          <text x="37" y="140" fontSize="11.5" fontWeight="800" fill={PRINT_PALETTE.pressGreen} fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            Green dot = Matched
          </text>
          <circle cx="190" cy="136" r="4" fill="none" stroke={PRINT_PALETTE.vermilion} strokeWidth="1.6" />
          <text x="200" y="140" fontSize="11.5" fontWeight="800" fill={PRINT_PALETTE.vermilion} fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            Hollow ring = Mismatched
          </text>
        </svg>
      </figure>
    );
  }

  if (kind === 'leap-spell') {
    return (
      <figure style={figureStyle}>
        <svg
          data-rule-diagram="leap-spell"
          viewBox="0 0 388 172"
          width="100%"
          role="img"
          aria-label="Leap-Spell 2-frame worked example: Before shows pegs A and W next to an empty hole; A jumps over W into the empty hole, stamping W into the first Brass Word Rail slot; the final standing peg fills the last slot."
          style={{ display: 'block', maxHeight: '172px' }}
        >
          <text x="92" y="16" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#5A3E10" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            1. BEFORE (TAP PEG A)
          </text>
          <rect x="16" y="24" width="152" height="50" rx="5" fill="#4B2F1D" stroke="#C9A045" strokeWidth="1.6" />
          <path d="M 44 30 Q 92 6 140 30" fill="none" stroke="#EAD07E" strokeWidth="2.2" strokeDasharray="4 2" />
          <polygon points="137,25 145,32 134,33" fill="#EAD07E" />
          <circle cx="44" cy="49" r="16" fill="#FAF5E8" stroke={PRINT_PALETTE.cobalt} strokeWidth="2.6" />
          <text x="44" y="55" textAnchor="middle" fontSize="15" fontWeight="900" fill="#1C1B19" fontFamily={PRINT_TYPOGRAPHY.displayFamily}>
            A
          </text>
          <circle cx="92" cy="49" r="16" fill="#F2E4C2" stroke="#C9A045" strokeWidth="1.8" />
          <text x="92" y="55" textAnchor="middle" fontSize="15" fontWeight="900" fill="#5A3E10" fontFamily={PRINT_TYPOGRAPHY.displayFamily}>
            W
          </text>
          <circle cx="140" cy="49" r="14" fill="#2A190F" stroke="#DFAA35" strokeWidth="2.4" strokeDasharray="3 2" />
          <circle cx="140" cy="49" r="4" fill="#DFAA35" />

          <text x="194" y="55" textAnchor="middle" fontSize="18" fontWeight="900" fill="#735318">
            →
          </text>

          <text x="296" y="16" textAnchor="middle" fontSize="11.5" fontWeight="800" fill={PRINT_PALETTE.pressGreen} fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            2. AFTER (W STAMPS!)
          </text>
          <rect x="220" y="24" width="152" height="50" rx="5" fill="#4B2F1D" stroke="#C9A045" strokeWidth="1.6" />
          <circle cx="248" cy="49" r="11" fill="#2A190F" stroke="#7A5A32" strokeWidth="1.2" />
          <circle cx="248" cy="49" r="3" fill="#634524" />
          <circle cx="296" cy="49" r="11" fill="#2A190F" stroke="#7A5A32" strokeWidth="1.2" />
          <circle cx="296" cy="49" r="3" fill="#634524" />
          <circle cx="344" cy="49" r="16" fill="#FAF5E8" stroke={PRINT_PALETTE.pressGreen} strokeWidth="2.2" />
          <text x="344" y="55" textAnchor="middle" fontSize="15" fontWeight="900" fill="#1C1B19" fontFamily={PRINT_TYPOGRAPHY.displayFamily}>
            A
          </text>

          <rect x="16" y="84" width="356" height="80" rx="4" fill="#FAF6EC" stroke="#C9A045" strokeWidth="1.2" />
          <text x="28" y="108" fontSize="11.5" fontWeight="800" fill="#5A3E10" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            WORD RAIL:
          </text>
          <rect x="120" y="90" width="30" height="28" rx="3" fill="#E2EFE7" stroke={PRINT_PALETTE.pressGreen} strokeWidth="1.8" />
          <text x="135" y="110" textAnchor="middle" fontSize="15" fontWeight="900" fill={PRINT_PALETTE.pressGreen} fontFamily={PRINT_TYPOGRAPHY.displayFamily}>
            W
          </text>
          {[158, 196, 234].map((sx, idx) => (
            <g key={sx}>
              <rect x={sx} y="90" width="30" height="28" rx="3" fill="#F3ECDD" stroke="#BDB39E" strokeWidth="1.2" />
              <text x={sx + 15} y="109" textAnchor="middle" fontSize="13" fontWeight="700" fill="#8C7E65" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
                {idx === 2 ? '…' : '_'}
              </text>
            </g>
          ))}
          <rect x="272" y="90" width="56" height="28" rx="3" fill="#F4E3BA" stroke="#9B7426" strokeWidth="1.4" strokeDasharray="3 2" />
          <text x="300" y="108" textAnchor="middle" fontSize="11" fontWeight="800" fill="#5A3E10" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            LAST
          </text>
          <text x="194" y="136" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#1C1B19" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            <tspan x="194" dy="0">Each jumped peg stamps left-to-right.</tspan>
            <tspan x="194" dy="16">Final standing peg fills the last slot!</tspan>
          </text>
        </svg>
      </figure>
    );
  }

  if (kind === 'bit-cascade') {
    return (
      <figure style={figureStyle}>
        <svg
          data-rule-diagram="bit-cascade"
          viewBox="0 0 400 162"
          width="100%"
          role="img"
          aria-label="Bit-Cascade worked example: Two orthogonal 1s flip a middle 0 to 1, cascading to light a Gold Target while keeping a Red Guard with only one lit neighbor safely dark at 0."
          style={{ display: 'block', maxHeight: '162px' }}
        >
          <rect x="10" y="10" width="132" height="132" fill="#5A3E10" stroke="#C9A045" strokeWidth="1.5" />
          <rect x="14" y="14" width="38" height="38" fill="#D9A944" stroke="#735318" strokeWidth="1.2" />
          <text x="33" y="38" textAnchor="middle" fontSize="16" fontWeight="900" fill="#1C1B19" fontFamily={PRINT_TYPOGRAPHY.displayFamily}>
            1
          </text>
          <rect x="57" y="14" width="38" height="38" fill="#EFE0B6" stroke="#9B7426" strokeWidth="1.5" />
          <text x="76" y="34" textAnchor="middle" fontSize="13" fontWeight="900" fill="#5A3E10" fontFamily={PRINT_TYPOGRAPHY.displayFamily}>
            0→1
          </text>
          <text x="76" y="47" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#735318" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            W1
          </text>
          <rect x="100" y="14" width="38" height="38" fill="#D7EFE0" stroke={PRINT_PALETTE.pressGreen} strokeWidth="2" />
          <text x="119" y="36" textAnchor="middle" fontSize="14" fontWeight="900" fill={PRINT_PALETTE.pressGreen} fontFamily={PRINT_TYPOGRAPHY.displayFamily}>
            1◎
          </text>

          <rect x="14" y="57" width="38" height="38" fill="#FAF6EC" stroke="#BDB39E" strokeWidth="1" />
          <text x="33" y="81" textAnchor="middle" fontSize="15" fontWeight="800" fill="#4A4E54" fontFamily={PRINT_TYPOGRAPHY.displayFamily}>
            0
          </text>
          <rect x="57" y="57" width="38" height="38" fill="#DFAA35" stroke={PRINT_PALETTE.cobalt} strokeWidth="2.2" />
          <text x="76" y="79" textAnchor="middle" fontSize="15" fontWeight="900" fill="#1C1B19" fontFamily={PRINT_TYPOGRAPHY.displayFamily}>
            1●
          </text>
          <rect x="100" y="57" width="38" height="38" fill="#D9A944" stroke="#735318" strokeWidth="1.2" />
          <text x="119" y="81" textAnchor="middle" fontSize="16" fontWeight="900" fill="#1C1B19" fontFamily={PRINT_TYPOGRAPHY.displayFamily}>
            1
          </text>

          <rect x="14" y="100" width="38" height="38" fill="#F9ECEA" stroke={PRINT_PALETTE.vermilion} strokeWidth="1.6" strokeDasharray="3 2" />
          <text x="33" y="123" textAnchor="middle" fontSize="14" fontWeight="900" fill={PRINT_PALETTE.vermilion} fontFamily={PRINT_TYPOGRAPHY.displayFamily}>
            ×0
          </text>
          <rect x="57" y="100" width="38" height="38" fill="#2A1B12" stroke="#4B3220" strokeWidth="1.2" />
          <text x="76" y="123" textAnchor="middle" fontSize="13" fontWeight="900" fill="#7D624B">
            ■
          </text>
          <rect x="100" y="100" width="38" height="38" fill="#FAF6EC" stroke="#BDB39E" strokeWidth="1" />
          <text x="119" y="124" textAnchor="middle" fontSize="15" fontWeight="800" fill="#4A4E54" fontFamily={PRINT_TYPOGRAPHY.displayFamily}>
            0
          </text>

          <text x="158" y="26" fontSize="12" fontWeight="800" fill={PRINT_PALETTE.cobalt} fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            1● Seed + Neighbor 1s:
          </text>
          <text x="158" y="44" fontSize="11.5" fontWeight="700" fill="#1C1B19" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            Any 0 touching 2+ 1s flips to 1!
          </text>
          <text x="158" y="72" fontSize="12" fontWeight="800" fill={PRINT_PALETTE.pressGreen} fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            ◎ Gold Target = Must flip to 1
          </text>
          <text x="158" y="88" fontSize="11" fontWeight="600" fill="#4A4E54" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            (Cannot plant seeds on ◎ directly)
          </text>
          <text x="158" y="114" fontSize="12" fontWeight="800" fill={PRINT_PALETTE.vermilion} fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            × Red Guard = Must stay 0!
          </text>
          <text x="158" y="132" fontSize="11" fontWeight="700" fill="#5A3E10" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            ■ Ceramic walls block cascade flips.
          </text>
          <text x="200" y="154" textAnchor="middle" fontSize="11" fontWeight="800" fill="#1C1B19" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            2 lit neighbors flip 0→1: light ◎, shield ×.
          </text>
        </svg>
      </figure>
    );
  }

  if (kind === 'sum-twin') {
    return (
      <figure style={figureStyle}>
        <svg
          data-rule-diagram="sum-twin"
          viewBox="0 0 400 164"
          width="100%"
          role="img"
          aria-label="Sum-Twin worked example: Brass column sums lock A equals 1 through Z equals 26. For column sum 22, typing S (19) on top auto-calculates C (3) on the bottom."
          style={{ display: 'block', maxHeight: '164px' }}
        >
          <rect x="14" y="10" width="118" height="122" rx="4" fill="#2C1B12" stroke="#C9A045" strokeWidth="1.6" />
          <rect x="24" y="18" width="44" height="22" rx="2" fill="#EAD07E" />
          <text x="46" y="34" textAnchor="middle" fontSize="13" fontWeight="900" fill="#1C1B19" fontFamily={PRINT_TYPOGRAPHY.displayFamily}>
            22
          </text>
          <rect x="24" y="45" width="44" height="38" fill="#FAF6EC" stroke={PRINT_PALETTE.cobalt} strokeWidth="2.2" />
          <text x="46" y="65" textAnchor="middle" fontSize="16" fontWeight="900" fill="#1C1B19" fontFamily={PRINT_TYPOGRAPHY.displayFamily}>
            S
          </text>
          <text x="46" y="78" textAnchor="middle" fontSize="10" fontWeight="800" fill="#735318" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            19
          </text>
          <rect x="24" y="88" width="44" height="38" fill="#E2EFE7" stroke={PRINT_PALETTE.pressGreen} strokeWidth="1.6" />
          <text x="46" y="108" textAnchor="middle" fontSize="16" fontWeight="900" fill={PRINT_PALETTE.pressGreen} fontFamily={PRINT_TYPOGRAPHY.displayFamily}>
            C
          </text>
          <text x="46" y="121" textAnchor="middle" fontSize="10" fontWeight="800" fill={PRINT_PALETTE.pressGreen} fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            3
          </text>

          <rect x="78" y="18" width="44" height="22" rx="2" fill="#C9A045" />
          <text x="100" y="34" textAnchor="middle" fontSize="13" fontWeight="900" fill="#1C1B19" fontFamily={PRINT_TYPOGRAPHY.displayFamily}>
            2
          </text>
          <rect x="78" y="45" width="44" height="38" fill="#FAF6EC" stroke="#9B7426" strokeWidth="1.4" />
          <text x="100" y="65" textAnchor="middle" fontSize="16" fontWeight="900" fill="#1C1B19" fontFamily={PRINT_TYPOGRAPHY.displayFamily}>
            A
          </text>
          <text x="100" y="78" textAnchor="middle" fontSize="10" fontWeight="800" fill="#735318" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            1
          </text>
          <rect x="78" y="88" width="44" height="38" fill="#E2EFE7" stroke={PRINT_PALETTE.pressGreen} strokeWidth="1.6" />
          <text x="100" y="108" textAnchor="middle" fontSize="16" fontWeight="900" fill={PRINT_PALETTE.pressGreen} fontFamily={PRINT_TYPOGRAPHY.displayFamily}>
            A
          </text>
          <text x="100" y="121" textAnchor="middle" fontSize="10" fontWeight="800" fill={PRINT_PALETTE.pressGreen} fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            1
          </text>

          <text x="148" y="32" fontSize="12" fontWeight="800" fill="#5A3E10" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            Brass Dial = Top + Bottom
          </text>
          <text x="148" y="54" fontSize="12" fontWeight="800" fill={PRINT_PALETTE.cobalt} fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            1. Pick Top Letter (A=1..Z=26)
          </text>
          <text x="148" y="71" fontSize="11.5" fontWeight="600" fill="#1C1B19" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            Impossible keys dim automatically.
          </text>
          <text x="148" y="96" fontSize="12" fontWeight="800" fill={PRINT_PALETTE.pressGreen} fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            2. Bottom Auto-Calculates!
          </text>
          <text x="148" y="113" fontSize="11.5" fontWeight="700" fill="#5A3E10" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            22 − S(19) = C(3) · 2 − A(1) = A(1)
          </text>
          <text x="200" y="152" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#1C1B19" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            Win when both rows spell distinct English words!
          </text>
        </svg>
      </figure>
    );
  }

  if (kind === 'stride-sort') {
    return (
      <figure style={figureStyle}>
        <svg
          data-rule-diagram="stride-sort"
          viewBox="0 0 400 156"
          width="100%"
          role="img"
          aria-label="Stride-Sort worked example: Tile 3 vaults exactly 3 spaces right over two neighbors to swap cleanly with tile 2 in slot 4."
          style={{ display: 'block', maxHeight: '156px' }}
        >
          <text x="200" y="16" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#5A3E10" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            TAP TILE [3] → LEAP-SWAP EXACTLY 3 SPACES
          </text>
          <rect x="28" y="24" width="344" height="84" rx="5" fill="#3B2316" stroke="#C9A045" strokeWidth="1.6" />
          <path d="M 72 52 Q 168 18 264 52" fill="none" stroke="#F3DC92" strokeWidth="2.6" strokeDasharray="5 3" />
          <polygon points="258,45 268,53 255,54" fill="#F3DC92" />
          <text x="168" y="38" textAnchor="middle" fontSize="11.5" fontWeight="900" fill="#F6E2A1" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            +3 spaces
          </text>

          {[
            { x: 46, val: '3', role: 'selected' },
            { x: 110, val: '5', role: 'normal' },
            { x: 174, val: '1', role: 'normal' },
            { x: 238, val: '2', role: 'target' },
            { x: 302, val: '4', role: 'normal' },
          ].map((t, i) => (
            <g key={i}>
              <rect
                x={t.x}
                y={54}
                width={52}
                height={44}
                rx="3"
                fill={t.role === 'selected' ? '#FFF8E2' : t.role === 'target' ? '#F3DC92' : '#FAF6EC'}
                stroke={
                  t.role === 'selected'
                    ? PRINT_PALETTE.cobalt
                    : t.role === 'target'
                      ? '#EAD07E'
                      : '#C9A045'
                }
                strokeWidth={t.role === 'normal' ? '1.3' : '2.4'}
                strokeDasharray={t.role === 'target' ? '4 2' : undefined}
              />
              <text
                x={t.x + 26}
                y={82}
                textAnchor="middle"
                fontSize="18"
                fontWeight="900"
                fill="#1C1B19"
                fontFamily={PRINT_TYPOGRAPHY.displayFamily}
              >
                {t.val}
              </text>
            </g>
          ))}

          <text x="200" y="128" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#1C1B19" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            <tspan x="200" dy="0">Result: [2] [5] [1] [3] [4] — both tiles trade places.</tspan>
            <tspan x="200" dy="16" fill="#5A3E10">Sort 1 upward in Par moves to earn a Gold Seal!</tspan>
          </text>
        </svg>
      </figure>
    );
  }

  if (kind === 'ortho-twins') {
    return (
      <figure style={figureStyle}>
        <svg
          data-rule-diagram="ortho-twins"
          viewBox="0 0 400 162"
          width="100%"
          role="img"
          aria-label="Ortho-Twins worked example: Compass lock pairs Gold stepping Up with Silver always stepping Right (90 degrees clockwise). A courtyard wall can hold Silver steady while Gold steps free."
          style={{ display: 'block', maxHeight: '162px' }}
        >
          <rect x="12" y="10" width="150" height="114" rx="4" fill="#FAF6EC" stroke="#C9A045" strokeWidth="1.5" />
          <text x="87" y="28" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#5A3E10" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            90° CW COMPASS
          </text>
          <circle cx="52" cy="64" r="16" fill="#DFAA35" stroke="#5A3E10" strokeWidth="1.6" />
          <text x="52" y="70" textAnchor="middle" fontSize="14" fontWeight="900" fill="#1C1B19" fontFamily={PRINT_TYPOGRAPHY.displayFamily}>
            G ↑
          </text>
          <text x="87" y="69" textAnchor="middle" fontSize="14" fontWeight="900" fill="#735318">
            +
          </text>
          <rect x="106" y="48" width="32" height="32" rx="5" fill="#C4D0DD" stroke="#2C3A4A" strokeWidth="1.6" />
          <text x="122" y="70" textAnchor="middle" fontSize="14" fontWeight="900" fill="#18222D" fontFamily={PRINT_TYPOGRAPHY.displayFamily}>
            S →
          </text>
          <text x="87" y="100" textAnchor="middle" fontSize="11" fontWeight="700" fill="#4A4E54" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            G→ S↓ · G↓ S← · G← S↑
          </text>
          <text x="87" y="116" textAnchor="middle" fontSize="10.5" fontWeight="800" fill={PRINT_PALETTE.cobalt} fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            Silver always turns 90° CW
          </text>

          <text x="282" y="22" textAnchor="middle" fontSize="11.5" fontWeight="800" fill={PRINT_PALETTE.pressGreen} fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            WALL DESYNC TRICK
          </text>
          <rect x="184" y="30" width="196" height="94" rx="4" fill="#3D2B1F" stroke="#C9A045" strokeWidth="1.5" />
          {[0, 1, 2].map((col) =>
            [0, 1].map((row) => {
              const cx = 192 + col * 62;
              const cy = 36 + row * 42;
              const isWall = row === 1 && col === 2;
              const isGoal = row === 0 && col === 0;
              return (
                <rect
                  key={`${row}-${col}`}
                  x={cx}
                  y={cy}
                  width={56}
                  height={38}
                  fill={isWall ? '#24160E' : isGoal ? '#F6E6BD' : '#FAF6EC'}
                  stroke={isGoal ? '#B5821C' : '#9B7426'}
                  strokeWidth={isGoal ? '1.8' : '1'}
                />
              );
            }),
          )}
          <text x="220" y="59" textAnchor="middle" fontSize="12" fontWeight="900" fill="#8E5F14" fontFamily={PRINT_TYPOGRAPHY.displayFamily}>
            ◎G
          </text>
          <circle cx="220" cy="97" r="12" fill="#DFAA35" stroke="#5A3E10" strokeWidth="1.4" />
          <text x="220" y="102" textAnchor="middle" fontSize="12" fontWeight="900" fill="#1C1B19" fontFamily={PRINT_TYPOGRAPHY.displayFamily}>
            G
          </text>
          <line x1="220" y1="84" x2="220" y2="66" stroke={PRINT_PALETTE.pressGreen} strokeWidth="2.2" />

          <rect x="270" y="85" width="24" height="24" rx="4" fill="#C4D0DD" stroke="#2C3A4A" strokeWidth="1.4" />
          <text x="282" y="102" textAnchor="middle" fontSize="12" fontWeight="900" fill="#18222D" fontFamily={PRINT_TYPOGRAPHY.displayFamily}>
            S
          </text>
          <text x="344" y="102" textAnchor="middle" fontSize="11.5" fontWeight="900" fill="#A68B73" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            WALL
          </text>
          <text x="307" y="102" textAnchor="middle" fontSize="12" fontWeight="900" fill={PRINT_PALETTE.vermilion}>
            ✕
          </text>

          <text x="200" y="148" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#1C1B19" fontFamily={PRINT_TYPOGRAPHY.uiFamily}>
            Hold one twin on a wall to land ◎G &amp; ◇S together!
          </text>
        </svg>
      </figure>
    );
  }

  return null;
};
