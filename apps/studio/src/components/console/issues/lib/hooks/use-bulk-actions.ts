import { useCallback, useMemo, useState } from 'react'
import { countOf } from '@/components/shared/stats'
import type { Member, ResolveMode } from '@/integrations/studio-api'
import type { WhiskersIssue } from '@/integrations/whiskers'
import { onPress } from '@/shared/dom-events'
import { flashFailure } from '../../../shared/flash'
import { type ArchiveChoice, useIssueLifecycle } from '../../../shared/issue-lifecycle'
import { useKeyedMenus, usePageKeydown } from '../../../shared/page-keys'
import { SELECT_ALL_LIMIT } from '../constants'
import type { BulkMenu, IssueListState, IssueSelection } from '../types'
import { bulkTargets, isPutAway, sharedAssignee } from '../utils'
import { useAssignees } from './use-assignees'

/**
 * Each action goes to the picked issues it would change, then lets go of the selection; what was
 * refused is picked again, unless somebody went on before the answer. The keys are the issue page's
 * own: e, shift+e, s, a and i, and e reopens what was put away.
 */
export function useBulkActions(
  issues: WhiskersIssue[],
  list: IssueListState,
  selection: IssueSelection,
) {
  const lifecycle = useIssueLifecycle()
  const { assigneeOf } = useAssignees()
  const { open, menuProps } = useKeyedMenus<BulkMenu>()
  const [isLoadingAll, setLoadingAll] = useState(false)
  const targets = useMemo(() => bulkTargets(issues), [issues])
  const { clear, set } = selection

  const actions = useMemo(() => {
    const decide = async (refused: Promise<string[]>) => {
      clear()
      let hasGoneOn = false
      const stop = onPress(document, () => {
        hasGoneOn = true
      })
      const ids = await refused
      stop()
      if (ids.length > 0 && !hasGoneOn) set(ids)
    }
    return {
      resolve: (mode: ResolveMode) =>
        decide(lifecycle.apply(targets.resolve, { kind: 'resolve', mode })),
      archive: (choice: ArchiveChoice) =>
        decide(lifecycle.apply(targets.archive, { kind: 'archive', choice })),
      reopen: () => decide(lifecycle.apply(targets.reopen, { kind: 'unresolve' })),
      assign: (member: Member | null) => decide(lifecycle.assign(issues, member)),
    }
  }, [lifecycle, targets, issues, clear, set])

  usePageKeydown(
    useCallback(
      (event) => {
        const key = event.key.toLowerCase()
        if (key === 'e' && isPutAway(issues)) actions.reopen()
        else if (key === 'e') actions.resolve(event.shiftKey ? 'next_release' : 'now')
        else if (key === 'a' && targets.archive.length > 0) open('archive')
        else if (key === 's' && targets.archive.length > 0) open('snooze')
        else if (key === 'i') open('assign')
        else return
        event.preventDefault()
      },
      [actions, issues, targets, open],
    ),
  )

  return {
    ...actions,
    targets,
    assignee: sharedAssignee(issues.map((issue) => assigneeOf(issue)?.id ?? null)),
    menuProps,
    isLoadingAll,
    selectAll: async () => {
      setLoadingAll(true)
      const { ids, isComplete } = await list.loadUpTo(SELECT_ALL_LIMIT)
      setLoadingAll(false)
      selection.set(ids)
      if (!isComplete) {
        flashFailure(`Could not read the whole list. ${countOf(ids.length, 'issue')} selected`)
      }
    },
  }
}
