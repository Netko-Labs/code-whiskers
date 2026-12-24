import { useRef } from 'react'
import { useDialogSubject } from '@/components/console/shared/form-dialog'
import type { Integration } from '@/integrations/studio-api'
import type { DestinationDialogModel } from '../types'

export function useDestinationDialog(): DestinationDialogModel {
  const addButton = useRef<HTMLButtonElement>(null)
  const { subject, isOpen, open, close } = useDialogSubject<Integration | null>()
  return { destination: subject, isOpen, add: () => open(null), edit: open, close, addButton }
}
