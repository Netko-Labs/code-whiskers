import type { ReactElement, ReactNode } from 'react'
import type { RingState, Tone } from '@/components/shared/status'
import type { SettingOrigin } from '@/integrations/studio-api'

export type SettingsPageProps = {
  children: ReactNode
}

export type SettingsSectionProps = {
  /** An anchor other pages link to. */
  id?: string
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  children: ReactNode
}

export type SettingFieldProps = {
  id: string
  label: ReactNode
  description?: ReactNode
  /** Under the control: where its value comes from. An error takes its place. */
  caption?: ReactNode
  error?: string | null
  children: ReactNode
}

export type ValueOriginProps = {
  /** Undefined while the worker has not said. */
  origin: SettingOrigin | undefined
}

export type OriginText = {
  before: string
  variable: string | null
  after: string
}

export type SaveBarProps = {
  isPending: boolean
  error?: string | null
  /** What saving does that cannot be taken back; the button then says so. */
  warning?: string | null
  saveLabel?: string
  onSave: () => void
  onReset: () => void
}

export type FoldProps = {
  label: ReactNode
  /** What is inside, so nobody has to open it to find out. */
  summary?: ReactNode
  isInitiallyOpen?: boolean
  children: ReactNode
}

export type SettingsGroupProps = {
  title: ReactNode
  description?: ReactNode
  children: ReactNode
}

export type SettingsRowsProps = {
  /** Names the list for whoever cannot see the heading above it. */
  label: string
  children: ReactNode
}

export type StateTextProps = {
  state: RingState
  tone?: Tone
  children: ReactNode
  className?: string
}

export type CopyButtonProps = {
  value: string
  /** Names the thing for the toast and the label: "Base URL copied". */
  label: string
  className?: string
}

export type ExternalLinkProps = {
  href: string
  children: ReactNode
  className?: string
}

export type ConfirmActionProps = {
  /** The button that asks, as an element: the dialog opens from it. */
  trigger: ReactElement
  title: string
  description: ReactNode
  confirmLabel: string
  isDestructive?: boolean
  onConfirm: () => void
}

export type SegmentedProps<T extends string> = {
  label: string
  value: T
  options: { value: T; label: string }[]
  onValueChange: (value: T) => void
}

export type FieldsSkeletonProps = {
  rows: number
}

export type UnansweredProps = {
  title: string
  description: ReactNode
  onRetry: () => void
}
