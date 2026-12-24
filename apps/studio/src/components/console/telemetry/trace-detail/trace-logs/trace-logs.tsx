import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { IconArrowRight } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { LoadNote } from '@/components/shared/empty-state'
import { Section } from '@/components/shared/page'
import { copyRows } from '../../shared/text-selection'
import { type TraceLogsProps, useTraceLines } from './lib'
import { LinesChoice } from './lines-choice'
import { TraceLogRow } from './trace-log-row'

/** What was written while the trace ran: all of it, or only by the span that is selected. */
export function TraceLogs(props: TraceLogsProps) {
  const { trace, selection } = props
  const { lines, note, isSilent, isError, retry, choice, search } = useTraceLines(props)

  return (
    <Section
      title="Logs"
      actions={
        !isSilent &&
        choice.ofTrace && (
          <>
            <LinesChoice {...choice} />
            <Link
              to="/console/live-logs"
              search={search}
              className="focus-ring flex items-center gap-1 rounded-sm text-2xs text-muted-foreground transition-colors hover:text-foreground"
            >
              Open in Live logs
              <IconArrowRight className="size-3" stroke={1.75} />
            </Link>
          </>
        )
      }
    >
      {isError && (
        <LoadNote onRetry={retry}>
          The lines of this {choice.isOnlySpan ? 'span' : 'trace'} did not load.
        </LoadNote>
      )}
      {!lines && !isError && <Skeleton className="h-24 rounded-xl" />}
      {note && <p className="m-0 text-2xs text-muted-foreground tabular-nums">{note}</p>}
      {!!lines?.length && (
        <ul
          onCopy={copyRows}
          className="@container/list -mx-2 m-0 flex min-w-0 list-none flex-col p-0"
        >
          {lines.map((line) => (
            <TraceLogRow
              key={line.id}
              line={line}
              trace={trace}
              node={trace.nodes.get(line.spanId ?? '')}
              isSelected={!choice.isOnlySpan && line.spanId === selection.picked?.span.spanId}
              onSelect={selection.select}
            />
          ))}
        </ul>
      )}
      {lines?.length === 0 && (
        <p className="m-0 text-muted-foreground text-ui">
          {isSilent
            ? "No line carries this trace's id. A logger adds it to what it writes inside a span."
            : `${selection.current.span.name} wrote nothing.`}
        </p>
      )}
    </Section>
  )
}
