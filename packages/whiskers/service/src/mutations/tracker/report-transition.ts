import { type Event, type IssueTransition, projectTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { eq } from 'drizzle-orm'
import { postToStudio } from '../../review/studio-client'
import { MAX_TRANSITION_TITLE, TRANSITION_RETRY_DELAYS_MS } from './constants'
import type { TransitionReportOptions } from './types'

/**
 * Studio writes the reopening to the issue's timeline and alerts on it, so it needs what the rule
 * filters look at. Nothing else would tell it later: this tries for long enough to outlast a studio
 * deploy, and studio ignores an event id it already has.
 */
export async function reportTransition(
  stored: Event,
  transition: IssueTransition,
  { post = postToStudio, wait = Bun.sleep }: TransitionReportOptions = {},
): Promise<boolean> {
  const [project] = await db
    .select({ repository: projectTable.repository })
    .from(projectTable)
    .where(eq(projectTable.id, stored.projectId))
    .limit(1)
  const body = {
    issueId: stored.issueId,
    projectId: stored.projectId,
    kind: transition,
    eventId: stored.id,
    at: stored.receivedAt.toISOString(),
    release: stored.release,
    title: stored.message.slice(0, MAX_TRANSITION_TITLE),
    level: stored.level,
    environment: stored.environment,
    repository: project?.repository ?? null,
  }
  for (const delay of [0, ...TRANSITION_RETRY_DELAYS_MS]) {
    if (delay > 0) await wait(delay)
    if (await post('issues/transition', body)) return true
  }
  return false
}
