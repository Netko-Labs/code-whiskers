import { useCallback, useMemo, useState } from 'react'
import { countOf } from '@/components/shared/stats'
import type { Member, ResolveMode } from '@/integrations/studio-api'
import type { WhiskersIssue } from '@/integrations/whiskers'
import { type ArchiveChoice, useIssueLifecycle } from '../../../shared/issue-lifecycle'
import { usePageKeydown } from '../../../shared/page-keys'
import { useConsoleStore } from '../../../use-console-store'
import { SELECT_ALL_LIMIT } from '../constants'
import type { BulkMenu, IssueListState, IssueSelection } from '../types'
import { bulkTargets, isPutAway, sharedAssignee } from '../utils'
import { useAssignees } from './use-assignees'

/**
 * Each action goes to the picked issues it would change, then lets go of the selection. The keys are
 * the issue page's own: e, shift+e, s, a and i, and e reopens what was put away.
 */
export function useBulkActions(
  issues: WhiskersIssue[],
  list: IssueListState,
  selection: IssueSelection,
) {
  const lifecycle = useIssueLifecycle()
  const { assigneeOf } = useAssignees()
  const [openMenu, setOpenMenu] = useState<BulkMenu | null>(null)
  const [isLoadingAll, setLoadingAll] = useState(false)
  const targets = useMemo(() => bulkTargets(issues), [issues])
  const { clear } = selection

  const actions = useMemo(
    () => ({
      resolve: (mode: ResolveMode) => {
        lifecycle.apply(targets.resolve, { kind: 'resolve', mode })
        clear()
      },
      archive: (choice: ArchiveChoice) => {
        lifecycle.apply(targets.archive, { kind: 'archive', choice })
        clear()
      },
      reopen: () => {
        lifecycle.apply(targets.reopen, { kind: 'unresolve' })
        clear()
      },
      assign: (member: Member | null) => {
        lifecycle.assign(issues, member)
        clear()
      },
    }),
    [lifecycle, targets, issues, clear],
  )

  usePageKeydown(
    useCallback(
      (event) => {
        const key = event.key.toLowerCase()
        if (key === 'e' && isPutAway(issues)) actions.reopen()
        else if (key === 'e') actions.resolve(event.shiftKey ? 'next_release' : 'now')
        else if (key === 'a' && targets.archive.length > 0) setOpenMenu('archive')
        else if (key === 's' && targets.archive.length > 0) setOpenMenu('snooze')
        else if (key === 'i') setOpenMenu('assign')
        else return
        event.preventDefault()
      },
      [actions, issues, targets],
    ),
  )

  return {
    ...actions,
    targets,
    assignee: sharedAssignee(issues.map((issue) => assigneeOf(issue)?.id ?? null)),
    menuProps: (menu: BulkMenu) => ({
      isOpen: openMenu === menu,
      onOpenChange: (isOpen: boolean) => setOpenMenu(isOpen ? menu : null),
    }),
    isLoadingAll,
    selectAll: async () => {
      setLoadingAll(true)
      const { ids, isComplete } = await list.loadUpTo(SELECT_ALL_LIMIT)
      setLoadingAll(false)
      selection.set(ids)
      if (!isComplete) {
        useConsoleStore
          .getState()
          .flash(`Could not read the whole list. ${countOf(ids.length, 'issue')} selected`)
      }
    },
  }
}
