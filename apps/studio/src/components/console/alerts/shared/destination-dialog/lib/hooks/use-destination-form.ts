import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { ResponseError } from '@/integrations/observability'
import { createIntegration, updateIntegration } from '@/integrations/studio-api'
import { failureReason } from '@/shared/failure-reason'
import { startingOrganization, useConsoleScope } from '../../../../../shared/console-scope'
import { useRefreshDestinations } from '../../../destination-actions'
import type { DestinationFields, DestinationFormModel, DestinationFormProps } from '../types'
import { kindOf, patchOf, problemsOf } from '../utils'

/** Studio answers 422 only for an address it cannot use. */
const isAddressRefused = (error: Error) => error instanceof ResponseError && error.status === 422

/** One form for a new destination and for one that moves or gets another name. */
export function useDestinationForm({
  destination,
  installations,
  onSaved,
}: DestinationFormProps): DestinationFormModel {
  const owner = startingOrganization(useConsoleScope(), installations) ?? installations[0]
  const [fields, setFields] = useState<DestinationFields>({
    name: destination?.name ?? '',
    url: '',
    kind: null,
    installationId: String(owner?.installationId ?? ''),
  })
  const [isTried, setTried] = useState(false)
  const refresh = useRefreshDestinations()
  const kind = fields.kind ?? kindOf(fields.url) ?? destination?.kind ?? 'slack'
  const isUnproven = !destination || fields.url.trim() !== '' || kind !== destination.kind
  const found = problemsOf(fields, destination !== null)

  const save = async () => {
    if (destination) {
      const patch = patchOf(destination, fields, kind)
      if (patch) await updateIntegration(destination.id, patch)
      return destination.id
    }
    const { id } = await createIntegration({
      installationId: Number(fields.installationId),
      kind,
      name: fields.name.trim(),
      url: fields.url.trim(),
    })
    return id
  }

  const { mutate, error, isPending, reset } = useMutation({
    mutationFn: async () => {
      const id = await save()
      // Before the dialog closes, so that it hands the focus to what is there by then.
      await refresh()
      return id
    },
    onSuccess: (id) => onSaved({ id, name: fields.name.trim(), isUnproven }),
  })

  return {
    fields,
    kind,
    isUnproven,
    problems: {
      ...(error && isAddressRefused(error) && { url: error.message }),
      ...(isTried && found),
    },
    failure: error && !isAddressRefused(error) ? `Not saved: ${failureReason(error)}` : null,
    isPending,
    set: (change) => {
      if (error) reset()
      setFields((current) => ({ ...current, ...change }))
    },
    submit: () => {
      setTried(true)
      if (Object.keys(found).length === 0) mutate()
    },
  }
}
