import type { WhiskersLogPattern } from '@/integrations/whiskers'
import type { LogsExplorerState } from '../../lib'

export type LogPatternsRead = {
  patterns: WhiskersLogPattern[] | undefined
  isError: boolean
  /** Another window was asked for, and this is still the last one's answer. */
  isStale: boolean
  retry: () => void
}

export type PatternRowProps = {
  pattern: WhiskersLogPattern
  isOpen: boolean
  onToggle: (hash: string) => void
  explorer: LogsExplorerState
}

export type PatternRowDetailProps = Pick<PatternRowProps, 'pattern' | 'explorer'>

export type PatternsFooterProps = {
  /** How many patterns are listed. */
  count: number
  explorer: LogsExplorerState
}
