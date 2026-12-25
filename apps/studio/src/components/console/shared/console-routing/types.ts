import type { SearchSchemaInput } from '@tanstack/react-router'
import type { TriageFilter } from '../console-model'

export type TriageSearch = {
  /** The row that is open beside the list. */
  sel?: string
  filter?: TriageFilter
  /** The words in the search field. */
  q?: string
  /**
   * What was decided in the last week, instead of what waits. A number: the address would show a text
   * that reads like one in quotes.
   */
  done?: 1
}

export type TriageSearchInput = TriageSearch & SearchSchemaInput

export type ConsoleScopeSearch = {
  /** The organization picked at the top of the sidebar, by its login. */
  org?: string
  scope?: string
  /** The saved view the page was opened from; unlike the scope, it stays behind on the way out. */
  saved?: string
}

export type ConsoleScopeSearchInput = {
  org?: string
  scope?: string
  saved?: string
} & SearchSchemaInput
