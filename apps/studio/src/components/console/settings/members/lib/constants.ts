import { DAY_MS } from '@/shared/format-date'

/** Below this a filter box is noise: the whole list fits on screen. */
export const MEMBER_SEARCH_FROM = 6

/** better-auth renews a session at most this often, so its age says nothing finer. */
export const SESSION_RENEWAL_MS = DAY_MS
