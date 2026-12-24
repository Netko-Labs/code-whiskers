import { afterAll, expect, test } from 'bun:test'
import { getClient } from '@sentry/browser'
import { captureBrowserError, initBrowserTelemetry } from '../src/client'
import { createIngestSink } from './ingest-sink'

const SINK_PORT = 4793
const sink = createIngestSink(SINK_PORT)
afterAll(sink.stop)

test('a page left before its animation ran is no error; the next one still arrives', async () => {
  initBrowserTelemetry({
    dsn: `http://pub@127.0.0.1:${SINK_PORT}/7`,
    release: 'r1',
    environment: 'staging',
  })
  captureBrowserError(
    new DOMException('Transition was skipped. New ViewTransition started', 'AbortError'),
  )
  captureBrowserError(new Error('boom'))
  await getClient()?.flush(2000)

  const sent = sink.hits.map(({ body }) => body).join('\n')
  expect(sent).toContain('boom')
  expect(sent).not.toContain('Transition was skipped')
})
