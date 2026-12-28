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
];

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
          if (id.includes('/content/vol')) {
            return 'content-volumes';
          }
          if (id.includes('/content/')) {
            return 'content-arcade';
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
