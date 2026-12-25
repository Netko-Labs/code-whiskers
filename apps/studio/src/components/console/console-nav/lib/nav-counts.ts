import { formatInteger } from '@/components/shared/stats'
import { countSources, cutNote, inBucket, statusFor, unansweredOf } from '../../shared/console-data'
import type { TriageBucket } from '../../shared/console-model'
import { isInScope } from '../../shared/console-scope'
import type { NavCount, NavCountInputs } from './types'

/** Zero is left blank, and "143+" is the least it can be. */
export function countText(value: number, isFloor = false): string {
  return value > 0 ? `${formatInteger(value)}${isFloor ? '+' : ''}` : ''
}

/**
 * By `navPath`: what waits for a person behind each row, in the scope the console shows. A sum with a
 * list missing looks like the whole of it, so it is left out.
 */
export function navCountsOf({
  items,
  now,
  sources,
  beyond,
  records,
  viewerId,
  scope,
}: NavCountInputs): Record<string, string> {
  const isScoped = scope.value !== null
  const entries = items
    .filter((item) => isInScope(scope, item))
    .map((item) => ({ item, status: statusFor(item, records, now) }))
  const inBucketOf = (bucket: TriageBucket) =>
    entries.filter(({ item, status }) => inBucket(item, status, bucket, viewerId))
  const inbox = inBucketOf('inbox')
  const issues = inbox.flatMap(({ item }) => item.issue ?? [])
  const unread = beyond.count ?? 0

  const counts: NavCount[] = [
    {
      path: '/console/triage/inbox',
      reads: countSources({ isScoped }),
      value: inbox.length + unread,
    },
    {
      path: '/console/triage/assigned',
      reads: countSources({ bucket: 'assigned', isScoped }),
      value: inBucketOf('assigned').length,
    },
    {
      path: '/console/triage/snoozed',
      reads: countSources({ bucket: 'snoozed', isScoped }),
      value: inBucketOf('snoozed').length,
    },
    {
      path: '/console/pull-requests',
      reads: countSources({ lists: ['reviews'], isScoped }),
      value: entries.filter(({ item }) => item.kind === 'review' && item.isWaiting).length,
    },
    {
      path: '/console/issues',
      reads: countSources({ lists: ['issues'], isScoped }),
      value: issues.length + unread,
    },
    {
      path: '/console/regressions',
      reads: countSources({ lists: ['issues'], isScoped }),
      value: issues.filter(({ badges }) => badges.includes('regressed')).length,
      isFloor: beyond.hasRegressions,
    },
  ]

  const isAnswered = ({ reads }: NavCount) => {
    const { missing, waiting } = unansweredOf(sources, reads)
    return missing.length + waiting.length === 0
  }
  const textOf = ({ value, reads, isFloor }: NavCount) =>
    countText(value, isFloor || cutNote(sources, reads) !== null)
  return Object.fromEntries(counts.filter(isAnswered).map((count) => [count.path, textOf(count)]))
}
