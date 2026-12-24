import { IconCopy } from '@tabler/icons-react'
import { PageHeader } from '@/components/shared/page'
import { StateRing } from '@/components/shared/status'
import { traceRing } from '../../shared/ring-state'
import { useCopyText } from '../shared/copy-text'
import { formatDuration, formatStamp } from '../shared/telemetry-time'
import { sizeNote, type TraceHeaderProps } from './lib'

/** What was asked for, whether it worked, how long it took and what it is called. */
export function TraceHeader({ traceId, trace, stored }: TraceHeaderProps) {
  const copy = useCopyText()
  const { root, failed, durationMs, startedAt, isCutOff } = trace
  const ring = traceRing({ isRootFailed: root.span.status === 'error', errors: failed.length })

  return (
    <PageHeader
      lead={<StateRing {...ring} label={undefined} size="lg" className="mt-1" />}
      title={
        <span title={root.span.name} className="line-clamp-3">
          {root.span.name}
        </span>
      }
      meta={
        <>
          <span className="text-foreground">{ring.label}</span>
          <span className="font-mono tabular-nums">{formatDuration(durationMs)}</span>
          <span>{sizeNote(trace, stored)}</span>
          <time dateTime={startedAt.toISOString()} className="font-mono tabular-nums">
            {formatStamp(startedAt)}
          </time>
          <button
            type="button"
            title="Copy the trace id"
            onClick={() => copy(traceId, 'Trace id')}
            className="focus-ring inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-sm font-mono hover:text-foreground"
          >
            <span className="truncate">{traceId}</span>
            <IconCopy className="size-3 shrink-0" stroke={1.75} />
          </button>
          {isCutOff && <span>It began under a span that never arrived here</span>}
        </>
      }
    />
  )
}
