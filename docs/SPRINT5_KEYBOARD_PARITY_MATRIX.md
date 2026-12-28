# Sprint 5 Desktop Keyboard Ergonomics Matrix — Arcade Vol. 2 (Games `#27–#35`)

**Author:** Puzzle Mechanic Director (Blue Team)  
**Audit Mode:** 100% Read-Only (Sprint 4 Gold Freeze compliant — zero modifications to `src/`, `tests/`, `public/`, or `vite.config.ts`).  
**Baseline Verdict:** **9/9 (`100%`)** of Games `#27–#35` ALREADY ship full desktop keyboard play (`ArrowUp/Down/Left/Right`, `defaultPrevented` double-fire guard, `metaKey`/`ctrlKey`/`altKey` guard, exact digit/mark/erase bindings, and zero `<input>` elements!).

---

## 1. Per-Game Keyboard Parity Matrix (`#27–#35`)

| # | Game View | `defaultPrevented` + Mod Guard | `Arrow` 4-Way Nav | Digits / Pad (`1–N`) | `Space` / `Enter` | `Backspace` / `Delete` | Secondary / Tool Hotkeys | Sprint 5 Polish Opportunity |
| :-: | :--- | :---: | :---: | :---: | :---: | :---: | :--- | :--- |
| **27** | `BrassFiligreeView.tsx` | **PASS** | **PASS** (wrap) | N/A (edge grid) | **PASS** (`Space`/`Enter` cycle edge) | **PASS** (`BS`/`Del` clear edge) | `Tab`/`O` H↔V orientation, `X` cross | Optional `Escape` to clear focus highlight |
| **28** | `GoldenThreadView.tsx` | **PASS** | **PASS** (wrap) | N/A (letter loom) | **PASS** (`Space` toggle tile, `Enter` submit) | `BS` only (**missing `Del`**) | `Escape` clear draft chain | Add `e.key === 'Delete'` alongside `Backspace` (1-line parity!) |
| **29** | `BrassKakuroView.tsx` | **PASS** | **PASS** | **PASS** (`1–9` + `PaperLogicPad`) | Unused | **PASS** (`BS`/`Del`/`0` clear) | `P`/`N` toggle Pencil Notes | Optional: bind `Space` to toggle Pencil Notes (desktop power-user habit) |
| **30** | `LanternTentsView.tsx` | **PASS** | **PASS** (wrap) | N/A (meadow grid) | **PASS** (`Space`/`Enter` cycle cell) | **PASS** (`BS`/`Del` clear) | `X`/`G` grass mark | **100% complete** |
| **31** | `ClockworkSkyscrapersView.tsx` | **PASS** | **PASS** | **PASS** (`1–size` + `PaperLogicPad`) | Unused | **PASS** (`BS`/`Del`/`0` clear) | `P`/`N` toggle Pencil Notes | Optional: bind `Space` to toggle Pencil Notes |
| **32** | `StarlightBattleView.tsx` | **PASS** | **PASS** (wrap) | N/A (region grid) | **PASS** (`Space`/`Enter` cycle cell) | **PASS** (`BS`/`Del` clear) | `X` dot mark | **100% complete** |
| **33** | `ClockworkTectonicView.tsx` | **PASS** | **PASS** | **PASS** (`1–maxRegionSize` + `PaperLogicPad`) | Unused | **PASS** (`BS`/`Del`/`0` clear) | `P`/`N` toggle Pencil Notes | Optional: bind `Space` to toggle Pencil Notes |
| **34** | `BrassHitoriView.tsx` | **PASS** | **PASS** (wrap) | N/A (shade grid) | **PASS** (`Space`/`Enter` cycle cell) | **PASS** (`BS`/`Del` clear) | `C` circle keep | Optional: add `X` alias alongside `C` for muscle-memory parity across marking games |
| **35** | `BrassNurikabeView.tsx` | **PASS** | **PASS** (wrap) | N/A (island grid) | **PASS** (`Space`/`Enter` cycle cell) | **PASS** (`BS`/`Del` clear) | `D`/`.` island dot | Optional: add `X` alias alongside `D`/`.` for muscle-memory parity |

---

## 2. Shell-Level vs. View-Level Keyboard Architecture Note (`Ctrl/Cmd+Z`)
- All 9 Arcade Vol. 2 views intentionally bail early when `e.metaKey || e.ctrlKey || e.altKey` is pressed so browser shortcuts (`Ctrl+R`, `Cmd+L`) are never hijacked.
- Because every puzzle view exposes `handle.undo()` and `handle.redo()` via `registerHandle`, **global `Ctrl/Cmd+Z` (Undo) and `Ctrl+Y` / `Cmd+Shift+Z` (Redo)** should live in ONE place inside the Book Shell (coordinate with Shell Engineer in Sprint 5 rather than duplicating 35 separate `Ctrl+Z` listeners!).

---

## 3. Binary Sprint 5 Keyboard Polish Gate (DoD)
1. `GoldenThreadView.tsx`: `Delete` works identically to `Backspace` (popping last draft tile with `key_backspace` foley).
2. `BrassKakuroView`, `ClockworkSkyscrapersView`, `ClockworkTectonicView`: `Space` toggles Pencil Notes cleanly alongside `P`/`N` (`e.preventDefault()` so page never scrolls).
3. All 9 views retain `defaultPrevented` guard (`0` double-fire with `PaperLogicPad`) and `0` native `<input>` elements.
