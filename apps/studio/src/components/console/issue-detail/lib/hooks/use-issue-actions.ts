import { useQuery } from '@tanstack/react-query'
import { useCallback, useMemo } from 'react'
import { type Member, type ResolveMode, triageKey, triageQuery } from '@/integrations/studio-api'
import type { WhiskersIssue } from '@/integrations/whiskers'
import { issueTriageRef } from '../../../shared/console-data'
import { useRetryFailed } from '../../../shared/failed-reads'
import {
  type ArchiveChoice,
  clip,
  type LifecycleAction,
  useIssueLifecycle,
} from '../../../shared/issue-lifecycle'
import { useKeyedMenus, usePageKeydown } from '../../../shared/page-keys'
import { useSteadyPress } from '../../../shared/steady-press'
import type { IssueActionMenu, IssueActionsState } from '../types'
import { lastChangeOf, readStatusOf } from '../utils'

/**
 * The header's actions and their keys: e resolves, or reopens what was put away; shift+e resolves in
 * the next release; s, a and i open snooze, archive and assign.
 */
export function useIssueActions(issue: WhiskersIssue): IssueActionsState {
  const lifecycle = useIssueLifecycle()
  const triage = useQuery({ ...triageQuery(), retry: false })
  const assigneeStatus = readStatusOf(triage)
  const { open, menuProps } = useKeyedMenus<IssueActionMenu>()
  const key = triageKey(issueTriageRef(issue))
  const isOpen = issue.status === 'unresolved'
  const press = useSteadyPress({
    id: issue.id,
    name: clip(issue.title),
    standing: lastChangeOf(issue),
  })

  const actions = useMemo(() => {
    const decide = (action: LifecycleAction) => press(() => lifecycle.apply([issue], action))
    return {
      resolve: (mode: ResolveMode) => decide({ kind: 'resolve', mode }),
      archive: (choice: ArchiveChoice) => decide({ kind: 'archive', choice }),
      reopen: () => decide({ kind: 'unresolve' }),
      assign: (member: Member | null) => lifecycle.assign([issue], member),
    }
  }, [issue, lifecycle, press])

  usePageKeydown(
    useCallback(
      (event) => {
        const pressed = event.key.toLowerCase()
        if (pressed === 'e' && !isOpen) actions.reopen()
        else if (pressed === 'e') actions.resolve(event.shiftKey ? 'next_release' : 'now')
        else if (pressed === 's' && isOpen) open('snooze')
        else if (pressed === 'a' && isOpen) open('archive')
        else if (pressed === 'i' && assigneeStatus === 'ready') open('assign')
        else return
        event.preventDefault()
      },
      [actions, isOpen, assigneeStatus, open],
    ),
  )

  return {
    ...actions,
    assigneeUserId: triage.data?.find((row) => triageKey(row) === key)?.assigneeUserId ?? null,
    assigneeStatus,
    retryAssignee: useRetryFailed(),
    menuProps,
  }
}
