import { cn } from '@code-whiskers/ui/lib/utils'
import { Link } from '@tanstack/react-router'
import { projectScopeValue } from '../../../shared/console-scope'
import { ROW_LINK } from '../row-link'
import type { FiringSubjectProps } from './lib'

/** The whole row opens what fired; other links lie above it. */
export function FiringSubject({ target, className, children }: FiringSubjectProps) {
  const row = { ...ROW_LINK, className: cn(ROW_LINK.className, className) }

  if (target.kind === 'issue') {
    return (
      <Link to="/console/issues/$issueId" params={{ issueId: target.issueId }} {...row}>
        {children}
      </Link>
    )
  }
  if (target.kind === 'review') {
    return (
      <Link to="/console/reviews/$reviewId" params={{ reviewId: target.reviewId }} {...row}>
        {children}
      </Link>
    )
  }
  if (target.kind === 'project') {
    return (
      <Link to="/console/issues" search={{ scope: projectScopeValue(target.projectId) }} {...row}>
        {children}
      </Link>
    )
  }
  if (target.kind === 'internal') {
    return (
      <a href={target.href} {...row}>
        {children}
      </a>
    )
  }
  if (target.kind === 'external') {
    return (
      <a href={target.href} target="_blank" rel="noreferrer" {...row}>
        {children}
      </a>
    )
  }
  return <span className={className}>{children}</span>
}
