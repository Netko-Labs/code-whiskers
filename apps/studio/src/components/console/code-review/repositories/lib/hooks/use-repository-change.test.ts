import { afterAll, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { QueryClient } from '@tanstack/react-query'
import { type RepositoryChange, repositoriesQuery } from '@/integrations/studio-api'
import { withWindow } from '@/shared/open-window'
import { useConsoleStore } from '../../../../use-console-store'
import { repository } from '../../../shared/review-fixtures'
import { repositoryChanger } from './use-repository-change'

const answer = spyOn(globalThis, 'fetch')
const { queryKey } = repositoriesQuery()
const web = repository()

withWindow()
beforeEach(() => {
  answer.mockReset()
  useConsoleStore.getState().clearToast()
})
afterAll(() => {
  answer.mockRestore()
  useConsoleStore.getState().clearToast()
})

/** What is on screen when each request goes out, and what studio answers to it. */
function setUp(...answers: Response[]) {
  const queryClient = new QueryClient()
  queryClient.setQueryData(queryKey, [web, repository({ id: 2, name: 'api' })])
  const shown = () => queryClient.getQueryData(queryKey)?.map(({ isWatched }) => isWatched)
  const requests: { body: unknown; shown: unknown }[] = []
  answer.mockImplementation((async (_url: string, init: RequestInit) => {
    requests.push({ body: JSON.parse(String(init.body)), shown: shown() })
    return answers.shift()
  }) as unknown as typeof fetch)
  return {
    change: repositoryChanger(queryClient),
    /** Somebody else's change, as the page hears of it. */
    hear: (fields: RepositoryChange) =>
      queryClient.setQueryData(queryKey, (all) => all?.map((other) => ({ ...other, ...fields }))),
    shown,
    requests,
    toast: () => useConsoleStore.getState().toast,
  }
}

const saved = () => Response.json({ ok: true })

describe('a setting of a repository', () => {
  test('is on screen before it is saved, and can be taken back from its toast', async () => {
    const page = setUp(saved(), saved())
    expect(await page.change(web, { isWatched: false })).toBe(true)
    expect(page.toast()?.message).toBe('Reviews are paused for web: its next push passes unread')

    page.toast()?.onUndo?.()
    await new Promise((resolve) => setTimeout(resolve, 5))
    expect(page.requests).toEqual([
      { body: { isWatched: false }, shown: [false, true] },
      { body: { isWatched: true }, shown: [true, true] },
    ])
    expect(page.shown()).toEqual([true, true])
  })

  test('switched on and off again in a moment arrives in that order', async () => {
    const page = setUp()
    const answers: (() => void)[] = []
    answer.mockImplementation((async (_url: string, init: RequestInit) => {
      page.requests.push({ body: JSON.parse(String(init.body)), shown: page.shown() })
      return new Promise((resolve) => answers.push(() => resolve(saved())))
    }) as unknown as typeof fetch)
    const answerNext = async () => {
      answers.shift()?.()
      await Bun.sleep(1)
    }
    const off = page.change(web, { isWatched: false })
    const on = page.change({ ...web, isWatched: false }, { isWatched: true })
    await Bun.sleep(1)
    expect(page.requests.map(({ body }) => body)).toEqual([{ isWatched: false }])
    await answerNext()
    expect(page.requests.map(({ body }) => body)).toEqual([
      { isWatched: false },
      { isWatched: true },
    ])
    await answerNext()
    expect(await Promise.all([off, on])).toEqual([true, true])
    expect(page.shown()).toEqual([true, true])
  })

  test('goes back by itself when studio says no, with the reason', async () => {
    const page = setUp(new Response('{"message":"you have no access to it"}', { status: 403 }))
    expect(await page.change(web, { isWatched: false })).toBe(false)
    expect(page.requests).toHaveLength(1)
    expect(page.shown()).toEqual([true, true])
    expect(page.toast()?.message).toBe('Not saved: you have no access to it.')
    expect(page.toast()?.onUndo).toBeUndefined()
  })

  test('is not taken back over what somebody else has changed since', async () => {
    const page = setUp(saved(), saved())
    await page.change(web, { unreviewedPaths: ['gen/**'] })
    page.hear({ unreviewedPaths: ['gen/**', '!gen/api.ts'] })
    page.toast()?.onUndo?.()
    expect(page.toast()?.message).toBe('Not undone: the settings of web were changed again since.')
    expect(page.requests).toHaveLength(1)

    await page.change(web, { isWatched: false })
    page.hear({ isWatched: true })
    const { toast } = page
    const said = toast()?.message
    toast()?.onUndo?.()
    expect([toast()?.message, page.requests.length]).toEqual([said, 2])
  })
})
