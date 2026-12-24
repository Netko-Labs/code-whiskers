/** Where the newest push of a pull request stands, for whoever waits on its review. */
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
