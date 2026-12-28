# Viral Originals & Spotlight Shelf UX/CSS Blueprint (`sprint-7-0.7.2` → `sprint-7-0.7.3`)

**Status:** Pre-Implementation UX & CSS Blueprint (Authored during `sprint-7-0.7.1` Code Freeze — **Zero `src/`, `public/`, `index.html`, or `tests/` edits made**)  
**Author:** UI Director — Book Shell & Mobile-First UI Engineer (Blue Team)  
**Grounded Contracts:**
- Writer Staging Copy: `content/shared/viral-originals-book-copy-staging.json`, `content/shared/prototype-lab-copy.json`, `content/shared/prototype-lab-copy-wave2.json`
- Mechanic Architecture: `docs/PROTOTYPE_LAB_WAVE2_ARCH.md`
- Active Shell Tokens & Breakpoints: `src/styles/book.css`, `src/shell/CoverView.tsx`, `src/shell/TocSheet.tsx`, `src/shell/GamePackShelf.tsx`, `src/shell/SolvedStampOverlay.tsx`, `src/ui/TrophyCabinetPanel.tsx`

---

## 0. Non-Negotiable Viewport & Taste Invariants

Every component in `0.7.2` and `0.7.3` MUST preserve our locked Studio Taste & Mobile-First laws across all four target viewports:

| Viewport | Mode Token (`data-viewport-mode`) | `.fb-toc` Spine | `.fb-hub-body` Inner Width | Hard Invariants |
|---|---|---|---|---|
| **Mobile Portrait Tight** (`360×660`) | `portrait-tight` | `12px` | **`324px`** (`360 - 12 - 24`) | `scrollWidth <= 360`, `0px` overlap, all tap targets `>= 44×44px`, all CSS fonts `>= 13px` |
| **Mobile Portrait Standard** (`390×844`) | `portrait` | `12px` | **`354px`** (`390 - 12 - 24`) | Single-row 5-tab filter, `0px` Dog-Ear overlap, full-bleed book page feel |
| **Mobile Landscape** (`844×390`) | `landscape` | `12px` | **`808px`** (`844 - 12 - 24`) | Zero vertical card crushing (`>= 220px` card shelf height), inline single-row bars |
| **Desktop** (`1280×800+`) | `desktop` | `20px` | **`960px`** (`1040 - 20 - 60`) | Open collector folio spread, keyboard focus rings, zero SaaS card clutter |

**Permanent Banned Patterns (`ST-01` through `ST-12`):**
- Zero native `<input>` inside active puzzle play (`[data-gallery-search="true"]` strictly on Gallery).
- Zero `"Bonus"` wording anywhere in badges, CTAs, victory ribbons, or share footers.
- Zero OS emojis (`★`, `✦`, `▸`, `→`, `✓`, `◎`, `×` Unicode/SVG typographic glyphs ONLY).
- Zero `border-radius: 999px` plastic pills, zero `< 13px` CSS font sizes, zero `100vh`, zero root-relative `/assets/` leaks, zero Vault password spoilers (`ST-12`), zero solution spoilers on failure OR in `Share Result` text.

---

## 1. `sprint-7-0.7.2` — 8-Game Prototype Lab Shell Updates

### 1.1 `vite.config.ts` 3-Chunk Lazy Split Coordination (`+0.00 kB` Initial Boot)
Aligned 1:1 with `docs/PROTOTYPE_LAB_WAVE2_ARCH.md`, UI Director updates `vite.config.ts` `manualChunks` on `0.7.2` unfreeze to replace the single `prototypes-lab` rule (and remove the legacy dead `prototype-lab` block) with 3 ordered matchers:
1. `prototypes-lab-wave2` (`~65–74 kB`): `wave2Stage.tsx`, `PrototypeRuleDiagramsWave2.tsx`, `BitCascadePrototype.tsx`, `SumTwinPrototype.tsx`, `StrideSortPrototype.tsx`, `OrthoTwinsPrototype.tsx`, Wave 2 engines, `content/shared/prototype-lab-boards-wave2.json`.
2. `prototypes-lab-wave1` (`~66–72 kB`): `wave1Stage.tsx`, `PrototypeRuleDiagramsWave1.tsx`, `TwinPressPrototype.tsx`, `BrassTensionPrototype.tsx`, `SelfCountPrototype.tsx`, `LeapSpellPrototype.tsx`, Wave 1 engines, `content/shared/prototype-lab-boards.json`.
3. `prototypes-lab` (`~28–34 kB`): `PrototypeLabView.tsx`, `types.ts`, `prototypeLabCatalog.ts`, `prototype-lab-copy.json`, `prototype-lab-copy-wave2.json`.

**Build Gate:** Every chunk `<= 95 kB` (zero chunks `>= 500 kB`), `dist/assets/index-*.js < 360 kB`, `BAD_LAZY_PRELOADS = 0`, `DIST_ROOT_LEAKS = 0`.

