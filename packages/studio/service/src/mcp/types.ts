import type { ApiKeyCaller } from '../keys'

export type McpCaller = ApiKeyCaller

export interface PrRef {
  owner: string
  repo: string
  number: number
  slug: string
}

export type ToolResult = {
  content: { type: 'text'; text: string }[]
  isError?: boolean
}

/** What whiskers says about merging now: the verdict on the current head and CI. */
export type Readiness = {
  head: string
  isReady: boolean
  isOpen: boolean
  verdict: string
  ci: string
  isCurrentHead: boolean
}

export type MergeVerdict = {
  pr: string
  readiness: Readiness | null
  isAgentMergeAllowed: boolean
  mayMerge: boolean
  reason: string
}
