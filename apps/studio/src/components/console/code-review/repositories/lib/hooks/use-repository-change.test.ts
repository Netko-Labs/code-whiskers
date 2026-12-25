import { afterAll, beforeAll, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { QueryClient } from '@tanstack/react-query'
import { repositoriesQuery } from '@/integrations/studio-api'
import { useConsoleStore } from '../../../../use-console-store'
import { repository } from '../../../shared/review-fixtures'
import { repositoryChanger } from './use-repository-change'

const answer = spyOn(globalThis, 'fetch')
const { queryKey } = repositoriesQuery()
const web = repository()

beforeAll(() => {
  Object.assign(globalThis, { window: { location: { origin: 'https://studio.test' } } })
})
beforeEach(() => {
  answer.mockReset()
  useConsoleStore.getState().clearToast()
})
afterAll(() => {
  answer.mockRestore()
  useConsoleStore.getState().clearToast()
  Reflect.deleteProperty(globalThis, 'window')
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
    expect(page.toast()?.message).toBe('Reviews are paused for web')

    page.toast()?.onUndo?.()
    await new Promise((resolve) => setTimeout(resolve, 5))
    expect(page.requests).toEqual([
      { body: { isWatched: false }, shown: [false, true] },
      { body: { isWatched: true }, shown: [true, true] },
    ])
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
})
