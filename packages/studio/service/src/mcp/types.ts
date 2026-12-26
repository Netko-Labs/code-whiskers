import type {
  LoopReadiness,
  LoopReview,
  LoopStatus,
  McpWaitInput,
} from '@code-whiskers/studio-domain'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import type { ApiKeyCaller } from '../keys'

export type McpCaller = ApiKeyCaller

export interface PrRef {
  owner: string
  repo: string
  number: number
  slug: string
}

/** A pull request the key's owner may see, named the way GitHub spells it. */
export interface AccessiblePr {
  ref: PrRef
  repositoryId: number
}

export type ToolResult = {
  content: { type: 'text'; text: string }[]
  isError?: boolean
}

/** What a tool file needs of the server. */
export type ToolRegistry = Pick<McpServer, 'registerTool'>

export type ToolFaultListener = (error: unknown, tool: string) => void

export type WorkerFailure = {
  error: string
  /** No answer, or a broken one: the next try may work. */
  isPassing: boolean
}

export type WorkerAnswer<T> = { value: T } | WorkerFailure

/** What whiskers sent back, before anyone looked at it. */
export type RawAnswer = { status: number; body: unknown }

/** An agent's answer to a finding, as the worker posts it. */
export type LoopReply = {
  pr: string
  id: string
  kind: string
  message: string
  agent: string
}

export type LoopMerge = {
  pr: string
  method?: string
  isAuto: boolean
  head?: string
}

export type ReviewAndStatus = {
  status: WorkerAnswer<LoopStatus>
  review: WorkerAnswer<LoopReview | null>
}

export type WaitRequest = Pick<McpWaitInput, 'sha' | 'timeoutSeconds' | 'detail'>

export type WaitClock = {
  now: () => number
  sleep: (ms: number) => Promise<void>
  isStopping: () => boolean
}

export type MergeVerdict = {
  pr: string
  readiness: LoopReadiness | null
  isAgentMergeAllowed: boolean
  mayMerge: boolean
  reason: string
}
