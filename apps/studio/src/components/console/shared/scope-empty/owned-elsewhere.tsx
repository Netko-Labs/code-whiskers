import { EmptyState } from '@/components/shared/empty-state'
import { ShowAllRepositories } from './show-all-repositories'
import type { OwnedElsewhereProps } from './types'
import { elsewhereSentence } from './utils'

/** What there is of others is not shown, so nothing is called missing, and nothing is to be set up. */
export function OwnedElsewhere({ subject, owner, scope, size }: OwnedElsewhereProps) {
  return (
    <EmptyState
      size={size}
      expression="sleeping"
      title={`No ${subject.toLowerCase()} to show for ${scope.repository ?? owner}`}
      description={elsewhereSentence(subject, owner)}
      action={<ShowAllRepositories scope={scope} />}
    />
  )
}
