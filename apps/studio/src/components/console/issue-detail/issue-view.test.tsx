import { expect, spyOn, test } from 'bun:test'
import { ResponseError } from '@/integrations/observability'
import { whiskersIssueEventQuery, whiskersIssueQuery } from '@/integrations/whiskers'
import { failRead } from '@/shared/fail-read'
import { DAY_MS } from '@/shared/format-date'
import { renderPage } from '@/shared/render-page'
import * as keys from '@/shared/single-keys'
import { IssueView } from './issue-view'
import { detailWith, eventWith, issueWith } from './lib/utils/test-fixtures'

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

test('an event a phone kept for two days says so beside when it came in', async () => {
  const receivedAt = new Date()
  const occurredAt = new Date(receivedAt.getTime() - 2 * DAY_MS)
  const html = await renderPage(<IssueView issueId="i1" seed={issueWith({ eventCount: 1 })} />, {
    seed: (queryClient) =>
      queryClient.setQueryData(
        whiskersIssueEventQuery('i1', 'latest').queryKey,
        eventWith({ receivedAt, occurredAt }),
      ),
  })
  expect(html).toContain('just now')
  expect(html).toContain('happened 2d ago')
})

test('an open page of an issue somebody deleted says so instead of what it still knows', async () => {
  const html = await renderPage(<IssueView issueId="i1" isPage />, {
    seed: (queryClient) => {
      const { queryKey } = whiskersIssueQuery('i1', '14d')
      failRead(queryClient, queryKey, new ResponseError('That no longer exists', 404))
      queryClient.getQueryCache().find({ queryKey })?.setState({ data: detailWith() })
    },
  })
  expect(html).toContain('Issue not found')
  expect(html).toContain('It was deleted, ')
  expect(html).toContain('href="/console/issues"')
  expect(html).not.toContain('Boom')
})

test('an issue advertises its letters only while they work, and always offers Enter', async () => {
  const pane = () => renderPage(<IssueView issueId="i1" seed={issueWith()} />)
  const on = await pane()
  for (const letter of ['i', 's', 'a', 'e', 'o', 'n']) {
    expect(on).toContain(`aria-keyshortcuts="${letter}"`)
  }
  const setting = spyOn(keys, 'useSingleKeys').mockReturnValue({ isOn: false, setOn: () => {} })
  try {
    const off = await pane()
    expect(off).not.toMatch(/aria-keyshortcuts="[a-z]"/)
    expect(off).toContain('aria-keyshortcuts="Enter"')
    expect(off).not.toMatch(/event · [ON]/)
  } finally {
    setting.mockRestore()
  }
})
