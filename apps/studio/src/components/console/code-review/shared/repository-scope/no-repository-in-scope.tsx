import { useConsoleScope } from '../../../shared/console-scope'
import { EmptyInScope } from '../../../shared/scope-gate'
import type { NoRepositoryInScopeProps } from './types'

/** A project nobody linked to a repository, one that is gone, or an address with a typing error. */
export function NoRepositoryInScope({ reason }: NoRepositoryInScopeProps) {
  const { label, repository } = useConsoleScope()
  if (repository) {
    return (
      <EmptyInScope
        title={`No repository is called ${repository}`}
        description="An address names one by its owner and its name, as in acme/web."
      />
    )
  }
  return (
    <EmptyInScope
      title={`${label} has no repository`}
      description={`Link the project to one from its page. ${reason}`}
    />
  )
}
