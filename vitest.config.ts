import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['tests/puzzles/**/*.test.ts', 'tests/puzzles/**/*.test.tsx', 'tests/contracts/**/*.test.ts'],
    globals: false,
  },
});
