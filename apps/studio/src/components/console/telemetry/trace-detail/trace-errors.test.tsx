import { expect, test } from 'bun:test'
import { renderPage } from '@/shared/render-page'
import { TraceErrors } from './trace-errors'

test('an error leads to its issue at the event of this trace, not at whatever came after it', async () => {
  const context = {
    spans: 3,
    logs: 0,
    issues: 1,
    errors: [
      {
        eventId: 'e-of-this-trace',
        issueId: 'i-1',
        title: 'TypeError: price is undefined',
        level: 'error',
        receivedAt: new Date('2026-12-23T12:00:00Z'),
        count: 1,
      },
    ],
  }
  const html = await renderPage(
    <TraceErrors context={context} isError={false} onRetry={() => undefined} />,
  )
  expect(html).toContain('href="/console/issues/i-1?event=e-of-this-trace"')
})
