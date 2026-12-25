import { MAX_LONG_BODIES, MAX_LONG_BYTES } from './constants'
import { NotForwarded } from './not-forwarded'

const TOO_MANY = 'too many bodies over 1 MiB at once'

const underWay = { bodies: 0, bytes: 0 }

/** Sends a long body when there is room for it, and keeps that room until it has its answer. */
export async function withRoomFor<Answer>(
  bytes: number,
  send: () => Promise<Answer>,
): Promise<Answer> {
  if (underWay.bodies >= MAX_LONG_BODIES || underWay.bytes + bytes > MAX_LONG_BYTES) {
    throw new NotForwarded(503, TOO_MANY)
  }
  underWay.bodies += 1
  underWay.bytes += bytes
  try {
    return await send()
  } finally {
    underWay.bodies -= 1
    underWay.bytes -= bytes
  }
}
