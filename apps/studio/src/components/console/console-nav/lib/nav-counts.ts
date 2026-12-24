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

/** By `navKey`. A sum with a list missing looks like the whole of it, so it is left out. */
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
      key: 'bucket:inbox',
      reads: countSources({}),
      value: inboxOf('inbox'),
      isFloor: isCutShort(sources),
    },
    { key: 'bucket:assigned', reads: countSources({ isMine: true }), value: inboxOf('assigned') },
    { key: 'bucket:snoozed', reads: countSources({}), value: inboxOf('snoozed') },
    {
      key: 'section:pull-requests',
      reads: ['reviews'],
      value: items.filter((item) => item.kind === 'review').length,
    },
    {
      key: 'section:issues',
      reads: countSources({ lists: ['issues'] }),
      value: unresolvedTotal - errors.filter(({ status }) => status.done).length,
    },
    {
      key: 'section:regressions',
      reads: ['issues'],
      value: errors.filter(({ status }) => status.regressed).length,
    },
  ]

  const isAnswered = ({ reads }: NavCount) => {
    const { missing, waiting } = unansweredOf(sources, reads)
    return missing.length + waiting.length === 0
  }
  return Object.fromEntries(
    counts.filter(isAnswered).map(({ key, value, isFloor }) => [key, countText(value, isFloor)]),
  )
}
