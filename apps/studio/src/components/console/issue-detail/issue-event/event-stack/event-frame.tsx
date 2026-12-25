import { cn } from '@code-whiskers/ui/lib/utils'
import { IconChevronRight } from '@tabler/icons-react'
import { useState } from 'react'
import { type EventFrameProps, sourceLinesOf } from '../../lib'
import { FramePlace } from '../../shared/frame-place'
import { FrameVariables } from './frame-variables'
import { SourceLines } from './source-lines'

const ROW = 'flex w-full min-w-0 flex-col gap-0.5 px-4 py-2 pointer-coarse:py-2.5 text-left'

/** Our own code: the line it was on, and what surrounds it once open. The first one starts open. */
export function EventFrame({ frame, isFirst }: EventFrameProps) {
  const [isOpen, setOpen] = useState(isFirst)
  const lines = sourceLinesOf(frame)
  const place = <FramePlace frame={frame} className="flex-1 leading-5" />
  const canOpen = lines.length > 1 || frame.variables !== null

  return (
    <li className="border-rule-soft border-b last:border-b-0">
      {canOpen ? (
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => setOpen(!isOpen)}
          className={cn(
            ROW,
            'focus-ring-inset cursor-pointer transition-colors duration-fast hover:bg-surface-hover',
          )}
        >
          <span className="flex w-full min-w-0 items-center gap-2">
            {place}
            <IconChevronRight
              aria-hidden
              stroke={1.75}
              className={cn(
                'size-3.5 shrink-0 text-muted-foreground transition-transform duration-fast',
                isOpen && 'rotate-90',
              )}
            />
          </span>
          {!isOpen && frame.context && (
            <span className="w-full truncate text-muted-foreground">{frame.context.trim()}</span>
          )}
        </button>
      ) : (
        <div className={ROW}>
          <span className="flex min-w-0">{place}</span>
          {frame.context && (
            <span className="truncate text-muted-foreground">{frame.context.trim()}</span>
          )}
        </div>
      )}
      {isOpen && lines.length > 1 && <SourceLines lines={lines} />}
      {isOpen && frame.variables && <FrameVariables variables={frame.variables} />}
    </li>
  )
}
