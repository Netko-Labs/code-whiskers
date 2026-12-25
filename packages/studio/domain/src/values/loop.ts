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

/** What whiskers calls the changed files GitHub does not list. No pattern of a repository names them. */
export const UNLISTED_FILES = 'files past the first 3,000'
