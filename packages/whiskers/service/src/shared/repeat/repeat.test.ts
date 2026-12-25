import { afterEach, expect, mock, spyOn, test } from 'bun:test'
import * as observability from '@code-whiskers/observability/server'
import { repeat } from './repeat'

const SOON = { firstAfterMs: 0, everyMs: 1 }

afterEach(() => mock.restore())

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

test('a pass that fails is followed by the next one, and an outage is reported once', async () => {
  const reported = spyOn(observability, 'reportError').mockReturnValue()
  const last = Promise.withResolvers<void>()
  const passes = ['away', 'still away', 'fine', 'away again', 'fine']
  const stop = repeat(
    'sweep',
    async () => {
      const outcome = passes.shift()
      if (passes.length === 0) last.resolve()
      if (outcome !== 'fine') throw new Error(outcome)
    },
    SOON,
  )
  await last.promise
  stop()
  const scope = { tags: { task: 'sweep' } }
  expect(reported.mock.calls).toEqual([
    [new Error('away'), scope],
    [new Error('away again'), scope],
  ])
})

test('a pass that is cut short by the stop is no outage', async () => {
  const reported = spyOn(observability, 'reportError').mockReturnValue()
  const begun = Promise.withResolvers<void>()
  const cut = Promise.withResolvers<void>()
  const pass = () => {
    begun.resolve()
    return cut.promise
  }
  const stop = repeat('sweep', pass, SOON)
  await begun.promise
  stop()
  cut.reject(new Error('the database is closed'))
  await Bun.sleep(5)
  expect(reported).not.toHaveBeenCalled()
})
