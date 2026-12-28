# Sprint 5 Pre-Launch Audit — Issues No. 05–10 Rebus, Murdle, Wordle & Replay Coverage

**Author:** Puzzle Mechanic Director (Blue Team)  
**Audit Mode:** 100% Read-Only (Sprint 4 Gold Freeze compliant — zero modifications to `src/`, `tests/`, `public/`, or `vite.config.ts`).  
**Scope:** Full sweep of `src/puzzles/shared/vol5ReplayBank.ts` through `vol10ReplayBank.ts`, `content/vol5..vol10/vol*-replay-bank.json`, and `public/puzzles/vol5..vol10/v*-*.json`.

---

## Executive Summary

| Audit Axis | Issues 05–10 Findings | Severity | Sprint 5 Remediation |
| :--- | :--- | :---: | :--- |
| **Rebus `repeat` Triple-Stack Bug** | **15 of 30** bonus Rebuses across `vol5..vol10ReplayBank.ts` emit `layoutType: 'repeat'` with `secondaryText: undefined` — causing `RebusView.tsx:739` to **triple-stack** every single plate (`CAST×12`, `ECONOMY×3`, `SUGAR³×3`, `talk×3` in bold 27px, `ICE×3` in bold 800)! | **P1 (High)** | Replace all 15 with single-occurrence `secondaryText` mode tokens (5 already exist in `RebusView.tsx` from Sprint 4; add 7 tiny CSS/SVG modes cleanly in Sprint 5). |
| **Rebus `crossed` Shears Mismatch** | `v10-rb08-crossword` (`INTERSECTING_CROSS`) emits `layoutType: 'crossed'` -> renders **brass tailor shears** instead of perpendicular `WORD × WORD` crossing on `'O'`. | **P1 (High)** | Share Vol. 4 `v4-rb03-crossroads` `'cross:WORD:1'` renderer (`data-rebus-mode="intersected-cross"`). |
| **Rebus `NESTED_WORD` Upgrade** | **4** bonus Rebuses (`v6-rb09`, `v7-rb06`, `v8-rb08`, `v9-rb07`) use `·`-joined top header instead of crisp inline brackets (`left|right`). | **P2 (Polish)** | Switch `' · '` -> `'|'` to unlock Sprint 4's existing `data-rebus-nested="true"` bracket renderer (4 one-line edits!). |
| **Same-Issue Duplicate Rebuses** | **4** bonus Rebuses duplicate a primary Rebus inside the exact same Issue (`v5-rb09` = `v5-rb03`, `v5-rb10` = `v5-rb04`, `v7-rb07` = `v7-rb05`, `v8-rb10` = `v8-rb05`). | **P2 (Content)** | Flag to Content Director to swap 4 bonus rebuses (or dedupe by canonical `acceptedAnswers[0]` in `getVolNRebusReplayPool`). |
| **Murdle Cases (24 total)** | **ALL 18/18** bonus cases (12× 3×3 + 6× 4×4) have `inSetup=True` & `inFinalQ=True` culprit pointers! All 6 primary JSONs omit `shortLabel` (`missing_shortLabel=9`), ALREADY safely protected by Sprint 4 `getEntityShortLabel` / `getMurdleHeaderLabel`. | **PASS (Protected)** | Zero crash risk; verify 4×4 bonus cases (`v5..v10-murdle04-*-4x4`) on `360×660` & `844×390` during Sprint 5 QA. |
| **Wordle Vault Guard & Pool Depth** | All 6 primary Wordle JSONs (`v5..v10-p05-wordle.json`) have **0 vault hits** (`PETAL`, `FLARE`, `WALTZ`, `CRUMB`, `CEDAR`, `MIRTH` all absent from secret `entries`, all valid in `5,707`-word `allowedGuesses`) and are ALREADY runtime-guarded by `stripAnthologyVaultTargets()`. However, each volume has only **5 entries** and zero replay bank expansion. | **P2 (Depth)** | Wire lazy Wave 5 Pack #9 fallback (or Vol. 5–10 themed replay words) through `vaultWordGuard.ts` (`5 -> 30` targets per volume). |
| **Single-Board Replay Gaps** | Across ALL 6 volumes: `p04-nonogram`, `p06-word-search`, and `p11-classic-crossword` currently return `[primary]` (`1` board only). | **P2 (Depth)** | Delegate `v5-..v10-` in `vol1ReplayBank.ts` + `vol5..10ReplayBank.ts` to Vol.-specific or lazy Wave 5 Pack #7 pools. |

