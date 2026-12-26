import {
  eventTable,
  findingTable,
  issueTable,
  projectTable,
  pullRequestTable,
  reviewTable,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import type { AlertRule } from '../../src/alerts'

export const NOW = new Date('2026-09-24T12:00:00Z')
export const MIN = 60_000
export const HOUR = 60 * MIN
export const DAY = 24 * HOUR
export const ago = (ms: number) => new Date(NOW.getTime() - ms)

/** Evaluated a minute ago, so a pass at `NOW` reads the last 90 seconds. */
export const rule = (patch: Partial<AlertRule>): AlertRule => ({
  id: 'rule',
  name: 'rule',
  triggers: ['new_issue'],
  projectIds: [],
  environment: null,
  minLevel: null,
  release: null,
  threshold: 1,
  windowMinutes: 60,
  actionIntervalMinutes: 30,
  owner: 'acme',
  state: 'armed',
  lastEvaluatedAt: ago(MIN).toISOString(),
  ...patch,
})

export async function addProject(id = '1', repository: string | null = 'acme/shop') {
  await db.insert(projectTable).values({ id, name: `shop-${id}`, repository })
}

export async function addIssue(patch: Partial<typeof issueTable.$inferInsert> = {}) {
  const id = crypto.randomUUID()
  await db.insert(issueTable).values({
    id,
    projectId: '1',
    fingerprint: id,
    title: 'TypeError: boom',
    firstSeen: ago(MIN),
    lastSeen: ago(MIN),
    ...patch,
  })
  return id
}

export async function addEvent(issueId: string, patch: Partial<typeof eventTable.$inferInsert>) {
  await db.insert(eventTable).values({
    projectId: '1',
    issueId,
    message: 'boom',
    environment: 'production',
    payload: {},
    receivedAt: ago(MIN),
    ...patch,
  })
}

export async function addReview(patch: Partial<typeof reviewTable.$inferInsert> = {}) {
  const id = crypto.randomUUID()
  await db.insert(reviewTable).values({
    id,
    owner: 'acme',
    repo: 'shop',
    prNumber: 7,
    headSha: id,
    title: 'Retry webhooks',
    status: 'completed',
    completedAt: ago(MIN),
    ...patch,
  })
  return id
}

export const addPullRequest = (state: 'open' | 'closed' | 'merged', number = 7) =>
  db.insert(pullRequestTable).values({ owner: 'acme', repo: 'shop', number, state })

export const addFinding = (
  reviewId: string,
  severity: 'low' | 'medium' | 'high' | 'critical',
  fingerprint?: string,
) =>
  db.insert(findingTable).values({
    reviewId,
    file: 'src/a.ts',
    severity,
    category: 'bug',
    title: 'Off by one',
    body: '',
    fingerprint,
  })
