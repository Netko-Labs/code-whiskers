import type { Platform } from './types'

const SENTRY_DOCS = 'https://docs.sentry.io/platforms'

export const PLATFORMS: Platform[] = [
  {
    id: 'node',
    label: 'Node.js',
    title: 'Send errors from Node.js',
    docsLabel: 'Express, Fastify and others',
    docsUrl: `${SENTRY_DOCS}/javascript/guides/node/`,
    skipsRepeats: true,
  },
  {
    id: 'bun',
    label: 'Bun',
    title: 'Send errors from Bun',
    docsLabel: 'Sentry on Bun',
    docsUrl: `${SENTRY_DOCS}/javascript/guides/bun/`,
    skipsRepeats: true,
  },
  {
    id: 'browser',
    label: 'Browser JavaScript',
    title: 'Send errors from the browser',
    docsLabel: 'Vue, Svelte, Angular and others',
    docsUrl: `${SENTRY_DOCS}/javascript/`,
    isBundled: true,
  },
  {
    id: 'react',
    label: 'React',
    title: 'Send errors from React',
    docsLabel: 'Sentry on React',
    docsUrl: `${SENTRY_DOCS}/javascript/guides/react/`,
    isBundled: true,
  },
  {
    id: 'nextjs',
    label: 'Next.js',
    title: 'Send errors from Next.js',
    docsLabel: 'Sentry on Next.js',
    docsUrl: `${SENTRY_DOCS}/javascript/guides/nextjs/`,
    isBundled: true,
    skipsRepeats: true,
  },
  {
    id: 'tanstack-start',
    label: 'TanStack Start',
    title: 'Send errors from TanStack Start',
    docsLabel: 'Sentry on TanStack Start',
    docsUrl: `${SENTRY_DOCS}/javascript/guides/tanstackstart-react/`,
    isBundled: true,
    skipsRepeats: true,
  },
  {
    id: 'python',
    label: 'Python',
    title: 'Send errors from Python',
    docsLabel: 'Django, FastAPI and others',
    docsUrl: `${SENTRY_DOCS}/python/`,
  },
  {
    id: 'go',
    label: 'Go',
    title: 'Send errors from Go',
    docsLabel: 'net/http, Gin and others',
    docsUrl: `${SENTRY_DOCS}/go/`,
  },
  {
    id: 'ruby',
    label: 'Ruby',
    title: 'Send errors from Ruby',
    docsLabel: 'Rails, Sidekiq and others',
    docsUrl: `${SENTRY_DOCS}/ruby/`,
  },
  {
    id: 'php',
    label: 'PHP',
    title: 'Send errors from PHP',
    docsLabel: 'Laravel, Symfony and others',
    docsUrl: `${SENTRY_DOCS}/php/`,
  },
  {
    id: 'java',
    label: 'Java',
    title: 'Send errors from Java',
    docsLabel: 'Spring Boot, Maven and others',
    docsUrl: `${SENTRY_DOCS}/java/`,
  },
  {
    id: 'dotnet',
    label: '.NET',
    title: 'Send errors from .NET',
    docsLabel: 'ASP.NET Core and others',
    docsUrl: `${SENTRY_DOCS}/dotnet/`,
  },
  {
    id: 'sentry',
    label: 'Another Sentry SDK',
    title: 'Send errors from anything else',
    docsLabel: 'Every Sentry SDK',
    docsUrl: `${SENTRY_DOCS}/`,
    isChoice: true,
  },
  {
    id: 'otlp',
    label: 'OpenTelemetry',
    title: 'Send logs and traces',
    docsLabel: 'OpenTelemetry by language',
    docsUrl: 'https://opentelemetry.io/docs/languages/',
    isChoice: true,
  },
]

/** Dark in both themes. It sets its own text color, or a button in it keeps the light page's. */
export const CODE_PANE =
  'dark overflow-clip rounded-xl border border-border bg-canvas text-left text-foreground'
