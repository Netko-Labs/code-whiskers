import { cn } from '@code-whiskers/ui/lib/utils'
import { IconChevronRight } from '@tabler/icons-react'
import { GIVES_WAY } from '@/components/shared/data-list'
import { formatInteger } from '@/components/shared/stats'
import { StateRing } from '@/components/shared/status'
import { INDENT_PX, MAX_INDENTS, QUIET_TEXT, type RowNameProps } from './lib'

/**
 * Indented by its place in the tree. The service is only said where another one takes over. The
 * spaces between the parts are for whoever copies the line or hears it.
 */
export function RowName({ row, onToggle, name, service, isFailed, count }: RowNameProps) {
  return (
    <span className="flex min-w-0 items-center gap-1.5 self-stretch pl-3">
      <span
        aria-hidden
        style={{ width: Math.min(row.level - 1, MAX_INDENTS) * INDENT_PX }}
        className="shrink-0"
      />
      {row.isOpen === undefined ? (
        <span aria-hidden className="size-4 shrink-0" />
      ) : (
        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          onClick={(event) => {
            event.stopPropagation()
            onToggle(row)
          }}
          className="relative z-[1] flex size-4 shrink-0 items-center justify-center rounded-sm text-muted-foreground after:absolute after:-inset-2 pointer-coarse:after:-inset-3 pointer-coarse:@max-xl/list:after:-bottom-5 hover:text-foreground"
        >
          <IconChevronRight
            stroke={2}
            className={cn('size-3 transition-transform duration-fast', row.isOpen && 'rotate-90')}
          />
        </button>
      )}
      {isFailed && <StateRing state="broken" tone="error" size="sm" />}
      <span
        title={name}
        className={cn(
          'min-w-0 truncate text-ui',
          isFailed ? 'text-severity-error-ink' : 'text-foreground',
        )}
      >
        {name}
      </span>{' '}
      {count && (
        <span className="shrink-0 font-mono text-muted-foreground text-xs tabular-nums">
          ×{formatInteger(count)}
        </span>
      )}{' '}
      {service && <span className={cn(GIVES_WAY, 'basis-10 text-2xs', QUIET_TEXT)}>{service}</span>}
    </span>
  )
}
