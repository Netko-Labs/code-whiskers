import { createLogger } from '@code-whiskers/logger'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import {
  type AlertPreviewResult,
  AlertPreviewResultSchema,
  IssueDeletedSchema,
  IssueLifecycleListSchema,
  type RuleProject,
  RuleProjectListSchema,
  type WhiskersAlertPreviewBody,
  type WhiskersLifecycleBody,
} from '@code-whiskers/studio-domain'
import { askOrHearWhy, askWhiskers, fetchWhiskers } from './ask'
import { ISSUE_DELETION_TIMEOUT_MS } from './constants'
import type { MirrorAnswer } from './types'
import type { WhiskersRefusal } from './whiskers-refusal'

const logger = createLogger('studio-whiskers')

/**
 * Writes a lifecycle decision through to whiskers' mirror with the shared token. Without `issues`
 * it did not land: studio's own write already stands, and the mirror sweep tries again.
 */
export async function mirrorIssueLifecycle(body: WhiskersLifecycleBody): Promise<MirrorAnswer> {
  if (!studioEnvConfig.whiskers.internalToken) return { issues: null, isAway: true }
  try {
    const response = await fetchWhiskers('/internal/issues/lifecycle', { body })
    if (!response.ok) {
      logger.warn({ status: response.status }, 'whiskers refused an issue lifecycle write')
      // A token that does not match says nothing about this decision: no other would land either.
      return { issues: null, isAway: response.status === 401 }
    }
    const parsed = IssueLifecycleListSchema.safeParse(await response.json())
    if (!parsed.success) logger.warn('whiskers answered a lifecycle write in an unknown shape')
    return { issues: parsed.success ? parsed.data.issues : null, isAway: false }
  } catch (error) {
    logger.warn({ err: error }, 'whiskers unreachable for an issue lifecycle write')
    return { issues: null, isAway: true }
  }
}

/**
 * False without an answer, and then it may be gone or not. Asking again is safe: whiskers also
 * answers for an issue it no longer has.
 */
export const deleteIssueInWhiskers = async (projectId: string, issueId: string): Promise<boolean> =>
  (await askWhiskers(IssueDeletedSchema, '/internal/issues/delete', {
    body: { projectId, issueId },
    timeoutMs: ISSUE_DELETION_TIMEOUT_MS,
  })) !== null

export const previewInWhiskers = (
  body: WhiskersAlertPreviewBody,
): Promise<AlertPreviewResult | WhiskersRefusal | null> =>
  askOrHearWhy(AlertPreviewResultSchema, '/internal/alerts/preview', { body })

/** Every project whiskers knows, with the repository it is linked to. */
export const projectsInWhiskers = (): Promise<RuleProject[] | null> =>
  askWhiskers(RuleProjectListSchema, '/internal/alerts/projects')
