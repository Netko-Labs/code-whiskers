import type { LogLine } from '../../console-model'

export type LogLinesProps = {
  lines: LogLine[]
  className?: string
}

/** 16px in the place of a row's ring, 20px beside a sentence, 24, 32 and 56px where a person is the subject. */
export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl'

export type PersonAvatarProps = {
  name: string
  image?: string | null
  isSelf?: boolean
  size?: AvatarSize
  className?: string
}
