import { DAY_MS } from '@/shared/format-date'
import { DONE_WINDOW_MS } from '../../shared/console-data'

/** As far back as "Show done" goes. */
export const DONE_DAYS = DONE_WINDOW_MS / DAY_MS

/** How long a triaged row takes to fold away; matches `duration-base`. */
export const LEAVE_MS = 180

/** Ties a row to its item, for the keys that act on the one with the focus. */
export const ITEM_ID_ATTRIBUTE = 'data-item-id'
