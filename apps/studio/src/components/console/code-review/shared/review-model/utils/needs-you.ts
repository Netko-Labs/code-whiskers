import type { WhiskersPullRequest } from '@/integrations/whiskers'
import type { LoopStanding } from '../../../../shared/ring-state'
import { listedFacts } from './standing'

/** Nobody but a person moves these on. */
const WAITS_FOR_A_PERSON: LoopStanding[] = ['failed', 'needs_human', 'blocked']

/** The band "Needs you", the inbox and the number in the sidebar go by this one rule. */
export function needsYou(pull: WhiskersPullRequest): boolean {
  if (pull.state !== 'open') return false
  return pull.band
    ? pull.band === 'needs_you'
    : WAITS_FOR_A_PERSON.includes(listedFacts(pull).standing)
}
