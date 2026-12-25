import type { Icon } from '@tabler/icons-react'
import type { FileRouteTypes } from '@/routeTree.gen'
import type { TriageBucket } from './types'

/** A console page whose address takes no parameter. */
export type ConsolePath = Exclude<
  Extract<FileRouteTypes['to'], `/console/${string}`>,
  `${string}$${string}`
>

export type ConsoleNavItem = {
  label: string
  icon: Icon
  to: ConsolePath | '/console/triage/$bucket' | '/console/projects/$projectId'
  params?: { bucket: TriageBucket } | { projectId: string }
  /** Lit on its own page only, not on the pages under it. */
  isExact?: boolean
  /** Addresses that belong to it without standing under its own. */
  covers?: string[]
}

export type ConsoleNavGroup = {
  label: string
  icon: Icon
  items: ConsoleNavItem[]
}

export type SettingsNavEntry = {
  label: string
  icon: Icon
  to: ConsolePath
  /** Lives outside the settings layout; the rail row shows an arrow. */
  isElsewhere?: boolean
  /** What else the command menu finds it by. */
  keywords?: string[]
}

export type SettingsNavGroup = {
  label: string
  entries: SettingsNavEntry[]
}