---

## 1. Per-Volume Rebus Defect Ledger (All 30 Bonus Rebuses, Issues 05–10)

### Issue No. 05 — *Sky Conservatory* (`vol5ReplayBank.ts:240-293`)
| ID | Primitive | Current Mapping | Live Bug / Issue | Exact Sprint 5 Fix |
| :--- | :--- | :--- | :--- | :--- |
| `v5-rb06-back-to-square-one` | `ARROW_INTO_SQUARE` | `inside` (`BACK →` / `1`) | OK (clean box around `1`; optional polish: inline `BACK → [1]`) | Keep or add `arrow-box` inline layout |
| `v5-rb07-down-to-earth` | `VERTICAL_TO_BASE` | `stack` (`D O W N` / `EARTH`) | Renders horizontal `D O W N` instead of vertical downward `DOWN` | Map to `repeat` + `secondaryText: 'descend-to:EARTH'` (vertical `D-O-W-N` above `EARTH`) |
| `v5-rb08-mind-over-matter` | `STACKED_OVER` | `stack` (`MIND` / `MATTER`) | **CLEAN** | None needed |
| `v5-rb09-misunderstanding` | `STACKED_OVER` | `stack` (`STANDING` / `MISS`) | **DUPLICATE of `v5-rb03-misunderstanding` in primary `v5-p09-rebus.json`!** | Content swap or dedupe by canonical answer |
| `v5-rb10-forecast` | `REPEATED_WORD` (`CAST × 4`) | `repeat` (`CAST CAST CAST CAST`, no `secondaryText`) | **P1 TRIPLE-STACK (`12` CASTs!) + DUPLICATE of primary `v5-rb04-forecast`!** | Fix mapping to `primaryText: 'CAST', secondaryText: 'row:4'` (existing Sprint 4 renderer!) + swap duplicate |

### Issue No. 06 — *Tidal Observatory & Sunken Library* (`vol6ReplayBank.ts:241-302`)
| ID | Primitive | Current Mapping | Live Bug / Issue | Exact Sprint 5 Fix |
| :--- | :--- | :--- | :--- | :--- |
| `v6-rb06-man-overboard` | `STACKED_OVER` | `stack` (`MAN` / `BOARD`) | **CLEAN** | None needed |
| `v6-rb07-sandbox` | `BOXED_WORD` | `inside` (`FRAME` / `SAND`) | Minor: `"FRAME"` header label distracts from `"SANDBOX"` | Map to `repeat` + `secondaryText: 'boxed'` (clean unlabelled engraved box around `SAND`) |
| `v6-rb08-growing-economy` | `SCALING_WORD` | `repeat` (`ECONOMY`, no `secondaryText`) | **P1 TRIPLE-STACK (3 identical-size `ECONOMY` lines, zero growth!)** | Map to `repeat` + `secondaryText: 'scaling-grow'` (stepped font sizes `16px -> 42px` across letters!) |
| `v6-rb09-safety-in-numbers` | `NESTED_WORD` | `inside` (`1 2 3 · 4 5 6` / `SAFETY`) | Top-header dot-join instead of inline brackets | Change `' · '` -> `'|'` (`1 2 3|4 5 6`) -> uses Sprint 4 `data-rebus-nested="true"`! |
| `v6-rb10-out-of-order` | `SCRAMBLED_WORD` | `repeat` (`R O E D R`, no `secondaryText`) | **P1 TRIPLE-STACK (`R O E D R` × 3!)** | Map to `repeat` + `secondaryText: 'single'` (single crisp Fraunces plate!) |

