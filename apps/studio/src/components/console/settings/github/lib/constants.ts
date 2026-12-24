/** The daily check asks GitHub for every member; two missed ones mean it no longer lists the account. */
export const STALE_AFTER_MS = 2 * 24 * 60 * 60 * 1000
