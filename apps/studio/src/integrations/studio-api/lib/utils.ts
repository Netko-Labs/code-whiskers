import type { TriageItemRef } from './types'

/** Names what was decided about; GitHub and whiskers disagree on the casing of a repository. */
export function triageKey(ref: TriageItemRef): string {
  return `${ref.scope.toLowerCase()}|${ref.itemKind}|${ref.itemRef}`
}
