import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const ARCADE_PUZZLE_SEGMENTS = [
  '/src/puzzles/clockwork-bridges/',
  '/src/puzzles/gilded-calcudoku/',
  '/src/puzzles/lantern-gallery/',
  '/src/puzzles/cross-wordle/',
  '/src/puzzles/clockwork-jumble/',
  '/src/puzzles/letter-wheel/',
];

const VOL2_STUDIO_PUZZLE_SEGMENTS = [
  '/src/puzzles/coloring/',
  '/src/puzzles/dot-to-dot/',
  '/src/puzzles/sudoku/',
  '/src/puzzles/queens/',
  '/src/puzzles/cryptogram/',
  '/src/puzzles/codeword/',
  '/src/puzzles/word-ladder/',
  '/src/puzzles/maze-zip/',
  '/src/puzzles/spot-the-difference/',
  '/src/puzzles/hidden-pictures/',
];

const SPRINT4_PUZZLE_SEGMENTS_A = [
  '/src/puzzles/brass-filigree/',
  '/src/puzzles/golden-thread/',
  '/src/puzzles/brass-kakuro/',
  '/src/puzzles/lantern-tents/',
  '/src/puzzles/clockwork-skyscrapers/',
];

const SPRINT4_PUZZLE_SEGMENTS_B = [
  '/src/puzzles/starlight-battle/',
  '/src/puzzles/clockwork-tectonic/',
  '/src/puzzles/brass-hitori/',
  '/src/puzzles/brass-nurikabe/',
];

const SHELL_GALLERY_SEGMENTS = [
  '/src/shell/TocSheet.tsx',
  '/src/shell/GamePackShelf.tsx',
  '/src/shell/PreferencesSheet.tsx',
  '/src/shell/puzzleArtwork.tsx',
  '/src/shell/galleryBoardCounts.ts',
  '/src/puzzles/content/boardCountCatalog.ts',
  '/content/shared/plain-english-game-labels.json',
  '/content/shared/originals-book-copy.json',
];

const SHELL_ALMANAC_SEGMENTS = [
  '/src/shell/KeepsakeDrawer.tsx',
  '/src/shell/HowToPlaySheet.tsx',
  '/src/shell/sprint4DiagramsPrestage.tsx',
  '/src/shell/sprint4GuidesPrestage.ts',
  '/src/shell/howToPlayGuides.ts',
  '/src/shell/keepsakeAwards.ts',
  '/src/shell/vaultContent.ts',
  '/src/shell/issueShelfCopy.ts',
  '/src/shell/curatedPlaylists.ts',
  '/src/shell/genreTheme.ts',
  '/src/shell/libraryCatalog.ts',
  '/src/shell/storage.ts',
  '/src/ui/TrophyCabinetPanel.tsx',
  '/src/ui/TrophyUnlockToast.tsx',
  '/src/ui/trophyCabinet.css',
  '/src/puzzles/shared/trophyCatalogAdapter.ts',
  '/src/puzzles/originals/shared/OriginalRuleDiagrams.tsx',
  '/content/shared/trophy-cabinet-catalog.json',
];

