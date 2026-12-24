import { useState } from 'react'
import type { DraftAction, RuleDraft, RuleEditing } from '../types'
import { draftReducer, followed, isSameDraft } from '../utils'

/** Others can change a stored rule while it is open here: `initial` is then what it says by now. */
export function useRuleDraft(initial: RuleDraft, isStored: boolean) {
  const [state, setState] = useState<RuleEditing>({
    draft: initial,
    base: initial,
    stored: initial,
  })
  const editing = isStored ? followed(state, initial) : state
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
