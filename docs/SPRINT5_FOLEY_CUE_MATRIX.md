# Sprint 5 Foley Cue Coverage Matrix & Tactile Audio Polish Plan (All 35 Engines)

**Author:** Puzzle Mechanic Director (Blue Team)  
**Audit Mode:** 100% Read-Only (Sprint 4 Gold Freeze compliant — zero modifications to `src/`, `tests/`, `public/`, or `vite.config.ts`).  
**Baseline Verified:** All **14** foley cues in `public/assets/audio/manifest.json` match `FoleyCueId` in `src/contracts/audio.ts` 1-to-1 with **`0` invalid cue references** (`INVALID_CUES = []`) and **`0` silent puzzle views** across all 35 engines.

---

## 1. Studio Cue Utilization Across All 35 Puzzle Views

| Foley Cue ID | Live Calls in `src/puzzles/` | Primary Role Today | Sprint 5 Opportunity |
| :--- | :---: | :--- | :--- |
| `ui_click` | `154` | Tabs, toggles, tool switches, switches | Healthy baseline |
| `page_flip` | `77` | Next Board, Reset, Shuffle | Healthy baseline |
| `pencil_tap` | `52` | Cell focus, pencil note toggles, grid taps | Align `BrassKakuroView` note toggles to `pencil_tap` |
| `error_thud` | `40` | Conflict/wrong guess/invalid move | Optional soft wall-bump in `MazeZipView` |
| `success_chime` | `36` | Puzzle solve / Pangram win | Healthy (100% of 35 engines covered!) |
| `hint_rustle` | `34` | Non-spoiler Hints | Healthy (100% of hint-capable engines covered!) |
| `key_backspace` | `33` | Backspace / erase digit/letter | Healthy |
| `dot_snap` | `18` | Dot-to-dot pins, bridges, tents, stars, loop edges | Healthy |
| `key_tap` | `15` | Paper keyboard typing | Healthy |
| `reveal_pop` | `14` | Word/group reveal micro-pops | **Underutilized in `#27–#35`!** Wire micro-satisfaction pops on completed Kakuro runs, satisfied Skyscraper clues, completed Nurikabe islands, and satisfied Filigree/Tents clues! |
| `pencil_stroke` | `10` | Dragging word search, nonogram, murdle, maze | **0/9 in Arcade Vol. 2 `#27–#35`!** Add throttled soft `pencil_stroke` (`volume: 0.45`) on drag-painting across `BrassFiligree`, `LanternTents`, `StarlightBattle`, `BrassHitori`, `BrassNurikabe`. |
| `stamp_slam` | `2` | Used ONLY in `BrassHitori` & `BrassNurikabe` | **Huge signature cue win!** Add `stamp_slam` on major tactile locks (Golden Thread Spangram completion, Connections tier lock, Brass Filigree loop close). |
| `color_wash` | `1` | `ColoringView` wash fill | Add to `DotToDotView` stained-glass wing coloring phase! |
| `dog_ear_fold` | `0` | Owned by Book Shell bookmarking | Keep Shell-exclusive (no puzzle-view drift). |

---

## 2. Spotlight: Arcade Vol. 2 (`#27–#35`) Foley Audit & Tactile Upgrades

All 9 brand-new Sprint 4 engines have **`0` silent handle actions** (`requestHint`, `undo`, `redo`, `reset` all emit foley) and **`12–24` foley calls** each:

