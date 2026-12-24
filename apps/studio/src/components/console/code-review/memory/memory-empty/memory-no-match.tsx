import { Button } from '@code-whiskers/ui/components/button'
import { EmptyState } from '@/components/shared/empty-state'
import type { MemoryNoMatchProps } from '../lib'

export function MemoryNoMatch({ view, what }: MemoryNoMatchProps) {
  const { kinds, query } = view.filter
  const ofKind = kinds.length > 1 ? 'is of those kinds' : 'is of that kind'
  const reasons = [query && `mentions “${query}”`, kinds.length > 0 && ofKind]

  return (
    <EmptyState
      size="inline"
      expression="sleeping"
      title="No matches"
      description={`No ${what} ${reasons.filter(Boolean).join(' and ')}.`}
      action={
        <Button size="sm" variant="outline" onClick={view.clear}>
          Clear filters
        </Button>
      }
    />
  )
}
