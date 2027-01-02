/// <reference types="vitest" />
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vite';
import { configDefaults, coverageConfigDefaults } from 'vitest/config';

const __dirname = dirname(fileURLToPath(import.meta.url));

// Vite is only used by Vitest and Storybook. The library itself is built with tsdown
// (see tsdown.config.ts).
export default defineConfig({
  resolve: {
    alias: [
      { find: '@', replacement: resolve(__dirname, 'src') },
      { find: '@assets', replacement: resolve(__dirname, 'src/assets') },
      { find: '@components', replacement: resolve(__dirname, 'src/components') },
      { find: '@enums', replacement: resolve(__dirname, 'src/enums') },
      { find: '@hooks', replacement: resolve(__dirname, 'src/hooks') },
      { find: '@styles', replacement: resolve(__dirname, 'src/styles') },
      { find: '@types', replacement: resolve(__dirname, 'src/types') },
      { find: '@utils', replacement: resolve(__dirname, 'src/utils') },
      { find: '@__docs__', replacement: resolve(__dirname, 'src/__docs__') },
    ],
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './setup-tests.ts',
    pool: 'vmThreads',
    exclude: [...configDefaults.exclude, '.stryker-tmp/*'],
    coverage: {
      reporter: ['text', 'lcov', 'clover'],
      exclude: [
        '**/docs/**',
        'scripts/**',
        '**/__docs__/**',
        '**/models/**',
        '**.config.js',
        '**/storybook-static/**',
        ...coverageConfigDefaults.exclude,
      ],
      // Policy: see CONTRIBUTING.md — enforce high function coverage and cap uncovered lines (not stmt/branch %).
      thresholds: {
        functions: 95,
        lines: -30,
      },
    },
  },
});
