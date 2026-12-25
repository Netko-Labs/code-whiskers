import { createLogger } from '@code-whiskers/logger'
import { type AdmissionOptions, leaveUnread, type ReviewPush } from '../../mutations'
import { busyWith } from '../../shared/busy'
import { publishMergeBrief } from '../brief-publish'
import { isCheckRequired } from '../merge'
import { applyDecision } from '../recompute'
import { isTransient } from '../retry'
import { letThrough } from './failure'
import { refOf } from './utils'

const logger = createLogger('whiskers-review')

/**
 * A push of a paused repository. Where its branch waits for our check, the check passes and says
 * that nobody read the commit. Elsewhere nothing is written, and this answers false. Throws while
 * GitHub does not say which it is: no other event would come to open the branch.
 */
export async function passUnread(push: ReviewPush, options?: AdmissionOptions): Promise<boolean> {
  const ref = refOf(push)
  try {
    if (!(await isCheckRequired(ref, push.headSha))) return false
    const admission = await leaveUnread(push, options)
    if (admission.outcome === 'outdated') return false
    // Reopened, or a push was taken back: what people decided meanwhile is not in that verdict.
    if (admission.outcome === 'reviewed') void applyDecision(ref)
    // One that waits or runs ends the same way, before its next step.
    if (admission.outcome !== 'unread') return true
    await letThrough(admission.review)
    void busyWith(publishMergeBrief(ref))
    return true
  } catch (error) {
    if (isTransient(error)) throw error
    logger.warn({ ...ref, headSha: push.headSha, err: error }, 'an unread push has no check')
    return false
  }
}
