import { formatInteger } from '@/components/shared/stats'
import {
  countSources,
  inBucket,
  isCutShort,
  statusFor,
  unansweredOf,
} from '../../shared/console-data'
import type { TriageBucket } from '../../shared/console-model'
import type { NavCount, NavCountInputs } from './types'

/** Zero is left blank, and "143+" is the least it can be. */
export function countText(value: number, isFloor = false): string {
  return value > 0 ? `${formatInteger(value)}${isFloor ? '+' : ''}` : ''
}

/** By `navPath`. A sum with a list missing looks like the whole of it, so it is left out. */
export function navCountsOf(
  { items, sources, records, viewerId, unresolvedTotal }: NavCountInputs,
  now = new Date(),
): Record<string, string> {
  const statuses = items.map((item) => ({ item, status: statusFor(item, records, now) }))
  const errors = statuses.filter(({ item }) => item.kind === 'error')
  const inboxOf = (bucket: TriageBucket) =>
    statuses.filter(({ item, status }) => inBucket(item, status, bucket, viewerId)).length

  const counts: NavCount[] = [
    {
      path: '/console/triage/inbox',
      reads: countSources({}),
      value: inboxOf('inbox'),
      isFloor: isCutShort(sources),
    },
    {
      path: '/console/triage/assigned',
      reads: countSources({ isMine: true }),
      value: inboxOf('assigned'),
    },
    { path: '/console/triage/snoozed', reads: countSources({}), value: inboxOf('snoozed') },
    {
      path: '/console/pull-requests',
      reads: ['reviews'],
      value: items.filter((item) => item.kind === 'review').length,
    },
    {
      path: '/console/issues',
      reads: countSources({ lists: ['issues'] }),
      value: unresolvedTotal - errors.filter(({ status }) => status.done).length,
    },
    {
      path: '/console/regressions',
      reads: ['issues'],
      value: errors.filter(({ status }) => status.regressed).length,
    },
  ]

  const isAnswered = ({ reads }: NavCount) => {
    const { missing, waiting } = unansweredOf(sources, reads)
    return missing.length + waiting.length === 0
  }
  return Object.fromEntries(
    counts.filter(isAnswered).map(({ path, value, isFloor }) => [path, countText(value, isFloor)]),
  )
}
