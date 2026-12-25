import { reportError } from '@code-whiskers/observability/server'
import {
  type Event,
  eventTable,
  issueTable,
  projectTable,
  releaseTable,
  type SentryEvent,
} from '@code-whiskers/whiskers-domain'
import { db, type Transaction } from '@code-whiskers/whiskers-repository'
import { and, eq, min, ne, sql, TransactionRollbackError } from 'drizzle-orm'
import { FIRST_RELEASE } from '../../queries/tracker/issue-row'
import { announce } from '../../realtime'
import { touchRelease } from '../../releases'
import {
  eventCulpritOf,
  fingerprintOf,
  ingestTransitionOf,
  legacyFingerprintOf,
  levelOf,
  messageOf,
  needsReleaseAge,
  titleOf,
  userKeyOf,
} from '../../tracker'
import { touchProject } from '../../tracker/project-signal'
import { isTestEvent } from '../../tracker/test-event'
import { REOPENED } from './constants'
import { reportTransition } from './report-transition'
import type { IngestOutcome } from './types'

/** An issue opened under the old key keeps its events; every other event groups by the new one. */
async function issueKeyOf(tx: Transaction, projectId: string, event: SentryEvent): Promise<string> {
  const fingerprint = fingerprintOf(event)
  const legacy = legacyFingerprintOf(event)
  if (legacy === null || legacy === fingerprint) return fingerprint
  const [known] = await tx
    .select({ id: issueTable.id })
    .from(issueTable)
    .where(and(eq(issueTable.projectId, projectId), eq(issueTable.fingerprint, legacy)))
    .limit(1)
  return known ? legacy : fingerprint
}

/**
 * Deleting a project locks its row and then its issues. An event that began with the issue would
 * hold what the deletion waits for, and wait for what it holds. False once the project is gone.
 */
async function holdsProject(tx: Transaction, projectId: string): Promise<boolean> {
  const held = await tx
    .select({ id: projectTable.id })
    .from(projectTable)
    .where(eq(projectTable.id, projectId))
    .for('key share')
  return held.length > 0
}

async function isNewUser(tx: Transaction, stored: Event): Promise<boolean> {
  if (!stored.userKey) return false
  const [seen] = await tx
    .select({ id: eventTable.id })
    .from(eventTable)
    .where(
      and(
        eq(eventTable.issueId, stored.issueId),
        eq(eventTable.userKey, stored.userKey),
        ne(eventTable.id, stored.id),
      ),
    )
    .limit(1)
  return !seen
}

/** The release row outlives the events that retention deletes; it is written after the first one. */
async function releaseFirstSeenAt(tx: Transaction, projectId: string, release: string) {
  const [kept] = await tx
    .select({ at: releaseTable.firstSeen })
    .from(releaseTable)
    .where(and(eq(releaseTable.projectId, projectId), eq(releaseTable.version, release)))
    .limit(1)
  if (kept) return kept.at
  const [stored] = await tx
    .select({ at: min(eventTable.receivedAt) })
    .from(eventTable)
    .where(and(eq(eventTable.projectId, projectId), eq(eventTable.release, release)))
  return stored?.at ?? null
}

/**
 * Idempotent per (project, event_id): a retried event is dropped and the issue count rolls back.
 * The issue upsert holds the row lock until commit, so lifecycle checks see one event at a time.
 */
export const ingestEvent = async (
  projectId: string,
  event: SentryEvent,
): Promise<Event | undefined> => {
  const level = levelOf(event)
  const message = messageOf(event)
  const release = event.release ?? null
  const culprit = eventCulpritOf(event)

  try {
    const outcome = await db.transaction(async (tx): Promise<IngestOutcome | undefined> => {
      if (!(await holdsProject(tx, projectId))) return undefined
      const issue = await tx
        .insert(issueTable)
        .values({
          projectId,
          fingerprint: await issueKeyOf(tx, projectId, event),
          title: titleOf(event),
          level,
          eventCount: 1,
          firstRelease: release,
          lastRelease: release,
          culprit,
        })
        .onConflictDoUpdate({
          target: [issueTable.projectId, issueTable.fingerprint],
          set: {
            eventCount: sql`${issueTable.eventCount} + 1`,
            lastSeen: new Date(),
            level,
            firstRelease: sql`coalesce(${FIRST_RELEASE}, excluded.first_release)`,
            lastRelease: sql`coalesce(excluded.last_release, ${issueTable.lastRelease})`,
            culprit: sql`coalesce(excluded.culprit, ${issueTable.culprit})`,
          },
        })
        .returning()
        .then(([r]) => r)
      if (!issue) return undefined

      const stored = await tx
        .insert(eventTable)
        .values({
          eventId: event.event_id,
          projectId,
          issueId: issue.id,
          level,
          message,
          environment: event.environment,
          release,
          userKey: userKeyOf(event),
          payload: event,
        })
        .onConflictDoNothing({ target: [eventTable.projectId, eventTable.eventId] })
        .returning()
        .then(([r]) => r)
      if (!stored) return tx.rollback()

      const isNew = await isNewUser(tx, stored)
      const userCount = issue.userCount + (isNew ? 1 : 0)
      const transition = ingestTransitionOf(
        { ...issue, userCount },
        {
          release,
          releaseFirstSeenAt:
            release && needsReleaseAge(issue, release)
              ? await releaseFirstSeenAt(tx, projectId, release)
              : null,
          now: new Date(),
        },
      )
      if (isNew || transition) {
        const now = new Date()
        await tx
          .update(issueTable)
          .set({
            ...(isNew && { userCount: sql`${issueTable.userCount} + 1` }),
            ...(transition && REOPENED),
            ...(transition === 'regressed' && { regressedAt: now }),
            ...(transition === 'unarchived' && { unarchivedAt: now }),
          })
          .where(eq(issueTable.id, issue.id))
      }
      return { stored, transition }
    })
    if (!outcome) return undefined

    announce('issues')
    if (!isTestEvent(event)) touchProject(projectId, 'event')
    const { stored, transition } = outcome
    if (release) touchRelease(projectId, release, stored.receivedAt)
    if (transition) {
      void reportTransition(stored, transition).catch((error) =>
        reportError(error, { tags: { task: 'issue-transition' } }),
      )
    }
    return stored
  } catch (error) {
    if (error instanceof TransactionRollbackError) return undefined
    throw error
  }
}
