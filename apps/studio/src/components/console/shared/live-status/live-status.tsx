import { cn } from '@code-whiskers/ui/lib/utils'
import { LiveDot } from '@/components/shared/status'
import { useRealtimeState } from '@/integrations/realtime'
import type { LiveStatusProps } from './types'
import { REALTIME_STATE_LABELS } from './values'

/** Says "Live" only while changes are really arriving. */
export function LiveStatus({ label, className }: LiveStatusProps) {
  const state = useRealtimeState()
  const isLive = state === 'connected'
  return (
    <span role="status" className={cn('inline-flex', className)}>
      <LiveDot isLive={isLive} label={(isLive && label) || REALTIME_STATE_LABELS[state]} />
    </span>
  )
}