const ORIGINAL_BOOK_SLUGS = [
  'leap-spell',
  'ortho-twins',
  'bit-cascade',
  'brass-tension',
  'stride-sort',
  'self-count',
  'twin-press',
  'sum-twin',
] as const;

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(rawId) {
          const id = rawId.replace(/\\/g, '/');
          if (
            id.includes('/node_modules/react/') ||
            id.includes('/node_modules/react-dom/') ||
            id.includes('/node_modules/scheduler/')
          ) {
            return 'vendor-react';
          }
          if (
            id.includes('/content/arcade/mega-puzzle-pack7.json') ||
            id.includes('/src/puzzles/content/wave5aLazy.ts')
          ) {
            return 'content-mega-wave5a';
          }
          if (
            id.includes('/content/arcade/mega-puzzle-pack8.json') ||
            id.includes('/src/puzzles/content/wave5bLazy.ts')
          ) {
            return 'content-mega-wave5b';
          }
          if (
            id.includes('/content/arcade/mega-puzzle-pack9.json') ||
            id.includes('/src/puzzles/content/wave5cLazy.ts')
          ) {
            return 'content-mega-wave5c';
          }
          if (
            id.includes('/content/arcade/mega-puzzle-pack11.json') ||
            id.includes('/src/puzzles/content/pack11Lazy.ts')
          ) {
            return 'content-mega-pack11';
          }
          if (
            id.includes('/content/arcade/mega-puzzle-pack12.json') ||
            id.includes('/src/puzzles/content/wave6aLazy.ts')
          ) {
            return 'content-mega-wave6a';
          }
          if (
            id.includes('/content/arcade/mega-puzzle-pack13.json') ||
            id.includes('/src/puzzles/content/wave6bLazy.ts')
          ) {
            return 'content-mega-wave6b';
          }
          if (
            id.includes('/content/arcade/mega-puzzle-pack14.json') ||
            id.includes('/src/puzzles/content/wave6cLazy.ts')
          ) {
            return 'content-mega-wave6c';
          }
          if (
            id.includes('/content/arcade/mega-puzzle-pack16.json') ||
            id.includes('/src/puzzles/content/wave6dLazy.ts')
          ) {
            return 'content-mega-wave6d';
          }
          if (
            id.includes('/content/arcade/mega-puzzle-pack17.json') ||
            id.includes('/src/puzzles/content/wave7aLazy.ts')
          ) {
            return 'content-mega-wave7a';
          }
          if (
            id.includes('/content/arcade/mega-puzzle-pack18.json') ||
            id.includes('/src/puzzles/content/wave7bLazy.ts')
          ) {
            return 'content-mega-wave7b';
          }
          if (
            id.includes('/content/arcade/mega-puzzle-pack19.json') ||
            id.includes('/src/puzzles/content/wave7cLazy.ts')
          ) {
            return 'content-mega-wave7c';
          }
          if (
            id.includes('/content/arcade/mega-puzzle-pack20.json') ||
            id.includes('/src/puzzles/content/arcade2Wave1Lazy.ts')
          ) {
            return 'content-mega-arcade2-w1';
          }
          if (
            id.includes('/content/arcade/mega-puzzle-pack24.json') ||
            id.includes('/src/puzzles/content/arcade2Wave2Lazy.ts')
          ) {
            return 'content-mega-arcade2-w2';
          }
          if (
            id.includes('/content/arcade/mega-puzzle-pack21.json') ||
            id.includes('/src/puzzles/content/arcade1Wave1Lazy.ts')
          ) {
            return 'content-mega-arcade1-w1';
          }
          if (
            id.includes('/content/arcade/mega-puzzle-pack22.json') ||
            id.includes('/src/puzzles/content/wave8aLazy.ts')
          ) {
            return 'content-mega-wave8a';
          }
          if (
            id.includes('/src/puzzles/content/pack23LogicData.json') ||
            id.includes('/src/puzzles/content/wave8bLazy.ts')
          ) {
            return 'content-mega-wave8b';
          }
          if (
            id.includes('/src/puzzles/content/pack23ProseData.json') ||
            id.includes('/src/puzzles/content/wave8cLazy.ts')
          ) {
            return 'content-mega-wave8c';
          }
          if (
            id.includes('/content/arcade/mega-puzzle-pack25.json') ||
            id.includes('/src/puzzles/content/wave9aLazy.ts')
          ) {
            return 'content-mega-wave9a';
          }
          if (
            id.includes('/content/arcade/mega-puzzle-pack26.json') ||
            id.includes('/src/puzzles/content/wave10aLazy.ts')
          ) {
            return 'content-mega-wave10a';
          }
          if (
            id.includes('/src/puzzles/content/pack27LogicData.json') ||
            id.includes('/src/puzzles/content/wave10bLazy.ts')
          ) {
            return 'content-mega-wave10b';
          }
          if (
            id.includes('/src/puzzles/content/pack27ProseData.json') ||
            id.includes('/src/puzzles/content/wave10cLazy.ts')
          ) {
            return 'content-mega-wave10c';
          }
          for (const slug of ORIGINAL_BOOK_SLUGS) {
            if (
              id.includes(`/src/puzzles/originals/${slug}/`) ||
              id.includes(`/content/shared/originals/${slug}-64pack.json`)
            ) {
              return `puzzles-orig-${slug}`;
            }
          }
          if (id.includes('/src/puzzles/originals/shared/OriginalRuleDiagrams.tsx')) {
            return 'shell-almanac';
          }
          if (
            id.includes('/src/puzzles/content/packMappers.ts') ||
            id.includes('/src/puzzles/content/lazyReplayLoader.ts') ||
            id.includes('/src/puzzles/content/boardCountCatalog.ts') ||
            id.includes('/src/puzzles/originals/shared/')
          ) {
            return 'puzzles-shared';
          }
          if (id.includes('/content/vol')) {
            return 'content-volumes';
          }
          if (id.includes('/content/')) {
            return 'content-arcade';
          }
          if (SHELL_GALLERY_SEGMENTS.some((seg) => id.includes(seg))) {
            return 'shell-gallery';
          }
          if (SHELL_ALMANAC_SEGMENTS.some((seg) => id.includes(seg))) {
            return 'shell-almanac';
          }
          if (id.includes('/src/contracts/') || id.includes('/src/puzzles/shared/')) {
            return 'puzzles-shared';
          }
          if (SPRINT4_PUZZLE_SEGMENTS_A.some((seg) => id.includes(seg))) {
            return 'puzzles-sprint4-a';
          }
          if (SPRINT4_PUZZLE_SEGMENTS_B.some((seg) => id.includes(seg))) {
            return 'puzzles-sprint4-b';
          }
          if (ARCADE_PUZZLE_SEGMENTS.some((seg) => id.includes(seg))) {
            return 'puzzles-arcade';
          }
          if (VOL2_STUDIO_PUZZLE_SEGMENTS.some((seg) => id.includes(seg))) {
            return 'puzzles-vol2-studio';
          }
          return undefined;
        },
      },
    },
  },
  server: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
  },
});
