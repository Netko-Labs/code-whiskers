import { afterEach, beforeEach, describe, expect, jest, test } from 'bun:test'
import type { RealtimeTopic } from '@code-whiskers/studio-domain'
import { z } from 'zod'
import { announcerOf, invalidationsOf } from './utils'

const PAUSE_MS = 1_000

describe('what an open console hears', () => {
  beforeEach(() => {
    jest.useFakeTimers()
  })
  afterEach(() => {
    jest.useRealTimers()
  })

  test('one change at once, a storm as one message per pause that names every topic', () => {
    const sent: RealtimeTopic[][] = []
    const { announce } = announcerOf((topics) => sent.push(topics), PAUSE_MS)

    announce(['alerts'])
    expect(sent).toEqual([['alerts']])

    for (let change = 0; change < 200; change += 1) announce(['alerts'])
    announce(['issues', 'alerts'])
    jest.advanceTimersByTime(PAUSE_MS - 1)
    expect(sent).toHaveLength(1)
    jest.advanceTimersByTime(1)
    expect(sent).toEqual([['alerts'], ['alerts', 'issues']])

    jest.advanceTimersByTime(PAUSE_MS)
    announce(['memory'])
    expect(sent.at(-1)).toEqual(['memory'])
  })

  test('nothing once the socket is gone', () => {
    const sent: RealtimeTopic[][] = []
    const { announce, stop } = announcerOf((topics) => sent.push(topics), PAUSE_MS)
    announce(['alerts'])
    announce(['alerts'])
    stop()
    jest.advanceTimersByTime(PAUSE_MS)
    expect(sent).toHaveLength(1)
  })
})

describe('what a tab opened before the last deploy hears', () => {
  const olderTopics = z.array(z.enum(['reviews', 'issues', 'logs', 'traces', 'alerts', 'memory']))

  test('every topic it knows, though the same second brought two it does not', () => {
    const heard = invalidationsOf(['issues', 'triage', 'repositories', 'alerts']).flatMap(
      ({ topics }) => olderTopics.safeParse(topics).data ?? [],
    )
    expect(heard).toEqual(['issues', 'alerts'])
  })

  test('nothing is said twice, and nothing empty', () => {
    expect(invalidationsOf(['issues'])).toEqual([{ type: 'invalidate', topics: ['issues'] }])
    expect(invalidationsOf(['triage'])).toEqual([{ type: 'invalidate', topics: ['triage'] }])
    expect(invalidationsOf(['reviews', 'triage', 'issues'])).toEqual([
      { type: 'invalidate', topics: ['reviews', 'issues'] },
      { type: 'invalidate', topics: ['triage'] },
    ])
  })
})
