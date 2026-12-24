import { ValueOrigin } from '../../../shared/settings-ui'
import type { LimitFieldProps } from './lib'

/** Where the number in force comes from; with the worker silent, only what is set here is known. */
export function LimitCaption({ form, spec }: LimitFieldProps) {
  const origin = form.origins[spec.name]
  if (form.isEdited(spec.name)) return 'Not saved yet'
  if (origin || !form.isWorkerSilent) return <ValueOrigin origin={origin} />
  return form.draft[spec.name] ? 'Set here' : 'Unknown: Whiskers did not say'
}
