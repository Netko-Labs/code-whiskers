import { afterEach, beforeEach, describe, expect, jest, test } from 'bun:test'
import { QueryClient, QueryObserver } from '@tanstack/react-query'
import { whiskersLatestTelemetryQuery } from '@/integrations/whiskers'
import { passTime } from '@/shared/pass-time'
import { createRefresher } from './refresher'
import { topicKeys } from './utils'

const KEY = ['whiskers', 'logs']

/** A page showing one query that takes `answersInMs`; `reads` counts how often it was asked. */
async function watching(answersInMs: number, meta?: Record<string, unknown>) {
  const client = new QueryClient()
  let reads = 0
  const observer = new QueryObserver(client, {
    queryKey: [...KEY, 'volume'],
    queryFn: async () => {
      reads += 1
      const answer = reads
      await Bun.sleep(answersInMs)
      return answer
    },
    meta,
  })
  const unsubscribe = observer.subscribe(() => {})
  await passTime(answersInMs)
  const refresher = createRefresher(client)
  return {
    client,
    refresher,
    shown: () => client.getQueryData<number>([...KEY, 'volume']) ?? 0,
    reads: () => reads,
    leave: () => {
      refresher.stop()
      unsubscribe()
    },
  }
}

async function announce(refresh: () => void, times: number, everyMs: number) {
  for (let count = 0; count < times; count += 1) {
    refresh()
    await passTime(everyMs)
  }
}

beforeEach(() => {
  jest.useFakeTimers()
})
afterEach(() => {
  jest.useRealTimers()
})

describe('createRefresher', () => {
  test('a query slower than the announcements still gets to answer', async () => {
    const page = await watching(60)
    await announce(() => page.refresher.refresh(KEY), 40, 20)
    expect(page.shown()).toBeGreaterThan(1)
    page.leave()
  })

  test('the change that came in last is read, even while an answer was on its way', async () => {
    const page = await watching(60)
    page.refresher.refresh(KEY)
    await passTime(20)
    page.refresher.refresh(KEY)
    await passTime(400)
    expect(page.reads()).toBe(3)
    expect(page.shown()).toBe(3)
    page.leave()
  })

  test('an expensive query is read at the pace it asked for, and once more at the end', async () => {
    const page = await watching(1, { refreshEveryMs: 150 })
    await announce(() => page.refresher.refresh(KEY), 10, 10)
    await passTime(49)
    expect(page.reads()).toBe(1)
    await passTime(1)
    expect(page.reads()).toBe(2)
    await passTime(400)
    expect(page.reads()).toBe(2)
    page.leave()
  })

  test('the first line ever sent is known to an open page within a quarter of a minute', async () => {
    const client = new QueryClient()
    let lastLogAt: Date | null = null
    const observer = new QueryObserver(client, {
      ...whiskersLatestTelemetryQuery(undefined),
      queryFn: async () => ({ lastLogAt, lastSpanAt: null }),
    })
    const unsubscribe = observer.subscribe(() => {})
    await passTime(1)
    const refresher = createRefresher(client)
    lastLogAt = new Date()
    topicKeys(['logs']).forEach(refresher.refresh)
    await passTime(15_000)
    expect(observer.getCurrentResult().data?.lastLogAt).toEqual(lastLogAt)
    refresher.stop()
    unsubscribe()
  })

  test('a query nobody is looking at is only marked, to be read when someone comes back', async () => {
    const page = await watching(1)
    page.client.setQueryData([...KEY, 'elsewhere'], 'held')
    page.refresher.refresh(KEY)
    expect(page.client.getQueryState([...KEY, 'elsewhere'])?.isInvalidated).toBe(true)
    page.leave()
  })
})
