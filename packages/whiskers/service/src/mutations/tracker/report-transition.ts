import { projectTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { eq } from 'drizzle-orm'
import {
  getReopeningCause,
  getReopenings,
  type Reopening,
  type ReopeningCause,
} from '../../queries'
import { linkOf } from '../../renames'
import { type StudioWrite, writeToStudio } from '../../shared/studio'
import { MAX_TRANSITION_TITLE } from './constants'

/** What studio has from this process. One that starts knows of nothing and tells it once more. */
const told = new Map<string, Date>()

const keyOf = ({ issueId, kind, at }: Reopening) => `${kind}:${issueId}:${at.getTime()}`

/**
 * Studio writes the reopening to the issue's timeline and alerts on it, so it needs what the rule
 * filters look at. It ignores what it was told before: the same event, or the same moment without one.
 */
export async function reportTransition(
  reopening: Reopening,
  cause: ReopeningCause,
): Promise<StudioWrite> {
  const [project] = await db
    .select()
    .from(projectTable)
    .where(eq(projectTable.id, cause.projectId))
    .limit(1)
  // No event ends a snooze: the newest one only says what kind of issue is back.
  const event = cause.receivedAt.getTime() === reopening.at.getTime() ? cause : null
  const written = await writeToStudio('issues/transition', {
    issueId: reopening.issueId,
    projectId: cause.projectId,
    kind: reopening.kind,
    eventId: event?.id ?? null,
    at: reopening.at.toISOString(),
    release: event?.release ?? null,
    title: cause.message.slice(0, MAX_TRANSITION_TITLE),
    level: cause.level,
    environment: cause.environment,
    repository: project?.repository ?? null,
    repositoryOwnerId: (project && linkOf(project)?.ownerId) ?? null,
  })
  if (written.isDone) told.set(keyOf(reopening), reopening.at)
  return written
}

/** What studio did not answer for since then, or what the worker was stopped before it told. */
export async function reportMissedTransitions(since: Date): Promise<void> {
  for (const [key, at] of told) if (at <= since) told.delete(key)
  for (const reopening of await getReopenings(since)) {
    if (told.has(keyOf(reopening))) continue
    const cause = await getReopeningCause(reopening)
    if (cause && (await reportTransition(reopening, cause)).status === null) return
  }
}
