import type { RealtimeState } from '@/integrations/realtime'
import type { ConnectionNote, Outage } from '../types'
import { OUTAGE_WORDS, RECONNECTING } from '../values'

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

/** Why something did not load, for every page that does not know better. */
export function outageReason(outage: Outage): string {
  const { who, next } = OUTAGE_WORDS[outage]
  return `${who}. ${next}`
}