### Issue No. 07 — *Velvet Grand Opera* (`vol7ReplayBank.ts:244-304`)
| ID | Primitive | Current Mapping | Live Bug / Issue | Exact Sprint 5 Fix |
| :--- | :--- | :--- | :--- | :--- |
| `v7-rb06-pain-in-the-neck` | `NESTED_WORD` | `inside` (`NE · CK` / `PAIN`) | Top-header dot-join | Change `' · '` -> `'|'` (`NE|CK`) -> inline `NE [PAIN] CK`! |
| `v7-rb07-travel-overseas` | `STACKED_OVER` | `stack` (`TRAVEL` / `C  C  C  C`) | **DUPLICATE of `v7-rb05-travel-overseas` in primary `v7-p09-rebus.json`!** | Content swap or dedupe |
| `v7-rb08-heart-to-heart` | `ARROW_BETWEEN` | `repeat` (`HEART ↔ HEART`, no `secondaryText`) | **P1 TRIPLE-STACK (`HEART ↔ HEART` × 3!)** | Map to `primaryText: 'HEART', secondaryText: 'arrow-between:HEART'` (single row + brass SVG `↔`) |
| `v7-rb09-good-afternoon` | `HORIZONTAL_ORDER` | `repeat` (`NOON  —  GOOD`, no `secondaryText`) | **P1 TRIPLE-STACK (`NOON — GOOD` × 3!)** | Map to `primaryText: 'NOON', secondaryText: 'beside:GOOD'` (uses Sprint 4 `side-by-side` renderer!) |
| `v7-rb10-think-outside-the-box` | `OUTSIDE_BOX` | `repeat` (`□  THINK`, no `secondaryText`) | **P1 TRIPLE-STACK (`□ THINK` × 3!)** | Map to `primaryText: 'THINK', secondaryText: 'outside-box'` (uses Sprint 4 `outside-box` renderer!) |

### Issue No. 08 — *Copper Patisserie* (`vol8ReplayBank.ts:242-305`)
| ID | Primitive | Current Mapping | Live Bug / Issue | Exact Sprint 5 Fix |
| :--- | :--- | :--- | :--- | :--- |
| `v8-rb06-sugar-cube` | `SUPERSCRIPT_POWER` | `repeat` (`SUGAR³`, no `secondaryText`) | **P1 TRIPLE-STACK (`SUGAR³` × 3!)** | Map to `primaryText: 'SUGAR', secondaryText: 'sup:3'` (single `SUGAR` + raised gold `³`) |
| `v8-rb07-split-personality` | `SPLIT_WORD` | `split` (`PERSON` / `ALITY`) | **CLEAN** | None needed |
| `v8-rb08-once-in-a-while` | `NESTED_WORD` | `inside` (`WH · ILE` / `ONCE`) | Top-header dot-join | Change `' · '` -> `'|'` (`WH|ILE`) -> inline `WH [ONCE] ILE`! |
| `v8-rb09-hands-down` | `VERTICAL_DESCEND` | `repeat` (`H · A · N · D · S ↓`, no `secondaryText`) | **P1 TRIPLE-STACK (horizontal × 3 instead of vertical downward!)** | Map to `primaryText: 'HANDS', secondaryText: 'descend'` (vertical top-to-bottom + downward brass arrow) |
| `v8-rb10-a-cut-above-the-rest` | `STACKED_OVER` | `stack` (`CUT` / `THE REST`) | **DUPLICATE of `v8-rb05-a-cut-above-the-rest` in primary `v8-p09-rebus.json`!** | Content swap or dedupe |

### Issue No. 09 — *Alpine Clockwork Chalet* (`vol9ReplayBank.ts:240-301`)
| ID | Primitive | Current Mapping | Live Bug / Issue | Exact Sprint 5 Fix |
| :--- | :--- | :--- | :--- | :--- |
| `v9-rb06-thin-ice` | `HAIRLINE_WEIGHT` | `repeat` (`I   C   E`, no `secondaryText`) | **P1 TRIPLE-STACK in BOLD `800` weight (contradicts *"THIN ICE"*)!** | Map to `primaryText: 'ICE', secondaryText: 'hairline'` (single ultra-thin `fontWeight: 200` `ICE`) |
| `v9-rb07-fork-in-the-road` | `NESTED_WORD` | `inside` (`RO · AD` / `FORK`) | Top-header dot-join | Change `' · '` -> `'|'` (`RO|AD`) -> inline `RO [FORK] AD`! |
| `v9-rb08-time-is-up` | `VERTICAL_ASCEND` | `repeat` (`↑ T · I · M · E`, no `secondaryText`) | **P1 TRIPLE-STACK (horizontal × 3!)** | Map to `primaryText: 'TIME', secondaryText: 'ascend'` (uses Sprint 4 `vertical-ascend` renderer!) |
| `v9-rb09-back-to-back` | `MIRROR_PAIR` | `repeat` (`KCAB  \|  BACK`, no `secondaryText`) | **P1 TRIPLE-STACK (`KCAB \| BACK` × 3!)** | Map to `primaryText: 'KCAB', secondaryText: 'beside:BACK'` (uses Sprint 4 `side-by-side` renderer!) |
| `v9-rb10-circle-of-friends` | `CIRCULAR_RING` | `repeat` (`○  FRIENDS  ○`, no `secondaryText`) | **P1 TRIPLE-STACK (`○ FRIENDS ○` × 3!)** | Map to `primaryText: 'FRIENDS', secondaryText: 'circular-ring'` (shares Vol. 4 SVG `<textPath>` ring!) |

