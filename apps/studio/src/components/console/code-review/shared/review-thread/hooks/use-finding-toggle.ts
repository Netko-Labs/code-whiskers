import { type QueryClient, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { recordTriage, type TriageItemRef, type TriageRecord } from '@/integrations/studio-api'
import { failureReason } from '@/shared/failure-reason'
import {
  findingRef,
  patchTriageCache,
  readTriage,
  restoreTriageCache,
} from '../../../../shared/console-data'
import { flash, flashFailure } from '../../../../shared/flash'
import { decidedSince, undoOwn } from '../../../../shared/own-undo'
import { DISMISS_NOTE } from '../constants'
import type { FindingToggle } from '../types'
import { dismissalsOf } from '../utils'

/** The cache moves first; a failed write puts it back and says so. Returns what it replaced. */
function saveDecision(
  queryClient: QueryClient,
  target: TriageItemRef,
  status: 'open' | 'dismissed',
  why: string = DISMISS_NOTE,
): TriageRecord | undefined {
  const note = status === 'dismissed' ? why : null
  const previous = patchTriageCache(queryClient, target, { status, note })
  recordTriage({ ...target, status, note: note ?? undefined }).catch((error: unknown) => {
    restoreTriageCache(queryClient, target, previous)
    flashFailure(`Not saved: ${failureReason(error)}`)
  })
  return previous
}

/** Puts a finding away or brings it back. Whiskers weighs the pull request again on its own. */
export function useFindingToggle(slug: string): FindingToggle {
  const queryClient = useQueryClient()

  return useCallback(
    ({ finding, isDismissed }) => {
      const own = findingRef(slug, finding)
      const targets = isDismissed
        ? dismissalsOf(own, (ref) => readTriage(queryClient, ref), finding.dismissedAs)
        : [own]
      const saved = targets.map((ref) => ({
        ref,
        before: saveDecision(queryClient, ref, isDismissed ? 'open' : 'dismissed'),
      }))
      const putBack = (own: typeof saved) => {
        for (const { ref, before } of own) {
          saveDecision(
            queryClient,
            ref,
            isDismissed ? 'dismissed' : 'open',
            before?.note ?? undefined,
          )
        }
      }
      flash(
        isDismissed
          ? 'Open again. Whiskers may raise it.'
          : 'Dismissed. Whiskers stops raising it.',
        () => undoOwn(saved, (item) => decidedSince(queryClient, item), putBack),
      )
    },
    [queryClient, slug],
  )
}
