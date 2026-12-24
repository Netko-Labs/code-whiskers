import { LiveDot } from '@/components/shared/status'
import { useRealtimeState } from '@/integrations/realtime'
import { isPinned } from '../telemetry-time'
import { useWorkerPulse, type WindowStatusProps, windowStatusOf } from './lib'

export function WindowStatus({ search }: WindowStatusProps) {
  const isFixed = isPinned(search)
  const pulse = useWorkerPulse(!isFixed)
  const connection = useRealtimeState()

  return (
    <span role="status" className="inline-flex">
      <LiveDot {...windowStatusOf(isFixed, connection, pulse)} />
    </span>
  )
}
