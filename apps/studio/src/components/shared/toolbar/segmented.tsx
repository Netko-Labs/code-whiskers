import { cn } from '@code-whiskers/ui/lib/utils'
import type { KeyboardEvent } from 'react'
import { SEGMENT, SEGMENTED, type SegmentedProps, type SegmentValue, segmentAfter } from './lib'

/** A choice of a few, all in view: one tab stop, arrow keys move and choose. */
export function Segmented<T extends SegmentValue>({
  label,
  options,
  value,
  onValueChange,
  isMono = false,
}: SegmentedProps<T>) {
  const stop = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  )

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const next = segmentAfter(event.key, stop, options.length)
    const option = options[next]
    if (!option) return
    event.preventDefault()
    onValueChange(option.value)
    event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]').item(next).focus()
  }

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(SEGMENTED, 'w-fit')}
      onKeyDown={onKeyDown}
    >
      {options.map((option, index) => (
        <button
          key={String(option.value)}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          tabIndex={index === stop ? 0 : -1}
          title={option.title}
          onClick={() => onValueChange(option.value)}
          className={cn(SEGMENT, isMono && 'font-mono tabular-nums')}
        >
          {option.label}
          {option.count && (
            <span className="font-mono font-normal text-muted-foreground tabular-nums">
              {option.count}
            </span>
          )}
        </button>
      ))}
    </div>
  )
}
