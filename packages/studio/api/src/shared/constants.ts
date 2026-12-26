import type { LineLoad, LineName } from './types'

/**
 * Above the longest wait a route allows itself (the reviewer test gives up after 120 s), below
 * Bun's maximum of 255. Not 0, which is "never": the limit outlives the answer, and a proxy keeps
 * the connection for its next caller.
 */
export const SLOW_ANSWER_SECONDS = 240
/** Many times what any of our own routes takes, and small enough to parse for a stranger. */
export const MAX_BODY_BYTES = 1024 * 1024
/** Each holds one of the 256 requests Bun sends at a time. */
export const MAX_LONG_BODIES = 32
/** Of all of them together: the worker holds each whole, in about one and a half times its size. */
export const MAX_LONG_BYTES = 256 * MAX_BODY_BYTES
/** What our server takes at most (`patches/nitro`), and so the most a body without a length can have. */
export const MAX_SERVED_BYTES = 25 * MAX_BODY_BYTES
/**
 * 20 MiB at 85 KiB a second. Below the 5 minutes after which Bun gives up on a request it sends: that
 * would look like a worker that does not answer.
 */
export const FORWARDED_BODY_MS = 4 * 60_000
/**
 * How long a worker that has taken a request may say nothing before its caller hears of it. GitHub
 * hangs up after 10 seconds, most exporters do too, and a browser is cut off by the limit above.
 */
export const GITHUB_WAITS_MS = 8_000
export const MACHINE_WAITS_MS = 30_000
export const READER_WAITS_MS = 60_000
/** A project with a million events takes the worker a while to delete. */
export const WRITER_WAITS_MS = 200_000
/** What one that waits takes of our memory beside its body, measured at 27 to 29 KiB. */
export const REQUEST_BYTES = 32 * 1024
/**
 * How many the worker has at once: together the 64 connections that Bun keeps open. It opens one for
 * each further request and closes it again, and a burst of those leaves no port free within a minute.
 * Behind them waits what fits, some 8,000 small ones in each line. Refusing them sooner spares
 * nothing: whoever sends a flood comes back at once, and studio then has no time for anybody else.
 */
export const LINE_LIMITS: Record<LineName, LineLoad> = {
  machines: { underWay: 48, waitingBytes: 256 * MAX_BODY_BYTES },
  github: { underWay: 16, waitingBytes: 256 * MAX_BODY_BYTES },
}
export const TOLD_EVERY_MS = 60_000
export const KEY_WANTED = 'Send a CodeWhiskers API key: Authorization: Bearer cw_…'
export const KEY_UNKNOWN =
  'This API key was revoked, or belongs to another CodeWhiskers. Make a new one in Settings → API keys.'
export const KEY_ONLY_READS =
  'An API key only reads here. To change something, sign in to the console.'
