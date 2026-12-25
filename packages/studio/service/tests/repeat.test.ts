import { expect, test } from 'bun:test'
import { repeat } from '../src/shared'

const SOON = { firstAfterMs: 0, everyMs: 1 }

test('a pass begins only after the one before it, and none once it was stopped', async () => {
  const third = Promise.withResolvers<void>()
  let running = 0
  let peak = 0
  let passes = 0
  const pass = async () => {
    running += 1
    peak = Math.max(peak, running)
    await Bun.sleep(5)
    running -= 1
    passes += 1
    if (passes === 3) third.resolve()
  }
  const stop = repeat('test', pass, SOON)
  await third.promise
  stop()
  await Bun.sleep(20)
  expect({ passes, peak }).toEqual({ passes: 3, peak: 1 })
})

test('a pass that fails is followed by the next one', async () => {
  const second = Promise.withResolvers<void>()
  let passes = 0
  const stop = repeat(
    'test',
    async () => {
      passes += 1
      if (passes === 1) throw new Error('the database is away')
      second.resolve()
    },
    SOON,
  )
  await second.promise
  stop()
  expect(passes).toBe(2)
})
