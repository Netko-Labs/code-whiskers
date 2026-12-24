import { cn } from '@code-whiskers/ui/lib/utils'
import { useRef } from 'react'
import { formatDuration } from '../../shared/telemetry-time'
import { SpanDetail } from '../span-detail'
import { ownMarks, QUIET_TEXT, type SpanRowProps, spokenLine, WATERFALL_GRID } from './lib'
import { RowName } from './row-name'
import { SpanBar } from './span-bar'

export function SpanRow({
  row,
  trace,
  durationMs,
  isSelected,
  isPicked,
  onSelect,
  onToggle,
  onKeyDown,
}: SpanRowProps) {
  const detailRef = useRef<HTMLDivElement>(null)
  const { node, level, position, isOpen, isHandover } = row
  const { span } = node
  const isFailed = span.status === 'error'
  const took = formatDuration(span.durationMs)

  return (
    <div
      role="treeitem"
      tabIndex={-1}
      data-span={span.spanId}
      aria-level={level}
      aria-setsize={position.of}
      aria-posinset={position.index}
      aria-expanded={isOpen}
      aria-selected={isSelected}
      aria-label={spokenLine({
        name: span.name,
        service: span.service,
        isServiceShown: isHandover,
        took,
        isFailed,
      })}
      onClick={(event) => {
        if (detailRef.current?.contains(event.target as Node)) return
        onSelect(span.spanId)
      }}
      onKeyDown={onKeyDown}
      className={cn(
        'group/row focus-ring-inset relative scroll-mt-8 cursor-default @max-xl/list:scroll-mt-14 transition-colors duration-fast hover:bg-surface-hover',
        /* Contained, a row would keep what it opens under the line that reads the time. */
        !isPicked && '[contain-intrinsic-size:auto_30px] [content-visibility:auto]',
        isSelected && 'bg-surface-selected hover:bg-surface-selected',
      )}
    >
      <div className={cn(WATERFALL_GRID, 'h-row-compact @max-xl/list:h-auto @max-xl/list:py-2')}>
        <RowName
          row={row}
          onToggle={onToggle}
          name={span.name}
          service={isHandover ? span.service : undefined}
          isFailed={isFailed}
        />
        <SpanBar
          time={node.time}
          busy={ownMarks(node, durationMs)}
          durationMs={durationMs}
          isFailed={isFailed}
        />{' '}
        <span
          className={cn(
            'text-right font-mono text-xs tabular-nums @max-xl/list:order-2',
            isFailed ? 'text-severity-error-ink' : QUIET_TEXT,
          )}
        >
          {took}
        </span>
      </div>
      {isPicked && (
        <div
          ref={detailRef}
          className="relative z-[2] animate-enter border-rule-soft border-t bg-background px-3 pt-3 pb-5 @5xl/trace:hidden"
        >
          <SpanDetail node={node} trace={trace} />
        </div>
      )}
    </div>
  )
}
