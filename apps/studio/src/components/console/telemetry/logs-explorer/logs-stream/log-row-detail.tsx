import { Button, buttonVariants } from '@code-whiskers/ui/components/button'
import { cn } from '@code-whiskers/ui/lib/utils'
import { Link } from '@tanstack/react-router'
import { formatAge } from '@/shared/format-date'
import { AttributeList } from '../../shared/attribute-list'
import { useCopyText } from '../../shared/copy-text'
import { formatStamp } from '../../shared/telemetry-time'
import { lineText } from '../../shared/telemetry-words'
import { NO_LOG_FILTERS } from '../lib'
import { AROUND_MS, type LogRowDetailProps, MESSAGE_INDENT } from './lib'

/** What the line carries, in place under it: every value narrows the page to the lines that share it. */
export function LogRowDetail({ line, explorer }: LogRowDetailProps) {
  const copy = useCopyText()
  const at = line.timestamp.getTime()
  const text = lineText(line)

  return (
    <div className={cn('flex flex-col gap-3 pt-1 pb-4 @max-2xl/list:pl-gutter', MESSAGE_INDENT)}>
      <div className="flex flex-wrap items-center gap-2">
        {line.traceId && (
          <Link
            to="/console/traces/$traceId"
            params={{ traceId: line.traceId }}
            search={{ span: line.spanId ?? undefined }}
            className={buttonVariants({ size: 'sm', variant: 'outline' })}
          >
            Open trace
          </Link>
        )}
        <Button
          size="sm"
          variant="outline"
          title="Every line from every service, half a minute either side"
          onClick={() =>
            explorer.update({ ...NO_LOG_FILTERS, from: at - AROUND_MS, to: at + AROUND_MS })
          }
        >
          Show the minute around it
        </Button>
        {text && (
          <Button size="sm" variant="ghost" onClick={() => copy(text, 'Line')}>
            Copy line
          </Button>
        )}
      </div>
      <p className="m-0 font-mono text-muted-foreground text-xs tabular-nums">
        {formatStamp(line.timestamp)} · {formatAge(line.timestamp)} ago
      </p>
      <AttributeList
        attributes={{
          ...line.attributes,
          'service.name': line.service,
          ...(line.traceId && { trace_id: line.traceId }),
        }}
        onPick={explorer.narrow}
        pickLabel="Show only lines with"
      />
    </div>
  )
}
