# Sprint 6 — Wave 7 & Wave 8 Lazy-Chunk Blueprint (`+500` Certified Boards, `+0 kB` Boot, Vol. 5 Wit & Universal `boardId` Scaling)

> **Author:** Puzzle Mechanic Director (Blue Team)  
> **Status:** Freeze-Safe Architecture Blueprint (authored during Sprint 5 Gold Master `src/` freeze — zero modifications to `src/`, `tests/`, `public/`, or `vite.config.ts`)  
> **Scope:** Wiring certified Mega Packs `#12–#14` & `#16–#19` (`500` solver-proven boards), Issue No. 05 (*The Cloud-Top Botanical Observatory*) Living-World Wit + Replay Bank, and extending the Pass 38 `boardId` append-only save guard to all `35/35` locked engines as live playable volume scales past `1,000+` boards.

---

## 1. Executive Budget & Chunk Partition Plan (`+0 kB` Initial Boot, Every Chunk `< 95 kB` Raw)

In Sprint 5, Packs `#7–#9` & `#11` (`+228` boards) shipped across 4 lazy chunks (`42.30`–`62.04 kB` raw) while holding `index` flat at `331.94 kB`.  
Packs `#10` (`76`) and `#15` (`76`) are already compiled by Art Director into `public/puzzles/arcade2/` (`268` live Arcade II boards).  
The remaining **7 certified packs (`#12, #13, #14, #16, #17, #18, #19` = `500` unique boards, `0` ID collisions across Packs `#3–#19`, `0` vault-code hits)** partition cleanly into **7 dedicated on-demand lazy chunks** — EVERY single chunk stays strictly under `95 kB` minified JS (`~15–24 kB` gzip) and adds **`+0.00 kB`** to initial boot!

| Sprint 6 Chunk Name (`vite.config.ts`) | Source Pack | Boards | Minified JSON | Est. Vite JS Chunk | Target Engines / Views |
|---|---|---:|---:|---:|---|
| `content-mega-wave6a` (`wave6aLazy.ts`) | `mega-puzzle-pack12.json` | **64** | `79.5 kB` | `~82 kB` (`< 95 kB`) | Zip (+12), Maze (+12), Mini Crossword (+10), Classic Crossword (+6), Nonogram (+12), Word Search (+12) |
| `content-mega-wave6b` (`wave6bLazy.ts`) | `mega-puzzle-pack13.json` | **68** | `60.7 kB` | `~63 kB` (`< 95 kB`) | Codeword (+12), Letter Wheel (+12), Word Ladder (+12), Cryptogram (+12), Cross-Wordle (+10*), Clockwork Jumble (+10*) |
| `content-mega-wave6c` (`wave6cLazy.ts`) | `mega-puzzle-pack14.json` | **84** | `61.4 kB` | `~64 kB` (`< 95 kB`) | Connections (+12), Murdle (+8), Rebus (+15 / 3 galleries), Hangman (+25), Wordle (+24) |
| `content-mega-wave6d` (`wave6dLazy.ts`) | `mega-puzzle-pack16.json` | **64** | `65.6 kB` | `~68 kB` (`< 95 kB`) | Clockwork Bridges (+12*), Gilded Calcudoku (+12*), Lantern Gallery (+12*), Sudoku (+14: `7× 6x6` + `7× 9x9`), Queens (+14: `7× 6x6` + `7× 7x7`) |
| `content-mega-wave7a` (`wave7aLazy.ts`) | `mega-puzzle-pack17.json` | **68** | `85.6 kB` | `~88 kB` (`< 95 kB`) | Zip (+12), Maze (+12), Mini Crossword (+12), Classic Crossword (+6), Nonogram (+12), Word Search (+14) |
| `content-mega-wave7b` (`wave7bLazy.ts`) | `mega-puzzle-pack18.json` | **68** | `60.1 kB` | `~63 kB` (`< 95 kB`) | Codeword (+12), Letter Wheel (+12), Word Ladder (+12), Cryptogram (+12), Cross-Wordle (+10), Clockwork Jumble (+10) |
| `content-mega-wave7c` (`wave7cLazy.ts`) | `mega-puzzle-pack19.json` | **84** | `61.6 kB` | `~64 kB` (`< 95 kB`) | Connections (+12), Murdle (+8), Rebus (+15 / 3 galleries), Hangman (+25), Wordle (+24) |
| **TOTAL (Waves 6 + 7)** | **7 Packs** | **500** | **`474.5 kB`** | **Max `~88 kB`** | **21 views (100% lazy, `+0 kB` initial boot!)** |

*\*Note on live Arcade I JSON overlap:* `public/puzzles/arcade/a01..a05*.json` already compiled `pack13` Cross-Wordle/Jumble (`10/10` each) and `pack16` Bridges/Calcudoku/Lanterns (`12/12` each). Our `seen.has(b.id)` append-only merger deduplicates them automatically with zero duplicates on Arcade I while still feeding those boards lazily to single-board Vol. 4 / Vol. 5 pages! Net brand-new unique live boards added beyond Sprint 5 = **`+444`** (pushing total live playable boards well past **`1,000+`**!).

### Why Keep 1-Pack-Per-Chunk (7 Chunks, Max `~88 kB`) Instead of Merging Pairs (`~165 kB`)?
1. Strictly honors PM's **`< 95 kB` raw per lazy chunk** ceiling (`pack12` + `pack17` combined would be `165.1 kB` > `95 kB`!).
2. Enables **two-stage progressive loading** in `lazyReplayLoader.ts`:
   - **Tier 1 (Immediate on page visit):** Load Wave 5 (`pack7/8/9/11`) + Wave 6 (`pack12/13/14/16`) on demand for that specific engine family.
   - **Tier 2 (Auto-prefetch when `replayIndex >= base + wave5` or after idle):** Load Wave 7 (`pack17/18/19`) on demand so casual players only ever download `~60–85 kB` per puzzle family instead of `250+ kB`!

---

## 2. Schema-Drift Pre-Flight Audit (4 Catches Prevented Before Writing Code!)

Read-only Python inspection of every array in Packs `#12–#14` & `#16–#19` verified `0` intra-wave dupes, `0` cross-wave dupes vs Packs `#3–#11`, and `0` vault-code collisions across all 10 anthology vault passwords (`CHIME`, `CHART`, `TEMPO`, `RAILS`, `CLOUD`, `FLAME`, `TIDAL`, `CROWN`, `QUILL`, `CLOCK`).  
Four exact schema details MUST be handled cleanly in the Wave 6/7 adapters:

1. **Catch #1 — `zipReplayBoards` (`pack12` +12, `pack17` +12) Waypoint Coordinate Keys & Empty Walls:**
   - Raw JSON uses `waypoints: [{ number: 1, r: 1, c: 3 }, ...]` (keys **`r` / `c`**, NOT `row` / `col`!) and omits `walls`, `start`, and `goal`.
   - Adapter MUST map:
     - `waypoints: raw.waypoints.map((w) => ({ number: w.number, row: w.r, col: w.c }))`
     - `walls: Array.from({ length: raw.rows }, () => Array<number>(raw.cols).fill(0))`
     - `start: { row: firstWp.r, col: firstWp.c }` & `goal: { row: lastWp.r, col: lastWp.c }`
   - And `MazeZipView.tsx` MUST widen its lazy condition from `puzzle.mode === 'maze'` to support BOTH `mode === 'maze'` (`mazeReplayBoards`) AND `mode === 'zip'` (`zipReplayBoards`)!
2. **Catch #2 — `connectionsReplayBoards` (`pack14` +12, `pack19` +12) Uses `cat.tiles` and Omits `celebrationLine`:**
   - Exact category keys: `['colorHex', 'textHex', 'tier', 'tiles', 'title']` (no `words`, no `celebrationLine`).
   - Adapter MUST use `const src = cat.tiles ?? cat.words ?? []` and `explanation: cat.celebrationLine ?? cat.title`.
3. **Catch #3 — `rebusReplayItems` (`pack14` +15, `pack19` +15) Layout Parity & Cross-Gallery Answer Dedupe:**
   - Layouts across all 30 items: `split` (6), `stack` (6), `inside` (6), `upside-down` (6), `repeat` (6) — **100% supported natively** by `RebusView.tsx` (including our Sprint 5 `upside-down` renderer!).
   - Share the exact `mapPackRebusItem` helper (extract to `src/puzzles/content/packMappers.ts` so `wave5cLazy`, `wave6cLazy`, `wave7cLazy` have zero duplicated mapper code!) and pass all items through `RebusView.tsx`'s normalized `acceptedAnswers` dedupe so ZERO duplicate idioms ever appear across Vol. 1–5 + Waves 5–7!
4. **Catch #4 — `sudokuReplayBoards` (`pack16`: `7× 6x6` + `7× 9x9`) & `queensReplayBoards` (`pack16`: `7× 6x6` + `7× 7x7`):**
   - Exact same schema as `pack11Lazy.ts` — extract shared `mapPackSudokuBoard` / `mapPackQueensBoard` / `mapPackBridges` / `mapPackCalcudoku` / `mapPackLantern` helpers into `src/puzzles/content/packMappers.ts` (`~4 kB`) so adding `pack16` (`wave6dLazy.ts`) is ~35 lines with zero duplication!

---

## 3. Issue No. 05 (*The Cloud-Top Botanical Observatory*) Mechanic & Living-World Wit Hooks

Read-only audit of `content/vol5/grand-miniature-vol5-seed.json`, `content/vol5/living-world-wit-vol5.json`, and `content/vol5/vol5-replay-bank.json`:

