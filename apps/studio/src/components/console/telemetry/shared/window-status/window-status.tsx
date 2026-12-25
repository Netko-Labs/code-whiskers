import { LiveDot } from '@/components/shared/status'
import { useIsLive } from '../../../shared/live-status'
import { isPinned } from '../telemetry-time'
import { useWorkerPulse, type WindowStatusProps } from './lib'

/** An exact window stands still; one that slides is live once the worker has answered. */
export function WindowStatus({ search }: WindowStatusProps) {
  const isFixed = isPinned(search)
  const hasPulse = useWorkerPulse(!isFixed)
  const isLive = useIsLive()

  return (
    <span role="status" className="inline-flex">
      {isFixed ? <LiveDot isLive={false} /> : isLive && hasPulse && <LiveDot />}
    </span>
  )
}
