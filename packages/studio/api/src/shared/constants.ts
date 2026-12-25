/**
 * Above the longest wait a route allows itself (the reviewer test gives up after 120 s), below
 * Bun's maximum of 255. Not 0, which is "never": the limit outlives the answer, and a proxy keeps
 * the connection for its next caller.
 */
export const SLOW_ANSWER_SECONDS = 240
/** Many times what any of our own routes takes, and small enough to parse for a stranger. */
export const MAX_BODY_BYTES = 1024 * 1024
export const KEY_WANTED = 'Send a CodeWhiskers API key: Authorization: Bearer cw_…'
export const KEY_UNKNOWN =
  'This API key was revoked, or belongs to another CodeWhiskers. Make a new one in Settings → API keys.'
export const KEY_ONLY_READS =
  'An API key only reads here. To change something, sign in to the console.'
