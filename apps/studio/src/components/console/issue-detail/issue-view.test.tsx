import { expect, test } from 'bun:test'
import { ResponseError } from '@/integrations/observability'
import { whiskersIssueEventQuery } from '@/integrations/whiskers'
import { failRead } from '@/shared/fail-read'
import { renderPage } from '@/shared/render-page'
import { IssueView } from './issue-view'
import { issueWith } from './lib/utils/test-fixtures'

/** An issue whose event answers 404: the newest one for null, else the one with that id. */
const withoutEvent = (eventId: string | null) =>
  renderPage(
    <IssueView issueId="i1" seed={issueWith()} eventChoice={{ eventId, pick: () => undefined }} />,
    {
      seed: (queryClient) =>
        failRead(
          queryClient,
          whiskersIssueEventQuery('i1', eventId ?? 'latest').queryKey,
          new ResponseError('That no longer exists', 404),
        ),
    },
  )

test('there is no newest event: none is stored, so there is no other to offer', async () => {
  const html = await withoutEvent(null)
  expect(html).toContain('No event is stored any more')
  expect(html).not.toContain('Show the latest')
})

test('there is none under this id: others may be stored, so it offers the latest', async () => {
  const html = await withoutEvent('e1')
  expect(html).toContain('This event is gone')
  expect(html).toContain('Show the latest')
  expect(html).not.toContain('No event is stored any more')
})
