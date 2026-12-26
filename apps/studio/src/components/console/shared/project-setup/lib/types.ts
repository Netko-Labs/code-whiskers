import type { ReactNode } from 'react'
import type { WhiskersProject } from '@/integrations/whiskers'
import type { QuietRules } from '../../../alerts/shared/rule-environment'
import type { ArrivalState } from '../../ring-state'
import type { PLATFORM_IDS } from './constants'

export type PlatformId = (typeof PLATFORM_IDS)[number]

export type Platform = {
  id: PlatformId
  label: string
  /** What the guide is for, as its heading. */
  title: string
  docsLabel: string
  docsUrl: string
  /** Its steps are ways to pick from, not a sequence to follow. */
  isChoice?: boolean
  /** Its errors come out of a browser bundle, minified in production. */
  isBundled?: boolean
  /** Its SDK leaves out an error that equals the one before, also on a server. */
  skipsRepeats?: boolean
}

type CodeSnippet = {
  label: string
  code: string
}

export type GuideStep = {
  /** An instruction; names in backticks are set as code. */
  title: string
  code: string
}

export type GuideContext = {
  dsn: string
  /** What OpenTelemetry calls the app; a Sentry SDK has no such name. */
  service: string
}

export type DsnParts = {
  origin: string
  publicKey: string
  projectId: string
}

/** The newest thing a project sent. */
export type Signal = {
  kind: 'event' | 'log' | 'trace'
  at: Date
  /** The issue an event was grouped into. */
  issue?: { id: string; title: string }
  /** Where an error that landed came from: null when it does not say, undefined until it is read. */
  environment?: string | null
}

/** Each is `undefined` until the first answer and `null` when there never was one. */
export type ArrivalReading = {
  latest: Signal | null | undefined
  /** `latest` when the page opened. */
  first: Signal | null | undefined
  /** The newest thing the app sent. The console's own test event lands without being that. */
  heard: Signal | null | undefined
  isFailing: boolean
}

export type Arrival = {
  state: ArrivalState
  signal: Signal | null
}

export type ArrivalWords = {
  title: string
  note: string
}

export type TestEventSender = {
  send: () => void
  isPending: boolean
}

export type RepositoryOption = {
  value: string
  label: string
}

/** `ready` also while it is on its way: the choices fill in. */
export type RepositoryListState = 'ready' | 'empty' | 'failed'

export type RepositoryChoice = {
  options: RepositoryOption[]
  state: RepositoryListState
  retry: () => void
}

export type CodeBlockProps = {
  snippet: CodeSnippet
}

export type CodeStepProps = {
  step: GuideStep
  number?: number
}

export type PlatformPickerProps = {
  value: PlatformId
  onChange: (platform: PlatformId) => void
}

export type ArrivalRowProps = {
  project: WhiskersProject
  isTelemetry: boolean
}

export type QuietNoteProps = {
  quiet: QuietRules
}

export type SignalLinkProps = {
  projectId: string
  signal: Signal
}

export type GuidePaneProps = {
  project: WhiskersProject
  platform: PlatformId
}

export type GuideNoteProps = {
  term: string
  children: ReactNode
}

export type GuideNotesProps = {
  platform: PlatformId
  onPlatform: (platform: PlatformId) => void
}

export type ProjectGuideProps = {
  project: WhiskersProject
  platform: PlatformId
  onPlatform: (platform: PlatformId) => void
}

export type ProjectInstallPanelProps = {
  project: WhiskersProject
}
