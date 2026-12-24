import { cn } from '@code-whiskers/ui/lib/utils'
import { useRef } from 'react'
import { type DataListProps, INSET_LIST, useKeptPlace, useRovingFocus } from './lib'

export function DataList({
  children,
  label,
  isAnimated = true,
  isDivided = false,
  isInset = false,
  className,
}: DataListProps) {
  const ref = useRef<HTMLDivElement>(null)
  useKeptPlace(ref)
  const onKeyDown = useRovingFocus(ref)

  return (
    <div
      ref={ref}
      role="list"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn(
        '@container/list flex flex-col',
        isAnimated && 'stagger',
        isDivided && 'divide-y divide-rule-soft',
        isInset && INSET_LIST,
        className,
      )}
    >
      {children}
    </div>
  )
}
