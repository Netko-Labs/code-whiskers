import { cn } from '@code-whiskers/ui/lib/utils'
import { useRef, useState } from 'react'
import { formatDuration } from '../../shared/telemetry-time'
import { axisTicks, type TimePaneProps, WATERFALL_GRID } from './lib'

const LANE = 'relative h-full @max-xl/list:col-span-2 @max-xl/list:ml-3'

/**
 * One time axis over all the lines, which scroll under it: in a pane of their own next to the
 * details, with the page where the details open in place. Pointing anywhere reads the time there;
 * the lines come in as children so that reading never draws them again.
 */
export function TimePane({ paneRef, durationMs, corner, children }: TimePaneProps) {
  const [share, setShare] = useState<number | null>(null)
  const laneRef = useRef<HTMLSpanElement>(null)
  const ticks = axisTicks(durationMs)
  const isReading = share !== null

  return (
    <div
      ref={paneRef}
      onPointerMove={(event) => {
        const box = laneRef.current?.getBoundingClientRect()
        if (!box || event.pointerType === 'touch') return
        const at = (event.clientX - box.left) / box.width
        setShare(at >= 0 && at <= 1 ? at : null)
      }}
      onPointerLeave={() => setShare(null)}
      className="@container/list relative min-w-0 overflow-clip rounded-xl border border-border @5xl/trace:max-h-[min(70dvh,760px)] @5xl/trace:overflow-y-auto"
    >
      <div
        className={cn(
          WATERFALL_GRID,
          'sticky top-0 z-10 h-8 border-border border-b bg-background text-2xs text-muted-foreground @max-xl/list:h-auto @max-xl/list:pt-1.5',
        )}
      >
        <span className="pl-3 @max-xl/list:col-span-2">{corner}</span>
        <span ref={laneRef} aria-hidden className={cn(LANE, '@max-xl/list:h-6')}>
          {ticks.map((tick) => (
            <span
              key={tick.percent}
              style={{ left: `${tick.percent}%` }}
              className={cn(
                'absolute top-1/2 -translate-y-1/2 pl-1 font-mono text-[10px] tabular-nums transition-colors duration-fast',
                isReading && 'text-faint',
              )}
            >
              {tick.label}
            </span>
          ))}
          {isReading && (
            <span
              style={{
                left: `${share * 100}%`,
                transform: `translate(${share > 0.5 ? '-100%' : '0'}, -50%)`,
              }}
              className="absolute top-1/2 rounded-sm bg-foreground px-1 font-mono text-[10px] text-background leading-4 tabular-nums"
            >
              {formatDuration(share * durationMs)}
            </span>
          )}
        </span>
        <span aria-hidden className="text-right @max-xl/list:hidden">
          Duration
        </span>
      </div>
      <div className="relative">
        <div aria-hidden className={cn(WATERFALL_GRID, 'pointer-events-none absolute inset-0')}>
          <span className="@max-xl/list:hidden" />
          <span className={LANE}>
            {ticks.map((tick) => (
              <span
                key={tick.percent}
                style={{ left: `${tick.percent}%` }}
                className="absolute inset-y-0 w-px bg-rule-soft"
              />
            ))}
            {isReading && (
              <span
                style={{ left: `${share * 100}%` }}
                className="absolute inset-y-0 z-[1] w-px bg-foreground/40"
              />
            )}
          </span>
        </div>
        {children}
      </div>
    </div>
  )
}
