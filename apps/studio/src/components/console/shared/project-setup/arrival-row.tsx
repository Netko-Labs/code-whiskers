import { Button } from '@code-whiskers/ui/components/button'
import { StateRing } from '@/components/shared/status'
import { arrivalRing } from '../ring-state'
import { type ArrivalRowProps, arrivalWords, useArrival, useSendTestEvent } from './lib'
import { SignalLink } from './signal-link'

/** The end of the guide: the ring turns while nothing came and closes when something does. */
export function ArrivalRow({ projectId, isTelemetry }: ArrivalRowProps) {
  const arrival = useArrival(projectId, isTelemetry)
  const test = useSendTestEvent(projectId)
  const { state, tone } = arrivalRing(arrival.state)
  const words = arrivalWords(arrival, isTelemetry)
  const hasArrived = arrival.state === 'arrived'

  return (
    <div className="sticky bottom-0 flex flex-wrap items-center gap-x-4 gap-y-3 border-border border-t bg-canvas px-4 py-3.5">
      <div role="status" className="flex min-w-0 flex-1 basis-44 items-start gap-3">
        <StateRing
          key={state}
          state={state}
          tone={tone}
          size="lg"
          className="animate-enter-scale"
        />
        <div className="flex min-w-0 flex-col">
          <p className="m-0 break-words font-medium text-foreground text-ui">{words.title}</p>
          {words.note && (
            <p className="m-0 text-pretty text-2xs text-muted-foreground">{words.note}</p>
          )}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {!isTelemetry && (
          <Button size="sm" variant="outline" onClick={test.send} disabled={test.isPending}>
            {test.isPending ? 'Sending…' : 'Send a test event'}
          </Button>
        )}
        {hasArrived && arrival.signal && (
          <SignalLink projectId={projectId} signal={arrival.signal} />
        )}
      </div>
    </div>
  )
}
