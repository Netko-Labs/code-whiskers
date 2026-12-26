import { TEST_ERROR_MESSAGE } from '../constants'
import type { GuideContext, GuideStep } from '../types'

const installWith = (command: string): GuideStep => ({ title: 'Install the SDK', code: command })

const initOf = (pkg: string, dsn: string): string =>
  [`import * as Sentry from '${pkg}'`, '', 'Sentry.init({', `  dsn: '${dsn}',`, '})'].join('\n')

// A server must not die to prove its DSN: an uncaught throw exits Node and Bun.
const captureFrom = (pkg: string): GuideStep => ({
  title: 'Report a test error from the app',
  code: [
    `import * as Sentry from '${pkg}'`,
    '',
    `Sentry.captureException(new Error('${TEST_ERROR_MESSAGE}'))`,
  ].join('\n'),
})

const THROW_FROM_PAGE = [
  'setTimeout(() => {',
  `  throw new Error('${TEST_ERROR_MESSAGE}')`,
  '})',
].join('\n')

const THROW_BUTTON = [
  '<button',
  '  type="button"',
  '  onClick={() => {',
  `    throw new Error('${TEST_ERROR_MESSAGE}')`,
  '  }}',
  '>',
  '  Throw a test error',
  '</button>',
].join('\n')

/** The options of a React root. What a boundary caught, React would only print. */
const REPORT_CAUGHT = [
  '  onUncaughtError: Sentry.reactErrorHandler(),',
  '  onCaughtError: Sentry.reactErrorHandler(),',
  '  onRecoverableError: Sentry.reactErrorHandler(),',
]

export const nodeGuide = ({ dsn }: GuideContext): GuideStep[] => [
  installWith('npm install @sentry/node'),
  { title: 'Create `instrument.mjs`', code: initOf('@sentry/node', dsn) },
  {
    title: 'Load it before the app',
    code: 'node --import ./instrument.mjs app.mjs',
  },
  captureFrom('@sentry/node'),
]

export const bunGuide = ({ dsn }: GuideContext): GuideStep[] => [
  installWith('bun add @sentry/bun'),
  { title: 'Create `instrument.ts`', code: initOf('@sentry/bun', dsn) },
  { title: 'Load it before the app', code: 'bun --preload ./instrument.ts app.ts' },
  captureFrom('@sentry/bun'),
]

export const browserGuide = ({ dsn }: GuideContext): GuideStep[] => [
  installWith('npm install @sentry/browser'),
  { title: 'Create `instrument.js`', code: initOf('@sentry/browser', dsn) },
  { title: 'Import it first in the entry file', code: "import './instrument'" },
  { title: 'Throw a test error from a page', code: THROW_FROM_PAGE },
]

export const reactGuide = ({ dsn }: GuideContext): GuideStep[] => [
  installWith('npm install @sentry/react'),
  { title: 'Create `src/instrument.ts`', code: initOf('@sentry/react', dsn) },
  {
    title: 'Import it first in `src/main.tsx`, and report what React catches',
    code: [
      "import './instrument'",
      '',
      "import * as Sentry from '@sentry/react'",
      "import { createRoot } from 'react-dom/client'",
      "import App from './App'",
      '',
      "createRoot(document.getElementById('root')!, {",
      ...REPORT_CAUGHT,
      '}).render(<App />)',
    ].join('\n'),
  },
  { title: 'Throw a test error from a page', code: THROW_BUTTON },
]

export const nextGuide = ({ dsn }: GuideContext): GuideStep[] => [
  installWith('npm install @sentry/nextjs'),
  {
    title: 'Create `instrumentation-client.ts` for the browser',
    code: [
      initOf('@sentry/nextjs', dsn),
      '',
      'export const onRouterTransitionStart = Sentry.captureRouterTransitionStart',
    ].join('\n'),
  },
  {
    title: 'Create `instrumentation.ts` for the server',
    code: [
      "import * as Sentry from '@sentry/nextjs'",
      '',
      'export function register() {',
      '  Sentry.init({',
      `    dsn: '${dsn}',`,
      '  })',
      '}',
      '',
      'export const onRequestError = Sentry.captureRequestError',
    ].join('\n'),
  },
  {
    title: 'Throw a test error from a page',
    code: [
      "'use client'",
      '',
      'export default function TestPage() {',
      '  return (',
      ...THROW_BUTTON.split('\n').map((line) => `    ${line}`),
      '  )',
      '}',
    ].join('\n'),
  },
]

export const tanstackStartGuide = ({ dsn }: GuideContext): GuideStep[] => [
  installWith('npm install @sentry/tanstackstart-react'),
  { title: 'Create `src/instrument.ts`', code: initOf('@sentry/tanstackstart-react', dsn) },
  {
    // Start answers a failed route or server function itself, so only its middleware sees the error.
    title: 'Import it first in `src/start.ts`, and report what the server catches',
    code: [
      "import './instrument'",
      '',
      'import {',
      '  sentryGlobalFunctionMiddleware,',
      '  sentryGlobalRequestMiddleware,',
      "} from '@sentry/tanstackstart-react'",
      "import { createCsrfMiddleware, createStart } from '@tanstack/react-start'",
      '',
      "// A start.ts of your own turns off Start's built-in CSRF check: this keeps it.",
      'const csrf = createCsrfMiddleware({',
      "  filter: (context) => context.handlerType === 'serverFn',",
      '})',
      '',
      'export const startInstance = createStart(() => ({',
      '  requestMiddleware: [sentryGlobalRequestMiddleware, csrf],',
      '  functionMiddleware: [sentryGlobalFunctionMiddleware],',
      '}))',
    ].join('\n'),
  },
  {
    // The router catches what breaks in a loader or a render, on the server too, and tells nobody.
    title: 'Create `src/client.tsx`, and report what the router catches',
    code: [
      "import './instrument'",
      '',
      "import * as Sentry from '@sentry/tanstackstart-react'",
      "import { StartClient } from '@tanstack/react-start/client'",
      "import { StrictMode } from 'react'",
      "import { hydrateRoot } from 'react-dom/client'",
      '',
      'const app = (',
      '  <StrictMode>',
      '    <StartClient />',
      '  </StrictMode>',
      ')',
      '',
      '// Without this a loader or a page that breaks shows its error page and reports nothing.',
      'hydrateRoot(document, app, {',
      ...REPORT_CAUGHT,
      '})',
    ].join('\n'),
  },
  { title: 'Throw a test error from a page', code: THROW_BUTTON },
]
