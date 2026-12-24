import { ErrorState } from '@/components/shared/empty-state'
import { useScopeReach } from '../console-scope'
import { NoProjectInScope } from '../scope-empty'
import type { ScopeGateProps } from './types'

/** Keeps a page that reads projects from calling itself empty when the scope is what is missing. */
export function ScopeGate({ reason, skeleton, children }: ScopeGateProps) {
  const { scope, reach, retry } = useScopeReach()

  if (reach === 'resolving') return skeleton
  if (reach === 'failed') return <ErrorState title="Projects did not load" onRetry={retry} />
  if (reach === 'none') return <NoProjectInScope scope={scope} reason={reason} />
  return children
}