### Issue No. 10 — *Grand Carousel Fairground* (`vol10ReplayBank.ts:237-300`)
| ID | Primitive | Current Mapping | Live Bug / Issue | Exact Sprint 5 Fix |
| :--- | :--- | :--- | :--- | :--- |
| `v10-rb06-small-talk` | `TINY_FONT` | `repeat` (`· talk ·`, no `secondaryText`) | **P1 TRIPLE-STACK in `27px` BOLD (contradicts *"SMALL TALK"*)!** | Map to `primaryText: 'talk', secondaryText: 'tiny'` (single lowercase `13px` whisper `talk`) |
| `v10-rb07-tall-order` | `STRETCHED_TALL` | `repeat` (`↑  ORDER  ↑`, no `secondaryText`) | **P1 TRIPLE-STACK (`↑ ORDER ↑` × 3!)** | Map to `primaryText: 'ORDER', secondaryText: 'tall'` (single vertically stretched `scaleY(2.1)` `ORDER`) |
| `v10-rb08-crossword` | `INTERSECTING_CROSS` | `crossed` (`WORD` / `WORD`) | **P1 SHEARS MISMATCH (renders brass tailor shears instead of intersecting `WORD × WORD`!)** | Map to `primaryText: 'WORD', secondaryText: 'cross:WORD:1'` (shares Vol. 4 `intersected-cross` renderer!) |
| `v10-rb09-three-degrees-below-zero` | `STACKED_OVER` | `stack` (`0` / `B.A. · M.A. · Ph.D.`) | **CLEAN** | None needed |
| `v10-rb10-touchdown` | `VERTICAL_DESCEND` | `repeat` (`T · O · U · C · H ↓`, no `secondaryText`) | **P1 TRIPLE-STACK (horizontal × 3!)** | Map to `primaryText: 'TOUCH', secondaryText: 'descend'` (shares Vol. 8 `vertical-descend` renderer!) |

---

## 2. Consolidated `RebusView.tsx` Sprint 5 Renderer Additions (Zero Contract Changes!)

Out of **22** Rebus issues found across Vols 4–10 + Pack #9, **5 modes ALREADY exist** in `RebusView.tsx` from Sprint 4 (`row:N`, `beside:X`, `outside-box`, `ascend`, `nested |`), leaving just **10 compact single-occurrence modes** to add once in `RebusView.tsx` (covering Vol. 4, Vols 5–10, AND Wave 5 Pack #9 in one unified pass!):

| `secondaryText` Token | `data-rebus-mode` | Visual Spec (Grayscale-Solvable, `>= 12px`, Zero Emoji) | Covered Rebuses |
| :--- | :--- | :--- | :--- |
| `'upside-down'` | `upside-down` | Single word rotated `180deg` with subtle brass baseline ticks | Pack #9 `rb-pack-14, 19, 24` |
| `'circular-ring'` | `circular-ring` | Engraved SVG `<textPath>` curving text around a circular brass ring | `v4-rb05`, `v9-rb10` |
| `'cross:<WORD>:<pivot>'` | `intersected-cross` | CSS Grid perpendicular word cross sharing gold-highlighted pivot letter | `v4-rb03`, `v10-rb08` |
| `'descend'` / `'descend-to:<BASE>'` | `vertical-descend` | Vertical top-to-bottom column + engraved downward brass arrow (+ optional base word) | `v5-rb07`, `v8-rb09`, `v10-rb10` |
| `'scaling-grow'` | `scaling-grow` | Single horizontal word with stepped font-size ramp (`16px -> 42px`) | `v6-rb08` |
| `'single'` | `single` | Single crisp Fraunces plate (never triple-stacked!) | `v6-rb10` |
| `'boxed'` | `boxed` | Unlabelled engraved ink & brass box framing the word | `v6-rb07` |
| `'arrow-between:<RIGHT>'` | `arrow-between` | Left word + engraved SVG `↔` brass arrow + right word on 1 row | `v7-rb08` |
| `'sup:<EXP>'` | `superscript` | Single display word + raised gold superscript (`³`) | `v8-rb06` |
| `'hairline'` / `'tiny'` / `'tall'` | `hairline` / `tiny` / `tall` | Typographic weight/scale contrast: `fontWeight: 200` (`THIN ICE`), `13px` lowercase (`small talk`), `scaleY(2.1)` (`TALL ORDER`) | `v9-rb06`, `v10-rb06`, `v10-rb07` |

