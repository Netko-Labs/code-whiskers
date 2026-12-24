import { buttonVariants } from '@code-whiskers/ui/components/button'
import { Link } from '@tanstack/react-router'
import { projectScopeValue } from '../console-scope'
import type { SignalLinkProps } from './lib'

const BUTTON = buttonVariants({ size: 'sm' })

/** Opens what landed, on the page that lists its kind. */
export function SignalLink({ projectId, signal }: SignalLinkProps) {
  if (signal.issue) {
    return (
      <Link to="/console/issues/$issueId" params={{ issueId: signal.issue.id }} className={BUTTON}>
        Open issue
      </Link>
    )
  }
  const section = signal.kind === 'trace' ? 'traces' : 'logs'
  return (
    <Link
      to="/console/$section"
      params={{ section }}
      search={{ tab: 0, scope: projectScopeValue(projectId) }}
      className={BUTTON}
    >
      Open {section}
    </Link>
  )
}
