import { buttonVariants } from '@code-whiskers/ui/components/button'
import { Link } from '@tanstack/react-router'
import { EmptyState } from '@/components/shared/empty-state'
import { useRetentionDays } from '../shared/range-picker'
import { countOf } from '../shared/telemetry-words'

/** A link outlives what it points at; the worker keeps spans only so long. */
export function TraceMissing() {
  const days = useRetentionDays()

  return (
    <EmptyState
      expression="sleeping"
      title="This trace is not here"
      description={`Spans are kept for ${countOf(days, 'day')}. This one is older than that, or none of its spans have arrived.`}
      action={
        <Link to="/console/traces" className={buttonVariants({ size: 'sm', variant: 'outline' })}>
          All traces
        </Link>
      }
    />
  )
}
