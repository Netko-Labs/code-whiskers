import type { Integration, TriageItemRef } from './types'

/** Names what was decided about; GitHub and whiskers disagree on the casing of a repository. */
export function triageKey(ref: TriageItemRef): string {
  return `${ref.scope.toLowerCase()}|${ref.itemKind}|${ref.itemRef}`
}

/** Why no alert gets through to a destination, in words that read on from its name. */
export function destinationTrouble({
  isReadable,
  lastError,
}: Pick<Integration, 'isReadable' | 'lastError'>): string | null {
  return isReadable === false
    ? 'was stored under another ENCRYPTION_KEY: paste its URL again'
    : lastError
}
