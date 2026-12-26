import type { Member } from '@/integrations/studio-api'
import type { Teammate } from '../types'

/** Who has something. Someone whose name has not loaded, or who left since, still counts as having it. */
export function teammateOf(members: Member[], id: string | null | undefined): Teammate | null {
  if (!id) return null
  return members.find((member) => member.id === id) ?? { id, name: 'A teammate', image: null }
}
