import { afterEach, describe, expect, mock, spyOn, test } from 'bun:test'
import type { QueryClient } from '@tanstack/react-query'
import { triageQuery } from '@/integrations/studio-api'
import { whiskersIssuesQuery } from '@/integrations/whiskers'
import { closeWindow, openWindow } from '@/shared/open-window'
import { renderPage } from '@/shared/render-page'
import { useConsoleStore } from '../../../use-console-store'
import { issueRow } from '../../console-fixtures'
import type { IssueLifecycleApi } from '../types'
import { useIssueLifecycle } from './use-issue-lifecycle'

const ISSUE = issueRow()
const OTHER = issueRow({ id: 'issue-2', fingerprint: 'other' })
const LIST = whiskersIssuesQuery({ status: 'all', sort: 'last_seen' }).queryKey
const SNOOZE = { kind: 'archive', choice: { kind: 'for', ms: 60_000 } } as const
const RESOLVE = { kind: 'resolve', mode: 'now' } as const

/** The hook as a page has it, over a cache that holds two issues and what was decided so far. */
async function lifecycle(answer: () => Response | Promise<Response>) {
  const asked: string[] = []
  spyOn(globalThis, 'fetch').mockImplementation((async (_url: string, init: RequestInit) => {
    const { status, issueIds } = JSON.parse(String(init.body))
    asked.push(`${status} ${issueIds}`)
    return answer()
  }) as unknown as typeof fetch)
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
        pages: [{ issues: [ISSUE, OTHER], nextCursor: null, total: 2 }],
        pageParams: [null],
      })
    },
  })
  const { queryClient, api } = seen
  if (!queryClient || !api) throw new Error('the page did not render')
  openWindow()
  return {
    api,
    asked,
    snooze: async () => {
      api.apply([ISSUE], SNOOZE)
      await Bun.sleep(5)
    },
    isStale: (queryKey: readonly unknown[]) => queryClient.getQueryState(queryKey)?.isInvalidated,
    statusNow: (at = 0) => queryClient.getQueryData(LIST)?.pages[0]?.issues[at]?.status,
  }
}

afterEach(() => {
  mock.restore()
  closeWindow()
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

test('a change nobody took goes back, says of which issue and why, and asks for nothing', async () => {
  const page = await lifecycle(() => new Response('', { status: 503 }))
  await page.snooze()
  expect(page.statusNow()).toBe('unresolved')
  expect(page.isStale(triageQuery().queryKey)).toBe(false)
  expect(useConsoleStore.getState().toast?.message).toStartWith(`${ISSUE.title} was not snoozed: `)
})

describe('a change that is still under way', () => {
  test('is taken back after it, and its answer moves nothing any more', async () => {
    const answers = [Promise.withResolvers<Response>(), Promise.withResolvers<Response>()]
    const [resolved, undone] = answers
    const page = await lifecycle(() => answers.shift()?.promise ?? Response.error())
    page.api.apply([ISSUE], RESOLVE)
    useConsoleStore.getState().toast?.onUndo?.()
    await Bun.sleep(5)
    expect(page.asked).toEqual(['resolved issue-1'])
    expect(page.statusNow()).toBe('unresolved')

    resolved?.resolve(Response.json({ issues: [{ ...ISSUE, status: 'resolved' }], mirrored: true }))
    await Bun.sleep(5)
    expect(page.asked).toEqual(['resolved issue-1', 'unresolved issue-1'])
    expect(page.statusNow()).toBe('unresolved')
    undone?.resolve(Response.json({ issues: [ISSUE], mirrored: true }))
    await Bun.sleep(5)
    expect(page.statusNow()).toBe('unresolved')
  })

  /** The first change is refused only after `then` made another. */
  async function refusedLate(then: (api: IssueLifecycleApi) => void) {
    const late = Promise.withResolvers<Response>()
    const answers = [late.promise, Response.json({ issues: [], mirrored: true })]
    const page = await lifecycle(() => answers.shift() ?? Response.error())
    page.api.apply([ISSUE], RESOLVE)
    then(page.api)
    late.resolve(new Response('', { status: 503 }))
    await Bun.sleep(5)
    return [page.statusNow(0), page.statusNow(1)]
  }

  test('takes nothing else back with it when it fails', async () => {
    const statuses = await refusedLate((api) => api.apply([OTHER], RESOLVE))
    expect(statuses).toEqual(['unresolved', 'resolved'])
  })

  test('leaves what was changed about the issue since when it fails', async () => {
    const statuses = await refusedLate((api) => api.apply([ISSUE], SNOOZE))
    expect(statuses).toEqual(['archived', 'unresolved'])
  })
})
