import { cn } from '@code-whiskers/ui/lib/utils'
import {
  type DataRowMetaProps,
  type DataRowPartProps,
  type DataRowTextProps,
  ROW_TEXT,
} from './lib'

/** A 16px slot for a ring, avatar or icon, so titles line up down the list; a ring keeps its size. */
export function DataRowLead({ children, className }: DataRowPartProps) {
  return (
    <span
      className={cn(
        'flex w-4 shrink-0 items-center justify-center text-muted-foreground [&_svg:not([class*=size-])]:size-4',
        className,
      )}
    >
      {children}
    </span>
  )
}

/** What it is, then the quieter line: side by side in a wide list, stacked in a narrow one. */
export function DataRowText({ title, description, className }: DataRowTextProps) {
  return (
    <span className={cn(ROW_TEXT, className)}>
      <span
        className={cn(
          'min-w-0 truncate font-medium',
          description && 'shrink-0 @min-2xl/list:max-w-[70%]',
        )}
      >
        {title}
      </span>
      {description && (
        <span className="min-w-0 flex-1 truncate text-muted-foreground @max-2xl/list:text-2xs">
          {description}
        </span>
      )}
    </span>
  )
}

export function DataRowTitle({ children, className }: DataRowPartProps) {
  return <span className={cn('min-w-0 truncate font-medium', className)}>{children}</span>
}

export function DataRowDescription({ children, className }: DataRowPartProps) {
  return (
    <span className={cn('min-w-0 flex-1 truncate text-muted-foreground', className)}>
      {children}
    </span>
  )
}

/** Evidence: ids, counts, shas, ages. Mono and tabular so columns of numbers align. */
export function DataRowMeta({ children, isOptional, className }: DataRowMetaProps) {
  return (
    <span
      className={cn(
        'shrink-0 whitespace-nowrap font-mono text-2xs text-muted-foreground tabular-nums',
        isOptional && '@max-2xl/list:hidden',
        className,
      )}
    >
      {children}
    </span>
  )
}

export function DataRowTrail({ children, className }: DataRowPartProps) {
  return (
    <span className={cn('ml-auto flex shrink-0 items-center gap-3', className)}>{children}</span>
  )
}

/** For a row that is not itself a link. Shown on hover or keyboard focus, and always where nothing hovers. */
export function DataRowActions({ children, className }: DataRowPartProps) {
  return (
    <span
      className={cn(
        'flex shrink-0 items-center gap-1 transition-opacity duration-fast group-focus-within/row:pointer-events-auto group-focus-within/row:opacity-100 group-hover/row:pointer-events-auto group-hover/row:opacity-100 [@media(hover:hover)]:pointer-events-none [@media(hover:hover)]:opacity-0',
        className,
      )}
    >
      {children}
    </span>
  )
}
