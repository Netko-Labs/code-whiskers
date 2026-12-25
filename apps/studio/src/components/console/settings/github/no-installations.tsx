import { buttonVariants } from '@code-whiskers/ui/components/button'
import { cn } from '@code-whiskers/ui/lib/utils'
import { EmptyState } from '@/components/shared/empty-state'
import { useInstanceProblems } from '../shared/instance-problems'
import type { NoInstallationsProps } from './lib'

/** Silent while Whiskers cannot ask GitHub: what is listed above it is why nobody knows. */
export function NoInstallations({ installUrl }: NoInstallationsProps) {
  const { problems } = useInstanceProblems('github')
  // Refused webhooks stop what GitHub sends, not what Whiskers asks it.
  if (problems.some(({ id }) => id !== 'github-webhooks')) return null

  return (
    <EmptyState
      title="The App is not installed anywhere"
      description="Install it on an organization or on your own account. Its repositories appear here, and their next pull requests get reviewed."
      action={
        installUrl && (
          <a
            href={installUrl}
            target="_blank"
            rel="noreferrer"
            className={cn(buttonVariants({ size: 'sm' }))}
          >
            Install the GitHub App
          </a>
        )
      }
    />
  )
}
