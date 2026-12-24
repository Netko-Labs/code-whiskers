import type { LogLine } from '../../console-model'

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
