import { afterEach, describe, expect, mock, spyOn, test } from 'bun:test'
import type { QueryClient } from '@tanstack/react-query'
import { type AnyRouter, useRouter } from '@tanstack/react-router'
import { whiskersIssueQuery, whiskersIssuesQuery } from '@/integrations/whiskers'
import { closeWindow, openWindow } from '@/shared/open-window'
import { renderPage } from '@/shared/render-page'
import * as stillHere from '@/shared/still-here'
import { useConsoleStore } from '../../../use-console-store'
import type { IssueDeletion } from '../types'
import { detailWith, issueWith } from '../utils/test-fixtures'
import { useIssueDeletion } from './use-issue-deletion'

const ISSUE = issueWith()
const LIST = whiskersIssuesQuery({ status: 'all', sort: 'last_seen' }).queryKey
const PAGE = whiskersIssueQuery(ISSUE.id, '14d').queryKey

/** What came of the yes: the page is open unless it was left before the answer. */
async function deleted(answer: () => Response, { isLeft = false } = {}) {
  const asked: unknown[] = []
  spyOn(globalThis, 'fetch').mockImplementation((async (url: string, init: RequestInit) => {
    asked.push([init.method, url, JSON.parse(String(init.body))])
    return answer()
  }) as unknown as typeof fetch)
  spyOn(stillHere, 'useStillHere').mockReturnValue(() => !isLeft)
  const seen: { queryClient?: QueryClient; deletion?: IssueDeletion; router?: AnyRouter } = {}
  const Page = () => {
    seen.router = useRouter()
    seen.deletion = useIssueDeletion(ISSUE)
    return null
  }
  await renderPage(<Page />, {
    seed: (queryClient) => {
      seen.queryClient = queryClient
      queryClient.setQueryData(PAGE, detailWith({ issue: ISSUE }))
      queryClient.setQueryData(LIST, {
        pages: [{ issues: [ISSUE, issueWith({ id: 'i2' })], nextCursor: null, total: 2 }],
        pageParams: [null],
      })
    },
  })
  const { queryClient, deletion, router } = seen
  if (!queryClient || !deletion || !router) throw new Error('the page did not render')
  openWindow()
  const navigate = spyOn(router, 'navigate').mockResolvedValue(undefined)
  deletion.remove()
  await Bun.sleep(5)
  return {
    asked,
    said: useConsoleStore.getState().toast?.message,
    canUndo: useConsoleStore.getState().toast?.onUndo !== undefined,
    ledTo: navigate.mock.calls.map(([options]) => [options.to, options.replace]),
    listed: queryClient.getQueryData(LIST)?.pages[0]?.issues.map(({ id }) => id),
    isPageKept: queryClient.getQueryData(PAGE) !== undefined,
  }
}

const gone = (isGone: boolean) => () => Response.json({ isGone })

afterEach(() => {
  mock.restore()
  closeWindow()
  useConsoleStore.getState().clearToast()
})

describe('a deleted issue', () => {
  test('leaves for the list, which says so and does not show it any more', async () => {
    const { asked, ...page } = await deleted(gone(true))
    expect(asked).toEqual([
      ['POST', '/api/triage/issues/delete', { scope: 'project:p1', issueId: 'i1' }],
    ])
    expect(page).toEqual({
      said: 'Issue deleted',
      canUndo: false,
      ledTo: [['/console/issues', true]],
      listed: ['i2'],
      isPageKept: true,
    })
  })

  test('takes nobody along who went on meanwhile, and is nowhere to come back to', async () => {
    const page = await deleted(gone(true), { isLeft: true })
    expect(page).toMatchObject({ said: 'Issue deleted', ledTo: [], isPageKept: false })
  })

  test('that is not gone yet does not call itself deleted', async () => {
    const page = await deleted(gone(false))
    expect(page.said).toBe('Deleting the issue takes longer than usual. It goes on by itself.')
    expect(page.ledTo).toHaveLength(1)
  })
})

test.each([
  [
    424,
    'Whiskers is not answering. Try again in a moment.',
    'Not deleted: Whiskers is not answering. Try again in a moment.',
  ],
  [404, 'NOT_FOUND', 'Not deleted: CodeWhiskers is being updated. Try again in a moment.'],
  [
    502,
    '<html><h1>502</h1></html>',
    'The server did not answer, so the issue may still be there. Try again in a moment.',
  ],
])('an issue that was not deleted stays, and says why (%i)', async (status, body, said) => {
  const page = await deleted(() => new Response(body, { status }))
  expect(page).toMatchObject({ said, ledTo: [], listed: ['i1', 'i2'], isPageKept: true })
})
