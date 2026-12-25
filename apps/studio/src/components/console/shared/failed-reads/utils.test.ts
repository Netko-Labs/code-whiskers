import { describe, expect, test } from 'bun:test'
import { QueryClient, QueryObserver } from '@tanstack/react-query'
import { ResponseError } from '@/integrations/observability'
import { hasFailed, isUnanswered, refreshEvery, refusalOf, retryFailed } from './utils'

const NOT_THERE = new ResponseError('it is not there any more', 404)
const TOO_MANY = new ResponseError('at most 1000 projects at once', 422)
const SILENT = new ResponseError('whiskers is not answering', 503)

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

describe('refusalOf', () => {
  /** What a page hears whose reads end like this; a read that ends in nothing goes well. */
  async function heard(...ends: (Error | null)[]) {
    const queryClient = new QueryClient()
    const leaving = ends.map((end, index) => {
      const queryFn = () => (end ? Promise.reject(end) : 'an answer')
      const observer = new QueryObserver(queryClient, { queryKey: [index], retry: false, queryFn })
      return observer.subscribe(() => {})
    })
    await Bun.sleep(1)
    return { queryClient, refusal: refusalOf(queryClient), leaving }
  }

  test('a no is what is said of a page as long as nothing on it is without an answer', async () => {
    expect((await heard(null)).refusal).toBeNull()
    expect((await heard(null, NOT_THERE)).refusal).toBe(NOT_THERE)
    expect((await heard(NOT_THERE, SILENT)).refusal).toBeNull()
    expect((await heard(NOT_THERE, new TypeError('Failed to fetch'))).refusal).toBeNull()
  })

  test('what asked too much comes before what is not there, whichever was asked first', async () => {
    expect((await heard(NOT_THERE, TOO_MANY)).refusal).toBe(TOO_MANY)
  })

  test('a page that was left takes its refusal with it', async () => {
    const { queryClient, leaving } = await heard(TOO_MANY)
    for (const leave of leaving) leave()
    expect(refusalOf(queryClient)).toBeNull()
  })
})
