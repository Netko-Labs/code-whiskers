export const PERMISSION_CONCURRENCY = 8

/** How long an answer stands for the sync every console load runs. */
export const ACCESS_CACHE_MS = 10 * 60_000
/** ...when a person asks again, having just changed something on GitHub. */
export const ACCESS_FRESH_MS = 15_000
/** ...when it let nobody in or came back incomplete: soon worth asking again, never in a loop. */
export const ACCESS_RETRY_MS = 60_000
/** ...when a person asks again and nobody had installed the App: they may have, just now. */
export const ACCESS_INSTALLING_MS = 5_000

export const FOREIGN_KEY =
  'check GITHUB_APP_ID and GITHUB_APP_PRIVATE_KEY_B64 on the worker: GitHub does not know this App by them'
export const FOREIGN_SECRET =
  'set GITHUB_WEBHOOK_SECRET on the worker to the webhook secret of the App: they differ'
