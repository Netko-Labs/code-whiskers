import { ResponseError } from '@/integrations/observability'
import { SKIPPED_SYNC_REASONS, type SyncResult } from '@/integrations/studio-api'
import { failureReason } from '@/shared/failure-reason'
import type { AccessCheckState, AccessEvidence, ConsoleAccessState } from './types'

/**
 * Only a 401 ends a session. Any other failure keeps what was last known: a studio that restarts
 * must not throw someone out of the page they are on.
 */
export function accessOf({ viewer, error }: AccessEvidence): ConsoleAccessState {
  if (error instanceof ResponseError && error.status === 401) return 'signed-out'
  if (viewer) return viewer.hasAccess ? 'member' : 'newcomer'
  return error ? 'unreachable' : 'opening'
}

/** A check that failed is no refusal: GitHub did not say this person has no access. */
export function checkStateOf(result: SyncResult | undefined, error: unknown): AccessCheckState {
  if (error || result?.skipped) return 'unanswered'
  return result ? 'refused' : 'checking'
}

export function uncheckedReason(result: SyncResult | undefined, error: unknown): string | null {
  if (error) return `Not checked: ${failureReason(error)}`
  return result?.skipped ? `Not checked: ${SKIPPED_SYNC_REASONS[result.skipped]}` : null
}
