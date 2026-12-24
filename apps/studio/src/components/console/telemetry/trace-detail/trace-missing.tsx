import { NotFound } from '@/components/shared/empty-state'
import { countOf } from '@/components/shared/stats'
import { useRetentionDays } from '../shared/range-picker'

/** A link outlives what it points at; the worker keeps spans only so long. */
export function TraceMissing() {
  const days = useRetentionDays()

  return (
    <NotFound
      noun="Trace"
      description={`Spans are kept for ${countOf(days, 'day')}. This one is older than that, or none of its spans have arrived.`}
      back={{ to: '/console/traces', label: 'All traces' }}
    />
  )
}
