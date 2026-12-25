import { useState } from 'react'
import type { DraftAction, RuleDraft, RuleEditing } from '../types'
import { draftReducer, followed, isSameDraft } from '../utils'

/**
 * `initial` moves while the page is open: others change a stored rule, and a new one starts elsewhere
 * once another organization is picked. A new one somebody began stays what it is.
 */
export function useRuleDraft(initial: RuleDraft, isStored: boolean) {
  const [state, setState] = useState<RuleEditing>({
    draft: initial,
    base: initial,
    stored: initial,
  })
  const isBegun = !isStored && !isSameDraft(state.draft, state.base)
  const editing = isBegun ? state : followed(state, initial)
  if (editing !== state) setState(editing)

  return {
    draft: editing.draft,
    base: editing.base,
    isDirty: !isSameDraft(editing.draft, editing.base),
    dispatch: (action: DraftAction) =>
      setState((now) => ({ ...now, draft: draftReducer(now.draft, action) })),
    keep: (saved: RuleDraft) => setState((now) => ({ ...now, base: saved })),
    discard: () => setState((now) => ({ ...now, draft: now.base })),
  }
}
