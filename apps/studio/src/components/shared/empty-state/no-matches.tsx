import { Button } from '@code-whiskers/ui/components/button'
import { EmptyState } from './empty-state'
import { type NoMatchesProps, noMatchText } from './lib'

/** There is something, but not of what was asked for: say what was asked, and lead back to all of it. */
export function NoMatches({
  noun,
  query = '',
  isFiltered = false,
  description = noMatchText({ noun, query, isFiltered }),
  onClear,
  action,
  secondary,
}: NoMatchesProps) {
  const clear = (
    <Button size="sm" variant="outline" onClick={onClear}>
      {isFiltered ? 'Clear filters' : 'Clear search'}
    </Button>
  )

  return (
    <EmptyState
      size="inline"
      expression="sleeping"
      title="No matches"
      description={description}
      action={action || clear}
      secondary={action ? clear : secondary}
    />
  )
}
