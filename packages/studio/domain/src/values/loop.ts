/** Where the newest push of a pull request stands; whiskers names the same ones. */
export const LOOP_STATES = [
  'none',
  'queued',
  'running',
  'completed',
  'failed',
  'superseded',
  'paused',
  'closed',
] as const
export type LoopState = (typeof LOOP_STATES)[number]
