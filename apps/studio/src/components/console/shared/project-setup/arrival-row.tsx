import { Button } from '@code-whiskers/ui/components/button'
import { StateRing } from '@/components/shared/status'
import { useQuietRules } from '../../alerts/shared/rule-environment'
import { arrivalRing } from '../ring-state'
import { type ArrivalRowProps, arrivalWords, useArrival, useSendTestEvent } from './lib'
import { QuietNote } from './quiet-note'
import { SignalLink } from './signal-link'

/** The end of the guide: the ring turns while nothing came and closes when something does. */
export function ArrivalRow({ project, isTelemetry }: ArrivalRowProps) {
  const arrival = useArrival(project.id, isTelemetry)
  const test = useSendTestEvent(project.id)
  const quiet = useQuietRules(project, arrival.signal?.environment)
  const { state, tone } = arrivalRing(arrival.state)
  const words = arrivalWords(arrival, isTelemetry)
  const hasArrived = arrival.state === 'arrived'

  return (
    <div
      role="group"
      aria-label="What arrives"
      tabIndex={-1}
      className="focus-ring-inset sticky bottom-0 flex flex-wrap items-center gap-x-4 gap-y-3 border-border border-t bg-canvas px-4 py-3.5"
    >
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
            <p className="wrap-anywhere m-0 text-pretty text-2xs text-muted-foreground">
              {words.note}
            </p>
          )}
          {quiet && <QuietNote quiet={quiet} />}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {!isTelemetry && (
          <Button size="sm" variant="outline" onClick={test.send} disabled={test.isPending}>
            {test.isPending ? 'Sending…' : 'Send a test event'}
          </Button>
        )}
        {hasArrived && arrival.signal && (
          <SignalLink projectId={project.id} signal={arrival.signal} />
        )}
      </div>
    </div>
  )
}
