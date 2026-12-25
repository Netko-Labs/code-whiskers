import { createLogger } from '@code-whiskers/logger'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import {
  type AlertPreviewResult,
  AlertPreviewResultSchema,
  IssueLifecycleListSchema,
  type RuleProject,
  RuleProjectListSchema,
  type WhiskersAlertPreviewBody,
  type WhiskersLifecycleBody,
} from '@code-whiskers/studio-domain'
import { WHISKERS_TIMEOUT_MS } from './constants'
import type { MirrorAnswer } from './types'

const logger = createLogger('studio-whiskers')

/**
 * Writes a lifecycle decision through to whiskers' mirror with the shared token. Without `issues`
 * it did not land: studio's own write already stands, and the mirror sweep tries again.
 */
export async function mirrorIssueLifecycle(body: WhiskersLifecycleBody): Promise<MirrorAnswer> {
  const { url, internalToken } = studioEnvConfig.whiskers
  if (!internalToken) return { issues: null, isAway: true }
  try {
    const response = await fetch(new URL('/internal/issues/lifecycle', url), {
      method: 'POST',
      headers: {
        authorization: `Bearer ${internalToken}`,
        accept: 'application/json',
        'content-type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(WHISKERS_TIMEOUT_MS),
    })
    if (!response.ok) {
      logger.warn({ status: response.status }, 'whiskers refused an issue lifecycle write')
      // A token that does not match says nothing about this decision: no other would land either.
      return { issues: null, isAway: response.status === 401 }
    }
    const parsed = IssueLifecycleListSchema.safeParse(await response.json())
    if (!parsed.success) logger.warn('whiskers answered a lifecycle write in an unknown shape')
    return { issues: parsed.success ? parsed.data.issues : null, isAway: false }
  } catch (error) {
    logger.warn({ err: String(error) }, 'whiskers unreachable for an issue lifecycle write')
    return { issues: null, isAway: true }
  }
}

/** `null` when whiskers is unreachable or unconfigured; the editor then hides the preview line. */
export async function previewInWhiskers(
  body: WhiskersAlertPreviewBody,
): Promise<AlertPreviewResult | null> {
  const { url, internalToken } = studioEnvConfig.whiskers
  if (!internalToken) return null
  try {
    const response = await fetch(new URL('/internal/alerts/preview', url), {
      method: 'POST',
      headers: {
        authorization: `Bearer ${internalToken}`,
        accept: 'application/json',
        'content-type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(WHISKERS_TIMEOUT_MS),
    })
    if (!response.ok) {
      logger.warn({ status: response.status }, 'whiskers refused an alert preview')
      return null
    }
    const parsed = AlertPreviewResultSchema.safeParse(await response.json())
    return parsed.success ? parsed.data : null
  } catch (error) {
    logger.warn({ err: String(error) }, 'whiskers unreachable for an alert preview')
    return null
  }
}

/** Every project whiskers knows, with the repository it is linked to; `null` when it is away. */
export async function projectsInWhiskers(): Promise<RuleProject[] | null> {
  const { url, internalToken } = studioEnvConfig.whiskers
  if (!internalToken) return null
  try {
    const response = await fetch(new URL('/internal/alerts/projects', url), {
      headers: { authorization: `Bearer ${internalToken}`, accept: 'application/json' },
      signal: AbortSignal.timeout(WHISKERS_TIMEOUT_MS),
    })
    if (!response.ok) {
      logger.warn({ status: response.status }, 'whiskers refused to list its projects')
      return null
    }
    const parsed = RuleProjectListSchema.safeParse(await response.json())
    return parsed.success ? parsed.data : null
  } catch (error) {
    logger.warn({ err: String(error) }, 'whiskers unreachable for its projects')
    return null
  }
}
