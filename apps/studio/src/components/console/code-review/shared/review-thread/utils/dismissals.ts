import type { TriageItemRef, TriageRecord } from '@/integrations/studio-api'

/**
 * The decisions that put a finding away: its `own`, by the title it has, and those of `known` by
 * which the worker knows it, under a title it had in another round. One taken back here is none,
 * whatever the worker said before.
 */
export function dismissalsOf(
  own: TriageItemRef,
  recordOf: (ref: TriageItemRef) => TriageRecord | undefined,
  known: string[] = [],
): TriageItemRef[] {
  return [...new Set([own.itemRef, ...known])]
    .map((itemRef) => ({ ...own, itemRef }))
    .filter((ref) => {
      const status = recordOf(ref)?.status
      return status === 'dismissed' || (status !== 'open' && known.includes(ref.itemRef))
    })
}