### 1.2 `src/shell/CoverView.tsx` — Cover Bottom Utility Launcher
- **Placement:** Remains inside `.fb-cover-update-row` alongside `<UpdateCheckControl />` (keeping `.fb-cover-utility-row`'s 4 items `All Books · Trophies · Comfort · Sound` completely uncluttered and preserving 100% of the Brass Pocket Watch hero art height on `360×660`).
- **Exact Pixel Math (`360px` Tight vs `390px+`):**
  - Available width in `.fb-cover-update-row` at `360px`: `328px` (`16px` L/R padding).
  - `<UpdateCheckControl />` (`Check for Updates` at `13px`): `~116px`. Gap: `12px`. Remaining budget for Lab button: **`200px`**.
  - `"✦ Prototype Lab · 8 Originals"` at `13.5px` Fraunces `800` measures `~202px` — **2px over budget on `360px`** if unguarded, risking line wrap or overlap with `Check for Updates`!
  - **Responsive Dual-Span Solution (zero text truncation, zero `< 13px` font, single `44px` row everywhere):**
    ```tsx
    <button
      type="button"
      data-testid="cover-prototype-lab-btn"
      className="fb-btn fb-cover-lab-link"
      aria-label="Open Prototype Lab — 8 Originals: Twin-Press, Brass Tension, Self-Count, Leap-Spell, Bit-Cascade, Sum-Twin, Stride-Sort, Ortho-Twins"
      onClick={() => {
        onPlayClick?.();
        onOpenPrototypeLab();
      }}
    >
      <span aria-hidden="true">✦</span>
      <span className="fb-cover-lab-label-full">Prototype Lab · 8 Originals</span>
      <span className="fb-cover-lab-label-tight" aria-hidden="true">Prototype Lab (8)</span>
    </button>
    ```
  - **CSS Rules (`src/styles/book.css`):**
    ```css
    .fb-cover-lab-label-tight {
      display: none;
    }

    /* At 360px tight (<=380px): 136px + 12px gap + 116px Update = 264px <= 328px (64px spare!) */
    .fb-root[data-viewport-mode='portrait-tight'] .fb-cover-lab-label-full {
      display: none;
    }
    .fb-root[data-viewport-mode='portrait-tight'] .fb-cover-lab-label-tight {
      display: inline;
    }
    ```
  - **Result:**
    - `360×660`: `✦ Prototype Lab (8)` | `Check for Updates` (`264px <= 328px`, **`64px` spare**, `44px` single row, `colOverlapPx: 0`, `updOverlapPx: 0`).
    - `390×844`: `✦ Prototype Lab · 8 Originals` | `Check for Updates` (`330px <= 358px`, **`28px` spare**, `44px` single row).
    - `844×390` & `1280×800`: `✦ Prototype Lab · 8 Originals` | `Check for Updates` (generous margin).

### 1.3 `src/shell/TocSheet.tsx` — Gallery Top `Prototype Lab · 8 Originals` Banner Strip
- **Placement:** Directly beneath `.fb-game-finder-subbar` (`Puzzle Books · 36 Books · 2,084 Puzzles`) and above `.fb-gallery-search-row` (`Search 36 puzzle books…`).
- **Editorial Craft Design (Frameless Brass-Rule Band — Zero Card Clutter):**
  - Upgrade `.fb-proto-lab-strip` from a 1-row `white-space: nowrap` strip (which hid game names below `720px`) to a **clean, self-contained 2-tier typographic ledger strip** so players on **Mobile Portrait (`360×660` & `390×844`)** immediately see all 8 original titles in a crisp 2-line preview WITHOUT horizontal overflow or ellipsis truncation!
  - **Exact Markup:**
    ```tsx
    {onOpenPrototypeLab && (
      <button
        type="button"
        data-testid="toc-prototype-lab-btn"
        className="fb-btn fb-proto-lab-strip"
        aria-label="Open Prototype Lab — 8 Originals: Twin-Press, Brass Tension, Self-Count, Leap-Spell, Bit-Cascade, Sum-Twin, Stride-Sort, Ortho-Twins"
        onClick={() => {
          onPlayClick?.();
          onOpenPrototypeLab();
        }}
      >
        <span className="fb-proto-lab-head">
          <span className="fb-proto-lab-kicker">✦ Prototype Lab</span>
          <span className="fb-proto-lab-sep" aria-hidden="true">·</span>
          <span className="fb-proto-lab-count">8 Originals</span>
          <span className="fb-proto-lab-cta" aria-hidden="true">Play ▸</span>
        </span>
        <span className="fb-proto-lab-roster" data-testid="toc-prototype-lab-roster">
          <span className="fb-proto-lab-row">
            Twin-Press<span className="fb-proto-dot" aria-hidden="true">·</span>Brass Tension
            <span className="fb-proto-dot" aria-hidden="true">·</span>Self-Count
            <span className="fb-proto-dot" aria-hidden="true">·</span>Leap-Spell
          </span>
          <span className="fb-proto-lab-row">
            Bit-Cascade<span className="fb-proto-dot" aria-hidden="true">·</span>Sum-Twin
            <span className="fb-proto-dot" aria-hidden="true">·</span>Stride-Sort
            <span className="fb-proto-dot" aria-hidden="true">·</span>Ortho-Twins
          </span>
        </span>
      </button>
    )}
    ```
  - **Exact `360px` Pixel Math (`324px` inner width -> `308px` inside `8px` L/R padding):**
    - **Header Row (`fb-proto-lab-head`):** `✦ Prototype Lab` (`126px`) + `·` (`8px`) + `8 Originals` (`76px`) + `Play ▸` (`48px`) = **`258px <= 308px`** (`50px` spare!).
    - **2-Line Roster (`fb-proto-lab-roster`, `font-size: 13px`, `letter-spacing: -0.025em`, `.fb-proto-dot { margin: 0 3px; }`):**
      - Line 1 (`Twin-Press·Brass Tension·Self-Count·Leap-Spell`): `~284px <= 308px` (**`24px` spare** on `360px`!).
      - Line 2 (`Bit-Cascade·Sum-Twin·Stride-Sort·Ortho-Twins`): `~282px <= 308px` (**`26px` spare** on `360px`!).
    - **Total Banner Height on Portrait:** `~68px` (compact, unmistakable, `>= 44px` hit target, zero scrolling impact).
    - **Mobile Landscape (`844×390`):** Collapse `.fb-proto-lab-roster` into a single compact inline line right between `8 Originals` and `Play ▸` (`height: 44px` flat — protecting the horizontal card shelf's vertical budget!) with `fb-proto-lab-strip { flex-direction: row; padding: 4px 10px; }` and `fb-proto-lab-roster` hidden below `920px` in Landscape (or shown as 1 inline muted tag `"Wave I & II · 40 Boards"` so Landscape stays `44px` tall!).
    - **Desktop (`1280×800`, `960px` inner width):** Single spacious `46px` horizontal strip (`fb-proto-lab-head` + inline single-line roster of all 8 names separated by brass middots + `Play ▸` right-aligned) — total width `~835px <= 940px`.
  - **CSS Specification (`src/styles/book.css`):**
    ```css
    .fb-proto-lab-strip {
      width: 100%;
      max-width: 100%;
      min-height: 44px;
      padding: 7px 8px;
      margin: 2px 0 6px;
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: 4px;
      border-top: 1.5px solid rgba(154, 114, 40, 0.56);
      border-bottom: 1.5px solid rgba(154, 114, 40, 0.56);
      background: linear-gradient(
        90deg,
        rgba(240, 184, 65, 0.14) 0%,
        rgba(255, 253, 248, 0.78) 55%,
        rgba(27, 107, 110, 0.08) 100%
      );
      color: var(--ink);
      text-align: left;
      box-sizing: border-box;
      overflow: hidden;
    }

    .fb-proto-lab-head {
      display: flex;
      align-items: center;
      gap: 6px;
      width: 100%;
      min-width: 0;
    }

    .fb-proto-lab-roster {
      display: flex;
      flex-direction: column;
      gap: 1px;
      width: 100%;
      min-width: 0;
      font-family: var(--font-ui);
      font-size: 13px;
      line-height: 1.28;
      color: var(--graphite);
      letter-spacing: -0.025em;
    }

    .fb-proto-lab-row {
      display: block;
      white-space: nowrap;
      overflow: hidden;
    }

    .fb-proto-dot {
      display: inline-block;
      margin: 0 3px;
      color: rgba(154, 114, 40, 0.72);
    }

    /* Short Landscape (844x390): keep strictly 1 row (44px) so card shelf stays >= 220px tall */
    .fb-root[data-viewport-mode='landscape'] .fb-proto-lab-strip {
      flex-direction: row;
      align-items: center;
      padding: 0 10px;
      margin: 2px 0 4px;
    }
    .fb-root[data-viewport-mode='landscape'] .fb-proto-lab-roster {
      display: none;
    }

    /* Desktop (1280x800+): spacious single-band showcase */
    .fb-root[data-viewport-mode='desktop'] .fb-proto-lab-strip {
      padding: 8px 14px;
    }
    .fb-root[data-viewport-mode='desktop'] .fb-proto-lab-roster {
      flex-direction: row;
      flex-wrap: nowrap;
      gap: 0;
      letter-spacing: -0.005em;
    }
    .fb-root[data-viewport-mode='desktop'] .fb-proto-lab-row + .fb-proto-lab-row::before {
      content: '·';
      margin: 0 6px;
      color: rgba(154, 114, 40, 0.72);
    }

    /* High Contrast Ink AAA */
    .fb-root[data-high-contrast='true'] .fb-proto-lab-strip {
      background: #FFFFFF;
      border-color: var(--ink);
    }
    .fb-root[data-high-contrast='true'] .fb-proto-lab-kicker,
    .fb-root[data-high-contrast='true'] .fb-proto-lab-roster {
      color: var(--ink);
    }
    ```
  - **Lifecycle Note (`0.7.2` → `0.7.3`):** Once `K` originals are promoted to full 50-board Featured Books in `0.7.3`, the Prototype Lab strip automatically reflects remaining unpromoted lab prototypes (`8 - K` Originals, or retires cleanly when `K === 8` or switches to Wave III candidates), while promoted winners graduate into the **`★ Only Here — Original Puzzles`** Spotlight Shelf!

---

## 2. `sprint-7-0.7.3` — Promoted 50-Board Featured Books (`★ Only Here` Spotlight Shelf)

### 2.1 Data Contract Extension (`gameModeCatalog.ts` & `TocSheet.tsx`)
When `K` prototypes (`K ∈ 1..8`) graduate into canonical 50-board Books of Puzzles:
- Extend `SimpleGameCategory` in `src/shell/gameModeCatalog.ts`:
  ```ts
  export type SimpleGameCategory = 'all' | 'originals' | 'word' | 'logic' | 'visual';
  ```
- Extend `PlainEnglishGameMeta` with one boolean flag sourced directly from `content/shared/viral-originals-book-copy-staging.json -> bookCatalogEntries`:
  ```ts
  /** True for promoted Grand Miniature originals featured in the ★ Only Here spotlight shelf */
  isOriginal?: boolean;
  /** Optional 1-line cover/shelf tagline from viral-originals-book-copy-staging.json */
  coverTagline?: string;
  ```
- **Clean Partitioning:** Every promoted original keeps BOTH its discipline category (`'logic'` or `'word'`) AND `isOriginal: true`.
  - Filtering `All` shows `36 + K` books (`★ Only Here` Spotlight Shelf at top + `Classic Books (36)` directly below — **zero duplicate cards**!).
  - Filtering `Originals` shows strictly the `K` promoted originals in the main grid (Spotlight wrapper hidden so they aren't rendered twice!).
  - Filtering `Word` / `Logic` / `Visual` or using Search shows every matching book (promoted originals retain their crisp engraved `ONLY HERE` brass micro-stamp so they still stand out inside `Logic` / `Word`!).

### 2.2 Exact Placement & Frameless Editorial Styling of the **`★ Only Here — Original Puzzles`** Spotlight Shelf
- **Placement inside `TocSheet.tsx` (`data-browse-mode="by-game"`):**
  1. `.fb-game-finder-subbar` (`Puzzle Books · {36+K} Books · {total} Puzzles · {done} Done` + `Next Unsolved ▸`)
  2. `.fb-gallery-search-row` (`Search {36+K} puzzle books…`)
  3. `.fb-game-category-bar` (**5-Tab Single-Row Filter Strip:** `All · Originals · Word · Logic · Visual`)
  4. **`<section className="fb-originals-spotlight" data-testid="toc-originals-spotlight">` (Rendered when `simpleCategory === 'all' && searchQuery.trim() === '' && promotedOriginals.length > 0`):**
     - **Above the Classic 36 Books**, stealing immediate first-fold focus without boxing the page in SaaS chrome!
  5. Optional remaining Prototype Lab strip (only if unpromoted lab games remain — compact 1-line link tucked cleanly below the Spotlight Shelf so promoted 50-board Originals hold visual primacy!).
  6. Engraved hairline divider (`Classic Puzzle Books · 36`) + the 36-book `.fb-game-finder-grid`.

- **Aesthetic Craft (100% Aligned with `studio-taste-training` — Zero Bubbles, Blocks, or Blotches):**
  - **Frameless Engraved Editorial Folio Band:** NO rounded dark box, NO drop-shadow card-inside-a-card, NO neon badges, NO `border-radius: 999px` pill tags.
  - Anchored by a **double antique-brass architectural top rule** (`border-top: 2px solid #9A7228` + `1px` inner hairline `3px` below via `box-shadow: inset 0 4px 0 -3px rgba(154, 114, 40, 0.42)`), a subtle sunlit archival parchment tint (`linear-gradient(180deg, rgba(240, 184, 65, 0.13) 0%, rgba(251, 246, 232, 0.55) 68%, transparent 100%)`), and a hairline brass bottom rule (`1.5px solid rgba(154, 114, 40, 0.42)`).
  - **Header Typography (Verbatim from `viral-originals-book-copy-staging.json -> spotlightShelf`):**
    - Title (`h3.fb-originals-title`): **`★ Only Here — Original Puzzles`** (`Fraunces 800`, `16px` Portrait / `18px` Desktop, `#1C1B19` ink with `#9A7228` brass `★` glyph).
    - Subtitle (`p.fb-originals-subtitle`): **`Brand-new tactile puzzles invented exclusively for The Grand Miniature.`** (`IBM Plex Sans 500`, `13px`, `var(--graphite)`, max 2 lines on `360px`, 1 line on Desktop).
  - **Card Signature (`article.fb-game-finder-card[data-original="true"]`):**
    - Reuses `.fb-game-finder-card`'s live procedural `PuzzleStagePreview` + title + `50 puzzles` plate + metallic `TrophyTierPip` so visual parity with the 36 classics is seamless, elevated with three restrained museum touches:
      1. **Gilded Top Rule (`3.5px solid #B8860B`):** Warm antique-gold bar along the top edge.
      2. **Engraved `ONLY HERE` Brass Corner Mark (`.fb-original-stamp`):** Flat small-caps `13px` (`font-size: 13px; letter-spacing: 0.04em; font-weight: 800; color: #6E4A10; border-bottom: 1.5px solid rgba(154, 114, 40, 0.65);`) replacing the generic `LOGIC`/`WORD` tag on the card kicker row (or paired cleanly as `★ ONLY HERE` — zero pill background, zero `border-radius: 999px`!).
      3. **Warm Sunlit Vellum Card Ground (`#FFFBF0`):** Subtle `4%` warmer ivory ground than the `#FFFDF8` classic cards, cleanly reverting to `#FFFFFF` with `2px solid #1C1B19` border in High-Contrast Ink mode.

- **Viewport-Adaptive Spotlight Geometry (Handles `K = 1` through `K = 8` Gracefully):**

| Viewport | `K = 1` | `K = 2..4` | `K = 5..8` |
|---|---|---|---|
| **Mobile Portrait (`360×660` & `390×844`)** | 1 full-width horizontal featured book plate (`116px` tall: `108px` preview left + title, pitch, `50 puzzles` right) | **2-column Spotlight Grid** (`repeat(2, minmax(0, 1fr))`, `gap: 8px`) — zero horizontal swipe friction, classic books start right below | **Horizontal Scroll-Snap Showcase** (`grid-auto-flow: column; grid-auto-columns: 156px; overflow-x: auto; scroll-snap-type: x mandatory;`) — reveals 2 cards + peeking edge of card #3 (`210px` total height so Classic Books stay 1 flick away!) |
| **Mobile Landscape (`844×390`)** | **Zero stacked spotlight header!** Promoted Originals pin directly to the **front (left)** of `.fb-game-finder-grid`'s horizontal shelf (`flex: 0 0 184px`) with an engraved vertical `32px` brass colophon divider (`★ ONLY HERE`) separating Originals from the 36 Classics — keeping `100%` of the `245px` shelf height! | Same inline left-pinned showcase + vertical brass colophon divider | Same inline left-pinned showcase + vertical brass colophon divider |
| **Desktop (`1280×800+`)** | Wide horizontal featured folio banner (`max-width: 520px`) | **Single balanced 2–4 column row** (`repeat(auto-fit, minmax(210px, 1fr))`, `gap: 14px`) | **Clean 4-column × 2-row Showcase** (`repeat(4, minmax(0, 1fr))`, `gap: 14px`) |

- **Spotlight Shelf CSS Specification (`src/styles/book.css`):**
  ```css
  .fb-originals-spotlight {
    position: relative;
    width: 100%;
    max-width: 100%;
    box-sizing: border-box;
    margin: 6px 0 10px;
    padding: 10px 0 12px;
    border-top: 2px solid #9A7228;
    border-bottom: 1.5px solid rgba(154, 114, 40, 0.45);
    box-shadow: inset 0 4px 0 -3px rgba(154, 114, 40, 0.45);
    background: linear-gradient(
      180deg,
      rgba(240, 184, 65, 0.13) 0%,
      rgba(251, 246, 232, 0.52) 72%,
      transparent 100%
    );
  }

  .fb-originals-head {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 0 2px 8px;
  }

  .fb-originals-title {
    margin: 0;
    font-family: var(--font-display);
    font-size: 16px;
    font-weight: 800;
    line-height: 1.2;
    color: var(--ink);
    letter-spacing: -0.01em;
  }

  .fb-originals-star {
    color: #9A7228;
    margin-right: 4px;
  }

  .fb-originals-subtitle {
    margin: 0;
    font-family: var(--font-ui);
    font-size: 13px;
    line-height: 1.32;
    color: var(--graphite);
  }

  /* K = 2..4 Portrait Grid (zero swipe friction) */
  .fb-originals-grid {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }

  /* K = 5..8 Portrait Peek Carousel (prevents pushing Classic 36 Books too far down) */
  .fb-originals-grid[data-layout='carousel'] {
    display: grid;
    grid-auto-flow: column;
    grid-template-columns: none;
    grid-auto-columns: 156px;
    overflow-x: auto;
    overflow-y: hidden;
    scroll-snap-type: x mandatory;
    -webkit-overflow-scrolling: touch;
    padding-bottom: 4px;
    scrollbar-width: thin;
  }
  .fb-originals-grid[data-layout='carousel'] > li {
    scroll-snap-align: start;
  }

  .fb-game-finder-card[data-original='true'] {
    background: #FFFBF0;
    border-color: rgba(154, 114, 40, 0.56);
    border-top: 3.5px solid #B8860B;
  }

  .fb-original-stamp {
    font-family: var(--font-ui);
    font-size: 13px;
    font-weight: 800;
    letter-spacing: 0.03em;
    color: #6E4A10;
    border-bottom: 1.5px solid rgba(154, 114, 40, 0.58);
    line-height: 1.1;
    white-space: nowrap;
  }

  /* Desktop (1280x800+): spacious 4-column showcase */
  .fb-root[data-viewport-mode='desktop'] .fb-originals-spotlight {
    padding: 12px 12px 14px;
    margin: 8px 0 14px;
  }
  .fb-root[data-viewport-mode='desktop'] .fb-originals-title {
    font-size: 18px;
  }
  .fb-root[data-viewport-mode='desktop'] .fb-originals-grid,
  .fb-root[data-viewport-mode='desktop'] .fb-originals-grid[data-layout='carousel'] {
    grid-auto-flow: row;
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    overflow-x: visible;
    gap: 14px;
  }

  /* Landscape (844x390): inline vertical brass colophon divider inside single horizontal shelf */
  .fb-root[data-viewport-mode='landscape'] .fb-originals-spotlight {
    display: none;
  }
  .fb-originals-landscape-divider {
    display: none;
  }
  .fb-root[data-viewport-mode='landscape'] .fb-originals-landscape-divider {
    flex: 0 0 32px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-left: 1.5px solid rgba(154, 114, 40, 0.55);
    border-right: 1px solid rgba(154, 114, 40, 0.28);
    background: rgba(240, 184, 65, 0.12);
    writing-mode: vertical-rl;
    transform: rotate(180deg);
    font-family: var(--font-display);
    font-size: 13px;
    font-weight: 800;
    letter-spacing: 0.06em;
    color: #6E4A10;
    white-space: nowrap;
  }

  /* High Contrast Ink AAA */
  .fb-root[data-high-contrast='true'] .fb-originals-spotlight,
  .fb-root[data-high-contrast='true'] .fb-game-finder-card[data-original='true'] {
    background: #FFFFFF;
    border-color: var(--ink);
    box-shadow: none;
  }
  .fb-root[data-high-contrast='true'] .fb-original-stamp,
  .fb-root[data-high-contrast='true'] .fb-originals-star {
    color: var(--ink);
    border-bottom-color: var(--ink);
  }
  ```

---

### 2.3 Single-Row 5-Tab Filter Strip (`All · Originals · Word · Logic · Visual`) — Guaranteed `0px` Overflow at `360px`

#### Why Naive `repeat(5, 1fr)` Fails at `360px`
At `360×660`, `.fb-hub-body` inner width is exactly **`324px`**. Dividing `324px` into 5 equal `1fr` columns (`gap: 4px`) gives only **`61.6px` per tab**. At our locked `>= 13px` minimum CSS font size (`TINY_CSS_FONT_HITS === 0`), **`Originals (8)`** measures **`~80px`** — overflowing `61.6px` by **`18.4px`** and causing clipping or horizontal scroll!

#### Bulletproof Solution: Proportional Flex + Two-Tier Engraved `44px` Tab on `portrait-tight`
1. **Replace rigid `repeat(4, 1fr)` with proportional `display: flex; justify-content: space-between; width: 100%;`:** Every tab receives the width its label actually needs instead of starving `Originals` while giving excess blank width to `All`.
2. **At `portrait-tight` (`360px` / `<= 380px`):** Stack the label above its count cleanly inside the **exact same `44px` tab height** (`flex-direction: column; gap: 0; line-height: 1.12;`) — keeping **BOTH** label and count strictly **`13px`** (`>= 13px` floor!) and **every tap target `>= 44×44px`**!
3. **At `portrait` (`390px+`), `landscape` (`844×390`), and `desktop` (`1280×800`):** Inline single-line `flex-direction: row` (`All (44) · Originals (8) · Word (16) · Logic (22) · Visual (6)`).

#### Exact Horizontal Pixel Budget Verification

| Tab | `360px` (`portrait-tight`, 2-tier `44px` tall, `13px`) | `390px` (`portrait`, 1-line inline, `13px`, `-0.02em`) | `844×390` & `1280×800` (`14px` inline) |
|---|---|---|---|
| `All` / `(44)` | `44px` (min-width lock) | `46px` | `66px` |
| `Originals` / `(8)` | `68px` | `80px` | `104px` |
| `Word` / `(16)` | `48px` | `60px` | `80px` |
| `Logic` / `(22)` | `48px` | `60px` | `80px` |
| `Visual` / `(6)` | `52px` | `58px` | `78px` |
| **Total Width** | **`260px` (+ 4×2px gaps = `268px`)** | **`304px` (+ 4×4px gaps = `320px`)** | **`408px` (+ 4×12px gaps = `456px`)** |
| **Available Width** | **`324px`** | **`354px`** | **`808px` / `960px`** |
| **Spare Margin** | **`+56px` spare (`0px` overflow!)** | **`+34px` spare (`0px` overflow!)** | **`+352px` / `+504px` spare** |

#### Exact CSS Specification (`src/styles/book.css`)
```css
/* 5-Tab Filter Strip (All · Originals · Word · Logic · Visual) — 1 clean row even at 360px! */
.fb-game-category-bar {
  display: flex;
  align-items: stretch;
  justify-content: space-between;
  gap: 2px;
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
  border-top: 1px solid rgba(154, 114, 40, 0.28);
  border-bottom: 1.5px solid rgba(154, 114, 40, 0.38);
  flex-shrink: 0;
  overflow: hidden;
}

.fb-game-cat-tab {
  flex: 1 1 auto;
  min-width: 44px;
  min-height: 44px;
  padding: 2px 4px;
  border: none;
  border-bottom: 2.5px solid transparent;
  background: transparent;
  color: var(--graphite);
  font-family: var(--font-ui);
  font-size: 13px;
  font-weight: 700;
  letter-spacing: -0.02em;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
}

/* Originals tab receives warm antique-brass ink emphasis (WCAG-AA >= 5.8:1 on parchment) */
.fb-game-cat-tab[data-testid='toc-cat-originals'] {
  color: #6E4A10;
}

.fb-game-cat-tab[data-active='true'] {
  color: var(--ink);
  border-bottom-color: var(--vermilion);
}

/* 360px portrait-tight: clean two-tier engraved tab inside the exact 44px height (56px horizontal spare!) */
.fb-root[data-viewport-mode='portrait-tight'] .fb-game-cat-tab {
  flex-direction: column;
  gap: 0;
  line-height: 1.12;
  padding: 3px 3px;
}
.fb-root[data-viewport-mode='portrait-tight'] .fb-game-cat-tab .fb-hub-filter-count {
  font-size: 13px;
  font-weight: 500;
  opacity: 0.78;
}

/* Landscape & Desktop: spacious left-aligned single-line bar */
.fb-root[data-viewport-mode='desktop'] .fb-game-category-bar,
.fb-root[data-viewport-mode='landscape'] .fb-game-category-bar {
  justify-content: flex-start;
  gap: 12px;
}
.fb-root[data-viewport-mode='desktop'] .fb-game-cat-tab,
.fb-root[data-viewport-mode='landscape'] .fb-game-cat-tab {
  flex: 0 0 auto;
  padding: 0 12px;
  font-size: 14px;
  letter-spacing: 0;
  gap: 4px;
}
```
- **Contract Guarantee:** `cat.textContent` remains `"Originals(8)"` across every viewport, `rowCount === 1` (`new Set(tabs.map(t => Math.round(t.getBoundingClientRect().top))).size === 1`), every tab height `>= 44px` and width `>= 44px`, and `bar.scrollWidth <= bar.clientWidth` (`0px` overflow at `360px`!).

---

### 2.4 Seamless `TrophyCabinetPanel` Integration (`41 → 41+K` Plaques, `123 → 123+3K` Medallions)

- **Zero-Bloat Dynamic Scaling (Single Source of Truth):**
  - `src/puzzles/shared/trophyEngine.ts` appends promoted `TrophyDisciplineKey` entries (e.g. `'twin-press'`, `'brass-tension'`, etc.) to `ALL_TROPHY_DISCIPLINES` (`36 + K`), yielding:
    - **Total Plaques:** `5` Overall Milestones + `(36 + K)` Discipline Plaques = **`41 + K`** (e.g. `45` for `K=4`, `49` for `K=8`).
    - **Total Medallions:** `(41 + K) × 3` = **`123 + 3K`** (e.g. `135` for `K=4`, `147` for `K=8`).
  - `src/puzzles/shared/trophyCatalogAdapter.ts` hydrates promoted original plaques directly from `content/shared/viral-originals-book-copy-staging.json -> trophyPlaques` (exact Bronze `1 Easy/Any`, Silver `3 incl. Medium/Sharp`, Gold `8 incl. Spicy/Master` thresholds & bespoke inscriptions — zero hardcoded duplicate strings!).
- **UI Presentation inside `src/ui/TrophyCabinetPanel.tsx` & `src/ui/trophyCabinet.css`:**
  - **Dynamic Counters Automatically Propagate Everywhere:**
    - Cover utility link: `Trophies {earned}/{123+3K}`
    - Gallery topbar button: `Trophies {earned}/{123+3K}`
    - Drawer header & tab: `{earned} / {123+3K} Medallions · 44 Stamps · 6 Vaults` and `Trophies ({earned}/{123+3K})`.
  - **Promoted Originals Band inside `TrophyCabinetPanel`:**
    - Keep the existing **5-filter bar** (`All · Gold · Silver · Bronze · Locked`) 100% unchanged (zero filter-bar bloat on `360px`!) and keep the **disjoint partition invariant** (`all === gold + silver + bronze + locked`) locked!
    - Inside the Genre Plaques grid, group promoted originals cleanly at the top under an engraved hairline subheading **`★ Original Puzzles ({K} Disciplines)`** followed by **`Classic Puzzle Books (36 Disciplines)`**, with each Original plaque displaying the exact same 3-tier **Engraved Octagon Bronze / Scallop Rosette Silver / Sunburst Laurel Gold** SVG medallions + a restrained brass `ONLY HERE` hairline kicker.
    - When filtering (`Gold`, `Silver`, `Bronze`, `Locked`), automatically collapse empty sub-groups so no orphan heading ever renders.
  - **Gallery `TrophyTierPip` Parity:**
    - Every promoted Original book card on BOTH the `★ Only Here` Spotlight Shelf and the `Originals` / `Logic` / `Word` filtered grids passes `group.kind` directly into `getHighestTrophyTierForKind(group.kind, trophySnapshot)` (strictly suppressed when `group.totalSolvedBoards === 0`, matching Pass 52's zero-false-pip invariant!).

---

### 2.5 `GamePackShelf` (`#1..#50` Direct Selector), Direct Victory Flow & Spoiler-Free `Share Result`

#### A. `GamePackShelf.tsx` (`#1..#50` Direct Board Picker)
Promoted originals plug directly into `GamePackShelf.tsx` with ZERO custom fork:
- **Hero Header:**
  - Brass `★ ONLY HERE · LOGIC` (or `★ ONLY HERE · WORD`) kicker tag.
  - `meta.bookTitle` (e.g., `The Twin-Press Book`) + `meta.oneLineHook` (`Carve a stamp that prints twice rotated.`).
  - Hero CTA: `Play Twin-Press #1 ▸` → `Play Next Twin-Press (#N) ▸` → `Replay Twin-Press #1 ▸`.
- **5-Chip Difficulty Filter Bar (`All (50) · Unsolved · Breezy (15) · Standard (20) · Spicy (15)`):**
  - Already built into `GamePackShelf.tsx` (`PackFilterMode`), with `flex-wrap` / horizontal scroll safe at `360px` and `min-height: 44px` chips.
- **`#1..#50` Numbered Tile Grid:**
  - `360×660` & `390×844`: `5` columns × `10` rows (`~58px × 48px` tiles, `>= 44×44px` touch target).
  - `844×390`: `8` columns (`~88px × 44px` tiles).
  - `1280×800`: `10` columns × `5` rows (entire 50-board book visible in one glance!).
- **Par Gold Seal Pip (`Stride-Sort` & `Ortho-Twins`):**
  - Optional additive field on `GamePackItem`: `parGold?: boolean` (derived from `saved.parMet === true`).
  - Tiles with `parGold: true` display a crisp `13px` brass star (`★`) beside the solved checkmark (`✓★`) with `aria-label="Board #12 solved in Par (Gold Seal)"` — zero OS emojis, zero layout shift.

#### B. Direct Victory Progression (`CompletionRibbon` + `AdmireBar`)
- Every promoted 50-board Original engine exposes the canonical `[data-next-puzzle-btn="true"]` contract (and suppresses its own stage-inline button while `[data-ribbon-open="true"]` via `book.css:7002`).
- **`CompletionRibbon` (`src/shell/SolvedStampOverlay.tsx`):**
  - Opaque archival slip (`z-index: 45; background-color: #F7F3E9 !important; opacity: 1 !important; isolation: isolate;`).
  - Headline: `{PlainName} #{N} Complete` (e.g., `Twin-Press #12 Complete` — or `Stride-Sort #12 · Par Gold Seal!` when `parMet === true`).
  - Stats row (strictly below headline on Portrait): `{solved} / 50 Done · {MM:SS} · No Hints` (or `{moves}/{par} Moves · Par Gold` for Par games).
  - Celebratory quip sourced cleanly from `viral-originals-book-copy-staging.json -> victoryFlair[kind].quips`.
  - **Primary CTA:** **`Next {PlainName} (#{N+1}) →`** (1-tap jump straight to Board `#N+1`, zero `"Bonus"` copy!).
  - **Secondary CTAs:** `All {PluralName}` (opens `#1..#50` Book Pack Shelf) + `Admire` + optional **`Share Result`** (below).

#### C. Optional Spoiler-Free `Share Result` Control (`CompletionRibbon.tsx`)
Designed specifically for casual-adult social delight (like NYT Wordle / Connections) WITHOUT bloating the Victory Ribbon or breaking `360px` / `844×390` geometry:
- **Prop Contract Extension (`CompletionRibbonProps` in `src/shell/SolvedStampOverlay.tsx`):**
  ```ts
  /** Optional spoiler-free single-block share string (from viral-originals-book-copy-staging.json -> shareResultFooter) */
  shareResultText?: string | null;
  ```
- **Placement & Ergonomics (Zero Overflow Across All 4 Viewports):**
  - Rendered inside `.fb-completion-actions` as a secondary engraved icon+text button (`data-testid="ribbon-share-result-btn"`, `min-height: 44px`, `font-size: 13.5px`):
    - **Mobile Portrait (`360×660` & `390×844`):** Primary `Next <Game> (#N+1) →` spans the top full-width row (`flex: 1 0 100%`), while the compact secondary row underneath holds `All <Games>` | `Share` | `Admire` (`3` equal-height `44px` buttons summing to `<= 312px` inside `324px`!).
    - **Mobile Landscape (`844×390`) & Desktop (`1280×800`):** Single horizontal action row (`Next <Game> (#N+1) →` | `All <Games>` | `Share Result` | `Admire`), `flex-wrap: nowrap`, `gap: 6px`.
- **1-Tap Behavior (Zero Modals, Zero Native `<input>`):**
  1. On tap, plays `pencil_tap` (`pitchRate: 1.08`).
  2. Prefers `navigator.share({ title: 'THE GRAND MINIATURE', text: shareResultText })` on mobile touch devices where Web Share is available (gracefully ignoring `AbortError` if user cancels the OS sheet).
  3. Falls back cleanly to `navigator.clipboard.writeText(shareResultText)` on Desktop / browsers without Web Share.
  4. Flips button label inline to **`✓ Copied`** (`data-copied="true"`, announced via polite `aria-live="polite"` status node) for `2400ms`, then restores cleanly.
- **Exact Spoiler-Free Copy Format (1:1 Match to Writer's `shareResultFooter`):**
  - `Twin-Press`: `The Grand Miniature · Twin-Press #12 · 7 Teeth Carved`
  - `Brass Tension`: `The Grand Miniature · Brass Tension #12 · 8/8 Pins in Order`
  - `Self-Count`: `The Grand Miniature · Self-Count #12 · 4×4 Census Clean`
  - `Leap-Spell`: `The Grand Miniature · Leap-Spell #12 · 5/5 Leaps`
  - `Bit-Cascade`: `The Grand Miniature · Bit-Cascade #12 · 2 Seeds · 0 Guards Hit`
  - `Sum-Twin`: `The Grand Miniature · Sum-Twin #12 · Twin Columns Solved`
  - `Stride-Sort`: `The Grand Miniature · Stride-Sort #12 · 5/5 Par Gold Seal` (or `6 Leaps (Par 5)`)
  - `Ortho-Twins`: `The Grand Miniature · Ortho-Twins #12 · 9/9 Par Gold Seal` (or `11 Steps (Par 9)`)
  - Followed by a clean play link on Line 2: `https://mshaffe1111.github.io/the-grand-miniature/`
  - **Strict Anti-Spoiler Rule:** NEVER includes the solution words (`Sum-Twin`/`Leap-Spell`), seed/tooth coordinates (`Bit-Cascade`/`Twin-Press`), grid digits (`Self-Count`), or move/direction sequences (`Stride-Sort`/`Ortho-Twins`).

---

## 3. Verification Checklist Upon Unfreeze (`0.7.2` & `0.7.3`)

1. **`sprint-7-0.7.2` Gate:**
   - `CoverView` (`360×660`): `✦ Prototype Lab (8)` + `Check for Updates` single `44px` row, `colOverlapPx === 0`, `updOverlapPx === 0`, `docScrollWidth === 360`.
   - `CoverView` (`390×844` / `844×390` / `1280×800`): `✦ Prototype Lab · 8 Originals` crisp with `0px` overlap.
   - `TocSheet` (`360×660` & `390×844`): `Prototype Lab · 8 Originals` strip shows both 4-game roster lines cleanly (`scrollWidth <= clientWidth`, zero ellipsis, `font-size >= 13px`).
   - `vite.config.ts` build: `prototypes-lab`, `prototypes-lab-wave1`, `prototypes-lab-wave2` each `<= 95 kB`; `index-*.js < 360 kB`; `BAD_LAZY_PRELOADS === 0`.
2. **`sprint-7-0.7.3` Gate:**
   - `TocSheet` 5-tab filter (`All · Originals · Word · Logic · Visual`): strictly `1` visual row (`rowCount === 1`), `scrollWidth <= 360`, every tab `>= 44×44px`, `font-size >= 13px`.
   - `★ Only Here — Original Puzzles` Spotlight Shelf: visible above Classic 36 Books in Portrait & Desktop (`All` view), inline left-pinned with vertical brass colophon divider in Landscape (`844×390`), hidden on filtered/search views (zero duplicate cards).
   - `TrophyCabinetPanel`: `41+K` plaques & `123+3K` medallions dynamically hydrated from `viral-originals-book-copy-staging.json`, disjoint filter partition holds (`all === gold + silver + bronze + locked`).
   - `GamePackShelf` + `CompletionRibbon`: `#1..#64` picker (superseding `#1..#50` per Section 4), `Next <Game> (#N+1) →` primary CTA, `Par Gold` pip (`Stride-Sort`/`Ortho-Twins`), and 1-tap spoiler-free `Share Result` (`✓ Copied` feedback, zero native `<input>`, zero spoilers).
   - All global audits green: `TSC_EXIT=0`, `VITEST_CONTRACTS_EXIT=0`, `BUILD_EXIT=0`, `DIST_ROOT_LEAKS=0`, `AUDIT_EXIT=0` (`ST-01..ST-12`: `0` findings), and full live Edge screenshot review across `360×660`, `390×844`, `844×390`, and `1280×800`.

---

## 4. `0.7.3` Final Flagship Amendment — 64-Board Featured Books & Complete Prototype Lab Retirement

> **Supersedes earlier `50`-board / lingering-lab notes in Sections 1.3 & 2.5 per final User directive (`sprint-7-0.7.3`).**

### 4.1 64-Board Featured Flagship Standalone Books (`#1..#64`, Up to All 8 Keepers)
Every green-lit keeper from Audit 58 graduates directly into a **Featured Flagship Standalone Book** carrying **`64` deterministic boards each** (potentially up to **all 8 originals** if all 8 shine live -> up to **`44` Puzzle Books**, **`2,596` Total Puzzles** (`2,084 + 8 × 64`), and **`49` Trophy Plaques / `147` Engraved Medallions**!):

- **Spotlight Shelf Heading:** Elevated to **`★ Featured Originals — Only Here`** directly atop the Books of Puzzles Gallery (`TocSheet.tsx`), styled with our frameless double-brass-ruled archival band on Portrait/Desktop and inline left-pinned vertical brass colophon divider in `844×390` Landscape.
- **`GamePackShelf.tsx` (`#1..#64` Direct Board Grid Geometry):**
  - **Mobile Portrait (`360×660` & `390×844`):** **`5 × 13`** grid (`repeat(5, minmax(0, 1fr))` — `64` tiles, `>= 44×44px` tap targets, clean 4-tile final row).
  - **Mobile Landscape (`844×390`):** **`8 × 8`** symmetric square grid (`repeat(8, minmax(0, 1fr))` — zero orphan tail!).
  - **Desktop (`1280×800+`):** **`8 × 8`** symmetric square grid (`repeat(8, minmax(0, 1fr))` — entire 64-board flagship book visible in a crisp museum-grade square matrix!).
  - Filter chips (`All (64) · Unsolved · Breezy · Standard · Spicy`), `CompletionRibbon` progress (`{solved} / 64 Done`), and `Next <Game> (#N+1) →` progression automatically read the `64`-board count with zero hardcoded `50` literals.

### 4.2 Complete Retirement & Removal of Prototype Lab (Zero Dead Code / Zero Preview Chrome)
Once the green-lit 64-board Featured Original Books are live in `0.7.3`, **completely dismantle and remove the Prototype Lab** so ZERO preview chrome, "Prototype" copy, or unpromoted dead code remains anywhere in production:

1. **`src/shell/CoverView.tsx`:** Remove `[data-testid="cover-prototype-lab-btn"]` and the `onOpenPrototypeLab` prop — `.fb-cover-update-row` returns to a single crisp centered `<UpdateCheckControl />`.
2. **`src/shell/TocSheet.tsx`:** Remove `[data-testid="toc-prototype-lab-btn"]` and `onOpenPrototypeLab` — leaving **`★ Featured Originals — Only Here`** completely unobstructed as the hero feature of the Books of Puzzles Gallery.
3. **`src/shell/BookShell.tsx`:** Remove `LazyPrototypeLabView`, `prototypeLabOpen` state, `.fb-prototype-lab-overlay` portal/backdrop, and all Prototype Lab handlers/props.
4. **`src/styles/book.css`:** Delete `.fb-cover-lab-*`, `.fb-proto-lab-*`, and `.fb-prototype-lab-*` CSS blocks cleanly.
5. **Repo & Chunk Cleanup (Coordinated with Mechanic):** Delete `src/prototypes/**` (`PrototypeLabView.tsx`, Wave staging wrappers, and any rejected prototypes), remove `tests/puzzles/prototype-lab.test.tsx` & obsolete `prototypes-lab*` `manualChunks` entries in `vite.config.ts`, and retire `content/shared/prototype-lab-*.json` once promoted engines read their canonical 64-board standalone book packs.
6. **Zero-Ghost Ship Gate (`0.7.3`):** Assert `0` DOM/bundle references to `"Prototype Lab"`, `"EXPERIMENTAL LAB"`, `cover-prototype-lab-btn`, or `toc-prototype-lab-btn` across `src/` and `dist/` — ONLY museum-grade **`★ Featured Originals — Only Here`** Flagship Books and the 36 Classic Books remain in production.

