import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import {
  ALERTS_KEY,
  type AlertRule,
  createAlertRule,
  updateAlertRule,
} from '@/integrations/alerts-api'
import { STUDIO_QUERY_KEY } from '@/integrations/studio-api'
import { failureReason } from '@/shared/failure-reason'
import { useConsoleStore } from '../../../../use-console-store'
import type { RuleSave, RuleSaving } from '../types'
import { patchOf } from '../utils'

const flash = (message: string) => useConsoleStore.getState().flash(message)

/** A new rule goes on to its own page; what it is called there is what studio stored. */
export function useRuleSave(rule: AlertRule | null): RuleSave {
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  const { mutate, isPending } = useMutation({
    mutationFn: async ({ input }: RuleSaving) => {
      if (!rule) return await createAlertRule(input)
      await updateAlertRule(rule.id, patchOf(rule, input))
      return null
    },
    onSuccess: async (created, { input: { name }, onSaved }) => {
      // Before the rule is read again: the editor then takes over whatever studio made of it.
      onSaved()
      await queryClient.invalidateQueries({ queryKey: [STUDIO_QUERY_KEY, ALERTS_KEY] })
      if (!created) return flash(`${name} saved`)
      flash(
        created.state === 'waiting'
          ? 'Saved. It has nobody to tell yet, and arms itself with the first destination.'
          : `${name} armed`,
      )
      void navigate({
        to: '/console/alerts/$ruleId',
        params: { ruleId: created.id },
        replace: true,
        ignoreBlocker: true,
      })
    },
    onError: (error) =>
      useConsoleStore.getState().flashFailure(`Not saved: ${failureReason(error)}`),
  })
  return { isSaving: isPending, save: mutate }
}
