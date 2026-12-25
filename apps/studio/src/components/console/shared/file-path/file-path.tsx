import { cn } from '@code-whiskers/ui/lib/utils'
import { type FilePathProps, splitPath } from './lib'

/** Short of room the folders give way; the file's own name wraps and is never cut. */
export function FilePath({ file, line, isWhole = false, className }: FilePathProps) {
  const { directory, name } = splitPath(file)
  const position = line ? `:${line}` : ''

  return (
    <span
      title={`${file}${position}`}
      className={cn(
        'min-w-0 font-mono text-xs',
        isWhole ? 'wrap-anywhere leading-5' : 'flex items-baseline',
        className,
      )}
    >
      <span className={cn('text-muted-foreground', !isWhole && 'min-w-0 shrink-[9999] truncate')}>
        {directory}
      </span>
      <span className={cn('wrap-anywhere text-foreground', isWhole ? 'inline-block' : 'min-w-0')}>
        {name}
        <span className="text-muted-foreground">{position}</span>
      </span>
    </span>
  )
}
