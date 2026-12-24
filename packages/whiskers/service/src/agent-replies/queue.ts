import { MAX_ANSWERS_AT_ONCE } from './constants'

const waiting: (() => void)[] = []
let running = 0

/** Runs `work` once one of the few places is free, first come first served. */
export async function inTurn<T>(work: () => Promise<T>): Promise<T> {
  if (running < MAX_ANSWERS_AT_ONCE) running += 1
  else await new Promise<void>((resolve) => waiting.push(resolve))
  try {
    return await work()
  } finally {
    const next = waiting.shift()
    if (next) next()
    else running -= 1
  }
}
