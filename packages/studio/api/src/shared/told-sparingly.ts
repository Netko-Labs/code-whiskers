import { TOLD_EVERY_MS } from './constants'
import type { Untold } from './types'

const untold = new Map<string, Untold>()

/**
 * Tells the first of a kind at once, and what follows once a minute as one line with how many it
 * were: whoever sends a flood decides how often it happens, and must not decide what the log weighs.
 */
export function tellSparingly(kind: string, tell: Untold['tell']): void {
  const known = untold.get(kind)
  if (known) {
    Object.assign(known, { times: known.times + 1, tell })
    return
  }
  tell()
  const rest: Untold = { times: 0, tell }
  untold.set(kind, rest)
  const minute = setInterval(() => {
    if (rest.times > 0) rest.tell(rest.times)
    else {
      clearInterval(minute)
      untold.delete(kind)
    }
    rest.times = 0
  }, TOLD_EVERY_MS)
  minute.unref()
}
