import { formatInteger, nounFor } from '@/components/shared/stats'
import type { AlertFiring } from '@/integrations/alerts-api'
import type { Organization } from '@/integrations/studio-api'
import { loudestBadge, type WhiskersOverview } from '@/integrations/whiskers'
import { HOUR_MS } from '@/shared/format-date'
import type { ConsoleItem } from '../../../shared/console-model'
import type { ConsoleScope } from '../../../shared/console-scope'
import { itemRing } from '../../../shared/ring-state'
import type {
  LaneKey,
  OverviewSignals,
  Timeline,
  TimelineBar,
  TimelineBucket,
  TimelineLaneSpec,
  TimelineMarkSpec,
  TimelineSources,
} from '../types'
import { DOT_SIZES, FIRINGS_READ, LANE_ITEM_KIND } from '../values'

/** When it started needing someone: one that came back by its return, a new one by its first event. */
function openedAt({ issue, at }: ConsoleItem): Date | null | undefined {
  if (!issue) return at
  const badge = loudestBadge(issue)
  if (badge === 'regressed') return issue.regressedAt ?? at
  if (badge === 'returned') return issue.unarchivedAt ?? at
  return issue.badges.includes('new') ? issue.firstSeen : at
}

/** A firing about a review names no project: it is its organization's, and shows in every repository. */
export function isFiringInScope(
  { projectId, installationId }: Pick<AlertFiring, 'projectId' | 'installationId'>,
  { projectIds, organization }: ConsoleScope,
  organizations: Pick<Organization, 'installationId' | 'login'>[],
): boolean {
  if (projectId) return !projectIds || projectIds.includes(projectId)
  if (!organization) return true
  const own = organizations.find(({ login }) => login.toLowerCase() === organization.toLowerCase())
  return own?.installationId === installationId
}

/** Everything drops into the worker's own buckets, so all four lanes share one clock. */
export function timelineOf({
  overview,
  firings,
  attention,
  isMine = () => true,
}: TimelineSources): Timeline {
  const { stepMs = HOUR_MS, series = [], deploys = [] } = overview ?? {}
  const buckets: TimelineBucket[] = series.map(({ bucket, ...counts }) => ({
    ...counts,
    at: bucket,
    deploys: [],
    firings: [],
    open: [],
  }))
  const start = buckets[0]?.at.getTime() ?? 0
  const at = (date: Date) => buckets[Math.floor((date.getTime() - start) / stepMs)]
  for (const deploy of deploys) at(deploy.deployedAt)?.deploys.push(deploy)
  for (const firing of (firings ?? []).filter(isMine)) at(firing.createdAt)?.firings.push(firing)
  for (const item of attention) {
    const opened = openedAt(item)
    if (opened) at(opened)?.open.push(item)
  }
  const oldest = firings?.at(-1)
  return {
    buckets,
    stepMs,
    firings: firings && buckets.reduce((total, bucket) => total + bucket.firings.length, 0),
    isFiringsCapped:
      !!oldest && (firings?.length ?? 0) >= FIRINGS_READ && oldest.createdAt.getTime() > start,
  }
}

const facts = (...parts: (string | false)[]) => parts.filter((part) => part !== false)

function alertFacts({
  alertsFiring,
  alertsArmed,
}: Pick<OverviewSignals, 'alertsFiring' | 'alertsArmed'>) {
  if (alertsFiring === null) return []
  if (alertsFiring > 0) return [`${formatInteger(alertsFiring)} firing now`]
  return [alertsArmed ? 'none firing now' : 'no rule armed']
}

export function lanesOf(
  overview: WhiskersOverview | undefined,
  timeline: Timeline,
  signals: Pick<OverviewSignals, 'alertsFiring' | 'alertsArmed'>,
): TimelineLaneSpec[] {
  const totals = overview?.totals
  const count = (value: number | null | undefined) => (value == null ? '—' : formatInteger(value))
  const { newIssues = 0, regressions = 0, blockingReviews = 0, failedReviews = 0 } = totals ?? {}
  const deploys = totals?.deployCount ?? overview?.deploys?.length
  return [
    {
      key: 'errors',
      label: nounFor(totals?.events, 'error'),
      total: count(totals?.events),
      facts: facts(
        newIssues > 0 && `${count(newIssues)} new`,
        regressions > 0 && `${count(regressions)} came back`,
        !!totals?.events && newIssues + regressions === 0 && 'nothing new',
      ),
      isLoud: newIssues + regressions > 0,
      path: '/console/issues',
    },
    {
      key: 'deploys',
      label: nounFor(deploys, 'deploy'),
      total: count(deploys),
      facts: [],
      isLoud: false,
      path: '/console/releases',
    },
    {
      key: 'reviews',
      label: nounFor(totals?.reviews, 'review'),
      total: count(totals?.reviews),
      facts: facts(
        blockingReviews > 0 && `${count(blockingReviews)} needed changes`,
        failedReviews > 0 && `${count(failedReviews)} failed`,
      ),
      isLoud: failedReviews > 0,
      path: '/console/pull-requests',
    },
    {
      key: 'alerts',
      label: nounFor(timeline.firings, 'alert'),
      total: `${count(timeline.firings)}${timeline.isFiringsCapped ? '+' : ''}`,
      facts: alertFacts(signals),
      isLoud: !!signals.alertsFiring,
      path: '/console/alerts',
    },
  ]
}

/** Yesterday's worker does not split a bucket, so there a bucket with something new is all new. */
export function freshEventsOf(
  bucket: Pick<TimelineBucket, 'events' | 'newEvents' | 'newIssues' | 'regressions'>,
): number {
  const fresh = bucket.newIssues + bucket.regressions > 0 ? bucket.events : 0
  return Math.min(bucket.events, bucket.newEvents ?? fresh)
}

export function barOf(bucket: TimelineBucket, peak: number): TimelineBar {
  const fresh = freshEventsOf(bucket)
  const share = (events: number) => (events / Math.max(1, peak)) * 100
  return { fresh: share(fresh), known: share(bucket.events - fresh) }
}

export function openIn(bucket: Pick<TimelineBucket, 'open'>, lane: LaneKey): ConsoleItem[] {
  return bucket.open.filter((item) => item.kind === LANE_ITEM_KIND[lane])
}

const dotOf = (count: number): TimelineMarkSpec | null =>
  count > 0 ? { kind: 'dot', size: DOT_SIZES.find(({ upTo }) => count <= upTo)?.size ?? '' } : null

/** What still needs someone speaks for its bucket; history is a dot in ink. */
export function markOf(lane: LaneKey, bucket: TimelineBucket): TimelineMarkSpec | null {
  const [loudest] = openIn(bucket, lane)
  if (loudest) return { kind: 'ring', ring: itemRing(loudest) }
  if (lane === 'deploys') return dotOf(bucket.deploys.length)
  return dotOf(lane === 'reviews' ? bucket.reviews : bucket.firings.length)
}
