# Sprint 5 Permanent No-Spoiler-On-Loss Law Audit (All 35 Engines)

**Author:** Puzzle Mechanic Director (Blue Team)  
**Audit Mode:** 100% Read-Only (Sprint 4 Gold Freeze compliant — zero modifications to `src/`, `tests/`, `public/`, or `vite.config.ts`).  
**Verdict:** **35/35 (`100%`) ZERO SPOILER LEAKS ON LOSS!** Zero engines contain `"Give Up"`, `"Reveal Solution"`, `"The answer was..."`, or unguessed-answer leaks on failure, and **7/7** fail-capable games offer a clean **`Try Again`** retry flow. One minor progress-bar quirk (`connections/engine.ts:286` returning `100%` on loss) is queued for a 1-line Sprint 5 polish.

---

## 1. Deep Verification Matrix — All 7 Fail-Capable Engines

| # | Engine & View | Secret Protected on Loss | Loss UX Copy & Retry Action | Verdict |
| :-: | :--- | :--- | :--- | :---: |
| 1 | **Wordle** (`WordleView.tsx:817-870`) | `activeEntry.word` & `activeEntry.definition` strictly gated behind `status === 'won'` | `"Secret Word Stays Locked — Out of presses — the secret word stays locked! Try again fresh."` + `Try Again` + `Skip to Another Word →` | **PASS (100%)** |
| 2 | **Hangman** (`HangmanView.tsx:990-1071`) | `visibleChar = isGuessed ? ch : ''` keeps every unguessed letter blank (vermilion underline only); `flavorNote` locked | `"Trapdoor sprung — tap Try Again below."` + `Try Again` + `Next Phrase →` | **PASS (100%)** |
| 3 | **Connections** (`ConnectionsView.tsx:914-977`) | All unsolved groups remain hidden in the 16-tile grid (zero category reveal!) | `"Out of mistakes — those decoys bit hard! Try again fresh."` + `Try Again` + `Next Board →` | **PASS (100%)** *(see minor `%` note below)* |
| 4 | **Mini Murdle** (`MurdleView.tsx:418-423, 839`) | `culprit` & `epilogue` strictly locked behind 3/3 correct accusation | `"That accusation doesn't hold up (N/3 match) — keep deducing or Try Again!"` in top Shell Context Strip | **PASS (100%)** |
| 5 | **Rebus** (`RebusView.tsx:1599`) | `acceptedAnswers` & `revealNote` strictly locked until solved; wrong guess shakes & nudges only | Non-spoiler retry nudge + unlimited tries + non-spoiler hint | **PASS (100%)** |
| 6 | **Brass Cross-Wordle** (`CrossWordleView.tsx:914-945`) | `solutionGrid` never revealed on out-of-swaps | Clean zero-spoiler loss prompt + `Try Again` + `Next Galley →` | **PASS (100%)** |
| 7 | **Clockwork Jumble** (`ClockworkJumbleView.tsx:55, 271, 958-996`) | `punchlineAnswer` & unsolved words strictly locked | `"Secret pun stays locked — tap Try Again fresh!"` + `Try Again` | **PASS (100%)** |

---

## 2. Remaining 28 Open-Deduction & Visual Engines (`#1–#35`)
- **Zero "Give Up / Reveal Solution" buttons** across all 28 remaining engines (`Mini Crossword`, `Classic Crossword`, `Nonogram`, `Word Search`, `Sudoku`, `Queens`, `Cryptogram`, `Codeword`, `Word Ladder`, `Maze & Zip`, `Letter Wheel`, `Coloring`, `Dot-to-Dot`, `What's Wrong`, `Spot the Difference`, `Hidden Pictures`, `Clockwork Bridges`, `Gilded Calcudoku`, `Lantern Gallery`, and all 9 Arcade Vol. 2 classics `#27–#35`).
- All `apply*Hint` methods provide strictly non-spoiler single-cell, single-letter, or directional nudges rather than dumping the full solution.

---

## 3. One Minor Sprint 5 Polish Catch (`connections/engine.ts:286`)
- **Finding:** `computeConnectionsProgressPercent()` in `src/puzzles/connections/engine.ts:286` currently reads:
  ```ts
  if (state.status === 'won' || state.status === 'lost') return 100;
  ```
  - This does **not** leak any answers or falsely fire `onSolved` (no false Page Stamp), **but** it reports `progressPercent = 100` to the Book Shell TOC on a *lost* Connections board (unlike `wordle/engine.ts:293`, which returns `0` on `lost`).
- **Exact Sprint 5 1-Line Fix:**
  ```ts
  if (state.status === 'won') return 100;
  return Math.min(99, Math.round((state.solvedGroupIds.length / Math.max(1, puzzle.groups.length)) * 100));
  ```
  So a player who solved 2 of 4 groups before running out of mistakes honestly sees `50%` progress (never `100%`) until they tap `Try Again` and win.

---

## 4. Binary Sprint 5 Regression Gate (DoD)
1. Keep existing zero-spoiler loss DOM tests green across `wordle.test.ts`, `hangman.test.ts`, `connections.test.ts`, `murdle.test.ts`, `cross-wordle.test.ts`, and `clockwork-jumble.test.ts`.
2. Add assertion in `tests/puzzles/connections.test.ts` verifying `computeConnectionsProgressPercent(lostState, puzzle) < 100` (equals actual solved-group percentage).
