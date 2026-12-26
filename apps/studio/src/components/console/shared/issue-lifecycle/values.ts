import { DAY_MS, HOUR_MS, MINUTE_MS } from '@/shared/format-date'
import type { ArchiveGroup, ArchiveOption, ResolveOption } from './types'

export const RESOLVE_OPTIONS: ResolveOption[] = [
  { mode: 'now', label: 'Resolve', keys: ['e'] },
  { mode: 'next_release', label: 'Resolve in the next release', keys: ['shift', 'e'] },
]

/** Snoozing is archiving for a while: the first event after that brings the issue back. */
export const SNOOZE_OPTIONS: ArchiveOption[] = [
  { id: '30m', label: '30 minutes', choice: { kind: 'for', ms: 30 * MINUTE_MS } },
  { id: '2h', label: '2 hours', choice: { kind: 'for', ms: 2 * HOUR_MS } },
  { id: '6h', label: '6 hours', choice: { kind: 'for', ms: 6 * HOUR_MS } },
  { id: '1d', label: '1 day', choice: { kind: 'for', ms: DAY_MS } },
  { id: '1w', label: '1 week', choice: { kind: 'for', ms: 7 * DAY_MS } },
]

export const ARCHIVE_GROUPS: ArchiveGroup[] = [
  {
    label: 'Archive',
    options: [{ id: 'forever', label: 'Forever', choice: { kind: 'forever' } }],
  },
  {
    label: 'Until it happens',
    options: [
      { id: 'e10', label: '10 more times', choice: { kind: 'events', count: 10 } },
      { id: 'e100', label: '100 more times', choice: { kind: 'events', count: 100 } },
      { id: 'e1000', label: '1,000 more times', choice: { kind: 'events', count: 1000 } },
    ],
  },
  {
    label: 'Until it reaches',
    options: [
      { id: 'u10', label: '10 more users', choice: { kind: 'users', count: 10 } },
      { id: 'u100', label: '100 more users', choice: { kind: 'users', count: 100 } },
    ],
  },
]

export const LIFECYCLE_UNMIRRORED_NOTE = 'Saved. The lists catch up once Whiskers answers again.'
