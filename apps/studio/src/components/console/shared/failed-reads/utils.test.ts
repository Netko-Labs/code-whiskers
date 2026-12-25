import { describe, expect, test } from 'bun:test'
import { QueryClient, QueryObserver } from '@tanstack/react-query'
import { hasFailed, isUnanswered, refreshEvery, retryFailed } from './utils'

/** A mounted read that fails until `isUp`, counting how often it was asked. */
function mountRead(queryClient: QueryClient, key: string, worker: { isUp: boolean }) {
  const read = { asked: 0 }
  const observer = new QueryObserver(queryClient, {
    queryKey: [key],
    retry: false,
    queryFn: async () => {
      read.asked += 1
      if (!worker.isUp) throw new Error('worker does not answer')
      return key
    },
  })
  return { read, observer, unmount: observer.subscribe(() => {}) }
}

test('a timer keeps fresh what was read, and never blinks where nothing was', () => {
  expect(refreshEvery(60)({ state: { data: [] } })).toBe(60)
  expect(refreshEvery(60)({ state: { data: undefined } })).toBe(false)
  expect(refreshEvery(false)({ state: { data: [] } })).toBe(false)
})

describe('retryFailed', () => {
  test('one press repairs every part of the page that failed, and only those', async () => {
    const queryClient = new QueryClient()
    const up = { isUp: true }
    const down = { isUp: false }
    const chart = mountRead(queryClient, 'chart', down)
    const list = mountRead(queryClient, 'list', down)
    const menu = mountRead(queryClient, 'menu', up)
    await Bun.sleep(0)
    expect([chart, list, menu].map(({ observer }) => observer.getCurrentResult().status)).toEqual([
      'error',
      'error',
      'success',
    ])

    down.isUp = true
    await retryFailed(queryClient)

    expect([chart, list].map(({ observer }) => observer.getCurrentResult().data)).toEqual([
      'chart',
      'list',
    ])
    expect(menu.read.asked).toBe(1)
  })

  test('a read that failed has failed until it answers, also while it is tried again', async () => {
    const queryClient = new QueryClient()
    const worker = { isUp: false }
    const { observer } = mountRead(queryClient, 'worker', worker)
    const look = () => {
      const read = observer.getCurrentResult()
      return [isUnanswered(read), hasFailed(read)]
    }
    expect(look()).toEqual([true, false])
    await Bun.sleep(1)
    expect(look()).toEqual([false, true])

    const again = observer.refetch()
    expect(observer.getCurrentResult().isError).toBe(false)
    expect(look()).toEqual([false, true])
    await again

    worker.isUp = true
    await Bun.sleep(2)
    await observer.refetch()
    expect(look()).toEqual([false, false])
  })

  test('a failed read of a page that was left stays where it is', async () => {
    const queryClient = new QueryClient()
    const left = mountRead(queryClient, 'left', { isUp: false })
    await Bun.sleep(0)
    left.unmount()

    await retryFailed(queryClient)

    expect(left.read.asked).toBe(1)
  })
})
