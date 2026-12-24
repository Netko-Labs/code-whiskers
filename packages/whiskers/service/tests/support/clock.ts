import { spyOn } from 'bun:test'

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
      while (waits.length === 0) await new Promise((resolve) => setTimeout(resolve, 1))
      waits.shift()?.()
    },
  }
}
