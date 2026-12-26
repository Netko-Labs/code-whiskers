import type { UseQueryResult } from '@tanstack/react-query'
import type { ConsoleScope } from '../../shared/console-scope'
import type { RingSpec } from '../../shared/ring-state'
import type { CONNECTION_PATHS } from './constants'

type ConnectionPath = (typeof CONNECTION_PATHS)[number]

/** Where it is managed. `isStep` marks the one press that connects something not connected yet. */
type ConnectionLink = { label: string; isStep?: boolean } & (
  | { to: ConnectionPath }
  | { href: string }
)

export type Connection = {
  isConnected: boolean
  ring: RingSpec
  state: string | null
  /** What does not work, in the words of whoever answered; in the color of the ring. */
  trouble?: string
  /** What ends it, where the page the line leads to cannot: a setting of the worker, by name. */
  remedy?: string
  /** The last sign of life with its verb, "last event": what "connected" rests on. */
  seen: { verb: string; at: Date } | null
  link: ConnectionLink
}

/** One line of the map. Each reads its own source, so one failing says so and spares the rest. */
export type ConnectionEntry = { name: string } & (
  | { status: 'elsewhere'; owner: string; subject: string; scope?: ConsoleScope }
  | { status: 'loading' }
  | { status: 'failed' }
  | ({ status: 'ready' } & Connection)
)

export type ConnectionGroup = {
  label: string
  entries: ConnectionEntry[]
}

export type ConnectionMap = {
  /** The organization the map is of. */
  scope: ConsoleScope
  /** Nothing by that name is connected here. */
  isUnknown: boolean
  isRefreshFailed: boolean
  groups: ConnectionGroup[]
}

export type ConnectionRowProps = {
  entry: ConnectionEntry
}

export type ConnectionSummary = {
  text: string
  isTrouble: boolean
}

/** The part of a query result an entry waits for. */
export type ConnectionRead = Pick<UseQueryResult, 'data' | 'isPending' | 'errorUpdateCount'> &
  Partial<Pick<UseQueryResult, 'isPlaceholderData'>>
