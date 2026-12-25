import { expect, test } from 'bun:test'
import { mapWithConcurrency } from './concurrency'

test('keeps the order of its items and never runs more of them at once than it may', async () => {
  let running = 0
  let peak = 0
  const timesTen = async (n: number) => {
    running += 1
    peak = Math.max(peak, running)
    await Bun.sleep(n)
    running -= 1
    return n * 10
  }
  expect(await mapWithConcurrency([5, 1, 3, 2], timesTen, 2)).toEqual([50, 10, 30, 20])
  expect(peak).toBe(2)
})
