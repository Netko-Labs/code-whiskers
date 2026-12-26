import { buttonVariants } from '@code-whiskers/ui/components/button'
import { Link } from '@tanstack/react-router'
import { EmptyState } from '@/components/shared/empty-state'
import { EmptyInScope } from '../../shared/scope-gate'
import type { ActivityEmptyProps } from './lib'

function FirstRule() {
  return (
    <EmptyState
      title="No rule is watching yet"
      description="Once one is, every alert it sends lands here, with who it reached."
      action={
        <Link to="/console/alerts" className={buttonVariants({ size: 'sm' })}>
          Create a rule
        </Link>
      }
    />
  )
}

/** A quiet list is good news only when a rule is watching. */
export function ActivityEmpty({ scope, hasRules, isFirstRun }: ActivityEmptyProps) {
  if (!scope.value && !isFirstRun) {
    return (
      <EmptyState
        expression="sleeping"
        title="Nothing has fired"
        description="Every alert your rules send lands here: what set it off, and who it reached."
      />
    )
  }
  const isUnwatched = hasRules === false
  return (
    <EmptyInScope
      subject="Alerts"
      title={
        isUnwatched ? `No rule watches ${scope.label}` : `Nothing has fired for ${scope.label}`
      }
      description={
        isUnwatched
          ? 'Once one does, every alert it sends lands here, with who it reached.'
          : 'Every alert about it lands here: what set it off, and who it reached.'
      }
      firstRun={isFirstRun && <FirstRule />}
    />
  )
}
