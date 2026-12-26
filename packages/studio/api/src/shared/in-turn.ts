import { MAX_MACHINE_FORWARDS, MAX_MACHINES_WAITING } from './constants'
import { NotForwarded } from './not-forwarded'

const TOO_MANY = 'too many requests are waiting for whiskers'

let underWay = 0
const waiting: (() => void)[] = []

function myTurn(signal: AbortSignal): Promise<void> {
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
 * while the worker is slow, people can still sign in and alerts still leave.
 */
export async function inTurn<Answer>(
  signal: AbortSignal,
  send: () => Promise<Answer>,
): Promise<Answer> {
  if (underWay < MAX_MACHINE_FORWARDS) underWay += 1
  else if (waiting.length < MAX_MACHINES_WAITING) await myTurn(signal)
  else throw new NotForwarded(503, TOO_MANY)
  try {
    return await send()
  } finally {
    const next = waiting.shift()
    if (next) next()
    else underWay -= 1
  }
}
