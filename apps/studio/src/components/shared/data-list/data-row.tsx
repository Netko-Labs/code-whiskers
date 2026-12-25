import { cn } from '@code-whiskers/ui/lib/utils'
import { cloneElement } from 'react'
import { DATA_ROW, type DataRowProps, ROW_DENSITY } from './lib'

/** Without `render` the row is static text; give it a link or button to make it focusable. */
export function DataRow({
  render,
  control,
  detail,
  isSelected = false,
  density = 'default',
  className,
  children,
}: DataRowProps) {
  const rowClass = cn(
    DATA_ROW,
    ROW_DENSITY[density],
    control && 'group-hover/item:bg-surface-hover',
    className,
  )
  const state = {
    'data-slot': 'data-row',
    'data-selected': isSelected ? 'true' : undefined,
    'aria-current': isSelected ? ('true' as const) : undefined,
  }

  return (
    <div
      role="listitem"
      tabIndex={-1}
      className={cn(
        'focus-ring-inset min-w-0',
        control && 'group/item relative',
        detail && 'bg-surface-subtle',
      )}
    >
      {control}
      {render ? (
        cloneElement(render, {
          ...state,
          className: cn(rowClass, render.props.className),
          children,
        })
      ) : (
        <div {...state} className={rowClass}>
          {children}
        </div>
      )}
      {detail}
    </div>
  )
}
