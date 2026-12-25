import { buttonVariants } from '@code-whiskers/ui/components/button'
import { Link } from '@tanstack/react-router'
import { EmptyState } from '@/components/shared/empty-state'
import { useIsScopeUnknown } from '../console-scope'
import { ScopeNotFound } from './scope-not-found'
import { ShowAllRepositories } from './show-all-repositories'
import type { NoProjectInScopeProps } from './types'

/** The scope covers no project, though others may be busy: name it, and lead out of it. */
export function NoProjectInScope({ scope, reason }: NoProjectInScopeProps) {
  const isUnknown = useIsScopeUnknown()
  const place = scope.repository ?? scope.organization
  if (!place || isUnknown) return <ScopeNotFound scope={scope} />
  return (
    <EmptyState
      title={`No project for ${place}`}
      description={
        <>
          {reason} Create a project for{' '}
          {scope.repository ? 'this repository' : 'one of its repositories'}, or link an existing
          one from its page.
        </>
      }
      action={
        <Link to="/console/projects/new" className={buttonVariants({ size: 'sm' })}>
          Set up a project
        </Link>
      }
      secondary={<ShowAllRepositories />}
    />
  )
}
