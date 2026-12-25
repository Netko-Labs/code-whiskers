import { type QueryClient, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import {
  assignTriage,
  recordTriage,
  STUDIO_QUERY_KEY,
  type TriageItemRef,
} from '@/integrations/studio-api'
import { failureReason } from '@/shared/failure-reason'
import { patchTriageCache, restoreTriageCache } from '../../../shared/console-data'
import type { ConsoleItem } from '../../../shared/console-model'
import { formatUntil } from '../../../shared/issue-lifecycle'
import { useConsoleStore } from '../../../use-console-store'
import type { Decision, Decisions } from '../types'
import { backMessage, returnsWhen } from '../utils'

const flash = (message: string, onUndo?: () => void) =>
  useConsoleStore.getState().flash(message, onUndo)

const sayWhyNot = (error: unknown) =>
  useConsoleStore.getState().flashFailure(`Not saved: ${failureReason(error)}`)

/** The pane's own history, also while nothing arrives over realtime. */
const refreshActivity = (queryClient: QueryClient) =>
  queryClient.invalidateQueries({ queryKey: [STUDIO_QUERY_KEY, 'triage-activity'] })

/** The page moves first; what studio did not take goes back to how it was, and says why. */
function save(queryClient: QueryClient, target: TriageItemRef, decision: Decision) {
  const { status, note, snoozedUntil } = decision
  const previous = patchTriageCache(queryClient, target, {
    status,
    note: note ?? null,
    snoozedUntil: snoozedUntil ?? null,
  })
  recordTriage({ ...target, ...decision })
    .then(() => refreshActivity(queryClient))
    .catch((error: unknown) => {
      restoreTriageCache(queryClient, target, previous)
      sayWhyNot(error)
    })
  return previous
}

function decide(
  queryClient: QueryClient,
  target: TriageItemRef,
  decision: Decision,
  message: string,
) {
  const previous = save(queryClient, target, decision)
  flash(message, () =>
    save(queryClient, target, {
      status: previous?.status ?? 'open',
      note: previous?.note ?? undefined,
      snoozedUntil: previous?.snoozedUntil ?? undefined,
    }),
  )
}

/** Hands it over and answers who had it. */
function handOver(queryClient: QueryClient, target: TriageItemRef, assigneeUserId: string | null) {
  const previous = patchTriageCache(queryClient, target, { assigneeUserId })
  assignTriage(target, assigneeUserId)
    .then(() => refreshActivity(queryClient))
    .catch((error: unknown) => {
      restoreTriageCache(queryClient, target, previous)
      sayWhyNot(error)
    })
  return previous?.assigneeUserId ?? null
}

/** Decisions about a review or a log pattern; an issue and an alert bring their own. */
export function useDetailActions(item: ConsoleItem, target: TriageItemRef): Decisions {
  const queryClient = useQueryClient()

  return useMemo(() => {
    const take = (decision: Decision, message: string) =>
      decide(queryClient, target, decision, message)

    return {
      done: () => take({ status: 'archived' }, `Done. ${returnsWhen(item)}`),
      putBack: () => take({ status: 'open' }, backMessage(item)),
      snooze: (ms) => {
        const snoozedUntil = new Date(Date.now() + ms)
        take({ status: 'snoozed', snoozedUntil }, `Snoozed until ${formatUntil(snoozedUntil)}`)
      },
      assignTo: (member) => {
        const previous = handOver(queryClient, target, member?.id ?? null)
        flash(
          member ? `Assigned ${item.handle} to ${member.name}` : `Unassigned ${item.handle}`,
          () => void handOver(queryClient, target, previous),
        )
      },
    }
  }, [item, target, queryClient])
}
