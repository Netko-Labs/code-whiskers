import { Button } from '@code-whiskers/ui/components/button'
import { EmptyState } from '@/components/shared/empty-state'
import { forScope, type MemoryNothingProps } from '../lib'

/** The tab has no notes: none retired, none in use, or none that reach the scope. */
export function MemoryNothing({ view, onWrite }: MemoryNothingProps) {
  const place = forScope(view.filter.scope)

  if (view.tab === 'retired') {
    return (
      <EmptyState
        size="inline"
        expression="sleeping"
        title={`Nothing retired${place}`}
        description="A retired note stays here, out of every review, until you use it again."
      />
    )
  }
  return (
    <EmptyState
      size="inline"
      expression="sleeping"
      title={`No notes in use${place}`}
      description="Reviews go by their own judgement until there is one."
      action={
        <Button size="sm" onClick={onWrite}>
          Add a note
        </Button>
      }
      secondary={
        view.inScope.retired.length > 0 && (
          <Button size="sm" variant="outline" onClick={() => view.update({ tab: 'retired' })}>
            See retired
          </Button>
        )
      }
    />
  )
}
