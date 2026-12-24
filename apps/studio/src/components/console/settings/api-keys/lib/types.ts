import type { ReactNode } from 'react'
import type { RingState } from '@/components/shared/status'
import type { ApiKey } from '@/integrations/studio-api'

export type ApiKeyScope = ApiKey['scope']

export type CreatedSecret = {
  name: string
  key: string
  scope: ApiKeyScope
}

export type ApiKeyCreateForm = {
  isOpen: boolean
  open: () => void
  close: () => void
  name: string
  setName: (name: string) => void
  scope: ApiKeyScope
  setScope: (scope: ApiKeyScope) => void
  error: string | null
  isPending: boolean
  submit: () => void
  secret: CreatedSecret | null
  dismissSecret: () => void
}

export type ApiKeyGroups = {
  active: ApiKey[]
  revoked: ApiKey[]
}

export type ApiKeyListState = ApiKeyGroups & {
  isLoading: boolean
  isError: boolean
  retry: () => void
}

export type ApiKeyRevoke = {
  revoke: (key: ApiKey) => void
}

export type ApiKeyUse = {
  state: RingState
  text: string
}

export type ScopeChoice = {
  value: ApiKeyScope
  label: string
  description: ReactNode
}

export type ApiKeyCreateProps = {
  form: ApiKeyCreateForm
}

export type ScopeCardProps = {
  choice: ScopeChoice
  isSelected: boolean
  onSelect: () => void
}

export type ApiKeySecretDialogProps = {
  secret: CreatedSecret | null
  onClose: () => void
}

export type ApiKeyRowProps = {
  apiKey: ApiKey
  onRevoke?: (key: ApiKey) => void
}

export type ApiKeysListProps = {
  label: string
  keys: ApiKey[]
  onRevoke?: (key: ApiKey) => void
}

export type CommandLineProps = {
  label: string
  command: string
}

export type ApiKeysBodyProps = {
  keys: ApiKeyListState
  form: ApiKeyCreateForm
  onRevoke: (key: ApiKey) => void
}
