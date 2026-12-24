import { Button } from '@code-whiskers/ui/components/button'
import { cn } from '@code-whiskers/ui/lib/utils'
import type { ShowMoreProps } from '../../lib'

/** Stands where the folded entries go. */
export function ShowMore({ count, what, onShow, className }: ShowMoreProps) {
  if (count === 0) return null
  return (
    <Button
      variant="ghost"
      size="xs"
      onClick={onShow}
      className={cn('-ml-2 self-start font-sans text-muted-foreground', className)}
    >
      Show {count.toLocaleString('en-US')} {what}
    </Button>
  )
}
