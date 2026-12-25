/** Above any `event_count` (a 4-byte integer), so an open issue outranks every closed one. */
export const OPEN_ISSUE_RANK = 2 ** 32

/** Newest events of an issue whose frames are read for suspect commits. */
export const SUSPECT_EVENT_SAMPLE = 5
