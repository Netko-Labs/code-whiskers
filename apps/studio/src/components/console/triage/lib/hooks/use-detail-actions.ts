import { type QueryClient, useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { useMemo } from 'react'
import {
  assignTriage,
  recordTriage,
  STUDIO_QUERY_KEY,
  type TriageItemRef,
} from '@/integrations/studio-api'
import { failureReason } from '@/shared/failure-reason'
import { upperFirst } from '@/shared/letter-case'
import { patchTriageCache, restoreTriageCache } from '../../../shared/console-data'
import { flash, flashFailure } from '../../../shared/flash'
import { formatUntil } from '../../../shared/issue-lifecycle'
import { decidedSince, handedOnSince, undoOwn } from '../../../shared/own-undo'
import { useSteadyPress } from '../../../shared/steady-press'
import type { Decision, DecisionSubject, Decisions, TriageEntry } from '../types'
import { backMessage, doneMessage, lastChangeOf } from '../utils'
import { useOpenItem } from './use-open-item'

/** By name, because the pane is on the next item by then. */
const sayWhyNot = (handle: string, error: unknown) =>
  flashFailure(`${upperFirst(handle)} was not changed: ${failureReason(error)}`)

/** The pane's own history, also while nothing arrives over realtime. */
const refreshActivity = (queryClient: QueryClient) =>
  queryClient.invalidateQueries({ queryKey: [STUDIO_QUERY_KEY, 'triage-activity'] })

/** The page moves first; what studio did not take goes back to how it was, and says why. */
function save(
  queryClient: QueryClient,
  { target, handle, reselect }: DecisionSubject,
  decision: Decision,
) {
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
      reselect?.()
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
  const before = save(queryClient, subject, decision)
  const { target, handle } = subject
  const putBack = () =>
    save(
      queryClient,
      { target, handle },
      {
        status: before?.status ?? 'open',
        note: before?.note ?? undefined,
        snoozedUntil: before?.snoozedUntil ?? undefined,
      },
    )
  flash(message, () =>
    undoOwn([{ ref: subject.target, before }], (item) => decidedSince(queryClient, item), putBack),
  )
}

/** Hands it over and answers who had it. */
function handOver(
  queryClient: QueryClient,
  { target, handle, reselect }: DecisionSubject,
  assigneeUserId: string | null,
) {
  const previous = patchTriageCache(queryClient, target, { assigneeUserId })
  assignTriage(target, assigneeUserId)
    .then(() => refreshActivity(queryClient))
    .catch((error: unknown) => {
      restoreTriageCache(queryClient, target, previous)
      reselect?.()
      sayWhyNot(handle, error)
    })
  return previous?.assigneeUserId ?? null
}

/** Decisions about a review or a log pattern; an issue and an alert bring their own. */
export function useDetailActions(
  { item, status }: Pick<TriageEntry, 'item' | 'status'>,
  target: TriageItemRef,
): Decisions {
  const queryClient = useQueryClient()
  const { history } = useRouter()
  const show = useOpenItem()
  const press = useSteadyPress({
    id: item.id,
    name: upperFirst(item.handle),
    standing: lastChangeOf(status),
  })

  return useMemo(() => {
    const subject = () => {
      const key = history.location.state.__TSR_key
      const reselect = () => {
        const { state } = history.location
        if (key && (state.__TSR_key === key || state.correctedFrom === key)) show(item.id)
      }
      return { target, handle: item.handle, reselect }
    }
    const take = (decision: Decision, message: string) =>
      press(() => void decide(queryClient, subject(), decision, message))

    return {
      done: () => take({ status: 'archived' }, doneMessage(item)),
      putBack: () => take({ status: 'open' }, backMessage(item)),
      snooze: (ms) => {
        const snoozedUntil = new Date(Date.now() + ms)
        const until = formatUntil(snoozedUntil)
        take({ status: 'snoozed', snoozedUntil }, `Snoozed ${item.handle} until ${until}`)
      },
      assignTo: (member) => {
        const givenTo = member?.id ?? null
        const previous = handOver(queryClient, subject(), givenTo)
        flash(
          member ? `Assigned ${item.handle} to ${member.name}` : `Unassigned ${item.handle}`,
          () =>
            undoOwn(
              [target],
              (ref) => handedOnSince(queryClient, ref, givenTo),
              () => void handOver(queryClient, { target, handle: item.handle }, previous),
            ),
        )
      },
    }
  }, [item, target, queryClient, press, history, show])
}
