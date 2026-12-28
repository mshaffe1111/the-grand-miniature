# SPRINT 5 TEN-VOLUME BACK-COVER VAULT & COVER INTEGRITY AUDIT (`VOL. 01–10`)

**Author:** UI Director (`dceb3527-125e-4a39-a918-4c1cb2df6415`)  
**Status:** Read-Only Forensic Audit (Authored During Sprint 4 Gold Freeze — Zero `src/`/`tests/`/`public/`/`content/` Edits)  
**Scope Audited:** `src/shell/vaultContent.ts`, `content/vol1..vol10/margin-reactions-and-vault.json`, `src/shell/KeepsakeDrawer.tsx` (`GoldenEscapementStamp` + Vault Dial), and `src/shell/issueShelfCopy.ts` (`VERIFIED_SHELF_COVERS`).

---

## 1. Automated 10-Volume Vault Verification Matrix (`CHIME` → `MIRTH`)

Every one of our 10 serialized issues (`Vol. 01` through `Vol. 10`) was audited programmatically for **zero pre-crack password spoilers (`ST-12`)**, **exact 5-letter dial & `dialPosition` alignment**, **zero OS emojis / Gate T slop**, and **mobile `360×660` / `844×390` character length discipline**:

| Issue | Answer | Scrambled Dial & Seal Pos | Pre-Crack Spoilers (`ST-12`) | Title / Sub | Riddle Prompt / Hint | Max Seal Clue | Epilogue Stamp (`shortHeader`) | `fihReq` / Marg. Count | Emojis / Slop |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- | :---: | :---: |
| **Vol. 01** | `CHIME` | 5/5 Exact · `0` posErr | **0 (PASS)** | `33c` / `86c` | `86c` / `58c` | `67c` | `GOLDEN ESCAPEMENT` (`ESCAPEMENT`, 10c) | `13` / `13` | `0` / `0` |
| **Vol. 02** | `CHART` | 5/5 Exact · `0` posErr | **0 (PASS)** | `34c` / `86c` | `109c` / `63c` | `65c` | `GOLDEN ASTROLABE` (`ASTROLABE`, 9c) | **`11` / `11` (!)** | `0` / `0` |
| **Vol. 03** | `TEMPO` | 5/5 Exact · `0` posErr | **0 (PASS)** | `31c` / `86c` | `108c` / `72c` | `68c` | `GOLDEN NEEDLE` (**`13c` tight!**) | `12` / `12` | `0` / `0` |
| **Vol. 04** | `RAILS` | 5/5 Exact · `0` posErr | **0 (PASS)** | `32c` / `89c` | `110c` / `74c` | `68c` | `GOLDEN TICKET` (**`13c` tight!**) | `12` / `12` | `0` / `0` |
| **Vol. 05** | `PETAL` | 5/5 Exact · `0` posErr | **0 (PASS)** | `31c` / `90c` | `107c` / `60c` | `68c` | `MOON-ORCHID SEAL` (`MOON-ORCHID`, 11c) | `12` / `12` | `0` / `0` |
| **Vol. 06** | `FLARE` | 5/5 Exact · `0` posErr | **0 (PASS)** | `28c` / `93c` | **`126c`** / `66c` | `68c` | `GOLDEN FRESNEL` (`FRESNEL`, 7c) | `12` / `12` | `0` / `0` |
| **Vol. 07** | `WALTZ` | 5/5 Exact · `0` posErr | **0 (PASS)** | `30c` / `90c` | **`130c`** / `70c` | `69c` | `GOLDEN BATON` (**`12c` tight!**) | `12` / `12` | `0` / `0` |
| **Vol. 08** | `CRUMB` | 5/5 Exact · `0` posErr | **0 (PASS)** | `30c` / `94c` | **`133c`** / `66c` | `66c` | `GOLDEN CROISSANT` (`CROISSANT`, 9c) | `12` / `12` | `0` / `0` |
| **Vol. 09** | `CEDAR` | 5/5 Exact · `0` posErr | **0 (PASS)** | `30c` / `88c` | **`123c`** / `69c` | `69c` | `CRYSTAL SNOWGLOBE` (`SNOWGLOBE`, 9c) | `12` / `12` | `0` / `0` |
| **Vol. 10** | `MIRTH` | 5/5 Exact · `0` posErr | **0 (PASS)** | `35c` / `92c` | **`120c`** / `76c` | `68c` | `GOLDEN CAROUSEL` (`CAROUSEL`, 8c) | `12` / `12` | `0` / `0` |

