import { PageHeader } from '@/components/shared/page'
import { StateRing } from '@/components/shared/status'
import { CopyButton } from '../../shared/copy-text'
import { traceRing } from '../../shared/ring-state'
import { formatDuration, formatStamp } from '../shared/telemetry-time'
import { sizeNote, type TraceHeaderProps } from './lib'

/** What was asked for, whether it worked, how long it took and what it is called. */
export function TraceHeader({ traceId, trace, stored }: TraceHeaderProps) {
  const { root, failed, durationMs, startedAt, isCutOff } = trace
  const ring = traceRing({ isRootFailed: root.span.status === 'error', errors: failed.length })

  return (
    <PageHeader
      lead={<StateRing {...ring} label={undefined} size="lg" />}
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
          <span className="inline-flex min-w-0 max-w-full items-center gap-0.5 font-mono">
            <span className="truncate">{traceId}</span>
            <CopyButton value={traceId} what="Trace id" className="-my-1.5" />
          </span>
          {isCutOff && <span>It began under a span that never arrived here</span>}
        </>
      }
    />
  )
}
