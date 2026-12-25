import { useRealtimeState } from '@/integrations/realtime'
import { useDebouncedValue } from '@/shared/debounced-text'
import { NOTE_GRACE_MS } from '../constants'
import type { ConnectionNote } from '../types'
import { connectionNote } from '../utils'
import { useOutage } from './use-outage'

export function useConnectionNote(): ConnectionNote | null {
  const note = connectionNote(useOutage(), useRealtimeState())
  const hasLasted = useDebouncedValue(note !== null, NOTE_GRACE_MS)
  return hasLasted ? note : null
}
