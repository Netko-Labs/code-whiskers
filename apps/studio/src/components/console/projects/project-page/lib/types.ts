import type { ReactNode } from 'react'
import type { WhiskersProject, WhiskersProjectKey } from '@/integrations/whiskers'
import type { PlatformId, RepositoryChoice } from '../../../shared/project-setup'

export type ProjectPageProps = {
  projectId: string
}

export type ProjectSectionProps = {
  project: WhiskersProject
}

export type ProjectAnchorProps = {
  id: string
  children: ReactNode
}

/** One kind of thing a project sends: where it is listed, or how to start sending it. */
export type SignalRow = {
  label: string
  noun: string
  /** `null` is never; `undefined`, a worker that does not say. */
  at: Date | null | undefined
  words: string
  /** The page that lists it, once there is something to list. */
  path: '/console/issues' | '/console/live-logs' | '/console/traces'
  action: string
  platform: PlatformId
}

export type SignalRowProps = {
  projectId: string
  row: SignalRow
}

export type ProjectRefusalProps = {
  words: string
}

export type GeneralDraft = {
  name?: string
  repository?: string
}

export type GeneralForm = {
  name: string
  repository: string
  repositories: RepositoryChoice
  nameError: string | null
  isDirty: boolean
  isPending: boolean
  change: (patch: GeneralDraft) => void
  reset: () => void
  save: () => void
}

export type KeyChange =
  | { kind: 'add'; label: string }
  | { kind: 'rename'; key: WhiskersProjectKey; label: string }
  | { kind: 'enable'; key: WhiskersProjectKey; isEnabled: boolean }
  | { kind: 'delete'; key: WhiskersProjectKey }

export type KeyActions = {
  isPending: boolean
  run: (change: KeyChange, onDone?: () => void) => void
}

export type ProjectKeyProps = {
  projectId: string
  projectKey: WhiskersProjectKey
  /** Without it nothing this project sends is accepted. */
  isLastEnabled: boolean
  actions: KeyActions
}

/** `back` is reading again after a rename: the focus returns to the key's own menu. */
export type KeyMode = 'read' | 'rename' | 'back' | 'delete'

export type ProjectKeyMenuProps = {
  projectKey: WhiskersProjectKey
  isLastEnabled: boolean
  /** Takes the focus as it appears. */
  hasFocus: boolean
  onRename: () => void
  onToggle: () => void
  onDelete: () => void
}

export type KeyLabelFormProps = {
  /** What the field says it is for. */
  name: string
  value?: string
  placeholder?: string
  submitLabel: string
  isPending: boolean
  /** `clear` empties the field for the next one, with the focus where it is. */
  onSubmit: (label: string, clear: () => void) => void
  /** Without it the form stays: it adds rather than renames. */
  onCancel?: () => void
}

export type ProjectDeletion = {
  isAsking: boolean
  isPending: boolean
  setAsking: (isAsking: boolean) => void
  remove: () => void
}
