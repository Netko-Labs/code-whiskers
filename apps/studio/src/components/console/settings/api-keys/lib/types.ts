import type { RefObject } from 'react'
import type { ApiKey } from '@/integrations/studio-api'
import type { DialogSubject, FormDialogProps } from '../../../shared/form-dialog'

export type ApiKeyScope = ApiKey['scope']

export type CreatedSecret = {
  name: string
  key: string
  scope: ApiKeyScope
}

export type ApiKeyDraft = Omit<CreatedSecret, 'key'>

export type ApiKeyFormProps = {
  onCreated: (secret: CreatedSecret) => void
}

export type ApiKeyFormModel = {
  draft: ApiKeyDraft
  /** Shown once it was sent, then kept up to date while typing. */
  problem?: string
  failure: string | null
  isPending: boolean
  update: (patch: Partial<ApiKeyDraft>) => void
  submit: () => void
}

export type KeyDialogs = {
  /** Has the focus afterwards: the first key takes the empty page's own button along. */
  addButton: RefObject<HTMLButtonElement | null>
  isNaming: boolean
  /** Where the focus goes from the naming dialog. */
  returnTo: FormDialogProps['returnTo']
  name: () => void
  cancel: () => void
  show: (created: CreatedSecret) => void
  secret: DialogSubject<CreatedSecret>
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

export type ApiKeySecretDialogProps = {
  dialogs: KeyDialogs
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

export type ApiKeysBodyProps = {
  keys: ApiKeyListState
  onCreate: () => void
  onRevoke: (key: ApiKey) => void
}
