# Prototype Lab Wave 2 Architecture Specification (`sprint-7-0.7.2`)

**Status:** Pre-Implementation Architectural Blueprint (Written during `sprint-7-0.7.1` Code Freeze — **Zero `src/` edits made**)  
**Author:** Puzzle Mechanic Director (Blue Team)  
**Scope:** Expanding the lazy **Prototype Lab** from 4 games (`Wave 1`) to an **8-Game Original Tournament** by adding **Slots `#5–#8`** (`Bit-Cascade`, `Sum-Twin`, `Stride-Sort`, `Ortho-Twins`), grounded 1:1 against Solver's `tools/solvers/generate_prototype_lab_wave2.py` and Writer's `content/shared/prototype-lab-copy-wave2.json`.

---

## 1. Zero-Bloat Chunk Split (`<= 95 kB` Ceiling, `+0.00 kB` Initial Boot, `BAD_LAZY_PRELOADS=0`)

### Problem Diagnosed in `0.7.1`
In `sprint-7-0.7.1`, `dist/assets/prototypes-lab-*.js` measures **`90.09 kB`** (`22.42 kB gzip`) — just `4.91 kB` beneath our hard **`95 kB`** per-chunk ceiling. Adding 4 new engines, 4 new React views, 4 inline SVG worked diagrams, `prototype-lab-boards-wave2.json`, and `prototype-lab-copy-wave2.json` into the same chunk would push it to **`~175 kB`**. Even splitting into only two chunks (`Shell + Wave 1` vs `Wave 2`) leaves `Shell + Wave 1` perilously close to `95 kB` once 8-tab navigation and Wave 2 copy are added.

### Target 3-Chunk Lazy Topology
Every Prototype Lab chunk stays comfortably **`<= 75 kB`** (`20+ kB` below the `95 kB` cap), with **`+0.00 kB`** added to `dist/assets/index-*.js` and **`0` preloads** in `dist/index.html`:

| Chunk Name | Contents | Trigger | Target Size (Minified) |
|---|---|---|---|
| **`prototypes-lab`** | `PrototypeLabView.tsx`, `types.ts`, `prototypeLabCatalog.ts` (tiny `~1.1 kB` static 40-board ID/metadata registry for instant `X/5` tab tallies), `prototype-lab-copy.json`, `prototype-lab-copy-wave2.json` | Opened lazily from BookShell when player clicks **Prototype Lab** | **`~28–34 kB`** |
| **`prototypes-lab-wave1`** | `wave1Stage.tsx` (`React.lazy` default export), `PrototypeRuleDiagramsWave1.tsx`, `TwinPressPrototype.tsx`, `BrassTensionPrototype.tsx`, `SelfCountPrototype.tsx`, `LeapSpellPrototype.tsx`, `engines/{twinPress,brassTension,selfCount,leapSpell}Engine.ts`, `content/shared/prototype-lab-boards.json` | Loaded on demand when active tab is Slot `#1–#4` (`twin-press`, `brass-tension`, `self-count`, `leap-spell`) | **`~66–72 kB`** |
| **`prototypes-lab-wave2`** | `wave2Stage.tsx` (`React.lazy` default export), `PrototypeRuleDiagramsWave2.tsx`, `BitCascadePrototype.tsx`, `SumTwinPrototype.tsx`, `StrideSortPrototype.tsx`, `OrthoTwinsPrototype.tsx`, `engines/{bitCascade,sumTwin,sumTwinLexicon,strideSort,orthoTwins}Engine.ts`, `content/shared/prototype-lab-boards-wave2.json` | Loaded on demand when active tab is Slot `#5–#8` (`bit-cascade`, `sum-twin`, `stride-sort`, `ortho-twins`) | **`~65–74 kB`** |

