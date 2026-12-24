import { ValueOrigin } from '../../../shared/settings-ui'
import type { FieldCaptionProps } from './lib'

export function FieldCaption({ note }: FieldCaptionProps) {
  return note.isEdited ? 'Not saved yet' : <ValueOrigin origin={note.origin} />
}
