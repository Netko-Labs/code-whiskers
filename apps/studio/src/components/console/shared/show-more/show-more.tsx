import { Button } from '@code-whiskers/ui/components/button'
import { cn } from '@code-whiskers/ui/lib/utils'
import { flushSync } from 'react-dom'
import { formatInteger } from '@/components/shared/stats'
import { type ShowMoreProps, showAndGoOn } from './lib'

/** Stands where the folded entries go. */
export function ShowMore({ count, what, onShow, className }: ShowMoreProps) {
  if (count === 0) return null
  return (
    <Button
      variant="ghost"
      size="xs"
      onClick={() => showAndGoOn(document, () => flushSync(onShow))}
      className={cn('-ml-2 self-start font-sans text-muted-foreground', className)}
    >
      Show {formatInteger(count)} {what}
    </Button>
  )
}
