import { describe, expect, test } from 'bun:test'
import type { RealtimeTopic } from '@code-whiskers/studio-domain'
import { announcerOf } from './utils'

const PAUSE_MS = 40

describe('what an open console hears', () => {
  test('one change at once, a storm as one message per pause that names every topic', async () => {
    const sent: RealtimeTopic[][] = []
    const { announce } = announcerOf((topics) => sent.push(topics), PAUSE_MS)

    announce(['alerts'])
    expect(sent).toEqual([['alerts']])

    for (let change = 0; change < 200; change += 1) announce(['alerts'])
    announce(['issues', 'alerts'])
    expect(sent).toHaveLength(1)
    await Bun.sleep(PAUSE_MS * 5)
    expect(sent).toEqual([['alerts'], ['alerts', 'issues']])

    announce(['memory'])
    expect(sent.at(-1)).toEqual(['memory'])
  })

  test('nothing once the socket is gone', async () => {
    const sent: RealtimeTopic[][] = []
    const { announce, stop } = announcerOf((topics) => sent.push(topics), PAUSE_MS)
    announce(['alerts'])
    announce(['alerts'])
    stop()
    await Bun.sleep(PAUSE_MS * 3)
    expect(sent).toHaveLength(1)
  })
})
