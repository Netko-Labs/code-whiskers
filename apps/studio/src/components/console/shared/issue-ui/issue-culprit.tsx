import { cn } from '@code-whiskers/ui/lib/utils'
import { GIVES_WAY } from '@/components/shared/data-list'
import { type IssueCulpritProps, splitCulprit } from './lib'

/**
 * Where it was raised. Short of room the folders give way first, and in a narrow row they go. Laid out
 * from the end and one line high, so that folders without room for a few letters wrap out of sight
 * instead of leaving half of one.
 */
export function IssueCulprit({ culprit, className }: IssueCulpritProps) {
  const { directory, place } = splitCulprit(culprit)

  return (
    <span
      title={culprit}
      className={cn(
        'flex h-lh min-w-0 flex-row-reverse flex-wrap justify-end overflow-hidden font-mono',
        className,
      )}
    >
      <span className={cn(GIVES_WAY, 'order-last basis-10 @max-2xl/list:hidden')}>{directory}</span>
      <span className="min-w-0 truncate">{place}</span>
    </span>
  )
}
