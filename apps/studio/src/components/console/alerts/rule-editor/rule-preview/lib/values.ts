/** A label nearer to the right edge than this would hang over it. */
export const TICK_ROOM = 0.07
export const DAY_NAME = new Intl.DateTimeFormat('en-US', { weekday: 'short' })
export const HOUR = new Intl.DateTimeFormat('en-US', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

export const HOUR_MS = 3_600_000

/** Singular, plural. */
export const UNIT_NOUN = {
  events: ['error', 'errors'],
  reviews: ['review', 'reviews'],
} as const

export const UNIT_LABEL = { events: 'Errors', reviews: 'Reviews' } as const
