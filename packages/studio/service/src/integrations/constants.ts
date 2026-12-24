export const DELIVERY_TIMEOUT_MS = 8_000
/** Part of the above: how long a service's addresses have to take a connection. */
export const CONNECT_TIMEOUT_MS = 3_000
/** As many as Bun's `fetch` tries at once for a name with several addresses. */
export const CONNECTS_MAX = 4
export const DELIVERY_ATTEMPTS = 3
/** The least before the second attempt, then before the third; each stretches up to twice that. */
export const RETRY_DELAYS_MS = [3_000, 30_000]
/** Past this a `Retry-After` is a no: the alert would arrive too late to be one. */
export const RETRY_AFTER_MAX_MS = 60_000

/** Slack advises 4,000 characters; Discord refuses more than 2,000. */
export const SLACK_TEXT_MAX = 4_000
export const DISCORD_CONTENT_MAX = 2_000
export const NOTICE_TITLE_MAX = 400

/** How much of a refusal is read, and how much of it is kept. */
export const ANSWER_READ_MAX = 2_000
export const ANSWER_MAX = 200
