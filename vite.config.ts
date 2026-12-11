import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';

export default defineConfig({
  build: {
    // Unminified ESM + .d.ts come from `tsc`; Vite adds a minified CDN bundle.
    emptyOutDir: false,
    sourcemap: true,
    lib: {
      entry: 'src/search-input.ts',
      formats: ['es'],
      fileName: () => 'search-input.min.js',
    },
    // Vite leaves whitespace in ES-format libraries; this bundle is for <script> tags, so minify fully.
    rolldownOptions: { output: { minify: true } },
  },
  test: {
    globals: true,
    // Real Chromium: DOM simulators lack form-associated custom elements and popovers.
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: [{ browser: 'chromium' }],
    },
  },
});