### Exact `vite.config.ts` `manualChunks` Rules (Replaces Legacy Duplicate Lines 212–231)
When `src/` unfreezes, replace the old `prototypes-lab` + dead `prototype-lab` blocks in `vite.config.ts` with ordered, non-overlapping matchers:
1. **`prototypes-lab-wave2`:**
   - `/src/prototypes/wave2Stage.tsx`, `/src/prototypes/PrototypeRuleDiagramsWave2.tsx`
   - `/src/prototypes/BitCascadePrototype.tsx`, `/src/prototypes/SumTwinPrototype.tsx`, `/src/prototypes/StrideSortPrototype.tsx`, `/src/prototypes/OrthoTwinsPrototype.tsx`
   - `/src/prototypes/engines/bitCascadeEngine.ts`, `/src/prototypes/engines/sumTwinEngine.ts`, `/src/prototypes/engines/sumTwinLexicon.ts`, `/src/prototypes/engines/strideSortEngine.ts`, `/src/prototypes/engines/orthoTwinsEngine.ts`
   - `/content/shared/prototype-lab-boards-wave2.json`
2. **`prototypes-lab-wave1`:**
   - `/src/prototypes/wave1Stage.tsx`, `/src/prototypes/PrototypeRuleDiagramsWave1.tsx`
   - `/src/prototypes/TwinPressPrototype.tsx`, `/src/prototypes/BrassTensionPrototype.tsx`, `/src/prototypes/SelfCountPrototype.tsx`, `/src/prototypes/LeapSpellPrototype.tsx`
   - `/src/prototypes/engines/twinPressEngine.ts`, `/src/prototypes/engines/brassTensionEngine.ts`, `/src/prototypes/engines/selfCountEngine.ts`, `/src/prototypes/engines/leapSpellEngine.ts`
   - `/content/shared/prototype-lab-boards.json`
3. **`prototypes-lab`:**
   - All remaining `/src/prototypes/` files (`PrototypeLabView.tsx`, `types.ts`, `prototypeLabCatalog.ts`) + `/content/shared/prototype-lab-copy.json` + `/content/shared/prototype-lab-copy-wave2.json`.

### Zero-Bloat `Sum-Twin` English Lexicon Reuse (`+0.00 kB` JS Bundle Cost)
Solver verified every `Sum-Twin` board (`st-01`..`st-05`) directly against two static JSON lexicons **already deployed in `public/puzzles/`**:
- **4-letter words:** `public/puzzles/vol2/v2-p08-word-ladder.json` -> `allowedWords` (`32.1 kB` static file, cached by browser)
- **5-letter words:** `public/puzzles/vol1/p05-wordle.json` -> `allowedGuesses` (`84.2 kB` static file, `5,707` words, cached by browser)

Implementation in `src/prototypes/engines/sumTwinLexicon.ts`:
- Lazily fetches `./puzzles/vol2/v2-p08-word-ladder.json` (for `wordLength === 4`) or `./puzzles/vol1/p05-wordle.json` (for `wordLength === 5`) on first `Sum-Twin` mount via `new URL(..., document.baseURI)` (respecting Vite `base: './'` on both `127.0.0.1:4173` and GitHub Pages `/the-grand-miniature/`), caching the uppercase `Set<string>` in module memory for the session.
- **Zero-latency & offline/jsdom fallback:** Always builds a synchronous baseline `Set<string>` containing `[board.topWord, board.bottomWord, ...(board.proof?.sampleEverydayPairs?.flat() ?? [])]` so canonical and sample pairs validate instantaneously at `0ms` before `fetch` completes and in isolated Vitest runs without network mocking.

### Zero-Spinner `? Rules` Diagram Rendering
Both `Wave1Stage` and `Wave2Stage` bundle their wave's own `PrototypeRuleDiagramsWave{1,2}` component and expose it to the `? Rules` drawer (or `PrototypeLabView` lazy-imports `PrototypeRuleDiagramsWave1` / `PrototypeRuleDiagramsWave2` from the already-loaded active wave chunk). Because the active wave chunk is already resident while playing that game, opening `? Rules` renders the inline SVG diagram instantaneously (`0ms`).

---

## 2. 8-Game Mobile `360px` Navigation Ergonomics

Zero hidden wave drawers (all 8 prototypes visible immediately on load), zero horizontal page overflow (`scrollWidth <= innerWidth`), zero clipped buttons (`backClipX === 0`, `rulesClipX === 0`), and `>= 44×44px` tap targets everywhere.

### Exact Viewport Geometry Budget

