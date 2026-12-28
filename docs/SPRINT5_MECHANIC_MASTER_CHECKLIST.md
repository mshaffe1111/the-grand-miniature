# Sprint 5 Puzzle Mechanic Master Implementation Checklist

> **Author:** Puzzle Mechanic Director (Blue Team) · **Roster Lock:** Permanently locked at **35 puzzle engines** (zero engine #36+).
> **Baseline (Sprint 4 Gold Master):** `49/49` Vitest puzzle+contract suites (`237/237` tests), `0` TS errors, `index` `459.87 kB` (< 500 kB), `35/35` No-Spoiler-On-Loss compliant, `9/9` Arcade II desktop keyboard parity, `0` RO/rAF/listener leaks.
> **Synthesized Source Audits (12 Blueprints):**
> `SPRINT5_QUANTITY_WAVE5_PLAN.md` · `SPRINT5_ARCADE2_WAVE6_PLAN.md` · `SPRINT5_VOL5_TO_10_REBUS_AUDIT.md` · `SPRINT5_PERFORMANCE_AUDIT.md` · `SPRINT5_ARCADE2_ONRAMP_REVIEW.md` · `SPRINT5_FOLEY_CUE_MATRIX.md` · `SPRINT5_KEYBOARD_PARITY_MATRIX.md` · `SPRINT5_NO_SPOILER_LOSS_AUDIT.md` · `SPRINT5_HIGH_CONTRAST_PUZZLES_AUDIT.md` · `SPRINT5_LIVING_WIT_AUDIT.md` · `SPRINT5_DIFFICULTY_RAMP_AUDIT.md` · `SPRINT5_HINT_QUALITY_AUDIT.md`

---

## Architecture Guardrails (Non-Negotiable Across All Stages)

- **Zero Initial-Boot Bloat (`+0 kB` to `index`):** Every Wave 5 & Wave 6 pack (`+304` boards, `~642 KB` raw JSON) MUST load strictly via dynamic `import()` lazy chunks — never static top-level imports. Every emitted JS chunk MUST remain `< 500 kB` with `0` Vite warnings.
- **Deep-Index Save Safety (`useStaleSolvedSelfHeal`):** Pause stale-solved self-heal while an async lazy pack is still hydrating so a player resuming Board `#18` never gets reset to Board `#1`. Match saved boards by `board.id` first (falling back to clamped `replayIndex`) so difficulty-ramp reorders never break active saves.
- **Permanent Laws:** Zero engine #36+, zero spoilers on loss (`35/35`), zero `<input>`/`<textarea>`, zero OS emoji, zero `< 12px` font sizes, strict `src/puzzles/` & `tests/puzzles/` fence (coordinate any `vite.config.ts` manualChunks or `public/puzzles/*/manifest.json` updates via PM).

---

## Stage 5A — Quantity Wave 5 Lazy Chunks (`+168` Certified Boards, `+0 kB` Initial Boot)

*Source: `SPRINT5_QUANTITY_WAVE5_PLAN.md`*

- [ ] **5A.1 — Split Wave 5 Into 3 Dynamic Lazy Loaders (`src/puzzles/content/wave5Lazy.ts`):**
  - `content-mega-wave5a` ← `content/arcade/mega-puzzle-pack7.json` (`103.3 KB`, **`+32` boards**: `6` Mini CW, `4` Classic CW, `8` Word Search, `8` Nonogram, `6` Maze).
  - `content-mega-wave5b` ← `content/arcade/mega-puzzle-pack8.json` (`84.2 KB`, **`+56` boards**: `10` Codeword, `10` Letter Wheel, `10` Word Ladder, `10` Cryptogram, `8` Cross-Wordle, `8` Clockwork Jumble).
  - `content-mega-wave5c` ← `content/arcade/mega-puzzle-pack9.json` (`90.8 KB`, **`+80` boards**: `12` Connections, `8` Murdle, `15` Rebus, `20` Hangman, `25` Wordle).
- [ ] **5A.2 — Deep-Index Hydration & `useStaleSolvedSelfHeal` Async Pause:**
  - Add `loading?: boolean` guard to `src/puzzles/shared/useStaleSolvedSelfHeal.ts` so async pack fetches never trigger false stale-solved resets when resuming a Wave 5 board index.
- [ ] **5A.3 — Content Safety & Visual Hygiene on Pack #7–#9:**
  - Run `vaultWordGuard.ts` (all 10 anthology vault codes) across Pack #9 Wordle (`25`) & Hangman (`20`).
  - Wire Pack #7 Word Search (`8`) into `getMegaPackWordSearchAdultClues` (Adult Clues parity) and ensure all `15` Pack #9 Rebuses render crisp single-occurrence visual layouts (zero `21-C` triple-stacks!).
- [ ] **5A.4 — Stage 5A Definition of Done:**
  - `tests/puzzles/wave5-lazy-chunks.test.ts` proves deterministic math/uniqueness/BFS/vault-safety on all `168` boards + async hydration preservation.
  - `npm.cmd run build` emits `content-mega-wave5a/b/c` cleanly, `index` unchanged (`<= 465 kB`), all chunks `< 500 kB`.

---

## Stage 5B — Quantity Wave 6: Arcade II (`+76`) & Pack #11 Arcade I + Vol. 2 (`+60`) + Ramp Reorders (`+136` Boards)

*Sources: `SPRINT5_ARCADE2_WAVE6_PLAN.md`, `SPRINT5_ARCADE2_ONRAMP_REVIEW.md`, `SPRINT5_DIFFICULTY_RAMP_AUDIT.md`*

- [ ] **5B.1 — Arcade Vol. 2 Wave 6 Lazy Chunk (`116 -> 192` Boards):**
  - Dynamic loader `content-mega-arcade2` ← `content/arcade/mega-puzzle-pack10.json` (`183.9 KB`, **`+76` boards**: `+8` each for `brass-filigree`, `brass-kakuro`, `lantern-tents`, `clockwork-skyscrapers`, `starlight-battle`, `clockwork-tectonic`, `brass-hitori`, `brass-nurikabe`, plus `+12` for `golden-thread`).
  - Wire into all 9 Arcade II views (`a06..a14`) with `useStaleSolvedSelfHeal` async pause + `board.id`-first hydration.
- [ ] **5B.2 — Pack #11 Arcade I + Vol. 2 Lazy Chunk (`+60` Boards):**
  - Dynamic loader `content-mega-pack11` ← `content/arcade/mega-puzzle-pack11.json` (`180.4 KB`, **`+60` boards**: `12` Clockwork Bridges, `12` Gilded Calcudoku, `12` Lantern Gallery, `12` Sudoku, `12` Queens).
  - Wire into `ClockworkBridgesView`, `GildedCalcudokuView`, `LanternGalleryView`, `SudokuView`, and `QueensView`.
- [ ] **5B.3 — Fix All Difficulty-Ramp Sawtooths & Casual-Adult On-Ramps (Save-Safe via `board.id`):**
  - **Arcade I (`a01..a05`):** Sort all 5 pools monotonically (`breezy/easy -> medium -> sharp -> spicy -> master`, smaller grid before larger grid), rescuing the buried Board `#5/#6` `breezy` warm-ups in `Gilded Calcudoku`, `Lantern Gallery`, and `Clockwork Jumble` to Board `#1` and fixing `#2 (spicy 8×8/6×6)` vs `#3 (sharp 7×7/5×5)` inversions! Normalize 5-tier vocabulary (`breezy -> easy`, `sharp -> medium`, `master -> spicy`) where exposed to UI.
  - **Arcade II (`a07-golden-thread`):** Sort the 20 base boards monotonically (`6E -> 9M -> 5S`) instead of 3-pack concatenation sawtooth.
  - **Arcade II Easy-Tier On-Ramp Polish (`4` games):** Apply the 4 Easy-tier intra-tier reorders from `SPRINT5_ARCADE2_ONRAMP_REVIEW.md` (`#31 Clockwork Skyscrapers`, `#33 Clockwork Tectonic`, `#32 Starlight Battle`, `#35 Brass Nurikabe`) so Board `#1` delivers an effortless 10-second first deduction.
  - *(Coordinate with PM/Shell)* Align `vol2/manifest.json` `p.01` (`7`-target Spot-Diff) & `arcade2/manifest.json` `p.01` (`4×4` Brass Filigree warm-up) so every shelf opens on a welcoming `easy` page.
- [ ] **5B.4 — Stage 5B Definition of Done:**
  - Deterministic solver verification passes on all `+76` Pack #10 + `+60` Pack #11 boards (`solutionCount === 1`, zero duplicate IDs/grids).
  - `tests/puzzles/difficulty-ramp.test.ts` enforces monotonic tier + grid-area progression across all Arcade I & II pools.
  - `content-mega-arcade2` & `content-mega-pack11` build cleanly `< 500 kB`, `+0 kB` to `index`.

---

## Stage 5C — Craft, Performance, High Contrast, Living Wit, Hint & Foley Polish (All 35 Engines)

*Sources: `SPRINT5_PERFORMANCE_AUDIT.md`, `SPRINT5_HIGH_CONTRAST_PUZZLES_AUDIT.md`, `SPRINT5_LIVING_WIT_AUDIT.md`, `SPRINT5_HINT_QUALITY_AUDIT.md`, `SPRINT5_VOL5_TO_10_REBUS_AUDIT.md`, `SPRINT5_FOLEY_CUE_MATRIX.md`, `SPRINT5_KEYBOARD_PARITY_MATRIX.md`, `SPRINT5_NO_SPOILER_LOSS_AUDIT.md`*

- [ ] **5C.1 — `[P1]` `stripTransientUndoForSave()` Storage Hygiene (`~4.5 MB -> < 120 KB`):**
  - Add `src/puzzles/shared/saveHygiene.ts` (`stripTransientUndoForSave(state)`) stripping `undoStack` / `redoStack` strictly inside `onStateChange(...)` persistence calls across all **25** stateful engines while keeping full `60–120`-step Undo/Redo live in RAM.
  - Clamp backing-store DPR `2.5 -> 2` in the 3 non-Coloring canvas views and track/clear all `window.setTimeout` handles on unmount across the 6 remaining untracked-timer views.
- [ ] **5C.2 — `[P1]` `PUZZLE_CSS_TOKENS` High Contrast Ink Reactivity (`35/35` Views):**
  - Create `src/puzzles/shared/puzzleTheme.ts` mapping `paperRule: 'var(--paper-rule, #D5CCB8)'`, `graphite: 'var(--graphite, #4A4E54)'`, `ink: 'var(--ink, #1C1B19)'`, `paper: 'var(--paper, #F7F3E9)'`.
  - Swap static `PRINT_PALETTE.paperRule` (21 views) and `PRINT_PALETTE.graphite` (28 views) so `[data-high-contrast='true']` immediately boosts grid hairlines (`1.39:1 -> 5.2:1`) and pencil notes across all 35 engines.
- [ ] **5C.3 — `[P1]` Vol. 3 & Vol. 4 Living-World Wit Activation (`16.3 KB` Ready on Disk):**
  - Wire `content/vol3/living-world-wit-vol3.json` & `content/vol4/living-world-wit-vol4.json` into `src/puzzles/shared/livingWorldWit.ts` (normalizing `tierCelebrations` map vs array, Murdle `quote` vs `alibiQuip` with strict No-Spoiler filtering, and Nonogram `25/50/75/100` vs `quarterDone/halfway/complete`).
  - Light up: **Vol. 3 Maestra 7-stage turntable quips (`v3-p08-hangman`)**, Vol. 3 + Vol. 4 Connections red-herring taunts (`0` missing tiles!) & tier celebrations, Murdle suspect voices (`finnegan`/`ivy`/`barnaby` & `vera`/`henri`/`miles`), Wordle rank reactions, Nonogram milestones (+ pass `100%`/`flavorNote` into `NonogramView.tsx:201` `summaryLine`), Crosswords, Vol. 3 Dragonfly Studio (`DotToDotView`), Vol. 4 Word Search, and Arcade Express / `arcade-living-wit.json` non-spoiler loss & tiered solve lines.
  - Reconcile the **3 stale-ID traps** before wiring (`v3-p02-whats-wrong`, `v3-p09-rebus`, `v4-p02-whats-wrong` vs `v4-p02-spot-diff`) and add live-JSON ID-alignment assertions to `tests/puzzles/living-world-wit.test.ts`.
- [ ] **5C.4 — `[P1]` Hint Quality Hardening (`1× P1`, `4× P2`, ~45 LOC):**
  - **`[P1]` `WordSearchView.tsx:279`:** Mask `word.word` in `setFlashMessage` when `bankMode === 'clues'` so Adult Clues mode never leaks the hidden word!
  - **`[P2]` `WordleView.tsx:452-462`:** Show helpful `"All letters are already green — enter the word to stamp!"` toast (or gate `canHint`) when all 5 slots are already known green/hinted.
  - **`[P2]` `rebus/engine.ts:153-167`:** Guard tap `#3+` so user continuation text isn't overwritten back to the `35%` prefix and `hintsUsed` isn't double-charged.
  - **`[P2]` `connections/engine.ts:267-276`:** Keep `3/4` cap on tap `#3+` without charging extra `hintsUsed`.
  - **`[P2]` `letter-wheel/engine.ts:511` & `word-search/engine.ts:373`:** Cycle across remaining unfound words on consecutive Hint taps.
  - Add `tests/puzzles/hint-quality.test.ts` locking all 5 contracts.
- [ ] **5C.5 — `[P1]` Vol. 5–10 Rebus Defect Remediation (`vol5..vol10ReplayBank.ts`):**
  - Fix all **15** `repeat` triple-stack Rebuses, **1** `crossed` shears mismatch (`v10-rb08-crossword`), **4** same-issue duplicate Rebuses, and **4** `NESTED_WORD` upgrades (plus verify Wordle Vault Guard & replay depth).
- [ ] **5C.6 — `[P2]` Tactile Foley & Desktop Keyboard Micro-Polish:**
  - Wire `reveal_pop` on chamber/word/region locks, throttled `pencil_stroke` on drags in `#27–#35`, `stamp_slam` on milestone locks, and `color_wash` on `DotToDotView`'s coloring phase.
  - Add `Delete` key unwind in `GoldenThreadView` (matching `Backspace`) and verify clean `Ctrl/Cmd+Z` handoff with Shell.

---

## Stage 5D — Issue No. 04 (*The Midnight Express Dining Car*) Live Launch Wiring

*Sources: `SPRINT5_ARCADE2_WAVE6_PLAN.md`, `SPRINT5_LIVING_WIT_AUDIT.md`, `SPRINT5_DIFFICULTY_RAMP_AUDIT.md`*

- [ ] **5D.1 — Canonical `public/puzzles/vol4/manifest.json` & Difficulty Metadata:**
  - Coordinate with PM/Content to resolve the shared `v4-p03-*` filename prefix (`v4-p03-clockwork-bridges.json` vs `v4-p03-dot-to-dot-locomotive.json`), emit `public/puzzles/vol4/manifest.json` opening on `p.01` `easy` with zero consecutive `spicy` pages, and stamp canonical `easy | medium | spicy` across all Vol. 4 payloads (normalizing `v4-p10`'s `"sharp"`).
- [ ] **5D.2 — Wire `src/puzzles/shared/vol4ReplayBank.ts` + `RAILS` Vault Guard:**
  - Connect Vol. 4 replay pools across all Vol. 4 views with `vaultWordGuard.ts` blocking `RAILS` (+ all 9 sibling anthology vault codes), and fix the 2 Vol. 4 Rebus layouts flagged in `SPRINT5_ARCADE2_WAVE6_PLAN.md`.
- [ ] **5D.3 — Stage 5D Definition of Done (Full Sprint 5 Certification Gate):**
  - `npx.cmd tsc --noEmit` (`0`), `npx.cmd vitest run tests/puzzles/ tests/contracts/contracts.test.ts` (`100%` pass), `npm.cmd run build` (`0` warnings, every JS chunk `< 500 kB`).
  - Zero-slop scan across `src/puzzles/` (excl. `coloring/`): `SUB12=0`, `TRUE_EMOJI=0`, `INPUT=0`.
  - Hand off clean raw evidence to PM for Red Team + Independent Real-Time Tester certification!

---

## Consolidated Impact Snapshot (Sprint 5 Total)

| Pillar | Sprint 4 Gold Baseline | After Sprint 5 Stages 5A–5D |
|---|---|---|
| **Registered Engines** | `35` (locked) | **`35` (locked — zero #36+)** |
| **Total Certified Boards Added** | — | **`+304` boards (`+168` Wave 5 + `+76` Pack #10 + `+60` Pack #11)** |
| **Initial Boot Chunk Delta (`index`)** | `459.87 kB` | **`+0 kB`** (5 dynamic lazy chunks, all `< 500 kB`) |
| **`localStorage` Save Footprint (100 pages)** | `~4.5 MB` (quota risk) | **`< 120 KB`** (`stripTransientUndoForSave`, full in-RAM Undo preserved) |
| **High Contrast Ink Reactivity** | `0/35` puzzle views | **`35/35` puzzle views (`1.39:1 -> 5.2:1` grid hairlines)** |
| **Living-World Wit Active Volumes** | Vol. 1 & Vol. 2 | **Vol. 1, Vol. 2, Vol. 3, Vol. 4 & Arcade I–II (`+16.3 KB` unlocked)** |
| **Monotonic Difficulty Ramps** | Arcade I `0/5`, Arcade II `8/9` | **Arcade I `5/5`, Arcade II `9/9`, Vol. 1–4 warm `easy` openers** |
| **Hint Quality & Non-Spoiler Contracts** | `35/35` wired (`1` Clues leak, `4` P2s) | **`35/35` spotless (`0` leaks, `0` silent no-ops, automated contract test)** |
