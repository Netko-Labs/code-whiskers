import { cn } from '@code-whiskers/ui/lib/utils'
import { Link } from '@tanstack/react-router'
import { shortRelease } from '../../../shared/issue-lifecycle'
import type { ReleaseLinkProps } from '../../lib'

export function ReleaseLink({ release, projectId, className }: ReleaseLinkProps) {
  return (
    <Link
      to="/console/releases/$version"
      params={{ version: release }}
      search={{ project: projectId }}
      title={release}
      className={cn(
        'focus-ring wrap-anywhere rounded-sm font-mono underline-offset-4 hover:underline',
        className,
      )}
    >
      {shortRelease(release)}
    </Link>
  )
}
