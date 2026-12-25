import type { ReactNode, Ref } from 'react'
import type { RingState, Tone } from '@/components/shared/status'
import type { SettingOrigin } from '@/integrations/studio-api'
import type { RingSpec } from '../../ring-state'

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
  ref?: Ref<HTMLUListElement>
  /** Names the list for whoever cannot see the heading above it. */
  label: string
  children: ReactNode
}

export type SettingsRowProps = {
  children: ReactNode
  className?: string
}

export type SettingsRowRingProps = {
  ring: RingSpec
}

/** How a thing stands, for a `StateText`. */
export type StateWords = {
  state: RingState
  tone: Tone
  text: string
}

export type StateTextProps = {
  state: RingState
  tone?: Tone
  children: ReactNode
  className?: string
}

export type FieldsSkeletonProps = {
  rows: number
}

export type UnansweredProps = {
  title: string
  description: ReactNode
  onRetry: () => void
}