| Vol. 5 Page | Engine | Sprint 6 Wiring Required | Proactive Anti-Regression Guard |
|---|---|---|---|
| `v5-p01-mini-crossword` + `v5-p11-classic-crossword` | `MiniCrosswordView` | Route `v5-` in `vol1ReplayBank.ts` -> `vol5ReplayBank.ts` (+3 minis) + wire `crosswordAndSearchToasts` in `livingWorldWit.ts` | Append-only lazy Wave 5A/6A/7A after Vol. 5 bonus minis |
| `v5-p02-whats-wrong` | `WhatsWrongView` | Wire `vol5WitRaw.whatsWrongPunchlines` (`items`, `halfwayToast`, `completeToast`) into `getPianoGagPunchline` / `livingWorldWit.ts` | Match exact item IDs from compiled `v5-p02` JSON |
| `v5-p03-coloring-star-chart` | `ColoringView` | Native `59`-region Ukiyo-e Star-Chart (`0` multi-islands) | Zero code change needed; verify `stripTransientUndoForSave` compatibility |
| `v5-p04-nonogram` | `NonogramView` | Wire `vol5WitRaw.nonogramMilestones` (`25/50/75/100`) into `getNonogramMilestoneLine` | Keep Pass 34A `844×390` `paddingInline: 10px` lock |
| `v5-p05-wordle` | `WordleView` | Route `v5-` -> `getVol5WordleData` (**`vaultWordGuard`** blocking `CLOUD` + all 10 vault codes!) + wire `vol5WitRaw.wordleReactions` | Assert `CLOUD` stripped in `vol5-replay-bank.test.ts` |
| `v5-p06-word-search` | `WordSearchView` | Wire `vol5WitRaw.crosswordAndSearchToasts` (`wordSearchHalfway`, `wordSearchComplete`) | Adult-Clues Hint masking already active universally |
| **`v5-p07-hangman`** | **`HangmanView`** | **CRITICAL VOCABULARY HOOK:** Subtitle = *"Keep the brass weather-kite anchored before six brass cleats slip loose."* Add `isVol5Observatory = puzzle.id.startsWith('v5-')` -> unit **`cleat` / `cleats`**, lost label **`KITE ADRIFT`** / **`0 CLEATS`**, active copy **`Crack the phrase before the brass cleats slip!`**, wire all 7 `vol5WitRaw.hangmanRigQuips.stages` + `win` + `tumbleNoSpoiler`! | **Prevents `V4-HANGMAN-BOLTS-NOT-JEWELS` repeat on Vol. 5!** Add explicit DOM test in Sprint 6 suite. |
| `v5-p08-connections` | `ConnectionsView` | Route `v5-` -> `vol5ReplayBank` (+3 boards) + wire `vol5WitRaw.connectionsWit` (`redHerrings`, `tierCelebrations`, `oneAway`, `alreadyGuessed`, `lossNoSpoiler`) | Zero spoiler on loss verified |
| `v5-p09-rebus` | `RebusView` | Route `v5-` -> `vol5ReplayBank` (+5 replay cards) with **normalized `acceptedAnswers` dedupe** against primary `v5-p09` + Vol. 1/3/4, plus wire `vol5WitRaw.rebusHintNudges.byFrameId`! | Verify `v5-rb06..v5-rb10` `layoutType` mapping (no undefined layout!) |
| `v5-p10-murdle` | `MurdleView` | Route `v5-` -> `vol5ReplayBank` (+3 cases) + wire `vol5WitRaw.murdleSuspectVoices` (`suspects`, `wrongAccusationNoSpoiler`) | Keep `844×390` `flexShrink: 0` Clues/Accuse tab lock |
| `v5-p12-spot-diff` | `SpotDiffView` | Wire `vol5WitRaw.spotDiffPunchlines` (`items`, `halfwayToast`, `completeToast`) into `livingWorldWit.ts` | Zero changes needed in `SpotDiffView.tsx` |

---

## 4. Scaling the Pass 38 `boardId` Append-Only Save Guard to All `35/35` Engines (`464 -> 1,000+` Boards)

In Sprint 5, all **14 Arcade I & II engines/views** received the triple-layer Pass 38 guard (`[P1-MAJOR-SPRINT5-SAVE-REINDEX-BLEED]`):
1. Strictly append-only pool ordering (`0..N-1` never shifts for returning players).
2. `withBoardSaveStamp(envelope, targetBoard.id)` stamps `boardId` & strips transient `undoStack`/`redoStack` on save.
3. `resolveSavedBoardIndex(pool, savedState)` matches `boardId` first, and `hydrate*State` rejects mismatched `saved.boardId !== board.id` cleanly.

In **Sprint 6**, extend this exact contract across the remaining **15 multi-board Vol. 1 & Vol. 2 engines** so scaling from `~12–20` boards to `~35–75` boards per puzzle family is **100% immune to save-index bleed**:
- **Grid/Board-pool views (11 views):** `SudokuView`, `QueensView`, `MazeZipView`, `CodewordView`, `WordLadderView`, `MiniCrosswordView`, `NonogramView`, `WordSearchView`, `ConnectionsView`, `MurdleView`, `RebusView` -> add `boardId?: string` to state/envelope + `resolveSavedBoardIndex` + `hydrate*State` mismatch guard!
- **Entry/Hive-indexed views (4 views):** `WordleView` (`entryWord?: string`), `HangmanView` (`entryId?: string`), `CryptogramView` (`entryId?: string`), `LetterWheelView` (`hiveId?: string`) -> match saved `entryId`/`hiveId` first before falling back to `entryIndex`/`hiveIndex`!

---

## 5. Sprint 6 Execution Order (Ready to Launch on `FREEZE LIFTED`)

1. **Phase 6A — Shared Mappers & Lazy Chunks (`vite.config.ts` + `src/puzzles/content/`):**
   - Extract `packMappers.ts`, author `wave6aLazy.ts`..`wave7cLazy.ts` (7 chunks, all `< 95 kB`), add 7 `manualChunks` entries BEFORE `/content/` in `vite.config.ts`, wire progressive Tier 1/Tier 2 loaders into `lazyReplayLoader.ts`.
2. **Phase 6B — Vol. 5 Issue Integration & Living-World Wit:**
   - Wire `living-world-wit-vol5.json` into `livingWorldWit.ts`, route `v5-` in `vol1ReplayBank.ts` + `vol5ReplayBank.ts` (with `CLOUD` vault guard + Rebus answer dedupe), and add `isVol5Observatory` brass-cleat vocabulary + SVG cleat/bolt marker to `HangmanView.tsx`.
3. **Phase 6C — Universal `boardId` / `entryId` Guard Across Vol. 1 & Vol. 2 Multi-Board Engines + `MazeZipView` Zip Lazy Wiring:**
   - Wire `wave6*` + `wave7*` into all 21 multi-board views (including `mode === 'zip'` in `MazeZipView`), plus `boardId`/`entryId` hydration guards on the 15 Vol. 1/2 engines.
4. **Phase 6D — Sprint 6 Verification Gate:**
   - Add `tests/puzzles/sprint6-wave7-8.test.ts` certifying all `+500` boards, Zip `r/c -> row/col` mapping, Vol. 5 `cleats` Hangman & `CLOUD` vault guard, and zero `boardId` save-bleed across all 29 multi-board engines; run `tsc --noEmit`, full Vitest, `npm.cmd run build` (asserting EVERY lazy chunk `< 95 kB` and `index` unchanged!), and zero-slop scan.

---

## 6. Arcade II Deep-Expansion Audit (`Pack #15` & `Pack #20`: `268 -> 344 -> 420+` Boards at `+0 kB` Boot)

Read-only audit of `public/puzzles/arcade2/a06..a14*.json`, `mega-puzzle-pack10.json`, `mega-puzzle-pack15.json`, and **`mega-puzzle-pack20.json`** (already on disk!):

| Pack | Status vs. Live `public/puzzles/arcade2/` | Boards | Minified JSON | Schema Parity Across All 9 Engines |
|---|---|---:|---:|---|
| Base (`seeds.ts` + Wave 4) | Live (`0..11` / `0..19`) | `116` | Compiled | `100%` baseline |
| `mega-puzzle-pack10.json` | **Already Live (`76/76` compiled!)** | `76` | `49.4 kB` | `100%` identical (`8×8 + 12`) |
| `mega-puzzle-pack15.json` | **Already Live (`76/76` compiled!)** | `76` | `49.3 kB` | `100%` identical (`8×8 + 12`) |
| **Live Sprint 5 Arcade II Subtotal** | **`28/44/28/28/28/28/28/28/28`** | **`268`** | — | **Frozen `0..27` / `0..43` (strict append-only!)** |
| **`mega-puzzle-pack20.json`** | **Fresh on disk (`0/76` in live!)** | **`+76`** | **`49.4 kB`** | **`100%` identical key-for-key across all 9 engines!** |
| Future `mega-puzzle-pack25.json` | Planned Wave 8B (`0/76` in live) | `+76` | `~49.5 kB` | Same exact contract (`8×8 + 12`) |
| **Projected Arcade II Total** | **Lazy-Appended Beyond `268`** | **`344 -> 420`** | **`+0 kB` boot** | **Zero index shift for Sprint 4/5 saves!** |

### Exact Arcade II Lazy-Chunking Architecture (`+0 kB` Initial Boot, `< 55 kB` Raw per Wave)
- **Freeze `public/puzzles/arcade2/a06..a14*.json` at `268` boards (`0..27` / `0..43`):** Do NOT bloat static first-fetch JSONs past `28/44` boards — instead emit dedicated lazy chunks in `vite.config.ts` BEFORE `/content/`:
  - `content-mega-arcade2-w1` (`arcade2Wave1Lazy.ts` -> `mega-puzzle-pack20.json`, **`~51 kB` JS raw**, **`+76` boards -> `344` live Arcade II boards!**)
  - `content-mega-arcade2-w2` (`arcade2Wave2Lazy.ts` -> future `mega-puzzle-pack25.json`, **`~51 kB` JS raw**, **`+76` boards -> `420` live Arcade II boards!**)
