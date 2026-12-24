import { buttonVariants } from '@code-whiskers/ui/components/button'
import { Link } from '@tanstack/react-router'
import { EmptyState } from '@/components/shared/empty-state'
import type { ActivityEmptyProps } from './lib'

/** A quiet list is good news only when a rule is watching. */
export function ActivityEmpty({ hasRules }: ActivityEmptyProps) {
  return hasRules === false ? (
    <EmptyState
      title="No rule is watching yet"
      description="Once one is, every alert it sends lands here, with who it reached."
      action={
        <Link to="/console/alerts" className={buttonVariants({ size: 'sm' })}>
          Create a rule
        </Link>
      }
    />
  ) : (
    <EmptyState
      expression="sleeping"
      title="Nothing has fired"
      description="Every alert your rules send lands here: what set it off, and who it reached."
    />
  )
}
