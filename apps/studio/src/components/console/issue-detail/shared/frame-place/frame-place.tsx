import { cn } from '@code-whiskers/ui/lib/utils'
import { splitPath } from '../../../shared/file-path'
import { type FramePlaceProps, functionOf, positionOf } from '../../lib'

/** The function, then the file: short of room the folders give way before either. */
export function FramePlace({ frame, className }: FramePlaceProps) {
  const name = functionOf(frame)
  const { directory, name: file } = splitPath(frame.file)
  const position = positionOf(frame)

  return (
    <span
      title={`${frame.file}${position}`}
      className={cn('flex min-w-0 items-baseline font-mono text-xs', className)}
    >
      {name && <span className="mr-2 min-w-0 truncate font-medium text-foreground">{name}</span>}
      <span className="min-w-0 shrink-[9999] truncate text-muted-foreground">{directory}</span>
      <span className="shrink-0 text-body">
        {file}
        <span className="text-muted-foreground">{position}</span>
      </span>
    </span>
  )
}
