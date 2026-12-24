import { cn } from '@code-whiskers/ui/lib/utils'
import { Link } from '@tanstack/react-router'
import { QUIET_LINK } from '@/components/shared/text-link'
import { shortRelease } from '../../../shared/issue-lifecycle'
import type { ReleaseLinkProps } from '../../lib'

export function ReleaseLink({ release, projectId, className }: ReleaseLinkProps) {
  return (
    <Link
      to="/console/releases/$version"
      params={{ version: release }}
      search={{ project: projectId }}
      title={release}
      className={cn(QUIET_LINK, 'wrap-anywhere font-mono', className)}
    >
      {shortRelease(release)}
    </Link>
  )
}
