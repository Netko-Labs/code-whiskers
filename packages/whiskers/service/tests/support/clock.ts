import { afterAll, afterEach, beforeEach, expect, setSystemTime, spyOn } from 'bun:test'
import { forgetDecisions } from '../../src/review/recompute/queue'
import { isBusy } from '../../src/shared/busy'
import { eventually } from './eventually'

/** The waits of tests themselves are far shorter, those of the background retries far longer. */
const LONG_MS = 1_000

/** Lets each long wait of the background retries pass when the test says so. */
export function holdLongWaits() {
  const sleep = Bun.sleep
  const waits: (() => void)[] = []
  spyOn(Bun, 'sleep').mockImplementation((ms) =>
    Number(ms) < LONG_MS
      ? sleep(ms)
      : new Promise<void>((resolve) => {
          waits.push(resolve)
        }),
  )
  return {
    waits,
    tick: async () => {
      await eventually(() => expect(waits, 'a background retry that waits').not.toBeEmpty())
      waits.shift()?.()
    },
  }
}

/** What a call left to go on without it would find the rows of the next test, and move its clock. */
async function allSettled(): Promise<void> {
  do {
    forgetDecisions()
    await new Promise((resolve) => setTimeout(resolve, 1))
  } while (isBusy())
}

/** Each wait is over at once, and the clock has moved on by as much. */
export function skipWaits(): void {
  const sleeping = spyOn(Bun, 'sleep')
  beforeEach(() => {
    sleeping.mockImplementation(async (ms) => {
      setSystemTime(new Date(Date.now() + Number(ms)))
    })
  })
  afterEach(async () => {
    await allSettled()
    setSystemTime()
  })
  afterAll(() => sleeping.mockRestore())
}
