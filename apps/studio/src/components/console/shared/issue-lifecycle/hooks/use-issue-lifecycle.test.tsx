import { afterEach, describe, expect, mock, spyOn, test } from 'bun:test'
import type { QueryClient } from '@tanstack/react-query'
import { triageQuery } from '@/integrations/studio-api'
import { whiskersIssuesQuery } from '@/integrations/whiskers'
import { renderPage } from '@/shared/render-page'
import { useConsoleStore } from '../../../use-console-store'
import { issueRow } from '../../console-fixtures'
import type { IssueLifecycleApi } from '../types'
import { useIssueLifecycle } from './use-issue-lifecycle'

const ISSUE = issueRow()
const LIST = whiskersIssuesQuery({ status: 'all', sort: 'last_seen' }).queryKey
const SNOOZE = { kind: 'archive', choice: { kind: 'for', ms: 60_000 } } as const

/** The hook as a page has it, over a cache that holds one issue and what was decided so far. */
async function lifecycle(answer: () => Response) {
  spyOn(globalThis, 'fetch').mockImplementation((async () => answer()) as unknown as typeof fetch)
  const seen: { queryClient?: QueryClient; api?: IssueLifecycleApi } = {}
  const Page = () => {
    seen.api = useIssueLifecycle()
    return null
  }
  await renderPage(<Page />, {
    seed: (queryClient) => {
      seen.queryClient = queryClient
      queryClient.setQueryData(triageQuery().queryKey, [])
      queryClient.setQueryData(LIST, {
        pages: [{ issues: [ISSUE], nextCursor: null, total: 1 }],
        pageParams: [null],
      })
    },
  })
  const { queryClient, api } = seen
  if (!queryClient || !api) throw new Error('the page did not render')
  // Only now: a render with a window is not the server's.
  Object.assign(globalThis, { window: { location: { origin: 'https://studio.test' } } })
  return {
    snooze: async () => {
      api.apply([ISSUE], SNOOZE)
      await Bun.sleep(5)
    },
    isStale: (queryKey: readonly unknown[]) => queryClient.getQueryState(queryKey)?.isInvalidated,
    statusNow: () => queryClient.getQueryData(LIST)?.pages[0]?.issues[0]?.status,
  }
}

afterEach(() => {
  mock.restore()
  Reflect.deleteProperty(globalThis, 'window')
  useConsoleStore.setState({ toast: null })
})

describe('a change that landed', () => {
  test('is read again where decisions are listed, not only on the issue', async () => {
    const page = await lifecycle(() => Response.json({ issues: [], mirrored: true }))
    await page.snooze()
    expect(page.isStale(triageQuery().queryKey)).toBe(true)
    expect(page.isStale(LIST)).toBe(true)
  })

  test('that whiskers has not heard of keeps the page as it is now', async () => {
    const page = await lifecycle(() => Response.json({ issues: [], mirrored: false }))
    await page.snooze()
    expect(page.isStale(triageQuery().queryKey)).toBe(true)
    expect(page.isStale(LIST)).toBe(false)
    expect(page.statusNow()).toBe('archived')
  })
})

test('a change nobody took goes back, says why, and asks for nothing', async () => {
  const page = await lifecycle(() => new Response('', { status: 503 }))
  await page.snooze()
  expect(page.statusNow()).toBe('unresolved')
  expect(page.isStale(triageQuery().queryKey)).toBe(false)
  expect(useConsoleStore.getState().toast?.message).toStartWith('Not snoozed: ')
})