---

## 3. Issues 05–10 Murdle, Wordle & Single-Board Replay Matrix

| Issue | Back-Cover Vault Code | Wordle Entries (`vault_hits`) | Murdle Cases (`3×3` / `4×4`, `inSetup & inFinalQ`) | Single-Board Replay Gaps (Currently `1` Board) | Unused Bank Items |
| :---: | :---: | :---: | :---: | :--- | :--- |
| **Vol. 5** | `PETAL` | `5` (`0` hits, runtime guarded) | `1` primary (`3×3`, `shortLabel` fallback) + `3` bonus (`2×3×3`, `1×4×4`, `100%` pointers) | `v5-p04-nonogram`, `v5-p06-word-search`, `v5-p11-classic-crossword` | `10` Hangman rounds |
| **Vol. 6** | `FLARE` | `5` (`0` hits, runtime guarded) | `1` primary (`3×3`, `shortLabel` fallback) + `3` bonus (`2×3×3`, `1×4×4`, `100%` pointers) | `v6-p04-nonogram`, `v6-p06-word-search`, `v6-p11-classic-crossword` | `10` Hangman rounds |
| **Vol. 7** | `WALTZ` | `5` (`0` hits, runtime guarded) | `1` primary (`3×3`, `shortLabel` fallback) + `3` bonus (`2×3×3`, `1×4×4`, `100%` pointers) | `v7-p04-nonogram`, `v7-p06-word-search`, `v7-p11-classic-crossword` | `10` Hangman rounds |
| **Vol. 8** | `CRUMB` | `5` (`0` hits, runtime guarded) | `1` primary (`3×3`, `shortLabel` fallback) + `3` bonus (`2×3×3`, `1×4×4`, `100%` pointers) | `v8-p04-nonogram`, `v8-p06-word-search`, `v8-p11-classic-crossword` | `10` Hangman rounds |
| **Vol. 9** | `CEDAR` | `5` (`0` hits, runtime guarded) | `1` primary (`3×3`, `shortLabel` fallback) + `3` bonus (`2×3×3`, `1×4×4`, `100%` pointers) | `v9-p04-nonogram`, `v9-p06-word-search`, `v9-p11-classic-crossword` | `10` Hangman rounds |
| **Vol. 10** | `MIRTH` | `5` (`0` hits, runtime guarded) | `1` primary (`3×3`, `shortLabel` fallback) + `3` bonus (`2×3×3`, `1×4×4`, `100%` pointers) | `v10-p04-nonogram`, `v10-p06-word-search`, `v10-p11-classic-crossword` | `10` Hangman rounds |

### Sprint 5 Action Items (Execute After `[SPRINT 4 FREEZE LIFTED]`)
1. **Fix all 20 Rebus adapter mappings across `vol4..vol10ReplayBank.ts`** + add the 10 compact `data-rebus-mode` renderers to `RebusView.tsx`, backed by a single JSDOM regression test asserting **0 triple-stacks across ALL 36 bonus Rebuses in Vols 4–10**!
2. **Coordinate with Content Director** on the **4 same-issue Rebus duplicates** (`v5-rb09`, `v5-rb10`, `v7-rb07`, `v8-rb10`) — and add a defensive canonical-answer dedupe guard inside `getVol{5,7,8}RebusReplayPool` so duplicates can never reach players even before content swaps land.
3. **Close single-board gaps across Vols 4–10:** Wire `v4-..v10-` delegation into `getNonogramReplayPool`, `getWordSearchReplayPool`, `getClassicCrosswordReplayPool`, and `getWordleReplayData` using lazy Wave 5 Pack #7 & Pack #9 chunks (100% guarded by `vaultWordGuard.ts` across all 10 anthology vault codes!).
