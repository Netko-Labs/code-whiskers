import { cn } from '@code-whiskers/ui/lib/utils'
import type { KeyboardEvent } from 'react'
import { SEGMENT, SEGMENTED } from '@/components/shared/toolbar'
import { type SegmentedProps, type SegmentValue, segmentAfter } from './lib'

/** A choice of a few, all in view: one tab stop, arrow keys move and choose. */
export function Segmented<T extends SegmentValue>({
  label,
  options,
  value,
  onChange,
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
    onChange(option.value)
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
          onClick={() => onChange(option.value)}
          className={SEGMENT}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
