import { afterAll, expect, test } from 'bun:test'
import { getClient } from '@sentry/browser'
import { captureBrowserError, initBrowserTelemetry } from '../src/client'
import { createIngestSink } from './ingest-sink'

const sink = createIngestSink()
afterAll(sink.stop)

/** Word for word, by engine. */
const DROPPED_ANIMATIONS = [
  ['AbortError', 'Transition was skipped. New ViewTransition started'],
  ['InvalidStateError', 'Transition was aborted because of invalid state. Document hidden'],
  ['InvalidStateError', 'Transition was aborted because of invalid state. Viewport size changed'],
  ['TimeoutError', 'Transition was aborted because of timeout in DOM update. DOM update timed out'],
  ['AbortError', 'Old view transition aborted by new view transition.'],
  ['InvalidStateError', 'Skipping view transition because viewport size changed.'],
  ['InvalidStateError', 'View transition was skipped because document visibility state is hidden.'],
  ['TimeoutError', 'View transition update callback timed out.'],
  ['AbortError', 'Skipped ViewTransition due to another transition starting'],
  ['InvalidStateError', 'Skipped view transition due to viewport resize'],
]
const REPORTED = [
  'boom',
  'Multiple elements found with view-transition-name: page',
  'Duplicate view-transition-name value while capturing old state',
  'Transition was aborted because of invalid state. Duplicate view-transition-name',
  "Cannot read properties of undefined (reading 'viewTransition')",
]

test('an animation that did not run is no error in any browser; the rest still arrives', async () => {
  initBrowserTelemetry({
    dsn: `http://pub@127.0.0.1:${sink.port}/7`,
    release: 'r1',
    environment: 'staging',
  })
  for (const [name, message] of DROPPED_ANIMATIONS) {
    captureBrowserError(new DOMException(message, name))
  }
  for (const message of REPORTED) captureBrowserError(new Error(message))
  await getClient()?.flush(2000)

  const sent = sink.hits.map(({ body }) => body).join('\n')
  expect(REPORTED.filter((message) => !sent.includes(message))).toEqual([])
  expect(DROPPED_ANIMATIONS.filter(([, message]) => sent.includes(`${message}`))).toEqual([])
})
