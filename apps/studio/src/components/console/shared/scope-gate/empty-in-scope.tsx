import { EmptyState } from '@/components/shared/empty-state'
import { useConsoleScope, useIsScopeUnknown } from '../console-scope'
import { ScopeNotFound, ShowAllRepositories } from '../scope-empty'
import type { EmptyInScopeProps } from './types'

/** Nothing here while a scope is on. What this console does not have is not merely a quiet one. */
export function EmptyInScope({ title, description, firstRun, scope: followed }: EmptyInScopeProps) {
  const current = useConsoleScope()
  const scope = followed ?? current
  const isUnknown = useIsScopeUnknown(scope)
  if (scope.isGone || isUnknown) return <ScopeNotFound scope={scope} />
  if (firstRun) return firstRun
  return (
    <EmptyState
      title={title}
      description={description}
      action={<ShowAllRepositories scope={scope} />}
    />
  )
}