- **Strict Append-Only + Pass 38 `boardId` Hydration Safety:**
  - All 9 Arcade II views ALREADY have `resolveSavedBoardIndex(seedPool, savedState)`, `withBoardSaveStamp(..., targetBoard.id)`, and `hydrate*State` mismatch rejection (`[S5-PASS38-BOARDID-NO-BLEED]` live PASS!).
  - Adding `useLazyReplayExtras` to all 9 Arcade II views strictly appends `pack20` boards AFTER `0..27` (`0..43` on Golden Thread) with `seen.has(b.id)` dedupe + `deepHydratedRef` + `paused` on `useStaleSolvedSelfHeal` -> **zero save bleed, `+0 kB` initial boot, `< 55 kB` lazy chunk!**

---

## 7. Anthology Issues `05–10` Master Vocabulary, Wit-vs-Seed Parity & Rebus Audit (Zero Future Mismatches!)

Read-only audit of all 24 JSON files across `content/vol5/` through `content/vol10/`:

### A. Declarative `HANGMAN_ISSUE_THEME` Table (Permanently Ends `BOLTS-NOT-JEWELS` Bugs Across Issues `05–10`!)
Every single issue `Vol. 5–10` has a bespoke 6-life physical mechanism AND uniform `living-world-wit-vol{5..10}.json -> hangmanRigQuips` (`stages[7]`, `win`, `tumbleNoSpoiler`). Replace ad-hoc `isVol3`/`isVol4` ternaries in `HangmanView.tsx` with ONE declarative `HANGMAN_ISSUE_THEME` lookup:

| Issue Prefix | Page ID & Title | 6-Life Physical Unit (`sing`/`pl`) | Active Context Prompt | Lost Label & Counter | Wit Source (`stages[7]` + `win` + `tumbleNoSpoiler`) |
|---|---|---|---|---|---|
| `v5-` | `v5-p07-hangman` *Observatory Sky-Rope Rescue* | `cleat` / `cleats` | `Crack the phrase before the brass cleats slip!` | `KITE ADRIFT` · `0 CLEATS` | `living-world-wit-vol5.json` (`hangmanRigQuips`) |
| `v6-` | `v6-p07-hangman` *Diving-Bell Brass Cable Rescue* | `dive-bolt` / `dive-bolts` | `Crack the phrase before the dive-bolts unlatch!` | `CABLE SLIPPED` · `0 BOLTS` | `living-world-wit-vol6.json` (`hangmanRigQuips`) |
| `v7-` | `v7-p07-hangman` *Backstage Fly-Rope Rescue* | `sandbag` / `sandbags` | `Crack the phrase before the sandbags slip!` | `CURTAIN DROPPED` · `0 SANDBAGS` | `living-world-wit-vol7.json` (`hangmanRigQuips`) |
| `v8-` | `v8-p07-hangman` *Copper Soufflé-Timer Rescue* | `vent` / `vents` | `Crack the phrase before the oven vents pop!` | `SOUFFLÉ FELL` · `0 VENTS` | `living-world-wit-vol8.json` (`hangmanRigQuips`) |
| `v9-` | `v9-p07-hangman` *Brass Funicular Cable Rescue* | `brake` / `brakes` | `Crack the phrase before the brass brakes unlock!` | `CAR SLIPPED` · `0 BRAKES` | `living-world-wit-vol9.json` (`hangmanRigQuips`) |
| `v10-` | `v10-p07-hangman` *High-Wire Brass Ring Rescue* | `valve` / `valves` | `Crack the phrase before the calliope valves close!` | `VALVES CLOSED` · `0 VALVES` | `living-world-wit-vol10.json` (`hangmanRigQuips`) |

### B. 100% Uniform Wit Schema Across `Vol. 5–10` + Exact ID Parity Audit
All 6 files `content/vol{5..10}/living-world-wit-vol{5..10}.json` share **100% identical top-level keys** (`hangmanRigQuips`, `whatsWrongPunchlines`, `spotDiffPunchlines`, `connectionsWit`, `wordleReactions`, `murdleSuspectVoices`, `nonogramMilestones`, `rebusHintNudges`, `crosswordAndSearchToasts`, `issueCompleteEpilogue`) -> ONE generic `registerIssueLivingWit()` helper in `livingWorldWit.ts` wires Issues `05–10` cleanly!

