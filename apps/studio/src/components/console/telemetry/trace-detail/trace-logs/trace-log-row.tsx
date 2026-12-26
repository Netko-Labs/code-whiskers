import { cn } from '@code-whiskers/ui/lib/utils'
import { levelInk } from '../../shared/telemetry-levels'
import { formatStamp } from '../../shared/telemetry-time'
import { lineText } from '../../shared/telemetry-words'
import { isPickingText } from '../../shared/text-selection'
import { offsetLabel, type TraceLogRowProps } from './lib'

const ROW =
  'grid w-full grid-cols-[64px_44px_minmax(0,1fr)] items-baseline gap-x-3 px-2 py-1.5 pointer-coarse:@min-xl/list:py-[11px] text-left font-mono text-muted-foreground text-xs leading-[18px] @max-xl/list:grid-cols-[auto_auto_minmax(0,1fr)] @max-xl/list:gap-y-0.5 @max-xl/list:py-2'

/** A line where it was written along the trace; a click selects the span that wrote it. */
export function TraceLogRow({ line, trace, node, isSelected, onSelect }: TraceLogRowProps) {
  const writer = node?.span.name ?? line.service
  const text = lineText(line)
  const content = (
    <>
      <time
        dateTime={line.timestamp.toISOString()}
        title={formatStamp(line.timestamp)}
        className="text-right tabular-nums @max-xl/list:text-left"
      >
        {offsetLabel(line.timestamp.getTime() - trace.startedAt.getTime())}
      </time>
      <span className={levelInk(line.level)}>{line.level.toLowerCase()}</span>
      <span className="hidden truncate @max-xl/list:block">{writer}</span>
      <span className="flex min-w-0 flex-wrap gap-x-5 @max-xl/list:col-span-3">
        <span className={cn('min-w-0 whitespace-pre-wrap break-words', text && 'text-foreground')}>
          {text ?? 'no message'}
        </span>
        <span className="min-w-0 break-words @max-xl/list:hidden">{writer}</span>
      </span>
    </>
  )

  return (
    <li>
      {node ? (
        <button
          type="button"
          title={`Show the span that wrote it: ${node.span.name}`}
          onClick={(event) => {
            if (!isPickingText(event)) onSelect(node.span.spanId)
          }}
          className={cn(
            ROW,
            'focus-ring-inset select-text rounded-md transition-colors duration-fast hover:bg-surface-hover',
            isSelected && 'bg-surface-selected hover:bg-surface-selected',
          )}
        >
          {content}
        </button>
      ) : (
        <div className={ROW}>{content}</div>
      )}
    </li>
  )
}
