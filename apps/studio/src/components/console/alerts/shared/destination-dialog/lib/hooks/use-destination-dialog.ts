import { useRef } from 'react'
import type { Integration } from '@/integrations/studio-api'
import { useDialogSubject } from '../../../../../shared/form-dialog'
import type { DestinationDialogModel } from '../types'

export function useDestinationDialog(): DestinationDialogModel {
  const addButton = useRef<HTMLButtonElement>(null)
  const { subject, isOpen, open, close } = useDialogSubject<Integration | null>()
  return { destination: subject, isOpen, add: () => open(null), edit: open, close, addButton }
}
