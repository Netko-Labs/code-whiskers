import { expect, test } from 'bun:test'
import { renderPage } from '@/shared/render-page'
import { GuideNotes } from './guide-notes'
import type { PlatformId } from './lib'

const notesFor = (platform: PlatformId) =>
  renderPage(<GuideNotes platform={platform} onPlatform={() => {}} />)

test('OpenTelemetry says who cannot send JSON, and what to put in front of them', async () => {
  expect(await notesFor('otlp')).toMatch(/Java, \.NET, Ruby and Go logs .+ OpenTelemetry Collector/)
})

test('Python hears the name its JSON exporter goes by: the protocol variable stops it', async () => {
  const notes = await notesFor('otlp')
  expect(notes).toContain('opentelemetry-exporter-otlp-json-http')
  for (const variable of ['OTEL_TRACES_EXPORTER', 'OTEL_LOGS_EXPORTER', 'otlp_json_http']) {
    expect(notes).toContain(variable)
  }
})

test('an app with both SDKs hears what puts an error on the trace of its request', async () => {
  const notes = await notesFor('otlp')
  expect(notes).toContain('integrations: [Sentry.openTelemetryIntegration()]')
  expect(notes).toContain('OTLPIntegration(setup_otlp_traces_exporter=False)')
  expect(notes).toContain('from sentry_sdk.integrations.otlp import OTLPIntegration')
  expect(notes).toContain('sentry-sdk[opentelemetry-otlp]')
  expect(notes).toContain('Leave the SDK’s own trace sample rate unset.')
  expect(notes).not.toContain('undoes that')
})

test('a JavaScript server hears that its SDK sends an error that repeats once', async () => {
  const term = 'An error that repeats is sent once'
  for (const platform of ['node', 'bun', 'nextjs', 'tanstack-start'] as const) {
    expect(await notesFor(platform)).toContain(term)
  }
  expect(await notesFor('python')).not.toContain(term)
})

test('Next.js hears that an error page of its own keeps what it caught, and how it tells', async () => {
  const line = 'if (!error.digest) Sentry.captureException(error)'
  expect(await notesFor('nextjs')).toContain(line)
  expect(await notesFor('react')).not.toContain(line)
})

test('a browser is told that its stacks stay minified; a server has nothing to minify', async () => {
  const note = 'A minified build sends minified stacks'
  for (const platform of ['browser', 'react', 'nextjs', 'tanstack-start'] as const) {
    expect(await notesFor(platform)).toContain(note)
  }
  expect(await notesFor('go')).not.toContain(note)
})
