import type { ConsoleSeverity, LogLine, PillTone } from '../../console-model'

export type SeverityDotProps = {
  severity: ConsoleSeverity
  size?: 'sm' | 'md'
  className?: string
}

export type ConsolePillProps = {
  tone: PillTone
  children: React.ReactNode
  className?: string
}

export type LogLinesProps = {
  lines: LogLine[]
  className?: string
}

export type PersonAvatarProps = {
  name: string
  image?: string | null
  isSelf?: boolean
  className?: string
}