1. **Mobile Portrait (`360×660` Tight & `390×844` Standard):**
   - **Header (`~54px`):** Direct 3-child flex row: `← Back` (`flexShrink: 0, whiteSpace: 'nowrap', minHeight: 44px, padding: 0 12px`) | Center title (`flex: 1 1 0, minWidth: 0`) | `? Rules` (`flexShrink: 0, whiteSpace: 'nowrap', minHeight: 44px, padding: 0 12px`).
   - **8-Game Tab Grid (`4 × 2` CSS Grid, `~92px`):**
     - `gridTemplateColumns: 'repeat(4, minmax(0, 1fr))'`, `gap: '4px'`, `padding: '4px 8px'`.
     - Row 1 (Wave I): `Twin-Press` | `Brass Tension` | `Self-Count` | `Leap-Spell`
     - Row 2 (Wave II): `Bit-Cascade` | `Sum-Twin` | `Stride-Sort` | `Ortho-Twins`
     - Exact width math at `360px`: `(360 - 16 padding - 12 gaps) / 4 = 83px` per tab × `44px` min-height. Because Writer enforces `maxTitleChars: 14`, every title fits cleanly in 1–2 lines at `12px` + `X/5` tabular counter underneath with `0px` horizontal clipping.
   - **Board Selector Row (`~48px`):** 5 centered buttons (`#1..#5`, `minWidth: 54px`, `minHeight: 44px`, `286px <= 344px`).
   - **Stage (`<main>`):** Safe `flexDirection: 'column'; justifyContent: 'flex-start'; overflowY: 'auto'` with inner `margin: 'auto 0'` wrapper -> remaining `430px–610px` visible above the fold with zero top-line clipping on overflow.

2. **Mobile Landscape (`844×390` — Ultra-Short Vertical Budget!):**
   - **Problem to prevent:** Stacking `4×2` tabs (`92px`) + board bar (`48px`) + header (`54px`) would eat `194px`, leaving only `196px` for `5×5` boards.
   - **Solution (`102px` Total Chrome -> `288px` Full Stage Height!):**
     - **Single-row Header (`52px`):** `← Back` (`76px`) | `The Prototype Lab` (`145px`, hide `EXPERIMENTAL LAB` eyebrow in short Landscape) | **Inline `#1..#5` Board Selector pills** (`5 × 46px + 16px = 246px`, `minHeight: 44px`) | `? Rules` (`80px`) -> total `~585px <= 824px`!
     - **Single-row 8-Game Tab Strip (`50px`):** `gridTemplateColumns: 'repeat(8, minmax(0, 1fr))'`, `gap: '4px'` inside `824px` -> `99.5px` wide × `44px` tall per tab! ALL 8 prototypes visible in one glance with `0` horizontal scrolling and `288px` vertical clearance for side-by-side stages.

3. **Desktop (`1280×800+`):**
   - Full engraved masthead (`← Back` | `The Prototype Lab · EXPERIMENTAL LAB` + tagline | `? Rules`), single spacious `8`-column tab bar (`~154px` per tab, every name on 1 clean line), `#1..#5` board strip + active board title/subtitle, leaving `> 600px` vertical stage height.

---

## 3. Exact Physics & State Contracts for Slots `#5–#8`

Every Wave 2 engine is **100% pure zero-DOM TypeScript**, stores `boardId: board.id` inside state (enforcing `DEF-S7-05` belt-and-suspenders alongside `key={`${activeProto}:${activeBoardMeta.id}`}`), never uses native `<input>` tags (`ST-01 = 0`), never uses OS emojis, and never spoils solutions on loss/mistake.

### Slot #5 — `Bit-Cascade` (`bitCascadeEngine.ts` + `BitCascadePrototype.tsx`)
- **Board Schema (`content/shared/prototype-lab-boards-wave2.json` -> `games.bitCascade`):**
  ```ts
  export interface BitCascadeBoard {
    id: string; order: number; difficulty: PrototypeDifficulty;
    title: string; subtitle: string;
    rows: number; cols: number; seedBudget: number;
    fixedOnes: [number, number][]; walls: [number, number][];
    targets: [number, number][]; guards: [number, number][];
    solutionSeeds: [number, number][]; expectedWaves: number;
    revealToast: string;
  }
  ```
