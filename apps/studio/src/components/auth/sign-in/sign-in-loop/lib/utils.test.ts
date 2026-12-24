import { expect, test } from 'bun:test'
import { ENSO_R } from '@code-whiskers/ui/brand'
import { REVEAL_MARGIN, REVEAL_WIDTH } from './constants'
import { ROUNDS } from './values'

/** How far the brush's round end reaches along the ring, in degrees. */
const capDegrees = (weight: number) => ((weight / 2 / ENSO_R) * 180) / Math.PI

test('three rounds close the ring: every stroke starts over the last, the end meets the start', () => {
  for (const [index, { arc }] of ROUNDS.entries()) {
    const next = ROUNDS[index + 1]
    if (next) expect(next.arc[0]).toBeLessThan(arc[1])
  }
  const first = ROUNDS[0]
  const last = ROUNDS.at(-1)
  if (!first || !last) throw new Error('no rounds')
  const start = first.arc[0] + 360 - capDegrees(first.weight[0])
  expect(last.arc[1] + capDegrees(last.weight[1])).toBeGreaterThan(start)
})

test('a painted stroke is uncovered whole, round ends included', () => {
  for (const { weight } of ROUNDS) {
    expect(REVEAL_WIDTH).toBeGreaterThan(Math.max(...weight))
    for (const end of weight) expect(REVEAL_MARGIN).toBeGreaterThanOrEqual(capDegrees(end))
  }
})
