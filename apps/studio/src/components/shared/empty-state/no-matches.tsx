import { Button } from '@code-whiskers/ui/components/button'
import { useFocusAround } from '@/shared/dom-events'
import { EmptyState } from './empty-state'
import { type NoMatchesProps, noMatchText, useLateWords } from './lib'

/**
 * There is something, but not of what was asked for: say what was asked, and lead back to all of it.
 * Out loud too: whoever searches is still in the field when the last row goes.
 */
export function NoMatches({
  noun,
  query = '',
  isFiltered = false,
  description = noMatchText({ noun, query, isFiltered }),
  onClear,
  action,
  secondary,
}: NoMatchesProps) {
  const leaveFocusAround = useFocusAround()
  const said = useLateWords(description)
  const clear = (
    <Button
      size="sm"
      variant="outline"
      onClick={({ currentTarget }) => {
        leaveFocusAround(currentTarget)
        onClear()
      }}
    >
      {isFiltered ? 'Clear filters' : 'Clear search'}
    </Button>
  )

  return (
    <>
      <EmptyState
        size="inline"
        expression="sleeping"
        title="No matches"
        description={description}
        action={action || clear}
        secondary={action ? clear : secondary}
      />
      <span role="status" className="sr-only">
        {said}
      </span>
    </>
  )
}