- **Cell Classification & Plantability:**
  - `wall`: dark ceramic insulator (`#2C1B12`, never lights, never plantable).
  - `fixedOne`: riveted brass live relay (`1`, always lit at Wave `0`, never removable).
  - `target`: Gold Target (`◎`) — **strictly NON-PLANTABLE** (must be ignited by the cascade!).
  - `guard`: Red 0-Guard (`×`) — **strictly NON-PLANTABLE** (must remain `0` after full cascade!).
  - `open`: plantable relay (`0`) — tapping toggles a user seed `1` on/off (bounded by `seedBudget`).
- **Synchronous Fixed-Point Wave Physics (1:1 Mirror of Solver `bc_simulate`):**
  - Wave `0`: `ones = fixedOnes ∪ plantedSeeds`.
  - Repeat: collect every non-wall, non-lit cell `(r, c)` with `>= 2` orthogonal neighbors (`[-1,0],[1,0],[0,-1],[0,1]`) currently in `ones`. If empty, stop. Otherwise append batch to `waveSteps: [number, number][][]`, add batch to `ones`, increment `waveCount`.
  - Pure engine computes all `waveSteps` synchronously; `BitCascadePrototype` animates wave ticks visually (`~160ms` stagger via `visibleWaveIndex`, cleanly skippable/reset on rapid taps and settling to final state without flaky test timers!).
- **Win & Non-Spoiling Alerts (`role="alert"`):**
  - `isSolved`: `allTargetsLit && !anyGuardTripped`.
  - `isGuardOverload` (`[data-bitcascade-overload="true"]`): `anyGuardTripped === true` -> `"Overload! A Red 0-Guard flipped to 1 — undo or try another seed."` (highlights tripped Red Guard in vermilion flash!).
  - `isWaveShort` (`[data-bitcascade-short="true"]`): `plantedSeeds.length === seedBudget && !anyGuardTripped && !allTargetsLit` -> `"Wave stopped short — some Gold Targets stayed dark. Try a new seed!"`.
- **Responsive Cell Sizing:** `4×4`: `64px` Portrait / `54px` Landscape / `68px` Desktop; `5×5`: `54px` Portrait (`360px` safe!) / `48px` Landscape / `58px` Desktop.

### Slot #6 — `Sum-Twin` (`sumTwinEngine.ts` + `sumTwinLexicon.ts` + `SumTwinPrototype.tsx`)
- **Board Schema (`games.sumTwin`):**
  ```ts
  export interface SumTwinBoard {
    id: string; order: number; difficulty: PrototypeDifficulty;
    title: string; subtitle: string;
    wordLength: number; themeHint: string | null;
    columnSums: number[]; topWord: string; bottomWord: string;
    revealToast: string;
    proof?: { sampleEverydayPairs?: [string, string][] };
  }
  ```
- **Exact `A=1..Z=26` Mechanics:**
  - Top row has `wordLength` (`4` or `5`) tap-selectable letter slots (`topLetters: string[]`).
  - For column `i` with `sum = columnSums[i]`:
    - Valid top letter range: `minVal = Math.max(1, sum - 26)`, `maxVal = Math.min(26, sum - 1)`.
    - **Auto-Dimming Paper QWERTY Keyboard (`>= 44px` tall keys, zero `<input>`):** Every key `A–Z` outside `[minVal, maxVal]` for the active column renders dimmed (`disabled`, `opacity: 0.28`, `data-sumtwin-key-impossible="true"`).
    - **Live Bottom Auto-Calculation:** When `topLetters[i]` is filled (`val = charCode - 64`), `bottomLetters[i] = String.fromCharCode(64 + (sum - val))` renders immediately with crisp micro-math (`S·19` / `C·3` -> `22`).
  - **Compact `A=1..Z=26` Brass Ruler Strip:** Two neat rows (`A1..M13` / `N14..Z26`, `12px` tabular numerals) with the active column's valid range gently highlighted in warm gold!
