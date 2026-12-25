import { Button } from '@code-whiskers/ui/components/button'
import { flushSync } from 'react-dom'
import { formatInteger } from '@/components/shared/stats'
import { type ShowMoreProps, showAndGoOn } from './lib'

/** Stands where the folded entries go. */
export function ShowMore({ count, what, onShow }: ShowMoreProps) {
  if (count === 0) return null
  return (
    <Button
      variant="ghost"
      size="xs"
      onClick={() => showAndGoOn(document, () => flushSync(onShow))}
      className="-ml-2 self-start font-sans text-muted-foreground"
    >
      Show {formatInteger(count)} {what}
    </Button>
  )
}
