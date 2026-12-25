import { ValueOrigin } from '../../../shared/settings-ui'
import type { LimitFieldProps } from './lib'

/** Where the number in force comes from; what the worker does not say, silent or older, is unknown. */
export function LimitCaption({ form, spec }: LimitFieldProps) {
  const origin = form.origins[spec.name]
  if (form.isEdited(spec.name)) return 'Not saved yet'
  if (origin || form.isWorkerPending) return <ValueOrigin origin={origin} />
  return form.draft[spec.name] ? 'Set here' : 'Unknown: Whiskers did not say'
}