- **Win & Non-Spoiling Alert:**
  - Accepts **ANY** valid English pair `(top, bottom)` matching `columnSums` where `top !== bottom`, `lexicon.has(top)`, and `lexicon.has(bottom)` (never rejects valid alternate everyday pairs!).
  - When all columns are filled and `!isSolved`: `role="alert"` (`[data-sumtwin-invalid="true"]`) -> `"Both rows must spell real everyday words (and not the same word twice!)."` (NEVER reveals `board.topWord` or `board.bottomWord`!).
  - Shows optional `themeHint` pill on Boards `#1–#4`, and `"Pure Number Deduction (No Hint)"` badge on Board `#5` Spicy (`themeHint === null`).

### Slot #7 — `Stride-Sort` (`strideSortEngine.ts` + `StrideSortPrototype.tsx`)
- **Board Schema (`games.strideSort`):**
  ```ts
  export interface StrideSortBoard {
    id: string; order: number; difficulty: PrototypeDifficulty;
    title: string; subtitle: string;
    size: number; start: number[]; goal: number[];
    par: number; optimalMoves: [number, number][];
    revealToast: string;
  }
  ```
- **Exact Swap Physics (1:1 Mirror of Solver `ss_bfs_all`):**
  - Selecting tile at index `i` with value `K = tiles[i]` computes `legalTargets = [i - K, i + K].filter(j => j >= 0 && j < size)`.
  - If `legalTargets.length === 0`: plays soft `error_thud` and displays Writer's `alerts.noValidLeap`: `"No tile lies exactly K spaces away — tap a different number to leap!"`.
  - If `legalTargets.length >= 1`: pulses target tile(s) warm gold (`data-stride-target="true"`) with an overhead SVG/brass jump-arc badge (`← K` / `K →`). Tapping a pulsing target (or tapping the selected tile again when exactly 1 target exists) swaps `tiles[i] <-> tiles[j]`, increments `moves`, pushes undo state, and plays `ivory_tile_clack` + `brass_wire_snap`.
- **Par & Gold Seal Celebration:**
  - Live HUD counter: `Moves: X · Par: Y`.
  - On `tiles.every((v, idx) => v === goal[idx])`:
    - `moves <= board.par` -> Gold Seal badge (`data-par-seal="gold"`): `"Sorted in Par! Gold Seal!"`
    - `moves > board.par` -> `"Sorted! Beat Par on a fresh run?"` with `Beat Par` (reset) + `Next Board →` buttons.
- **Horizontal Tray Sizing (`360px` safe):** `N=5` -> `56px` tiles (`304px`); `N=6` -> `48px` tiles (`312px`); `N=7` -> `44px` tiles (`326px <= 344px`, `minHeight: 54px`).

### Slot #8 — `Ortho-Twins` (`orthoTwinsEngine.ts` + `OrthoTwinsPrototype.tsx`)
- **Board Schema (`games.orthoTwins`):**
  ```ts
  export type OrthoDir = 'U' | 'R' | 'D' | 'L';
  export interface OrthoTwinsBoard {
    id: string; order: number; difficulty: PrototypeDifficulty;
    title: string; subtitle: string;
    rows: number; cols: number; walls: [number, number][];
    goldStart: [number, number]; goldGoal: [number, number];
    silverStart: [number, number]; silverGoal: [number, number];
    par: number; optimalDirections: OrthoDir[];
    revealToast: string;
  }
  ```
- **Exact Simultaneous Physics (1:1 Mirror of Solver `ot_step`):**
  - `CW90 = { U: 'R', R: 'D', D: 'L', L: 'U' }`.
  - `gCand`: step Gold by `dir` (stays at `goldPos` if out-of-bounds or wall).
  - `sCand`: step Silver by `CW90[dir]` (stays at `silverPos` if out-of-bounds or wall).
  - **Collision & Head-On Anti-Swap:** If `same(gCand, sCand)` OR `(same(gCand, silverPos) && same(sCand, goldPos))`, BOTH stay put (`gNext = goldPos`, `sNext = silverPos`).
  - **No-Op Blocked Handling:** If neither walker moved, do NOT increment `moves`, emit `error_thud`, and surface Writer's `alerts.bothBlocked`: `"Blocked! Both walkers bumped walls or each other — try another heading."`.
  - **Wall Desync Cue:** When `gMoved !== sMoved`, play a crisp mechanical desync click (`brass_wire_snap`, `pitchRate: 1.15`).
  - **Win & Par:** `same(goldPos, goldGoal) && same(silverPos, silverGoal)` -> Gold Seal (`"Twin landing in Par! Gold Seal!"`) if `moves <= board.par`, else `"Both pedestals claimed! Beat Par on a fresh run?"`.
