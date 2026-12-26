import { cn } from '@code-whiskers/ui/lib/utils'
import { type FilePathProps, LINK_LINE, PATH_PART, splitPath } from './lib'
import { PathText } from './path-text'

/** Short of room the folders give way; the file's own name wraps and is never cut. */
export function FilePath({ file, line, isWhole = false, className }: FilePathProps) {
  const { directory, name } = splitPath(file)
  const position = line ? `:${line}` : ''

  return (
    <span
      title={`${file}${position}`}
      className={cn(
        'min-w-0 font-mono text-xs',
        isWhole ? `leading-5 ${LINK_LINE}` : 'flex items-baseline',
        className,
      )}
    >
      <span
        className={cn(
          'text-muted-foreground',
          isWhole ? LINK_LINE : 'min-w-0 shrink-[9999] truncate',
        )}
      >
        {isWhole ? <PathText path={directory} /> : directory}
      </span>
      <span className={cn('text-foreground', isWhole ? PATH_PART : 'wrap-anywhere min-w-0')}>
        {name}
        <span className="text-muted-foreground">{position}</span>
      </span>
    </span>
  )
}
