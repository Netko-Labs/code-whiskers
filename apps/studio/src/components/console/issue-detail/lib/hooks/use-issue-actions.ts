import { useQuery } from '@tanstack/react-query'
import { useCallback, useMemo, useState } from 'react'
import { type Member, type ResolveMode, triageQuery } from '@/integrations/studio-api'
import type { WhiskersIssue } from '@/integrations/whiskers'
import { issueTriageRef, triageKey } from '../../../shared/console-data'
import { useRetryFailed } from '../../../shared/failed-reads'
import { type ArchiveChoice, useIssueLifecycle } from '../../../shared/issue-lifecycle'
import { usePageKeydown } from '../../../shared/page-keys'
import type { IssueActionMenu, IssueActionsState } from '../types'
import { readStatusOf } from '../utils'

/**
 * The header's actions and their keys: e resolves, or reopens what was put away; shift+e resolves in
 * the next release; s, a and i open snooze, archive and assign.
 */
export function useIssueActions(issue: WhiskersIssue): IssueActionsState {
  const lifecycle = useIssueLifecycle()
  const triage = useQuery({ ...triageQuery(), retry: false })
  const assigneeStatus = readStatusOf(triage)
  const [openMenu, setOpenMenu] = useState<IssueActionMenu | null>(null)
  const key = triageKey(issueTriageRef(issue))
  const isOpen = issue.status === 'unresolved'

  const actions = useMemo(
    () => ({
      resolve: (mode: ResolveMode) => lifecycle.apply([issue], { kind: 'resolve', mode }),
      archive: (choice: ArchiveChoice) => lifecycle.apply([issue], { kind: 'archive', choice }),
      reopen: () => lifecycle.apply([issue], { kind: 'unresolve' }),
      assign: (member: Member | null) => lifecycle.assign([issue], member),
    }),
    [issue, lifecycle],
  )

  usePageKeydown(
    useCallback(
      (event) => {
        const pressed = event.key.toLowerCase()
        if (pressed === 'e' && !isOpen) actions.reopen()
        else if (pressed === 'e') actions.resolve(event.shiftKey ? 'next_release' : 'now')
        else if (pressed === 's' && isOpen) setOpenMenu('snooze')
        else if (pressed === 'a' && isOpen) setOpenMenu('archive')
        else if (pressed === 'i' && assigneeStatus === 'ready') setOpenMenu('assign')
        else return
        event.preventDefault()
      },
      [actions, isOpen, assigneeStatus],
    ),
  )

  return {
    ...actions,
    assigneeUserId: triage.data?.find((row) => triageKey(row) === key)?.assigneeUserId ?? null,
    assigneeStatus,
    retryAssignee: useRetryFailed(),
    menuProps: (menu) => ({
      isOpen: openMenu === menu,
      onOpenChange: (isMenuOpen) => setOpenMenu(isMenuOpen ? menu : null),
    }),
  }
}
