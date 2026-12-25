import { cn } from '@code-whiskers/ui/lib/utils'
import { IconChevronRight } from '@tabler/icons-react'
import {
  type DataRowChevronProps,
  type DataRowMetaProps,
  type DataRowPartProps,
  type DataRowTextProps,
  ROW_TEXT,
  ROW_TITLE,
} from './lib'

/** A 16px slot for a ring, avatar or icon, so titles line up down the list; a ring keeps its size. */
export function DataRowLead({ children, className }: DataRowPartProps) {
  return (
    <span
      className={cn(
        'flex h-5 w-4 shrink-0 items-center justify-center text-muted-foreground [&_svg:not([class*=size-])]:size-4',
        className,
      )}
    >
      {children}
    </span>
  )
}

/** What it is, then the quieter line: side by side in a wide list, stacked in a narrow one. */
export function DataRowText({ title, description, isWhole, className }: DataRowTextProps) {
  return (
    <span data-slot="row-text" className={cn(ROW_TEXT, className)}>
      <DataRowTitle className={cn(description && 'shrink-0 @min-2xl/list:max-w-[70%]')}>
        {title}
      </DataRowTitle>
      {description && (
        <span
          data-slot="row-description"
          className={cn(
            'tap-room min-w-0 flex-1 truncate text-muted-foreground @max-2xl/list:text-2xs',
            isWhole && '@max-2xl/list:whitespace-normal @max-2xl/list:break-words',
          )}
        >
          {description}
        </span>
      )}
    </span>
  )
}

/** Where a row is narrow its name may take a second line: the part that tells two apart comes late. */
export function DataRowTitle({ children, className }: DataRowPartProps) {
  return (
    <span data-slot="row-title" className={cn(ROW_TITLE, className)}>
      {children}
    </span>
  )
}

/** In a wide list the middle of the row, like a button there; where the row folds, the line of the title. */
const ROW_END =
  'shrink-0 whitespace-nowrap text-2xs text-muted-foreground leading-5 tabular-nums @min-2xl/list:self-center'

/** One value: a count, an age, a sha. Mono, so a column of them aligns. */
export function DataRowMeta({ children, isOptional, className }: DataRowMetaProps) {
  return (
    <span className={cn(ROW_END, 'font-mono', isOptional && '@max-2xl/list:hidden', className)}>
      {children}
    </span>
  )
}

/** Words at the end of a row: "5 rules", "synced 6m ago". */
export function DataRowNote({ children, isOptional, className }: DataRowMetaProps) {
  return (
    <span className={cn(ROW_END, isOptional && '@max-2xl/list:hidden', className)}>{children}</span>
  )
}

export function DataRowTrail({ children, className }: DataRowPartProps) {
  return (
    <span className={cn('ml-auto flex shrink-0 items-center gap-3 self-center', className)}>
      {children}
    </span>
  )
}

/** The end of a row that opens in place, on the line of the numbers before it. */
export function DataRowChevron({ isOpen }: DataRowChevronProps) {
  return (
    <span className="flex h-5 shrink-0 items-center text-muted-foreground transition-colors @min-2xl/list:self-center group-hover/row:text-foreground">
      <IconChevronRight
        aria-hidden
        stroke={1.75}
        className={cn('size-3.5 transition-transform duration-fast', isOpen && 'rotate-90')}
      />
    </span>
  )
}

/** What an open row shows under itself, in line with its title. */
export function DataRowDetail({ children, className }: DataRowPartProps) {
  return (
    <div
      className={cn(
        'flex animate-enter flex-col gap-3 pt-1.5 pr-gutter pb-4 pl-[calc(var(--gutter)+28px)] @max-2xl/list:pl-gutter',
        className,
      )}
    >
      {children}
    </div>
  )
}

/** For a row that is not itself a link. Shown on hover or keyboard focus, and always where nothing hovers. */
export function DataRowActions({ children, className }: DataRowPartProps) {
  return (
    <span
      className={cn(
        'flex shrink-0 items-center gap-1 self-center transition-opacity duration-fast group-focus-within/row:pointer-events-auto group-focus-within/row:opacity-100 group-hover/row:pointer-events-auto group-hover/row:opacity-100 [@media(hover:hover)]:pointer-events-none [@media(hover:hover)]:opacity-0',
        className,
      )}
    >
      {children}
    </span>
  )
}
