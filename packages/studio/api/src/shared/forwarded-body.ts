import { FORWARDED_BODY_MS, MAX_BODY_BYTES, MAX_SERVED_BYTES } from './constants'
import { NotForwarded } from './not-forwarded'
import type { ForwardedBody } from './types'

const TOO_SLOW = 'the body took longer than 4 minutes'
const TOO_LARGE = 'body over the limit of the server'
const SENDER_GONE = 'the sender went away'

/**
 * Up to 1 MiB is held until it is complete, so that a slow sender takes up nothing of the worker's.
 * What is longer is passed on while it arrives: only the worker can tell whose it is.
 */
export async function forwardedBody({
  method,
  headers,
  body,
  signal,
}: Request): Promise<ForwardedBody> {
  if (!body || method === 'GET' || method === 'HEAD') return { isLong: false }
  const reader = body.getReader()
  const until = Date.now() + FORWARDED_BODY_MS
  // The time is asked with every piece: whoever sends less than some 16 KiB a second Bun cuts off.
  const next = async () => {
    const { value } = await reader.read().catch(() => {
      // What is over the server's limit Bun has refused itself, and that leaves the signal alone.
      throw signal.aborted ? new NotForwarded(499, SENDER_GONE) : new NotForwarded(413, TOO_LARGE)
    })
    if (Date.now() > until) throw new NotForwarded(408, TOO_SLOW)
    return value
  }
  const begun: Uint8Array[] = []
  let size = 0
  while (size <= MAX_BODY_BYTES) {
    const piece = await next()
    if (!piece) return { isLong: false, body: Buffer.concat(begun) }
    begun.push(piece)
    size += piece.byteLength
  }
  const passedOn = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const piece = begun.shift() ?? (await next())
      if (piece) controller.enqueue(piece)
      else controller.close()
    },
  })
  // It can be trusted: Bun reads no more than that, and refuses one that stands beside chunks.
  const bytes = Number(headers.get('content-length')) || MAX_SERVED_BYTES
  return { isLong: true, bytes, body: passedOn }
}
