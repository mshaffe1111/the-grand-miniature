# SPRINT 5 FOLEY AUDIO, HAPTICS & REDUCED-MOTION AUDIT

**Author:** UI Director (`dceb3527-125e-4a39-a918-4c1cb2df6415`)  
**Status:** Read-Only Forensic Audit (Authored During Final Sprint 4 Gold Freeze — Zero `src/`/`tests/`/`public/`/`content/` Edits)  
**Files Audited:** `src/audio/foleyEngine.ts`, `src/shell/PreferencesSheet.tsx`, `src/styles/book.css`.

---

## 1. Verified Strong Baseline (Sprint 4 Gold Master)
- **Zero-Synth Real Foley (`foleyEngine.ts:1–434`):** 100% pre-recorded loudness-normalized assets loaded from `./assets/audio/manifest.json` (`ST-02` & `ST-09` = `0` findings; zero `OscillatorNode`).
- **Safari `.ogg` → `.mp3` Fallback (`foleyEngine.ts:304–308`):** Automatic sibling `.mp3` decoding if a browser rejects `.ogg`.
- **Master Limiter & Polyphony Cap (`foleyEngine.ts:203–215, 355–366`):** `DynamicsCompressorNode` (`-1 dB`, `12:1` ratio) + 6-voice polyphony cap prevent clipping across rapid thumb typing.
- **Zero Native Form Inputs (`PreferencesSheet.tsx:159–186`):** Custom 5-pip ink volume slider (`role="slider"` + keyboard arrows + `−`/`+` steppers) + segmented `Sound On / Muted`, `Standard / Reduced` motion, and `Standard / High Contrast` ink controls.

---

## 2. Six Concrete Sprint 5 Upgrades (Code-Line Verified)

### A. `src/audio/foleyEngine.ts` (Reliability & Climax Protection)
1. **Eliminate First-Tap Silent Drop (`foleyEngine.ts:145–184`):**
   - **Finding:** `ensureManifestLoaded()` only begins on the first user gesture (`unlock()`), and `play()` returns silently while `!this.manifestLoaded` or before a cue decodes—meaning the player's very first `OPEN ISSUE` or `page_flip` tap produces silence.
   - **Sprint 5 Fix:** Fetch `manifest.json` lazily on app mount (network JSON only, zero `AudioContext` creation until user gesture, respecting browser autoplay policy), and when `play(cue)` triggers on an undecoded cue, play immediately if decoding resolves within `140ms`.
2. **Recover From Transient Offline Decode Failures (`foleyEngine.ts:270–297`):**
   - **Finding:** If `fetchAndDecodeVariant` returns empty during a momentary offline hiccup, `this.decodePromises.set(cue, job)` caches the resolved empty promise permanently—silencing that cue for the rest of the session.
   - **Sprint 5 Fix:** Delete `this.decodePromises.delete(cue)` whenever `buffers.length === 0` so the next user gesture cleanly retries once connectivity or SW cache is ready.
3. **iOS Safari `'interrupted'` State Auto-Resume (`foleyEngine.ts:149, 167`):**
   - **Finding:** iOS Safari transitions `AudioContext.state` to `'interrupted'` (not `'suspended'`) after screen lock, Control Center, or incoming calls.
   - **Sprint 5 Fix:** Resume whenever `ctx.state === 'suspended' || (ctx.state as string) === 'interrupted'` in `unlock()`, `play()`, and a lightweight `visibilitychange` listener.
4. **Priority Voice-Stealing & Drag Debounce (`foleyEngine.ts:355–366`):**
   - **Finding:** Rapid pointer dragging on Coloring, Dot-to-Dot, or Golden Thread can saturate `MAX_CONCURRENT_VOICES = 6` and cull active climax foley (`stamp_slam`, `success_chime`).
   - **Sprint 5 Fix:** Tag voices as `'hero'` (`stamp_slam`, `success_chime`, `vault_unlock`) vs `'tactile'` (`key_tap`, `pencil_stroke`, `ui_click`), cull oldest `'tactile'` voice first so hero victory cues are never clipped, and add a `45ms` per-cue minimum spacing guard on `pencil_stroke` / `pencil_tap`.

### B. `src/shell/PreferencesSheet.tsx` & `src/styles/book.css` (Comfort Polish)
5. **Continuous Volume-Pip Scrubbing + Audition Tick (`PreferencesSheet.tsx:168–172`):**
   - **Finding:** The 5-pip ink bar currently handles `onPointerDown` only (no smooth horizontal thumb scrub via `setPointerCapture` + `onPointerMove`), and adjusting volume gives no tactile audio audition feedback.
   - **Sprint 5 Fix:** Add pointer capture scrubbing across the 5 ink pips and fire a gentle `ui_click` preview cue on discrete step changes so players immediately hear their new volume level.
6. **Reduced-Motion Audit Across Sprint 4–5 Micro-Interactions (`book.css`):**
   - **Sprint 5 Verification:** Confirm every victory stamp bounce, vault dial spin, page-turn slide, and newly added Vol. 4–5 card transition collapses cleanly to an instant or `120ms` opacity dissolve under both `@media (prefers-reduced-motion: reduce)` and `.fb-root[data-reduced-motion='reduce']`.

---

## 3. Sprint 5 Binary Definition of Done
- **Unit Coverage (`tests/contracts/shell-components.test.ts` + new `shell-audio.test.ts`):** Verify `FoleyEngine` retries empty decode failures, never culls `'hero'` voices for `'tactile'` taps, handles `'interrupted'` iOS `AudioContext`, and debounces `pencil_stroke`.
- **Live Mobile Check (`390×844`):** Confirm volume slider supports single-tap, thumb-drag scrub, and keyboard arrows (`ArrowLeft`/`ArrowRight`) with zero native `<input>` elements (`ST-01` = `0`).
