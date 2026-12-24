import { countOf } from '../../shared/telemetry-words'
import { FailedNav } from './failed-nav'
import { useReveal, useTreeFocus, useWaterfallRows, type WaterfallProps } from './lib'
import { RepeatsRow } from './repeats-row'
import { SpanRow } from './span-row'
import { TimePane } from './time-pane'

const SWATCH = 'mr-1.5 inline-block h-2.5 w-4 rounded-[2px] align-[-1px]'

/** Who called whom, when, and for how long. Repeated calls are one line, failures never are. */
export function Waterfall({ trace, selection }: WaterfallProps) {
  const { current, picked, select } = selection
  const paneRef = useReveal(selection)
  const { rows, toggle } = useWaterfallRows({ trace, selection })
  const { treeRef, onKeyDown } = useTreeFocus(rows, { toggle, select })
  const shared = { durationMs: trace.durationMs, onToggle: toggle, onKeyDown }

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <TimePane
        paneRef={paneRef}
        durationMs={trace.durationMs}
        corner={
          trace.failed.length > 1 ? (
            <FailedNav trace={trace} selection={selection} />
          ) : (
            <span className="@max-xl/list:hidden">Span</span>
          )
        }
      >
        <div ref={treeRef} role="tree" aria-label={`Spans, ${countOf(trace.nodes.size, 'span')}`}>
          {rows.map((row) =>
            row.kind === 'span' ? (
              <SpanRow
                key={row.key}
                row={row}
                trace={trace}
                isSelected={row.node === current}
                isPicked={row.node === picked}
                onSelect={select}
                {...shared}
              />
            ) : (
              <RepeatsRow key={row.key} row={row} {...shared} />
            ),
          )}
        </div>
      </TimePane>
      {trace.nodes.size > 1 && (
        <p className="m-0 flex flex-wrap gap-x-4 gap-y-1 px-3 text-2xs text-muted-foreground">
          <span>
            <span aria-hidden className={`${SWATCH} bg-chart-1`} />
            Its own time
          </span>
          <span>
            <span aria-hidden className={`${SWATCH} bg-chart-1/30`} />
            Waiting for the spans under it
          </span>
        </p>
      )}
    </div>
  )
}