- **Controls (`>= 48px` Tap Targets, Swipe & Keyboard):**
  - Sculpted Brass **D-Pad** (`↑`, `←`, `↓`, `→`, `>= 48×48px`) displaying BOTH coupled arrows on every button (e.g., `↑ G · → S`) so the `90° CW` rule is always visible at a glance!
  - Direct **touch swipe** on the `5×5` courtyard (`touchAction: 'none'`, `>= 28px` threshold) + physical **Arrow / WASD** keyboard support (`e.preventDefault()`, zero double-fire).
  - Board cell sizing: `54px` Portrait (`298px`), `48px` Landscape (`268px <= 288px`), `60px` Desktop.

---

## 4. Four Mandatory Inline SVG Worked Diagrams (`PrototypeRuleDiagramsWave2.tsx`)

All 4 diagrams follow the `0.7.1` craft contract (zero external assets, zero OS emojis, `>= 11px` legible labels, WCAG-AA ink contrast, `data-rule-diagram="<id>"`, `role="img"` + descriptive `aria-label`):

1. **`[data-rule-diagram="bit-cascade"]`:** Mini `3×3` relay showing two lit `1` seeds orthogonally flanking a middle `0` -> dashed activation arrows -> center flips `1`, cascading into a lit Gold Target (`◎`), while an adjacent Red Guard (`×`) with only `1` lit neighbor stays safely dark (`0`).
2. **`[data-rule-diagram="sum-twin"]`:** Two stacked brass columns showing `[ 22 ]` (`S(19)` + `C(3)`) and `[ 13 ]` (`A(1)` + `L(12)`) with a `"Sum − Top = Bottom"` auto-calculation arrow and caption `"Each column locks A=1..Z=26—for example, S(19) + C(3) = 22 automatically."`
3. **`[data-rule-diagram="stride-sort"]`:** Five-slot brass tray `[3] [5] [1] [2] [4]` with a sweeping golden leap arc jumping `3` spaces from slot `1` over two neighbors to swap with `[2]` in slot `4`, plus `"Before → After"` mini result strip.
4. **`[data-rule-diagram="ortho-twins"]`:** Coupled brass compass lock (`Gold ↑` paired with `Silver → 90° CW`) next to a mini `3×3` courtyard demonstrating a wall-bump holding Silver against a stone pillar while Gold steps freely into sync.

---

## 5. Verification Plan Upon `sprint-7-0.7.2` Unfreeze
1. Pure engine proofs for **all 40/40 boards** (`20` Wave 1 + `20` Wave 2) — verifying exact `solutionSeeds`, `topWord`/`bottomWord` + alternate valid pairs, exact `optimalMoves` hitting `par`, and exact `optimalDirections` matching `ot_step` collision/anti-swap & hitting `par`.
2. **`DEF-S7-05` regression lock** extended across all **8 prototypes** (`Board #1 -> Next Board (#2)` never false-solves `#2`).
3. **`DEF-S7-06` & `DEF-S7-07` locks** verifying `nowrap` header & `Got It`, all **8** `[data-rule-diagram="<id>"]` inline SVGs, zero `<input>` (`ST-01 = 0`), zero OS emojis, and all non-spoiling Wave 2 alerts (`guardOverload`, `waveShort`, `invalidOrDuplicate`, `noValidLeap`, `bothBlocked`).
4. Production build audit: `TSC_EXIT=0`, `VITEST_EXIT=0`, `BUILD_EXIT=0`, `prototypes-lab <= 95 kB`, `prototypes-lab-wave1 <= 95 kB`, `prototypes-lab-wave2 <= 95 kB`, `index-*.js < 360 kB`, and `BAD_LAZY_PRELOADS=0`.
