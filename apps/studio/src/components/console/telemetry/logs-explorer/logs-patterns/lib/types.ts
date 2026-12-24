import type { WhiskersLogPattern } from '@/integrations/whiskers'
import type { LogsExplorerState } from '../../lib'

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
