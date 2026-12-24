import { cn } from '@code-whiskers/ui/lib/utils'
import { formatDuration } from '../../shared/telemetry-time'
import { lengthOf, mergeIntervals } from '../lib'
import { type GroupRowProps, repeatMarks, spokenLine, WATERFALL_GRID } from './lib'
import { RowName } from './row-name'
import { SpanBar } from './span-bar'

/** The same call, made many times: one line with every one of them on the axis and the time they took. */
export function RepeatsRow({ row, durationMs, onToggle, onKeyDown }: GroupRowProps) {
  const [first] = row.nodes
  if (!first) return null
  const { name, service } = first.span
  // Those that ran side by side cost their time once.
  const took = formatDuration(lengthOf(mergeIntervals(row.nodes.map((node) => node.time))))
  const isServiceShown = service !== first.parent?.span.service
  const count = row.nodes.length

  return (
    <div
      role="treeitem"
      tabIndex={-1}
      aria-level={row.level}
      aria-setsize={row.position.of}
      aria-posinset={row.position.index}
      aria-expanded={row.isOpen}
      aria-selected={false}
      aria-label={spokenLine({ name, service, isServiceShown, took, count })}
      onClick={() => onToggle(row)}
      onKeyDown={onKeyDown}
      className="focus-ring-inset relative scroll-mt-8 cursor-default transition-colors duration-fast [contain-intrinsic-size:auto_30px] [content-visibility:auto] hover:bg-surface-hover"
    >
      <div className={cn(WATERFALL_GRID, 'h-row-compact @max-xl/list:h-auto @max-xl/list:py-2')}>
        <RowName
          row={row}
          onToggle={onToggle}
          name={name}
          service={isServiceShown ? service : undefined}
          count={count}
        />
        <SpanBar busy={repeatMarks(row.nodes, durationMs)} durationMs={durationMs} />{' '}
        <span className="text-right font-mono text-muted-foreground text-xs tabular-nums @max-xl/list:order-2">
          {took}
        </span>
      </div>
    </div>
  )
}
