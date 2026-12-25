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
import { flash, flashFailure } from '../../../shared/flash'
import { formatUntil } from '../../../shared/issue-lifecycle'
import type { Decision, DecisionSubject, Decisions } from '../types'
import { backMessage, returnsWhen } from '../utils'

/** By name, because the pane is on the next item by then. */
const sayWhyNot = (handle: string, error: unknown) =>
  flashFailure(`${handle} was not changed: ${failureReason(error)}`)

/** The pane's own history, also while nothing arrives over realtime. */
const refreshActivity = (queryClient: QueryClient) =>
  queryClient.invalidateQueries({ queryKey: [STUDIO_QUERY_KEY, 'triage-activity'] })

/** The page moves first; what studio did not take goes back to how it was, and says why. */
function save(queryClient: QueryClient, { target, handle }: DecisionSubject, decision: Decision) {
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
      sayWhyNot(handle, error)
    })
  return previous
}

function decide(
  queryClient: QueryClient,
  subject: DecisionSubject,
  decision: Decision,
  message: string,
) {
  const previous = save(queryClient, subject, decision)
  flash(message, () =>
    save(queryClient, subject, {
      status: previous?.status ?? 'open',
      note: previous?.note ?? undefined,
      snoozedUntil: previous?.snoozedUntil ?? undefined,
    }),
  )
}

/** Hands it over and answers who had it. */
function handOver(
  queryClient: QueryClient,
  { target, handle }: DecisionSubject,
  assigneeUserId: string | null,
) {
  const previous = patchTriageCache(queryClient, target, { assigneeUserId })
  assignTriage(target, assigneeUserId)
    .then(() => refreshActivity(queryClient))
    .catch((error: unknown) => {
      restoreTriageCache(queryClient, target, previous)
      sayWhyNot(handle, error)
    })
  return previous?.assigneeUserId ?? null
}

/** Decisions about a review or a log pattern; an issue and an alert bring their own. */
export function useDetailActions(item: ConsoleItem, target: TriageItemRef): Decisions {
  const queryClient = useQueryClient()

  return useMemo(() => {
    const subject = { target, handle: item.handle }
    const take = (decision: Decision, message: string) =>
      decide(queryClient, subject, decision, message)

    return {
      done: () => take({ status: 'archived' }, `Done. ${returnsWhen(item)}`),
      putBack: () => take({ status: 'open' }, backMessage(item)),
      snooze: (ms) => {
        const snoozedUntil = new Date(Date.now() + ms)
        take({ status: 'snoozed', snoozedUntil }, `Snoozed until ${formatUntil(snoozedUntil)}`)
      },
      assignTo: (member) => {
        const previous = handOver(queryClient, subject, member?.id ?? null)
        flash(
          member ? `Assigned ${item.handle} to ${member.name}` : `Unassigned ${item.handle}`,
          () => void handOver(queryClient, subject, previous),
        )
      },
    }
  }, [item, target, queryClient])
}
