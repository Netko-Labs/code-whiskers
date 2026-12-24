import { expect, test } from 'bun:test'
import { TONE_DOT } from '@/components/shared/status'
import { renderPage } from '@/shared/render-page'
import { TraceErrors } from './trace-errors'

function render(level: string) {
  const context = {
    spans: 3,
    logs: 0,
    issues: 1,
    errors: [
      {
        eventId: 'e-of-this-trace',
        issueId: 'i-1',
        title: 'TypeError: price is undefined',
        level,
        receivedAt: new Date('2026-12-23T12:00:00Z'),
        count: 1,
      },
    ],
  }
  return renderPage(<TraceErrors context={context} isError={false} onRetry={() => undefined} />)
}

test('an error leads to its issue at the event of this trace, not at whatever came after it', async () => {
  expect(await render('error')).toContain('href="/console/issues/i-1?event=e-of-this-trace"')
})

test('a warning looks like the warning it is in the issue list', async () => {
  const html = await render('warning')
  expect(html).toContain('aria-label="warning"')
  expect(html).toContain(TONE_DOT.warning)
  expect(html).not.toContain(TONE_DOT.error)
})
