import { EmptyState } from '@/components/shared/empty-state'
import { ShowAllRepositories } from './show-all-repositories'
import type { ScopeNotFoundProps } from './types'

/** The address names what this console does not have, which is not the same as a quiet one. */
export function ScopeNotFound({ scope, isPageTitle }: ScopeNotFoundProps) {
  const place = scope.repository ?? scope.organization
  return (
    <EmptyState
      isPageTitle={isPageTitle}
      expression="confused"
      title={`${place ?? scope.label} not found`}
      description={
        place
          ? 'Nothing by that name is connected here. It may have been renamed or removed.'
          : 'It was deleted, or the address is wrong.'
      }
      action={<ShowAllRepositories scope={scope} />}
    />
  )
}
