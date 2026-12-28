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
          if (id.includes('/content/')) {
            return 'content-banks';
          }
          if (id.includes('/src/contracts/') || id.includes('/src/puzzles/shared/')) {
            return 'puzzles-shared';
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
