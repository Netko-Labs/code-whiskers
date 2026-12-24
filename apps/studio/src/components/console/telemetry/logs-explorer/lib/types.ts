import type { LogFilterParams, TelemetryLevel, WindowSpec } from '@/integrations/whiskers'
import type { RangeSearch } from '../../shared/telemetry-time'

/** A window that slides with now is live; one pinned with `from` and `to` is paused. */
export type LogSearch = RangeSearch & {
  q?: string
  service?: string
  environment?: string
  levels?: TelemetryLevel[]
  attrs?: Record<string, string>
  traceId?: string
  view?: 'patterns'
}

/** An address of the explorer that also says whose lines it is about. */
export type ScopedLogSearch = LogSearch & { scope: string }

export type LogChip = {
  key: string
  label: string
  value: string
  without: Partial<LogSearch>
}

/** What every part of the explorer reads: the URL search, and the queries it resolves to. */
export type LogsExplorerState = {
  search: LogSearch
  filter: LogFilterParams
  window: WindowSpec
  isLive: boolean
  isFiltered: boolean
  update: (patch: Partial<LogSearch>) => void
  /** One `key:value`, the way it would be typed: a click on an attribute lands here. */
  narrow: (key: string, value: string) => void
  clearFilters: () => void
}

export type LogsExplorerProps = {
  search: LogSearch
}

export type ExplorerPartProps = {
  explorer: LogsExplorerState
}

export type LogsToolbarProps = ExplorerPartProps & {
  /** An empty line right under the toolbar, for what has to stay in sight with it. */
  footRef: (foot: HTMLElement | null) => void
}

export type LogsTopbarProps = ExplorerPartProps & {
  /** Never sent a line: nothing to pause and nothing to save. */
  isUnused: boolean
}

export type QueryToken =
  | { kind: 'service'; value: string }
  | { kind: 'environment'; value: string }
  | { kind: 'level'; value: TelemetryLevel }
  | { kind: 'trace'; value: string }
  | { kind: 'attr'; key: string; value: string }

export type ParsedQuery = {
  tokens: QueryToken[]
  text: string
}
