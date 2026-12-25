import { buttonVariants } from '@code-whiskers/ui/components/button'
import { Link } from '@tanstack/react-router'
import { EmptyState } from '@/components/shared/empty-state'
import { ShowAllRepositories } from '../../shared/scope-empty'
import { dayNote, EMPTY_BUCKET, EMPTY_FRESH, type InboxZeroProps, useDayTotals } from '../lib'

/** One dry line, and what went on in the meantime when the worker says. */
export function InboxZero({ scope, isFresh }: InboxZeroProps) {
  const day = dayNote(useDayTotals(scope))
  const { title, description } = EMPTY_BUCKET.inbox

  if (isFresh) {
    return (
      <EmptyState
        {...EMPTY_FRESH}
        action={
          <Link to="/console/overview" className={buttonVariants({ size: 'sm' })}>
            Finish setting up
          </Link>
        }
      />
    )
  }
  return (
    <EmptyState
      expression="sleeping"
      title={scope.value ? `${title} in ${scope.label}` : title}
      description={
        <>
          {description}
          {day && <span className="mt-1.5 block">{day}</span>}
        </>
      }
      action={scope.value && <ShowAllRepositories />}
    />
  )
}
