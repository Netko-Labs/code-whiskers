import { cn } from '@code-whiskers/ui/lib/utils'
import { formatAgo } from '@/shared/format-date'
import { levelInk } from '../../shared/telemetry-levels'
import { formatClock, formatStamp } from '../../shared/telemetry-time'
import { lineText } from '../../shared/telemetry-words'
import { isPickingText } from '../../shared/text-selection'
import { LINE_GRID, type LogRowProps } from './lib'
import { LogRowDetail } from './log-row-detail'

/** The message is the row; when, who and how bad are its margin, or its first line on a phone. */
export function LogRow({ line, isFresh, isOpen, onToggle, explorer }: LogRowProps) {
  return (
    <div
      role="listitem"
      className={cn(
        'border-rule-soft border-b [contain-intrinsic-size:auto_30px] [content-visibility:auto]',
        isFresh && 'animate-highlight',
        isOpen && 'bg-surface-subtle',
      )}
    >
      <button
        type="button"
        data-slot="data-row"
        aria-expanded={isOpen}
        onClick={(event) => {
          if (!isPickingText(event)) onToggle(line.id)
        }}
        className={cn(
          'focus-ring-inset w-full select-text py-1.5 text-left font-mono text-muted-foreground text-xs leading-[18px] transition-colors duration-fast hover:bg-surface-hover',
          LINE_GRID,
          '@max-2xl/list:flex @max-2xl/list:flex-wrap @max-2xl/list:gap-x-2.5 @max-2xl/list:gap-y-0.5 @max-2xl/list:py-2',
        )}
      >
        <time
          dateTime={line.timestamp.toISOString()}
          title={`${formatStamp(line.timestamp)} · ${formatAgo(line.timestamp)}`}
          className="tabular-nums"
        >
          {formatClock(line.timestamp)}
        </time>
        <span className="min-w-0 truncate @max-2xl/list:order-2 @max-2xl/list:flex-1">
          {line.service}
        </span>
        <span className={cn('@max-2xl/list:order-1', levelInk(line.level))}>
          {line.level.toLowerCase()}
        </span>
        <span
          className={cn(
            'min-w-0 text-foreground @max-2xl/list:order-3 @max-2xl/list:basis-full',
            isOpen
              ? 'whitespace-pre-wrap break-words'
              : 'truncate @max-2xl/list:line-clamp-2 @max-2xl/list:whitespace-normal @max-2xl/list:break-words',
          )}
        >
          {lineText(line) ?? <span className="text-muted-foreground">no message</span>}
        </span>
      </button>
      {isOpen && <LogRowDetail line={line} explorer={explorer} />}
    </div>
  )
}
