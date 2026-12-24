import { describe, expect, test } from 'bun:test'
import { QueryClient, QueryObserver } from '@tanstack/react-query'
import { retryFailed } from './utils'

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

  test('a failed read of a page that was left stays where it is', async () => {
    const queryClient = new QueryClient()
    const left = mountRead(queryClient, 'left', { isUp: false })
    await Bun.sleep(0)
    left.unmount()

    await retryFailed(queryClient)

    expect(left.read.asked).toBe(1)
  })
})
