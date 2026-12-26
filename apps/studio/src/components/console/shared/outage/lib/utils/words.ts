import { type ErrorReason, NO_ANSWER } from '@/components/shared/empty-state'
import { isQuestionRefused, type ResponseError } from '@/integrations/observability'
import type { RealtimeState } from '@/integrations/realtime'
import { failureReason } from '@/shared/failure-reason'
import { upperFirst } from '@/shared/letter-case'
import type { ConnectionNote, Outage } from '../types'
import { ASK_FOR_LESS, OUTAGE_WORDS, RECONNECTING } from '../values'

/** What the shell says for every page at once; a console that is up to date says nothing. */
export function connectionNote(
  outage: Outage | null,
  connection: RealtimeState,
): ConnectionNote | null {
  if (outage && outage !== 'away') {
    return { text: OUTAGE_WORDS[outage].who, state: 'broken', tone: 'error', isReason: true }
  }
  return outage || connection === 'reconnecting' ? RECONNECTING : null
}

/** Who to name where something did not load, as the start of a sentence. Until it is known, nobody. */
export const silentParty = (outage: Outage | null): string => OUTAGE_WORDS[outage ?? 'away'].who

/** What the page that is open was refused is its own reason, also while something else is away. */
export function errorReason(
  outage: Outage | null,
  refusal: ResponseError | null,
): Omit<ErrorReason, 'isRetrying'> {
  if (refusal) {
    const said = upperFirst(failureReason(refusal))
    const canRetry = !isQuestionRefused(refusal)
    return { text: canRetry ? said : `${said} ${ASK_FOR_LESS}`, canRetry }
  }
  if (!outage) return { text: NO_ANSWER, canRetry: true }
  const { who, next } = OUTAGE_WORDS[outage]
  return { text: `${who}. ${next}`, canRetry: true }
}
