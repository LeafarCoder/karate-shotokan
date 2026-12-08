import { defineConfig } from 'cf/config';

// Assets are supplied by `cf deploy ./public`; no server-side Worker is needed.
export default defineConfig({
  worker: {
    name: 'karate-shotokan',
    compatibilityDate: '2026-12-08',
    workersDev: true,
    observability: {
      enabled: true,
      traces: { enabled: true },
    },
  },
});