### Key Headline Verdict
- **10/10 Spoiler-Free (`ST-12` PASS):** Zero pre-crack password leaks across every `vaultTitle`, `vaultSubtitle`, `riddlePrompt`, `riddleHint`, `dialNudges`, `brassSeals[].clueLine`, and `pageMarginalia`!
- **10/10 Dial Math Exact:** Every `scrambledDialOrder` permutes its exact 5-letter answer (never identical to the answer) with `0` `dialPosition` mismatches across all `50` brass seals (`5 × 10`).
- **10/10 Zero Emojis / Zero Gate-T Slop.**

---

## 2. Four Concrete Polish Catches Logged for Sprint 5

1. **`GoldenEscapementStamp` Inner Medallion SVG Clearance (`KeepsakeDrawer.tsx:177–238`):**
   - **Finding:** Inside `GoldenEscapementStamp`, the inner parchment circle has radius `r=28` (`51.5px` chord width at `y=45`). Currently `shortHeader` truncates only when `label.length > 13`, leaving `GOLDEN NEEDLE` (`13c`, Vol. 3), `GOLDEN TICKET` (`13c`, Vol. 4), and `GOLDEN BATON` (`12c`, Vol. 7) at `fontSize="6.6" letterSpacing="0.5"` (`~55–57px` wide — grazing the `r=28` circle border!).
   - **Sprint 5 Fix:** Shorten `shortHeader` consistently to single punchy nouns (`NEEDLE`, `TICKET`, `BATON`, matching `ESCAPEMENT`, `ASTROLABE`, `FRESNEL`, `CROISSANT`, `SNOWGLOBE`, `CAROUSEL`) OR step `fontSize` from `6.6` → `5.8` whenever `shortHeader.length > 10` — and cover `GoldenEscapementStamp` with our `getBBox()` SVG clip check!

2. **Mobile `360×660` & `844×390` Vault Dial Vertical Rhythm (`Vol. 06–10` Prompts `120–133c`):**
   - **Finding:** `Vol. 01` (`86c`) fits in 2–3 crisp lines above the 5-letter Brass Winding Tray; `Vol. 06–10` prompts (`120–133c`) wrap to 4–5 lines on `360×660` and push `Reset Dial` / `Riddle Nudge` below the fold on `844×390` Landscape!
   - **Sprint 5 Fix:**
     - Coordinate with Writer Director to trim `Vol. 06–10` `finalRiddle.prompt` strings to `<= 105` chars (3 crisp lines max at `360px`).
     - Tighten `.fb-vault-box` vertical gap (`10px → 6px`) and `.fb-vault-tray-slot` height (`36px → 32px`) strictly under `[data-viewport-mode='landscape']` so **Prompt + 5-Slot Tray + 5 Brass Seal Medallions + Reset/Nudge links** stay simultaneously visible in one `390px`-tall Landscape viewport with zero mid-dial scrolling!

3. **Vol. 02 Marginalia & `requiredPages` Drift (`11` vs Live `13`-Page Manifest):**
   - **Finding:** `content/vol2/margin-reactions-and-vault.json` still lists `fullIssueHonors.requiredPages: 11` and `11` `pageMarginalia` entries even though live `public/puzzles/vol2/manifest.json` has `13` pages. (`formatFullIssueHonorsLabel()` dynamically masks the UI tally to `13/13`, preventing visible breakage, but the 2 added Sprint 3 pages lack bespoke Vol. 2 marginalia!)
   - **Sprint 5 Fix:** Sync Vol. 2 `margin-reactions-and-vault.json` to `13` pages (`requiredPages: 13`, `MASTER NAVIGATOR 13/13`, + 2 missing `pageMarginalia` entries) alongside Vol. 4's `v4-p10-cross-wordle` alias & `v4-p13-rebus` marginalia!

4. **Cover Shelf Rollout Checklist (`Vol. 04–10` in `issueShelfCopy.ts` & `issue-shelf-copy.json`):**
   - Verified bundled today in `VERIFIED_SHELF_COVERS`: `vol1-cover.webp`, `vol2-cover.webp`, `vol3-cover.webp`, `arcade-cover.webp`, `arcade2-cover.webp` (`5/5` live, `0` speculative 404s).
   - For each subsequent Sprint (`Vol. 04` → `Vol. 10`), enforce one binary 3-step launch gate before flipping `published: true` in `library.json`:
     1. Register `'volN-cover-<slug>': './assets/art/volN-cover.webp'` in `VERIFIED_SHELF_COVERS` (`issueShelfCopy.ts`) ONLY after the asset is verified on disk (`>= 1200px` Ultra-HD).
     2. Add Issue No. `N` metadata to `content/shared/issue-shelf-copy.json` and sync `DEFAULT_ISSUE_PAGE_COUNTS.volN` + `margin-reactions-and-vault.json` `requiredPages` to match `manifest.pages.length`.
     3. Verify `ST-12` (`0` vault password leaks across locked stamps/copy) + `getBBox()` SVG clip check on the cracked `GoldenEscapementStamp`.