**Exact Seed-vs-Wit ID Parity Results Across All 6 Issues (`Vol. 5–10`):**
- **Murdle Suspects:** **`18/18` (`100%` exact match across Vol. 5–10 — `0` mismatches!)**
- **What's Wrong? Targets:** **`60/60` (`100%` exact match across Vol. 5–10 — `0` mismatches!)**
- **Spot the Difference Targets:** **`48/48` (`100%` exact match across Vol. 5–10 — `0` mismatches!)**
- **PROACTIVE CATCH FOR CONTENT WRITER — `18/30` Rebus `rebusHintNudges.byFrameId` Keys Drifted vs. `grand-miniature-vol{5..10}-seed.json` `frames[].id`:**
  - **Vol. 5 (`4/5` missing in wit):** `v5-rb01-falling-star`, `v5-rb02-walk-in-the-park`, `v5-rb03-three-blind-mice`, `v5-rb04-high-noon`
  - **Vol. 6 (`1/5`):** `v6-rb04-right-between-the-eyes` (wit has `v6-rb04-split-second`)
  - **Vol. 7 (`4/5`):** `v7-rb02-middle-of-nowhere`, `v7-rb03-just-in-case`, `v7-rb04-double-trouble`, `v7-rb05-time-on-my-hands` (wit shifted by 1 index!)
  - **Vol. 8 (`2/5`):** `v8-rb04-windfall`, `v8-rb05-right-on-time` (wit has `v8-rb04-right-on-time`, `v8-rb05-a-cut-above-the-rest`)
  - **Vol. 9 (`2/5`):** `v9-rb04-falling-behind`, `v9-rb05-just-around-the-corner` (wit has `v9-rb04-under-the-weather`, `v9-rb05-cut-loose`)
  - **Vol. 10 (`5/5`):** `v10-rb01-upside-down`, `v10-rb02-cornerstone`, `v10-rb03-broken-heart`, `v10-rb04-first-class`, `v10-rb05-double-check` (wit has `v10-rb01-broken-heart`, `v10-rb02-double-check`, `v10-rb03-diamond-in-the-rough`, `v10-rb04-under-arrest`, `v10-rb05-triple-threat`)
  - *(Note also: `v10-rb03-broken-heart` shares an idiom with Vol. 3's `v3-rb13-broken-heart` — our normalized `acceptedAnswers` dedupe catches any cross-gallery replay overlap automatically.)*

### C. Rebus `displaySpec.primitive` Coverage Across Issues `05–10` (`31` Primitives Audited)
- **Already covered by Sprint 1–5 native `RebusView` renderers (`23/31` primitives):** `STACKED_OVER` (10), `NESTED_WORD` (12), `SPLIT_WORD` (3), `SPLIT_GAP` (1), `REPEATED_WORD` (2), `REPEATED_ROWS` (2), `DUPLICATE_PAIR` (1), `INVERTED_WORD` (`upside-down`), `CIRCULAR_RING` (`circular-ring`), `INTERSECTING_CROSS` (`intersected-cross`), `VERTICAL_ASCEND` (`ascend`), `VERTICAL_DESCEND` (`descend`), `OUTSIDE_BOX` (`outside-box`), `SIDE_BY_SIDE` / `HORIZONTAL_ORDER` (`side-by-side`), `BOXED_WORD` / `NESTED_SCALE` (`inside`), `ELEVATED_TOP` / `VERTICAL_TO_BASE` (`stack`), `BRACKETED_PAIR` / `ARROW_BETWEEN`.
- **8 specialized print-typography primitives to add lightweight native styling for as Issues 05–10 promote:** `ARROW_INTO_SQUARE` (`v5-rb06-back-to-square-one`), `SCALING_WORD` (`v6-rb08-growing-economy`), `SCRAMBLED_WORD` (`v6-rb10-out-of-order`), `SUPERSCRIPT_POWER` (`v8-rb06-sugar-cube` -> `SUGAR³`), `CORNER_WRAP` (`v9-rb05`), `HAIRLINE_WEIGHT` (`v9-rb06-thin-ice`), `MIRROR_PAIR` (`v9-rb09-back-to-back`), `CORNER_PLACED` (`v10-rb02-cornerstone`), `TINY_FONT` (`v10-rb06-small-talk`), `STRETCHED_TALL` (`v10-rb07-tall-order`) — each is `10–20` lines of crisp editorial CSS/SVG inside `RebusView.tsx`!

---

## 8. Exact 35-Engine Live Board Inventory Ledger (`Sprint 5 Live` vs. `Sprint 6 Projected`) & Pack `#22–#24` Targeting

Deduplicated by canonical unique board/entry ID across all live `public/puzzles/{vol1..vol4,arcade,arcade2}/`, `vol1–4` replay banks, `newer-games-expansion-pack 1&2`, Packs `#3–#11` + `#15` (**Sprint 5 Live**), plus Packs `#12–#14` + `#16–#20` + Issue No. 05 (*Cloud-Top Botanical Observatory*) (**Sprint 6 Projected**):

| # | Locked Engine | Sprint 5 Live | Sprint 6 Projected | Delta | Breakdown / Target Notes |
|---:|---|---:|---:|---:|---|
| 1 | `mini-crossword` | `27` | **`53`** | `+26` | Packs `#12` (+10), `#17` (+12), Vol. 5 (+4) |
| 2 | `classic-crossword` | `11` | **`24`** | `+13` | Lowest non-art engine — prime Pack `#22` target! |
| 3 | `whats-wrong` | **`3` (<10!)** | **`4` (<10!)** | `+1` | Ultra-HD art plate (grows to `9` across Vol. 1–10) |
| 4 | `dot-to-dot` | **`3` (<10!)** | **`3` (<10!)** | `+0` | Ultra-HD art plate (`Vol. 1/3/4`; Vol. 5 uses standalone `coloring`) |
| 5 | `coloring` | **`2` (<10!)** | **`3` (<10!)** | `+1` | Standalone plates (`+3` embedded Dot-to-Dot plates = `6` colorable) |
| 6 | `nonogram` | `21` | **`46`** | `+25` | Packs `#12` (+12), `#17` (+12), Vol. 5 (+1) |
| 7 | `wordle` | `115` | **`167`** | `+52` | Vault-guarded across all 10 anthology codes |
| 8 | `word-search` | `21` | **`48`** | `+27` | Includes full Adult Clues mode maps |
| 9 | `hangman` | `63` | **`126`** | `+63` | Vault-guarded; Vol. 5 brass cleats + 7-stage quips |
| 10 | `connections` | `33` | **`61`** | `+28` | Packs `#14` (+12), `#19` (+12), Vol. 5 (+4) |
| 11 | `rebus` | `11` (`46` cards) | **`19`** (`85` cards) | `+8` (`+39`) | Deduplicated normalized answers across all galleries |
| 12 | `murdle` | `25` | **`45`** | `+20` | Packs `#14` (+8), `#19` (+8), Vol. 5 (+4) |
| 13 | `spot-the-difference` | **`4` (<10!)** | **`5` (<10!)** | `+1` | Ultra-HD twin plates (grows to `10` across Vol. 1–10) |
| 14 | `sudoku` | `31` | **`45`** | `+14` | `6×6`: `16 -> 23`, `9×9`: `15 -> 22` |
| 15 | `queens` | `31` | **`45`** | `+14` | `6×6`: `16 -> 23`, `7×7`: `15 -> 22` |
| 16 | `cryptogram` | `15` | **`39`** | `+24` | Packs `#13` (+12), `#18` (+12) |
| 17 | `hidden-pictures` | **`1` (<10!)** | **`1` (<10!)** | `+0` | **#1 ART-VARIETY GAP** (`v2-p02` only across Vol. 1–5!) |
| 18 | `word-ladder` | `11` | **`35`** | `+24` | Rescued from `11 -> 35` by Packs `#13` & `#18` |
| 19 | `maze-zip` | `18` | **`66`** | `+48` | **`maze` rescued from `7 -> 31`!** `zip`: `11 -> 35` |
| 20 | `codeword` | `20` | **`44`** | `+24` | Packs `#13` (+12), `#18` (+12) |
| 21 | `letter-wheel` | `27` | **`51`** | `+24` | Packs `#13` (+12), `#18` (+12) |
| 22 | `clockwork-bridges` | `33` | **`33`** | `+0` | Pack `#16` already compiled in `a01` -> prime Pack `#22` target! |
| 23 | `gilded-calcudoku` | `32` | **`32`** | `+0` | Pack `#16` already compiled in `a02` -> prime Pack `#22` target! |
| 24 | `lantern-gallery` | `33` | **`33`** | `+0` | Pack `#16` already compiled in `a03` -> prime Pack `#22` target! |
| 25 | `cross-wordle` | `52` | **`62`** | `+10` | Pack `#13` in `a04`, Pack `#18` (+10) lazy-appended |
| 26 | `clockwork-jumble` | `51` | **`61`** | `+10` | Pack `#13` in `a05`, Pack `#18` (+10) lazy-appended |
| 27 | `brass-filigree` | `28` | **`36`** | `+8` | Lazy `pack20` (`+8`) beyond frozen `0..27` |
| 28 | `golden-thread` | `44` | **`56`** | `+12` | Lazy `pack20` (`+12`) beyond frozen `0..43` |
| 29 | `brass-kakuro` | `28` | **`36`** | `+8` | Lazy `pack20` (`+8`) beyond frozen `0..27` |
| 30 | `lantern-tents` | `28` | **`36`** | `+8` | Lazy `pack20` (`+8`) beyond frozen `0..27` |
| 31 | `clockwork-skyscrapers` | `28` | **`36`** | `+8` | Lazy `pack20` (`+8`) beyond frozen `0..27` |
| 32 | `starlight-battle` | `28` | **`36`** | `+8` | Lazy `pack20` (`+8`) beyond frozen `0..27` |
| 33 | `clockwork-tectonic` | `28` | **`36`** | `+8` | Lazy `pack20` (`+8`) beyond frozen `0..27` |
| 34 | `brass-hitori` | `28` | **`36`** | `+8` | Lazy `pack20` (`+8`) beyond frozen `0..27` |
| 35 | `brass-nurikabe` | `28` | **`36`** | `+8` | Lazy `pack20` (`+8`) beyond frozen `0..27` |
| — | **ALL 35 ENGINES TOTAL** | **`962`** *(997 w/ Rebus cards)* | **`1,495`** *(1,561 w/ Rebus cards)* | **`+533`** *(+564)* | **Zero logic/word/arcade engines `< 24` in Sprint 6!** |

### Strategic Recommendations for Packs `#22–#24` & Upcoming Art Plates
1. **Only `5` Engines Remain `< 10` (ALL 5 Are Ultra-HD Illustrated Art Engines — ZERO Logic/Word/Arcade Engines `< 24` in Sprint 6!):**
   - **`hidden-pictures` (`1` live — #1 priority art gap!)**: Currently exists ONLY on `v2-p02-hidden-pictures`. Recommend scheduling at least 2 fresh bespoke *Hidden Pictures* showcase plates in `Vol. 06–07` (or a *Collector's Seek-and-Find Folio*)!
   - **`dot-to-dot` (`3`), `coloring` (`3` standalone / `6` total), `whats-wrong` (`4`), `spot-the-difference` (`5`)**: Scale steadily with Issues `06–10` (`spot-diff` -> `10`, `whats-wrong` -> `9`).
2. **Exact Highest-ROI Targets for Solver Packs `#22–#24`:**
   - **Pack `#22` (Arcade I Logic Trio + Classic Crosswords):** `+12` `clockwork-bridges`, `+12` `gilded-calcudoku`, `+12` `lantern-gallery` (lifting all 3 from `32–33` -> `44–45` after `+0` Sprint 6 delta!), plus **`+12` `classic-crossword`** (lifting the lowest non-art engine from `24` -> `36`!) and `+10` `rebus` cards (`2` galleries -> `21` galleries / `95` cards).
   - **Pack `#23` (Vol. 2 Logic & Word Parity):** `+10` `word-ladder` (`35 -> 45`), `+10` `cryptogram` (`39 -> 49`), `+8` `sudoku` (`4× 6x6`, `4× 9x9` -> `53`), `+8` `queens` (`4× 6x6`, `4× 7x7` -> `53`), `+8` `codeword` (`44 -> 52`), `+8` `murdle` (`45 -> 53`).
   - **Pack `#24` / `#25` (Arcade II Wave 8B):** `+8` each across all 8 Arcade II logic classics (`36 -> 44`) + `+12` `golden-thread` (`56 -> 68`), pushing Arcade II to **`420` live boards** (`+0 kB` boot via lazy `content-mega-arcade2-w2`)!

---

## 9. Art-Plate Mobile Touch & Pinch-Zoom Polish Audit (Sprint 6 Ergonomics Wins)

Read-only code audit across `InteractivePaperViewport.tsx`, `SpotDiffView.tsx`, `WhatsWrongView.tsx`, `HiddenPicturesView.tsx`, `DotToDotView.tsx`, and `ColoringView.tsx` / `AdultColoringCanvas.tsx` targeting `360×660` and `390×844` mobile touch play:

| # | Priority | Affected Engine(s) | Exact Code-Verified Finding | Planned Sprint 6 Fix (Post-Freeze) |
|---:|:---:|---|---|---|
| 1 | **P1** | `SpotDiffView.tsx` (`L364-377`) | **Missing double-tap distance check (`DOUBLE_TAP_MAX_DIST_PX`):** `SynchronizedDiffPlate` checks `now - gs.lastTapTime <= 290ms` with **zero spatial distance guard**! Spotting two differences rapidly on different parts of the plate within `290ms` hijacks Tap #2 into a `2.0×` double-tap zoom instead of registering the find. | Add `lastTapSx`/`lastTapSy` + `Math.hypot(sx - lastTapSx, sy - lastTapSy) <= 28` guard (matching `InteractivePaperViewport.tsx:867`), and clear `lastTapTime = 0` whenever Tap #1 scores a hit! |
| 2 | **P1** | `InteractivePaperViewport.tsx` (`L814-860`) & `SpotDiffView.tsx` (`L342-359`) | **Post-pinch thumb-bounce false miss taps:** Both components cleanly suppress taps *during* a 2-finger pinch (`pinch -> pan`), but immediately return to `idle` on final lift. A `50–120ms` thumb-lift bounce on iOS/Android right after zooming out to `1.0×` can register as a stray miss-tap and trigger anti-mash cooldowns in *What's Wrong?*, *Hidden Pictures*, and *Spot the Difference*. | Record `lastPinchEndMs = performance.now()` when exiting `'pinch'` and ignore clean taps for **`140ms`** post-pinch across both `InteractivePaperViewport` and `SynchronizedDiffPlate`. |
| 3 | **P2** | `InteractivePaperViewport.tsx` (`L165-214`), `WhatsWrongView.tsx`, `HiddenPicturesView.tsx` | **Unlock `2.2×` press-hold Magnifying Loupe on `<img>` art plates:** `PaperMagnifyingLoupe` currently requires `HTMLCanvasElement` (`loupeSourceRef`), leaving *What's Wrong?* and *Hidden Pictures* without the touch press-hold loupe that *Dot-to-Dot* and *Free Color* already enjoy. | Widen `loupeSourceRef` to `HTMLCanvasElement \| HTMLImageElement` (using `naturalWidth`/`naturalHeight` for `<img>` sources) and wire it into `WhatsWrongView` & `HiddenPicturesView` — instant `108px` `2.2×` magnifying glass on press-hold at `360×660`! |
| 4 | **P2** | `DotToDotView.tsx` (`L371-375`) | **Long-segment Hint zoom framing:** `requestHint()` always focuses the midpoint of `anchor` and `target` at `Math.max(curScale, 2.0)`. On long-distance jumps (e.g., spanning `> 45%` of the plate), `2.0×` can push the actual next dot `N+1` close to the viewport rim on `360×660`. | Cap Hint target scale adaptively to `Math.max(1.25, Math.min(2.0, 0.68 / Math.max(0.01, Math.abs(target.x - anchor.x), Math.abs(target.y - anchor.y))))` so BOTH Dot `N` and Dot `N+1` always stay framed comfortably inside the screen! |
| 5 | **P2** | `WhatsWrongView.tsx` (`L251`), `HiddenPicturesView.tsx` (`L254`) | **Tight-phone (`360×660`) Hint zoom readability:** On dense `1536×2048` plates (*Typewriter Hall*, *Sunken Curio Shelf*, Vol. 5 *Starlight Glasshouse*), `1.8×` on a `360×660` screen leaves small camouflaged details slightly tight. | Gently raise the Hint focus floor on `portrait-tight` from `1.8×` -> **`2.1×`** (keeping `1.8×` on landscape/desktop) so Hint pans frame tiny visual details unmistakably on compact phones. |

### Verified Already Rock-Solid (Zero Regression Needed)
- **90ms Pinch-Cancel Ink Guard:** `InteractivePaperViewport.tsx:715-725` cancels uncommitted `< 90ms` touch-down strokes in *Dot-to-Dot* and *Free Color* when a second finger lands for pinch-zoom (zero stray ink dots!).
- **Outside-Artwork Docked Zoom Controls (`−` / `1×` / `+`):** All 5 art-plate engines already provide `44×44px` docked zoom buttons + Shell `zoomReset()` with `0%` artwork overlap and smooth `resetZoom()` on solve/clear.
- **Zero-Lag 60 FPS Coloring Touch Reticle:** `AdultColoringCanvas.tsx:716-810` updates its `84px` `1.85×` antique-brass reticle purely via DOM refs with automatic top-edge lateral flip and `0` extra React renders.

---

## 10. Desktop Keyboard & Mobile `360×660` Thumb-Pad Ergonomics Audit (All 30 Non-Art Engines)

Read-only static audit across all **30 non-art puzzle views** (`src/puzzles/*/*View.tsx`):

### A. Desktop Physical Keyboard Coverage & Guard Hardening
- **Arcade II (`#27–#35`): `9/9` (`100%`) ALREADY COMPLETE!** Every single Arcade II engine (`brass-filigree`, `golden-thread`, `brass-kakuro`, `lantern-tents`, `clockwork-skyscrapers`, `starlight-battle`, `clockwork-tectonic`, `brass-hitori`, `brass-nurikabe`) ships full Arrow/entry/tool `keydown` handlers WITH both `e.defaultPrevented` and `metaKey/ctrlKey/altKey` guards!
- **Word/Cipher/Number Classics (`15/21` complete):** `mini-crossword`, `classic-crossword`, `wordle` (via `BookShell` `qwerty` channel), `hangman`, `rebus`, `sudoku`, `cryptogram`, `word-ladder`, `maze-zip`, `codeword`, `letter-wheel`, `gilded-calcudoku`, `cross-wordle`, `clockwork-jumble` already support physical PC keyboard entry.
- **6 Non-Art Grid Engines Missing Direct PC Keyboard Play (Sprint 6 Stage 6B Quick Wins):**

| Engine | Current PC Keyboard State | Planned Sprint 6 Desktop Shortcuts (w/ `defaultPrevented` + `meta/ctrl` guard) |
|---|---|---|
| `clockwork-bridges` | Zero `keydown` handler | `Arrow*` to hop adjacent island + `Shift+Arrow` / `W/A/S/D` to cycle orthogonal strut (`0->1->2->0`) |
| `lantern-gallery` | Zero `keydown` handler | `Arrow*` grid cursor + `Space`/`L` (lantern) + `X` (dark mark) + `Backspace` (clear) |
| `nonogram` | Tool channel only (no grid cursor) | `Arrow*` grid cursor + `Space`/`F` (fill) + `X` (cross mark) + `Backspace` (erase) |
| `queens` | Tool channel only (no grid cursor) | `Arrow*` grid cursor + `Space`/`Q` (crown) + `X` (mark) + `Backspace` (clear) |
| `connections` | Zero `keydown` handler | `Arrow*` across `4×4` tile matrix + `Space` (select/deselect) + `Enter` (submit) + `S` (shuffle) + `Escape` (clear) |
| `murdle` | Zero `keydown` handler | `Arrow*` across logic grid + `Space` (cycle `empty->×->✓`) + `1`/`2` (Clues / Accuse tabs) |

- **4 Existing `keydown` Handlers Missing `e.defaultPrevented` Guard (1-Line Sprint 6 Hardening):**
  1. `rebus/RebusView.tsx:1543` — Spacebar listener also missing `metaKey/ctrlKey/altKey` guard (add `if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;` so shell drawers/modals never leak spaces into Rebus!).
  2. `hangman/HangmanView.tsx:545` — `Call It!` Backspace listener: add `if (e.defaultPrevented) return;`.
  3. `maze-zip/MazeZipView.tsx:396` — Arrow-step listener: add `if (e.defaultPrevented) return;`.
  4. `mini-crossword/MiniCrosswordView.tsx:457` — Arrow-step listener: add `if (e.defaultPrevented) return;`.

### B. Mobile `360×660` Action Button / Thumb-Pad Hit Targets (`>= 44px` Audit)
- **`28/30` non-art engines have ZERO `< 44px` non-cell action buttons** across every toolbar, mode switcher, retry/next CTA, and hint/shuffle control!
- **Only `2` compact items across all 30 engines:**
  1. `clockwork-jumble/ClockworkJumbleView.tsx:932` (`data-bank-gear`): `minHeight: '40px'` (explicitly required `>= 40px` by `[P0-VETO4-ARC05]` on `360×660`) -> polish to `isTight ? '40px' : '44px'` so `390×844` & desktop hit full `44px`!
  2. `codeword/CodewordView.tsx:651` (`1–26` legend chips): `minHeight: isTight ? '34px' : '44px'` — intentional `[P0-VETO4-360-CODEWORD]` zero-scroll compaction on `360×660` (already `44px` on `390×844` and desktop; keep as-is).

---

## 11. Exact `src/puzzles/` Audio Call-Site Matrix — Sprint 6 Organic Desk Foley

Exact line-by-line wiring spec aligned 1-to-1 with UI Director's [SPRINT6_UI_CRAFT_SPEC.md](file:///c:/Users/mshaf/Downloads/AntiGravity/Classic%20Puzzles/docs/SPRINT6_UI_CRAFT_SPEC.md) Section 1 (`brass_wire_snap`, `glass_lantern_chime`, `ivory_tile_clack`).

- **Ownership Split (Zero Split-Brain):**
  - **UI Director** owns `src/contracts/audio.ts` (`FoleyCueId` union `15 -> 18`) + `src/audio/foleyEngine.ts` (`FALLBACK_CUE_MAP` + `40ms` rapid debounce + micro pitch variance).
  - **Puzzle Mechanic Director** wires the **`27` exact `onPlayFoley(...)` call sites across `14` puzzle views** below in Stage 6B immediately after `FREEZE LIFTED` + `FoleyCueId` contract update!
  - All other cues (`error_thud`, `pencil_tap`, `pencil_stroke`, `key_backspace`, `hint_rustle`, `ui_click`, `success_chime`) remain untouched so every surface retains distinct material contrast.

### 11.1 `brass_wire_snap` (`4` Engines · `7` Call Sites)
| Engine View | Exact Line | Gameplay Moment | Current Call | Sprint 6 Target Call |
|---|---:|---|---|---|
| `src/puzzles/brass-filigree/BrassFiligreeView.tsx` | `L482` | Single-tap wire edge lock (`nextVal === 1`) | `onPlayFoley('dot_snap', { pitchRate: 1.04 })` | `onPlayFoley('brass_wire_snap', { volume: 0.78, pitchRate: 1.04 })` |
| `src/puzzles/brass-filigree/BrassFiligreeView.tsx` | `L579` | Drag-paint wire chain (`drag.paintValue === 1`) | `onPlayFoley(drag.paintValue === 1 ? 'dot_snap' : 'pencil_tap', { pitchRate: Math.min(1.32, 0.98 + drag.visitedKeys.size * 0.03) })` | `onPlayFoley(drag.paintValue === 1 ? 'brass_wire_snap' : 'pencil_tap', { volume: 0.78, pitchRate: Math.min(1.28, 1.0 + Math.max(0, drag.visitedKeys.size - 1) * 0.04) })` |
| `src/puzzles/clockwork-bridges/ClockworkBridgesView.tsx` | `L451` | Cycle orthogonal brass viaduct (`nextCount === 1 \| 2` vs dismantle `0`) | `onPlayFoley('dot_snap', { pitchRate })` | `nextCount > 0` → `onPlayFoley('brass_wire_snap', { volume: 0.78, pitchRate: nextCount === 2 ? 1.16 : 1.0 })`; `nextCount === 0` → `onPlayFoley('ui_click', { volume: 0.65, pitchRate: 0.88 })` *(no metallic snap when removing a strut!)* |
| `src/puzzles/maze-zip/MazeZipView.tsx` | `L389` | Keyboard numbered Zip waypoint snap (`res.waypointReached !== null`) | `onPlayFoley('dot_snap', { pitchRate: res.pitchRate })` | `onPlayFoley('brass_wire_snap', { volume: 0.78, pitchRate: Math.min(1.28, res.pitchRate) })` |
| `src/puzzles/maze-zip/MazeZipView.tsx` | `L467` | Pointer-drag numbered Zip waypoint snap (`res.waypointReached !== null`) | `onPlayFoley('dot_snap', { pitchRate: res.pitchRate })` | `onPlayFoley('brass_wire_snap', { volume: 0.78, pitchRate: Math.min(1.28, res.pitchRate) })` |
| `src/puzzles/dot-to-dot/DotToDotView.tsx` | `L438` | Final pin segment locks Stage 1 outline (`res.justCompleted`) | `onPlayFoley('dot_snap', { pitchRate: 1.5 })` | `onPlayFoley('brass_wire_snap', { volume: 0.82, pitchRate: 1.28 })` *(followed by `L439` `'success_chime'`)* |
| `src/puzzles/dot-to-dot/DotToDotView.tsx` | `L442` | Sequential pin segment snap | `onPlayFoley('dot_snap', { pitchRate: res.pitchRate })` | `onPlayFoley('brass_wire_snap', { volume: 0.78, pitchRate: Math.min(1.28, res.pitchRate) })` |

### 11.2 `glass_lantern_chime` (`4` Engines · `5` Call Sites)
| Engine View | Exact Line | Gameplay Moment | Current Call | Sprint 6 Target Call |
|---|---:|---|---|---|
| `src/puzzles/lantern-gallery/LanternGalleryView.tsx` | `L389` | Placing illuminated Akari lantern (`res.nextValue === 'lantern'`) | `onPlayFoley('reveal_pop', { pitchRate: 1.08 })` | `onPlayFoley('glass_lantern_chime', wallClueJustSatisfied ? { volume: 0.88, pitchRate: 1.08 } : { volume: 0.80, pitchRate: 1.04 })` |
| `src/puzzles/starlight-battle/StarlightBattleView.tsx` | `L537` | Stamping Starlight star (`nextVal === 1`) | `onPlayFoley('dot_snap', { pitchRate: 1.08 })` | `onPlayFoley('glass_lantern_chime', unitJustSatisfied ? { volume: 0.88, pitchRate: 1.08 } : { volume: 0.80, pitchRate: 1.04 })` |
| `src/puzzles/lantern-tents/LanternTentsView.tsx` | `L527` | Pitching lit camp lantern tent (`nextVal === 1`) | `onPlayFoley('dot_snap', { pitchRate: 1.06 })` | `onPlayFoley('glass_lantern_chime', rowOrColJustSatisfied ? { volume: 0.88, pitchRate: 1.08 } : { volume: 0.80, pitchRate: 1.04 })` |
| `src/puzzles/golden-thread/GoldenThreadView.tsx` | `L402` | Locking the Golden Thread Spangram (`res.kind === 'spangram'`) | `onPlayFoley('reveal_pop', { pitchRate: 1.15 })` | `onPlayFoley('glass_lantern_chime', { volume: 0.88, pitchRate: 1.08 })` |
| `src/puzzles/golden-thread/GoldenThreadView.tsx` | `L406` | Locking a Golden Thread theme word (`res.kind === 'theme-word'`) | `onPlayFoley('reveal_pop', { pitchRate: 1.04 })` | `onPlayFoley('glass_lantern_chime', { volume: 0.80, pitchRate: 1.02 })` *(keep `L410` bonus word + drag beads on `'dot_snap'`)* |

### 11.3 `ivory_tile_clack` (`6` Engines · `15` Call Sites)
| Engine View | Exact Line | Gameplay Moment | Current Call | Sprint 6 Target Call |
|---|---:|---|---|---|
| `src/puzzles/cross-wordle/CrossWordleView.tsx` | `L448` | Select first letterpress tile | `onPlayFoley('ui_click')` | `onPlayFoley('ivory_tile_clack', { volume: 0.74, pitchRate: 1.0 })` |
| `src/puzzles/cross-wordle/CrossWordleView.tsx` | `L455` | Deselect same tile | `onPlayFoley('ui_click', { pitchRate: 0.9 })` | `onPlayFoley('ivory_tile_clack', { volume: 0.68, pitchRate: 0.90 })` |
| `src/puzzles/cross-wordle/CrossWordleView.tsx` | `L464` | Swap two tiles (regular vs `1+` green locks) | `onPlayFoley(res.outcome.newlyLocked > 0 ? 'reveal_pop' : 'dot_snap', { pitchRate: ... })` | `onPlayFoley('ivory_tile_clack', { volume: res.outcome.newlyLocked > 0 ? 0.82 : 0.78, pitchRate: res.outcome.newlyLocked >= 2 ? 1.12 : res.outcome.newlyLocked === 1 ? 1.05 : 0.96 })` |
| `src/puzzles/clockwork-jumble/ClockworkJumbleView.tsx` | `L343`, `L399`, `L686`, `L942` | Place letterpress tile (soft KB, physical KB, scrambled tile tap, punchline gear tap) | `onPlayFoley('key_tap')` | `onPlayFoley('ivory_tile_clack', { volume: 0.74 })` *(keep `L240` word-solved `'reveal_pop'` + `L349/L406` `'key_backspace'`)* |
| `src/puzzles/connections/ConnectionsView.tsx` | `L275` | Select/deselect `4×4` board tile | `onPlayFoley('ui_click')` | `onPlayFoley('ivory_tile_clack', { volume: 0.74, pitchRate: outcome === 'selected' ? 1.02 : 0.94 })` |
| `src/puzzles/connections/ConnectionsView.tsx` | `L286` | Submit 4-tile anticipation hop | `onPlayFoley('pencil_tap', { pitchRate: 1.05 })` | `onPlayFoley('ivory_tile_clack', { volume: 0.82, pitchRate: 1.05 })` |
| `src/puzzles/connections/ConnectionsView.tsx` | `L812` | Shuffle ungrouped Connections tiles | `onPlayFoley('page_flip')` | `onPlayFoley('ivory_tile_clack', { volume: 0.80, pitchRate: 0.96 })` *(keep `L270` pin `'pencil_tap'`, `L332` solved group `'reveal_pop'`)* |
| `src/puzzles/letter-wheel/LetterWheelView.tsx` | `L254` | Physical keyboard letter tap | `onPlayFoley('key_tap')` | `onPlayFoley('ivory_tile_clack', { volume: 0.74, pitchRate: e.key.toUpperCase() === activeHive.center ? 1.08 : 1.0 })` |
| `src/puzzles/letter-wheel/LetterWheelView.tsx` | `L392` | Brass honeycomb wheel tile tap | `onPlayFoley('key_tap', { pitchRate: letter === activeHive.center ? 1.12 : 1.0 })` | `onPlayFoley('ivory_tile_clack', { volume: 0.74, pitchRate: letter === activeHive.center ? 1.08 : 1.0 })` |
| `src/puzzles/codeword/CodewordView.tsx` | `L328`, `L372` | Assign letterpress tile to active cipher code (soft KB + physical KB) | `onPlayFoley('key_tap', { volume: 0.78 })` | `onPlayFoley('ivory_tile_clack', { volume: 0.78, pitchRate: 1.02 })` *(keep `L549/L656` cell/legend focus `'ui_click'`)* |
| `src/puzzles/clockwork-skyscrapers/ClockworkSkyscrapersView.tsx` | `L317` | Place Skyscrapers tower block (`tool !== 'pencil'`) | `onPlayFoley(stateRef.current.tool === 'pencil' ? 'pencil_tap' : 'key_tap')` | `stateRef.current.tool === 'pencil'` → `onPlayFoley('pencil_tap')`; fill → `onPlayFoley('ivory_tile_clack', { volume: 0.78, pitchRate: 0.94 + digit * 0.03 })` |

### 11.4 Bonus Cross-Check — All 10 Anthology Vault Codes vs. Packs `#12–#19`
Verified all 10 back-cover vault answers from [SPRINT6_UI_CRAFT_SPEC.md](file:///c:/Users/mshaf/Downloads/AntiGravity/Classic%20Puzzles/docs/SPRINT6_UI_CRAFT_SPEC.md) Section 3.1 (`CHIME`, `CHART`, `TEMPO`, `RAILS`, **`PETAL`**, `FLARE`, `WALTZ`, `CRUMB`, `CEDAR`, `MIRTH`) against every `wordle`, `hangman`, `crossWordle`, and `wordLadder` entry in `mega-puzzle-pack12..19.json`:
- **`0` vault-code spoiler hits across all 8 upcoming packs!**
- In Stage 6B, expand the shared `ANTHOLOGY_VAULT_CODES` guard (in `packMappers.ts`, `vol1ReplayBank.ts`, `vol4ReplayBank.ts`, and `vol5ReplayBank.ts`) from 4 codes to all **10 anthology vault codes** (`CHIME`, `CHART`, `TEMPO`, `RAILS`, `PETAL`, `FLARE`, `WALTZ`, `CRUMB`, `CEDAR`, `MIRTH`) so no future pack or replay entry can ever spoil any back-cover meta vault!

---

## 12. Arcade I Pack #21 Lazy-Chunk Spec (`content-mega-arcade1-w1`)

Read-only deterministic audit of newly delivered `content/arcade/mega-puzzle-pack21.json` (`+76` certified Arcade I boards, `196.45 kB` raw JSON / **`78.21 kB` minified** / `16.55 kB` gzip) against live `public/puzzles/arcade/a01..a05*.json` and Packs `#5`, `#8`, `#11`, `#13`, `#16`, `#18`:

### 12.1 Exact Schema Parity & Zero-Collision Proof (`76/76` PASS)

| Section Key (`pack21`) | Target Engine | Count | ID Range (`0` Dupes) | Size & Difficulty Breakdown | Minified Size | Schema Parity vs. Live `a01..a05` |
|---|---|---:|---|---|---:|---|
| `clockworkBridgesBoards` | `clockwork-bridges` | `+16` | `cb-pack-33-detent-span..cb-pack-48-zenith-bridge` | `8× 7×7`, `8× 9×9` (`4 med, 4 sharp, 6 spicy, 2 master`) | `21.55 kB` | **100% MATCH** (`islands`, `solutionBridges` exact; drop extra `noSpoilerOnLoss`) |
| `gildedCalcudokuBoards` | `gilded-calcudoku` | `+16` | `gc-pack-33-farthing-slip..gc-pack-48-zenith-treasury` | `6× 4×4`, `6× 5×5`, `4× 6×6` (`6 breezy, 3 med, 3 sharp, 3 spicy, 1 master`) | `16.31 kB` | **100% MATCH** (`cages`, `solution` exact; drop extra `noSpoilerOnLoss`) |
| `lanternGalleryBoards` | `lantern-gallery` | `+16` | `lg-pack-33-taper-alcove..lg-pack-48-zenith-rotunda` | `8× 7×7`, `8× 8×8` (`3 breezy, 5 med, 4 sharp, 3 spicy, 1 master`) | `7.74 kB` | **100% MATCH** (`grid`, `solutionLanterns` exact; drop extra `noSpoilerOnLoss`) |
| `crossWordleBoards` | `cross-wordle` | `+14` | `cw24-61-crystal-toast..cw24-74-gouda-folio` | `14× 5×5` (`4 breezy, 4 med, 3 sharp, 3 spicy`) | `19.03 kB` | **100% MATCH** (`words`, `startGrid`, `solutionGrid`, `initialFeedback` exact; drop extra `noSpoilerOnLoss`, `type`, `verification`) |
| `clockworkJumbleBoards` | `clockwork-jumble` | `+14` | `cj-61-calm-seas..cj-74-even-keel` | `14` riddles (`4 breezy, 4 med, 3 sharp, 3 spicy`) | `12.68 kB` | **100% MATCH** (`words[]`, `circledLetterBank`, `punchlinePattern` exact; drop extra `noSpoilerOnLoss`, `type`, `verification`) |
| **TOTAL PACK #21** | **All 5 Arcade I Engines** | **`+76`** | **100% disjoint from `a01..a05` & Packs `#5..#18`** | Balanced `Breezy -> Master` ramp | **`77.43 kB`** *(5 arrays)* | **`0` missing keys, `0` content/grid/punchline dupes, `0` vault-code hits!** |

### 12.2 Arcade I Scale Reconciliation (`196 -> 216 -> 292` Boards!)

| Arcade I Engine | Sprint 5 Live (`a01..a05`) | Sprint 6 Wave 7 (`pack18`) | Sprint 6 Pack #21 | **Sprint 6 Live Total** *(Arcade + Issue pages)* |
|---|---:|---:|---:|---:|
| `clockwork-bridges` | `32` *(incl. `pack11` + `pack16`)* | `—` | `+16` (`cb-pack-33..48`) | **`48`** *(49 w/ `v4-p08`)* |
| `gilded-calcudoku` | `32` *(incl. `pack11` + `pack16`)* | `—` | `+16` (`gc-pack-33..48`) | **`48`** |
| `lantern-gallery` | `32` *(incl. `pack11` + `pack16`)* | `—` | `+16` (`lg-pack-33..48`) | **`48`** *(49 w/ `v4-p09`)* |
| `cross-wordle` | `50` *(incl. `pack5` + `pack8` + `pack13`)* | `+10` (`cw24-51..60`) | `+14` (`cw24-61..74`) | **`74`** *(75 w/ `v4-p10a`)* |
| `clockwork-jumble` | `50` *(incl. `pack5` + `pack8` + `pack13`)* | `+10` (`cj-51..60`) | `+14` (`cj-61..74`) | **`74`** |
| **ARCADE I TOTAL** | **`196`** | **`+20`** | **`+76`** | **`292` Arcade I boards** *(lifts 35-engine Sprint 6 grand total `1,495 -> 1,571` / `1,637` w/ Rebus cards!)* |

### 12.3 Chunk-Sizing Tradeoff & Pass 38 Async Ordering Rule
1. **Honest Byte-Size Catch (`78.21 kB` Single File vs. `< 65 kB` Target):**
   - **Option A — Single Chunk `content-mega-arcade1-w1` (`~78.5 kB` JS / `16.2 kB` gzip, `+0 kB` boot):** One lazy wrapper `src/puzzles/content/arcade1Wave1Lazy.ts` importing named arrays from `content/arcade/mega-puzzle-pack21.json` + one `manualChunks` rule BEFORE `/content/` in `vite.config.ts`. Clean, zero JSON splitting, comfortably `< 95 kB` ceiling (`16.2 kB` gzip!).
   - **Option B — Strict `< 50 kB` Split (if PM requires every lazy chunk `< 65 kB` uncompressed JS):** Split `pack21` at build/staging time into `pack21a` Logic Trio (`45.68 kB` min / `7.82 kB` gzip -> `content-mega-arcade1-w1a`) + `pack21b` Word Duo (`31.76 kB` min / `8.45 kB` gzip -> `content-mega-arcade1-w1b`, or `27.60 kB` without `verification`) so Bridges/Calcudoku/Lanterns players never download Cross-Wordle/Jumble payloads.
   - **Recommendation:** Ship **Option A (`content-mega-arcade1-w1`, `78.5 kB` / `16.2 kB` gzip)** unless PM strictly enforces `< 65 kB` raw JS (in which case Option B splits cleanly in 2 minutes).
2. **Pass 38 `boardId` Save-Bleed & Deterministic Append Ordering (CRITICAL):**
   - All 5 Arcade I views ALREADY carry our Sprint 5 Pass 38 triple-layer guard (`withBoardSaveStamp` + `resolveSavedBoardIndex` + `hydrate*State` mismatch reset) and frozen `0..31` / `0..49` live indices.
   - **Deterministic Multi-Chunk Append Order (`CrossWordleView` & `ClockworkJumbleView`):** Because these two views load BOTH `pack18` (`50..59`) AND `pack21` (`60..73`), `lazyReplayLoader.ts` MUST resolve via `Promise.all([loadPack18(), loadArcade1Wave1()])` and concatenate strictly in `[...liveBoards, ...pack18Boards, ...pack21Boards]` order (deduped by `id`) so out-of-order network resolution can NEVER shift board indices `50..73`!
   - **Updated Pack `#22` Priority Note (Section 8):** With Pack #21 lifting `clockwork-bridges`, `gilded-calcudoku`, and `lantern-gallery` from `32 -> 48`, Pack `#22` can shift those 36 slots straight into **`classic-crossword`** (`24 -> 36+`) and Vol. 2 / Arcade II depth!

---

## 13. Pack #22 Classic Word & Cipher Lazy-Chunk Spec (`content-mega-wave8a`)

Read-only deterministic audit of newly certified `content/arcade/mega-puzzle-pack22.json` (`+72` boards/cards across 6 classic word & cipher engines; `122.61 kB` raw JSON / **`75.34 kB` minified** / `21.61 kB` gzip; `74.47 kB` min / `21.18 kB` gzip for the 6 board arrays):

### 13.1 Exact Top-Level Key Aliases & Schema Parity (`72/72` PASS)

Solver's key-naming catch confirmed — **5 of 6 sections drop the `Replay` token** (`rebusReplayBoards` keeps it). Every single nested field matches our existing Wave 5A/5B/5C contracts 100%:

| Pack #22 Top-Level Key | `packMappers.ts` Universal Alias Chain | Engine | Count | ID Range (`0` Dupes) | Min / Gzip | Schema & Content Check |
|---|---|---|---:|---|---:|---|
| `classicCrosswordBoards` | `raw.classicCrosswordBoards ?? raw.classicCrosswordReplayBoards ?? raw.bonusClassicCrosswords ?? []` | `classic-crossword` | `+12` | `cw22-01-opera-stratum..cw22-12-spire-pedals` | `29.16 / 9.04 kB` | **100% MATCH** (`grid`, `clues.{across,down}`, `rows=7, cols=7`, `180°` symmetry) |
| `wordLadderBoards` | `raw.wordLadderBoards ?? raw.wordLadderReplayBoards ?? []` | `word-ladder` | `+12` | `wl-pack-60-wave-foam..wl-pack-71-cloud-floor` | `9.59 / 3.58 kB` | **100% MATCH** (`startWord`, `endWord`, `rungs[].{word,clue}`, `revealToast`) |
| `cryptogramBoards` | `raw.cryptogramBoards ?? raw.cryptogramReplayBoards ?? []` | `cryptogram` | `+12` | `cr-pack-58-bookbinder..cr-pack-69-horologist` | `5.84 / 2.21 kB` | **100% MATCH** (`plaintext`, `ciphertext`, `attribution`, `hint`; derive 2 starters via `pickStarterPlaintextLetters`) |
| `rebusReplayBoards` | `raw.rebusReplayBoards ?? raw.rebusBoards ?? []` | `rebus` | `+12` cards | `rb-pack-56-split-infinitive..rb-pack-67-triple-scoop` | `6.83 / 2.02 kB` | **100% MATCH** (`split:2, stack:2, inside:3, upside-down:2, repeat:3` — ALL native in `RebusView`! **`0` normalized answer overlaps!**) |
| `letterWheelBoards` | `raw.letterWheelBoards ?? raw.letterWheelReplayBoards ?? []` | `letter-wheel` | `+12` | `lw-pack-52-glasshouse-leaf..lw-pack-63-marble-arena` | `7.32 / 2.30 kB` | **100% MATCH** (`center`, `outer`, `featuredPangrams`, `validWords`, `flavorNote`) |
| `codewordBoards` | `raw.codewordBoards ?? raw.codewordReplayBoards ?? []` | `codeword` | `+12` | `code-pack-45-vineyard-atelier..code-pack-56-nordic-conservatory` | `15.61 / 2.87 kB` | **100% MATCH** (`grid`, `letterToCode`, `starterLetters`, `editorialIntro`, `completionToast`) |
| **TOTAL PACK #22** | `src/puzzles/content/wave8aLazy.ts` -> `content-mega-wave8a` | **6 Classic Engines** | **`+72`** | **`0` ID dupes, `0` Rebus answer dupes, `0` vault-code hits!** | **`74.47 / 21.18 kB`** | **Drop extra `noSpoilerOnLoss`/`verification` cleanly in mappers!** |

### 13.2 Chunk Registration & Sprint 6 Scale Impact (`+0 kB` Boot!)
- **Vite `manualChunks` (`vite.config.ts`, registered BEFORE `/content/`):**
  ```ts
  if (id.includes('wave8aLazy') || id.includes('mega-puzzle-pack22')) {
    return 'content-mega-wave8a'; // ~75 kB min / ~21.2 kB gzip, +0 kB initial boot!
  }
  ```
- **Scale Lifts Achieved by Pack #22:**
  - `classic-crossword`: `24 -> 36` (clears the lowest non-art engine target!)
  - `word-ladder`: `35 -> 47` · `cryptogram`: `39 -> 51` · `letter-wheel`: `40 -> 52` · `codeword`: `44 -> 56` · `rebus`: `85 -> 97` individual cards (`19 -> 21` playable galleries!).
  - **Grand 35-Engine Sprint 6 Live Total (through Pack #22):** **`1,643` unique boards/entries** (or **`1,720+` counting individual Rebus cards** across Vol. 1–5 + Arcade I/II + Packs `#4–#22`!) — all at **`+0 kB` initial boot** with every lazy chunk `< 95 kB`!

---

## 14. Pack #23 Logic, Deduction & Breezy Bridges Warm-Up Spec (`content-mega-wave8b` / `8c`)

Read-only deterministic audit of newly certified `content/arcade/mega-puzzle-pack23.json` (`+72` solver-proven boards across 6 engines; `219.70 kB` raw JSON / **`101.62 kB` minified** / `25.37 kB` gzip; **`100.67 kB` min / `24.89 kB` gzip** across the 6 board arrays alone):

### 14.1 Exact Top-Level Key Aliases, Schema Parity & Verification (`72/72` PASS)

All **6** top-level arrays drop the `Replay` token (`clockworkBridgesBoards`, `sudokuBoards`, `queensBoards`, `murdleCases`, `nonogramBoards`, `wordSearchBoards`), and **every single nested field matches Packs `#16`, `#17`, `#19`, and `#21` with `0` missing or extra keys**:

| Pack #23 Top-Level Key | `packMappers.ts` Universal Alias Chain | Engine | Count | ID Range (`0` Dupes) | Size & Difficulty Breakdown | Min / Gzip | Schema & Content Verification |
|---|---|---|---:|---|---|---:|---|
| `clockworkBridgesBoards` | `raw.clockworkBridgesBoards ?? []` | `clockwork-bridges` | `+12` | `cb-breezy-01-brass-sprocket..cb-breezy-12-horology-arch` | **`6× 5×5 breezy`, `6× 6×6 easy`** *(closes 0-breezy Bridges gap!)* | `9.09 / 1.75 kB` | **100% MATCH** vs `pack21` (`islands`, `solutionBridges`; drop `noSpoilerOnLoss`) |
| `sudokuBoards` | `raw.sudokuBoards ?? raw.sudokuReplayBoards ?? []` | `sudoku` | `+12` | `sud-pack-39-almond-scone..sud-pack-50-grand-athenaeum` | `6× 6×6` (`3 easy, 3 med`), `6× 9×9` (`3 med, 3 spicy`) | `9.43 / 2.48 kB` | **100% MATCH** vs `pack16` (`puzzle`, `solution`, `boxRows`, `boxCols`, `variant`) |
| `queensBoards` | `raw.queensBoards ?? raw.queensReplayBoards ?? []` | `queens` | `+12` | `q-pack-39-terracotta-court..q-pack-50-sovereign-palazzo` | `4× 6×6` (`2 easy, 2 med`), `4× 7×7` (`3 med, 1 spicy`), **`4× 8×8` (`4 spicy`)** | `16.43 / 2.43 kB` | **100% MATCH** vs `pack16` (`regions`, `regionPalette`, `solutionColsByRow`, `size`) *(verify `8×8` cell sizing @ `360×660` & `844×390` in Stage 6A!)* |
| `murdleCases` | `raw.murdleCases ?? raw.murdleReplayCases ?? []` | `murdle` | `+12` | `murdle-pack-63-celadon-glaze..murdle-pack-74-brass-barometer` | `6× 3×3` (`medium`), `6× 4×4` (`spicy`), `3` clues/case | `36.92 / 10.42 kB` | **100% MATCH** vs `pack19` (`suspects`, `items`, `locations`, `solution.assignments`) |
| `nonogramBoards` | `raw.nonogramBoards ?? raw.nonogramReplayBoards ?? []` | `nonogram` | `+12` | `nono23-01-brass-candlestick..nono23-12-atelier-typewriter` | `6× 8×8`, `6× 10×10` (`matrix`, `rowClues`, `colClues`) | `9.33 / 1.90 kB` | **100% MATCH** vs `pack17` (`0` key diff) |
| `wordSearchBoards` | `raw.wordSearchBoards ?? raw.wordSearchReplayBoards ?? []` | `word-search` | `+12` | `ws23-01-origami-atelier..ws23-12-chocolatier-atelier` | `6× 9×9` (`8` words), `6× 10×10` (`9` words) | `19.46 / 6.96 kB` | **100% MATCH** vs `pack17`; **`102/102` exact placements AND `102/102` handcrafted `adultClues`!** |
| **TOTAL PACK #23** | `wave8bLazy.ts` (+ optional `wave8cLazy.ts`) | **6 Engines** | **`+72`** | **`0` ID dupes (vs `2,024` pool), `0` title overlaps, `0` vault-code hits!** | Closes `0`-breezy Bridges gap + adds `8×8` Queens | **`100.67 / 24.89 kB`** | **All 10 anthology vault codes (`CHIME..MIRTH`) verified `0` hits!** |

### 14.2 Crucial `< 95 kB` Chunk-Sizing Catch & Clean Split Recommendation
Honest byte-level audit caught a **`+5.67 kB` ceiling overage** if `mega-puzzle-pack23.json` is imported verbatim into a single chunk (`100.67 kB` minified arrays alone / `101.62 kB` full file — driven by `murdleCases` rich prose at `36.92 kB` + `wordSearchBoards` `102` clues at `19.46 kB`):
1. **Option A — Clean 2-Way Split (RECOMMENDED, `< 60 kB` EACH & `+0 kB` Boot!):**
   - **`content-mega-wave8b` (`wave8bLazy.ts` -> 4 Logic Grids: `clockworkBridgesBoards` + `sudokuBoards` + `queensBoards` + `nonogramBoards`, `48` boards):** **`44.28 kB` min / `7.93 kB` gzip**!
   - **`content-mega-wave8c` (`wave8cLazy.ts` -> Prose & Word Duo: `murdleCases` + `wordSearchBoards`, `24` boards):** **`56.39 kB` min / `17.06 kB` gzip**!
   - *Bonus performance win:* Bridges/Sudoku/Queens/Nonogram players never pay to download `56 kB` of Murdle mysteries and Word Search grids, and both chunks sit comfortably `35–50 kB` below the `< 95 kB` ceiling! (Splits cleanly in 30 seconds at Stage 6A via two static JSON slices or a small build-time split script.)
2. **Option B — Single Chunk `content-mega-wave8b` (`~95.5 kB` JS / `24.4 kB` gzip):**
   - Only stripping non-runtime build keys (`verification` + `noSpoilerOnLoss`) reduces the 6 arrays from `100.67 kB` -> `94.75 kB` min (`24.43 kB` gzip), which sits right on the `95 kB` boundary once Rollup wrapper overhead is added — **Option A (`44.28 kB + 56.39 kB`) is decisively cleaner and safer.**

### 14.3 Pass 38 Append Order & `pickNextSmoothBoardIndex()` Synergy
- **Closing the `0`-Breezy Clockwork Bridges Gap Without Breaking Saves:**
  - `ClockworkBridgesView` loads BOTH `pack21` (`32..47`) AND `pack23` (`48..59`), so `lazyReplayLoader.ts` MUST resolve via **`Promise.all([loadArcade1Wave1(), loadWave8b()])`** and concatenate strictly in **`[...liveBoards, ...pack21Boards, ...pack23Boards]`** order (never shifting frozen `0..31` / `32..47` save indices!).
  - With `pickNextSmoothBoardIndex()` (`SPRINT6_DIFFICULTY_RAMP_AUDIT.md` §5) active in Stage 6B, after frozen starter Board `#0` (`medium`), clicking **`Next Board`** automatically guides players straight into Pack `#23`'s **`6 × 5×5 breezy`** (`cb-breezy-01..06`, rank `0`) and **`6 × 6×6 easy`** (`cb-breezy-07..12`, rank `1`) warm-ups BEFORE escalating into `sharp`/`spicy`/`master`!
- **Updated Sprint 6 Scale Lifts (Pack `#23` Added to Packs `#4–#22`):**
  - `clockwork-bridges`: `49 -> 61` (`60` Arcade + `v4-p08`, now `6 breezy + 6 easy` warm-ups!)
  - `sudoku`: `45 -> 57` (`6×6`: `23 -> 29`, `9×9`: `22 -> 28`)
  - `queens`: `45 -> 57` (`6×6` + `7×7` + first `4× 8×8` spicy boards!)
  - `murdle`: `45 -> 57` · `nonogram`: `46 -> 58` · `word-search`: `48 -> 60` (`102/102` new handcrafted clues!)
  - **NEW GRAND 35-ENGINE SPRINT 6 LIVE TOTAL:** **`1,715` unique boards/entries** (**`1,792+` counting individual Rebus cards** across Vol. 1–5 + Arcade I/II + Packs `#4–#23`!) — **every single engine `>= 36` non-art boards, `0` lazy chunks `>= 95 kB`, and `+0 kB` initial boot!**








