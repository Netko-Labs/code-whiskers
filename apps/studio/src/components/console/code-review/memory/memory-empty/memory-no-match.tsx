import { NoMatches } from '@/components/shared/empty-state'
import type { MemoryNoMatchProps } from '../lib'

export function MemoryNoMatch({ view }: MemoryNoMatchProps) {
  return (
    <NoMatches
      noun={view.tab === 'activity' ? 'change' : 'note'}
      query={view.filter.query}
      isFiltered={view.filter.kinds.length > 0}
      onClear={view.clear}
    />
  )
}
