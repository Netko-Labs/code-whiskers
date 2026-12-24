import { cn } from '@code-whiskers/ui/lib/utils'
import { type IssueCulpritProps, splitCulprit } from './lib'

/** Where it was raised. Short of room the folders give way first, and in a narrow row they go. */
export function IssueCulprit({ culprit, className }: IssueCulpritProps) {
  const { directory, place } = splitCulprit(culprit)

  return (
    <span title={culprit} className={cn('flex min-w-0 font-mono', className)}>
      <span className="min-w-0 shrink-[9999] truncate @max-2xl/list:hidden">{directory}</span>
      <span className="min-w-0 truncate">{place}</span>
    </span>
  )
}