| # | Engine View | Calls / Uniq | Active Cues | Sprint 5 Tactile Polish Opportunity |
| :-: | :--- | :---: | :--- | :--- |
| **27** | `BrassFiligreeView.tsx` | `12` / `7` (+1 dyn) | `dot_snap`, `error_thud`, `hint_rustle`, `page_flip`, `pencil_tap`, `success_chime`, `ui_click` | Add throttled `pencil_stroke` (`vol: 0.45`) on multi-edge drag sweeps + subtle `reveal_pop` when a numbered clue cell turns satisfied green. |
| **28** | `GoldenThreadView.tsx` | `24` / `7` | `dot_snap`, `error_thud`, `hint_rustle`, `page_flip`, `reveal_pop`, `success_chime`, `ui_click` | **Best-in-class foley (`24` calls)!** Optional upgrade: fire `stamp_slam` layered with `reveal_pop` when weaving the edge-to-edge **Golden Spangram**! |
| **29** | `BrassKakuroView.tsx` | `15` / `6` (+1 dyn) | `error_thud`, `hint_rustle`, `key_backspace`, `page_flip`, `success_chime`, `ui_click` | Align Pencil Note toggle from `ui_click` -> `pencil_tap` (parity with Sudoku/Calcudoku/Skyscrapers/Tectonic) + fire soft `reveal_pop` when an Across/Down run locks to its exact target sum! |
| **30** | `LanternTentsView.tsx` | `15` / `7` | `dot_snap`, `error_thud`, `hint_rustle`, `page_flip`, `pencil_tap`, `success_chime`, `ui_click` | Add `pencil_stroke` on drag-grass painting + subtle `reveal_pop` when a row/column clue reaches exact tent count! |
| **31** | `ClockworkSkyscrapersView.tsx` | `16` / `7` (+1 dyn) | `error_thud`, `hint_rustle`, `key_backspace`, `page_flip`, `pencil_tap`, `success_chime`, `ui_click` | Add subtle `reveal_pop` (`pitchRate: 1.08`) when an edge visibility clue turns satisfied Press Green. |
| **32** | `StarlightBattleView.tsx` | `14` / `7` | `dot_snap`, `error_thud`, `hint_rustle`, `page_flip`, `pencil_tap`, `success_chime`, `ui_click` | Add `pencil_stroke` (`vol: 0.4`) on multi-cell dot-mark drag sweeps + `reveal_pop` when a region hits exact `starsPerUnit`. |
| **33** | `ClockworkTectonicView.tsx` | `17` / `7` (+1 dyn) | `error_thud`, `hint_rustle`, `key_backspace`, `page_flip`, `pencil_tap`, `success_chime`, `ui_click` | Add subtle `reveal_pop` when a polyomino region completes validly (`1..k`). |
| **34** | `BrassHitoriView.tsx` | `12` / `7` | `dot_snap`, `error_thud`, `hint_rustle`, `page_flip`, `stamp_slam`, `success_chime`, `ui_click` | Already uses `stamp_slam` on shading! Add soft `pencil_stroke` on drag-marking consecutive cells. |
| **35** | `BrassNurikabeView.tsx` | `12` / `7` | `dot_snap`, `error_thud`, `hint_rustle`, `page_flip`, `stamp_slam`, `success_chime`, `ui_click` | Already uses `stamp_slam`! Add soft `pencil_stroke` on single-snapshot stream drag + `reveal_pop` when an island hits exact clue area. |

---

## 3. Classic & Arcade Vol. 1 Views (`#1–#26`) Summary Check

- **All 26 views (`#1–#26`)** emit `6–8` unique cues (`8–22` calls each) with `0` invalid cue IDs and `0` broken handle triggers (`silentHandles` flagged by static regex were verified to be intentional no-op stubs where `canUndo: false` or `canHint: false`, e.g., `ColoringView.requestHint`, `WordleView.undo/redo`, `ConnectionsView.undo/redo`, `HiddenPicturesView.undo/redo`, `WhatsWrongView.undo/redo`, `WordSearchView.undo/redo`, `LetterWheelView.undo`, `RebusView.undo`).
- **3 Tiny Classic Tactile Upgrades for Sprint 5:**
  1. `DotToDotView.tsx`: Fire `color_wash` during the post-trace stained-glass wing coloring phase (currently only `ColoringView` uses `color_wash`).
  2. `MazeZipView.tsx`: Fire a very soft (`volume: 0.35`) `error_thud` when a player drags squarely into a reef wall (currently silent).
  3. `ConnectionsView.tsx`: Layer `stamp_slam` (`volume: 0.55`) when a 4-word tier bar locks into place above the board.

---

## 4. Sprint 5 Audio Hygiene Guard (Binary DoD)
1. **Zero Invalid Cues:** Automated Vitest/static check confirms 100% of `onPlayFoley('...')` literals exist in `public/assets/audio/manifest.json`.
2. **Drag-Foley Rate Limit:** All Sprint 5 `pencil_stroke` drag cues only fire when a *new* cell changes state (`res.changed === true`), preventing audio spam on pointer jitter.
3. **Arcade 2 Micro-Celebration Parity:** All 9 Arcade Vol. 2 engines fire distinct tactile cues for tap, drag, conflict, milestone-lock (`reveal_pop` / `stamp_slam`), hint, reset, next-board, and solve.
