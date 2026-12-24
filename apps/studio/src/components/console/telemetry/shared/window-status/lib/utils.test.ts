import { describe, expect, test } from 'bun:test'
import { QueryClient, QueryObserver } from '@tanstack/react-query'
import type { WorkerPulse } from './types'
import { pulseOf, windowStatusOf } from './utils'

describe('pulseOf', () => {
  test('a worker that is asked again stays silent until it answers', async () => {
    let isUp = false
    const worker = new QueryObserver(new QueryClient(), {
      queryKey: ['pulse'],
      retry: false,
      queryFn: async () => {
        if (!isUp) throw new Error('worker does not answer')
        return 'heard'
      },
    })
    const seen: WorkerPulse[] = []
    worker.subscribe((result) => seen.push(pulseOf(result)))
    expect(pulseOf(worker.getCurrentResult())).toBe('asked')

    await worker.refetch()
    seen.length = 0
    await worker.refetch()
    expect(seen.length).toBeGreaterThan(1)
    expect(new Set(seen)).toEqual(new Set(['silent']))

    isUp = true
    await Bun.sleep(2)
    await worker.refetch()
    expect(pulseOf(worker.getCurrentResult())).toBe('answering')
  })
})

describe('windowStatusOf', () => {
  test('nothing is called live before the worker has answered, however well connected', () => {
    expect(windowStatusOf(false, 'connected', 'asked')).toEqual({
      isLive: false,
      label: 'Connecting',
    })
    expect(windowStatusOf(false, 'connected', 'answering')).toEqual({ isLive: true, label: 'Live' })
    expect(windowStatusOf(false, 'connected', 'silent').label).toBe('Not updating')
  })

  test('a lost connection is said before the worker, and an exact window is neither', () => {
    expect(windowStatusOf(false, 'reconnecting', 'answering')).toEqual({
      isLive: false,
      label: 'Reconnecting',
    })
    expect(windowStatusOf(true, 'connected', 'answering')).toEqual({ isLive: false })
  })
})
