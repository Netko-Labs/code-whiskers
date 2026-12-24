import type { SearchSchemaInput } from '@tanstack/react-router'
import type { TriageFilter } from '../console-model'

export type TriageSearch = {
  sel: string | undefined
  filter: TriageFilter
}

export type TriageSearchInput = {
  sel?: string
  filter?: TriageFilter
} & SearchSchemaInput

export type SectionSearch = {
  tab: number
  q?: string
  service?: string
  environment?: string
  project?: string
}

export type SectionSearchInput = {
  tab?: number
  q?: string
  service?: string
  environment?: string
  project?: string
} & SearchSchemaInput

export type ConsoleScopeSearch = {
  scope?: string
  /** The saved view the page was opened from; unlike the scope, it stays behind on the way out. */
  saved?: string
}

export type ConsoleScopeSearchInput = {
  scope?: string
  saved?: string
} & SearchSchemaInput
