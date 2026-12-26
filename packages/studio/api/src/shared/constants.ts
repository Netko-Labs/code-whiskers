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
/** Of the 256 requests Bun sends at a time. The rest is for people, GitHub and the alerts. */
export const MAX_MACHINE_FORWARDS = 192
/** Many times a burst, each with 1 MiB at most. */
export const MAX_MACHINES_WAITING = 2_000
export const KEY_WANTED = 'Send a CodeWhiskers API key: Authorization: Bearer cw_…'
export const KEY_UNKNOWN =
  'This API key was revoked, or belongs to another CodeWhiskers. Make a new one in Settings → API keys.'
export const KEY_ONLY_READS =
  'An API key only reads here. To change something, sign in to the console.'
