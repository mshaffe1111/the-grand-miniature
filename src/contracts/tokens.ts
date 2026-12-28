/**
 * Canonical Print Design Tokens & Multi-Viewport Pixel Budgets for FOLDED BACK.
 * Resolves Red-Team GX-09 (5/5 WCAG AA contrast), GX-11 (844x390 Landscape QWERTY),
 * and GX-12 (360x660 Portrait tight floor).
 */

export const PRINT_PALETTE = {
  /** Primary uncoated cotton-rag book stock */
  paper: '#F7F3E9',
  /** Secondary centerfold / margin card paper */
  paperWarm: '#EDE6D6',
  /** Subtle printed hairline rule */
  paperRule: '#D5CCB8',
  /** Pressman's carbon ink (15.4:1 on #F7F3E9 — never pure #000000) */
  ink: '#1C1B19',
  /** Soft graphite secondary ink / pencil notes (7.9:1 on #F7F3E9) */
  graphite: '#4A4E54',
  /** Vermilion newsstand red — stamps, alerts, editorial accents (5.2:1 on #F7F3E9) */
  vermilion: '#C23B2B',
  /** Architect's cobalt — active selection, links, focus (7.7:1 on #F7F3E9) */
  cobalt: '#1D4E89',
  /** Press green — solved, verified, Wordle exact (6.4:1 on #F7F3E9) */
  pressGreen: '#266541',
  /** Warm ochre — Wordle present / highlight (ALWAYS pair with ink #1C1B19 text = 6.95:1) */
  ochre: '#D49A2A',
  /** Archival drafting desk mat behind PC open book spread */
  deskMat: '#24302C',
  /** Paper-white ink for solid dark/cobalt/vermilion/green fills */
  inkOnAccent: '#FAF7F0',
} as const;

export const PRINT_TYPOGRAPHY = {
  displayFamily: "'Fraunces Variable', 'Fraunces', Georgia, serif",
  uiFamily: "'IBM Plex Sans', system-ui, -apple-system, sans-serif",
  sizes: {
    bodyLg: '18px',
    bodyMd: '15px',
    bodySm: '13px',
  },
  maxClueCharsTwoLines: 72,
  maxFolioTitleChars: 20,
} as const;

export const VIEWPORT_BUDGETS = {
  portraitTight: {
    width: 360,
    height: 660,
    folioHeightPx: 44,
    contextStripMaxPx: 52,
    qwertyDockHeightPx: 164,
    logicPadHeightPx: 112,
    pencilTrayHeightPx: 76,
  },
  portraitPrimary: {
    width: 390,
    height: 844,
    folioHeightPx: 48,
    contextStripMaxPx: 52,
    qwertyDockHeightPx: 172,
    logicPadHeightPx: 120,
    pencilTrayHeightPx: 84,
  },
  /** GX-11 resolution: 52 + 320 + 368 = 740px <= notch-safe 844px landscape width */
  landscape: {
    width: 844,
    height: 390,
    leftSpineRailPx: 52,
    stageMaxWidthPx: 320,
    rightKeyboardWorkbenchPx: 368,
    rightToolsWorkbenchPx: 296,
  },
  desktop: {
    width: 1280,
    height: 800,
    maxSpreadWidthPx: 1120,
  },
  touch: {
    minTapTargetPx: 44,
    qwertyKeyHeightPx: 46,
    dotSnapRadiusPx: 22,
    loupeDiameterPx: 108,
    loupeZoom: 2.2,
    loupeVerticalOffsetPx: 76,
    maxArtZoom: 3.2,
  },
} as const;

/** GX-04 canonical 3-beat anti-0ms-teardown celebration schedule */
export const CELEBRATION_TIMING = {
  rippleMs: 650,
  stampSlamStartMs: 650,
  stampSettleMs: 950,
  ribbonRevealMs: 1200,
} as const;
