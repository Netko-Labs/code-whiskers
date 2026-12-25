import { Button, buttonVariants } from '@code-whiskers/ui/components/button'
import { cn } from '@code-whiskers/ui/lib/utils'
import { IconPlus } from '@tabler/icons-react'
import { TopbarActions } from '../../console-topbar'
import { SyncNow } from '../../shared/github-sync'
import type { GithubActionsProps } from './lib'

export function GithubActions({ installUrl, isLoading }: GithubActionsProps) {
  const add = (
    <>
      <IconPlus stroke={1.75} />
      <span className="max-md:hidden">Add an account</span>
    </>
  )

  return (
    <TopbarActions>
      <SyncNow title="Ask GitHub what the App can see now" />
      {installUrl && (
        <a
          href={installUrl}
          target="_blank"
          rel="noreferrer"
          aria-label="Add an account"
          title="Install the GitHub App on another account or organization"
          className={cn(buttonVariants({ size: 'sm' }))}
        >
          {add}
        </a>
      )}
      {!installUrl && isLoading && (
        <Button size="sm" disabled aria-label="Add an account">
          {add}
        </Button>
      )}
    </TopbarActions>
  )
}
