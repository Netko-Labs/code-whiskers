import { formatInteger } from '@/components/shared/stats'
import { TOOLTIP_ROWS, type TooltipItemsProps, type TooltipRowProps } from '../lib'

export function TooltipRow({ mark, children }: TooltipRowProps) {
  return (
    <span className="flex items-center gap-2">
      <span className="flex w-3 shrink-0 justify-center">{mark}</span>
      <span dir="auto" className="min-w-0 truncate">
        {children}
      </span>
    </span>
  )
}

export function TooltipItems({ items }: TooltipItemsProps) {
  const more = items.length - TOOLTIP_ROWS

  return (
    <>
      {items.slice(0, TOOLTIP_ROWS).map((item) => (
        <TooltipRow key={item.id} mark={item.mark}>
          {item.text}
        </TooltipRow>
      ))}
      {more > 0 && (
        <TooltipRow>
          <span className="text-muted-foreground">{formatInteger(more)} more</span>
        </TooltipRow>
      )}
    </>
  )
}
