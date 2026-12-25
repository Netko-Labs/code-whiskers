import { DAY_MS } from '@/shared/format-date'

/** The daily check asks GitHub for every member; two missed ones mean it no longer lists the account. */
export const STALE_AFTER_MS = 2 * DAY_MS
