import { LINE_LIMITS, REQUEST_BYTES } from './constants'
import { NotForwarded } from './not-forwarded'
import type { Line, LineName } from './types'

const TOO_MANY = 'too many requests are waiting for whiskers'

const LINES: Record<LineName, Line> = {
  machines: { underWay: 0, waitingBytes: 0, waiting: [] },
  github: { underWay: 0, waitingBytes: 0, waiting: [] },
}

function myTurn({ waiting }: Line, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const begin = () => {
      signal.removeEventListener('abort', leave)
      resolve()
    }
    const leave = () => {
      waiting.splice(waiting.indexOf(begin), 1)
      reject(signal.reason)
    }
    waiting.push(begin)
    signal.addEventListener('abort', leave, { once: true })
  })
}

/**
 * What machines send goes first come, first served, and never takes up all that Bun sends at a time:
 * while the worker is slow, people can still sign in and alerts still leave. GitHub stands in a line
 * of its own: a burst of events does not hold up a push.
 */
export async function inTurn<Answer>(
  name: LineName,
  bodyBytes: number,
  signal: AbortSignal,
  send: () => Promise<Answer>,
): Promise<Answer> {
  const line = LINES[name]
  const limits = LINE_LIMITS[name]
  const bytes = REQUEST_BYTES + bodyBytes
  if (line.underWay < limits.underWay) line.underWay += 1
  else if (line.waitingBytes + bytes <= limits.waitingBytes) {
    line.waitingBytes += bytes
    await myTurn(line, signal).finally(() => {
      line.waitingBytes -= bytes
    })
  } else throw new NotForwarded(503, TOO_MANY)
  try {
    return await send()
  } finally {
    const next = line.waiting.shift()
    if (next) next()
    else line.underWay -= 1
  }
}
