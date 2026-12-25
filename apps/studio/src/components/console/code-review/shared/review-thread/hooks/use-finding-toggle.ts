import { type QueryClient, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { recordTriage, type TriageItemRef } from '@/integrations/studio-api'
import { failureReason } from '@/shared/failure-reason'
import {
  findingRef,
  patchTriageCache,
  readTriage,
  restoreTriageCache,
} from '../../../../shared/console-data'
import { flash, flashFailure } from '../../../../shared/flash'
import { DISMISS_NOTE } from '../constants'
import type { FindingToggle } from '../types'
import { dismissalsOf } from '../utils'

/** The cache moves first; a failed write puts it back and says so. Returns the note it replaced. */
function saveDecision(
  queryClient: QueryClient,
  target: TriageItemRef,
  status: 'open' | 'dismissed',
  why: string = DISMISS_NOTE,
): string | undefined {
  const note = status === 'dismissed' ? why : null
  const previous = patchTriageCache(queryClient, target, { status, note })
  recordTriage({ ...target, status, note: note ?? undefined }).catch((error: unknown) => {
    restoreTriageCache(queryClient, target, previous)
    flashFailure(`Not saved: ${failureReason(error)}`)
  })
  return previous?.note ?? undefined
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
      const saved = targets.map((target) => ({
        target,
        why: saveDecision(queryClient, target, isDismissed ? 'open' : 'dismissed'),
      }))
      flash(
        isDismissed
          ? 'Open again. Whiskers may raise it.'
          : 'Dismissed. Whiskers stops raising it.',
        () => {
          for (const { target, why } of saved) {
            saveDecision(queryClient, target, isDismissed ? 'dismissed' : 'open', why)
          }
        },
      )
    },
    [queryClient, slug],
  )
}
