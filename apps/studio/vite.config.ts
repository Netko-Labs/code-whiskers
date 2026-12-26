import { environmentOf, releaseOf } from '@code-whiskers/observability'
import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'
import { defineConfig } from 'vite'

const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'content-security-policy': "frame-ancestors 'none'",
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
}

// Built servers only: HSTS on a dev https *.localhost would pin every local project for a year.
const HSTS_HEADER = { 'strict-transport-security': 'max-age=31536000; includeSubDomains' }

// Only the browser's entry does anything by being imported (`src/imports.test.ts`). Without knowing
// that, the bundler hands every page all that the console's barrels lead to.
const INERT_MODULES = /\/(?:apps\/studio|packages\/shared\/ui)\/src\/(?!client\.tsx$).+\.tsx?$/

export default defineConfig(({ command }) => ({
  server: {
    // portless assigns PORT per run; 3000 is the PORTLESS=0 fallback
    port: Number(process.env.PORT ?? 3000),
  },
  resolve: { tsconfigPaths: true },
  // Not studio-config: its env parse runs at import, and the build has no runtime secrets.
  define: {
    'import.meta.env.VITE_RELEASE': JSON.stringify(releaseOf(process.env)),
    'import.meta.env.VITE_SENTRY_ENVIRONMENT': JSON.stringify(environmentOf(process.env)),
  },
  build: {
    rolldownOptions: {
      // Every React library ships 'use client'; the warning is noise for an SSR bundle.
      onLog(level, log, handler) {
        if (log.code === 'MODULE_LEVEL_DIRECTIVE') return
        handler(level, log)
      },
    },
  },
  environments: {
    client: {
      build: {
        // In kB, before gzip takes two thirds: the file the pages share has 810.
        chunkSizeWarningLimit: 1_000,
        rolldownOptions: {
          treeshake: { moduleSideEffects: [{ test: INERT_MODULES, sideEffects: false }] },
          // What three pages share is one file, or the first page would ask for two hundred.
          output: { codeSplitting: { groups: [{ name: 'shared', minShareCount: 3 }] } },
        },
      },
    },
  },
  plugins: [
    tailwindcss(),
    tanstackStart(),
    nitro({
      // use-sync-external-store's CJS shim keeps a runtime require('react'); ship the real package.
      traceDeps: ['react'],
      features: { websocket: true },
      handlers: [{ route: '/realtime', handler: './src/server/realtime/handler.ts' }],
      plugins: [
        './src/server/plugins/observability.ts',
        './src/server/plugins/gone-senders.ts',
        './src/server/plugins/production-env.ts',
        './src/server/plugins/missing-assets.ts',
        './src/server/plugins/issue-mirror.ts',
        './src/server/plugins/membership-sweep.ts',
        './src/server/plugins/alert-deliveries.ts',
        './src/server/plugins/open-sockets.ts',
        './src/server/plugins/shutdown.ts',
      ],
      routeRules: {
        '/**': {
          headers: command === 'build' ? { ...SECURITY_HEADERS, ...HSTS_HEADER } : SECURITY_HEADERS,
        },
      },
    }),
    viteReact(),
  ],
}))
