import { EmptyState } from '@/components/shared/empty-state'
import { useScopeReach } from '../console-scope'
import { NoProjectInScope, ShowAllRepositories } from '../scope-empty'
import type { EmptyInScopeProps } from './types'

/** Nothing here while a scope is on. A project that is gone is not merely a quiet one. */
export function EmptyInScope({ title, description }: EmptyInScopeProps) {
  const { scope, reach } = useScopeReach()
  if (reach === 'none' && !scope.repository) return <NoProjectInScope scope={scope} />
  return <EmptyState title={title} description={description} action={<ShowAllRepositories />} />
}
