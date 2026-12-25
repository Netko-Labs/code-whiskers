import { Button, buttonVariants } from '@code-whiskers/ui/components/button'
import { cn } from '@code-whiskers/ui/lib/utils'
import { IconPlus, IconRefresh } from '@tabler/icons-react'
import { type RepositoriesActionsProps, useGithubSyncAction } from './lib'

export function RepositoriesActions({ installUrl, isLoading }: RepositoriesActionsProps) {
  const { sync, isSyncing } = useGithubSyncAction()
  const add = (
    <>
      <IconPlus stroke={1.75} />
      <span className="max-md:hidden">Add repositories</span>
    </>
  )

  return (
    <>
      <Button
        size="sm"
        variant="outline"
        aria-label="Sync now"
        title="Ask GitHub which repositories the App can see now"
        disabled={isSyncing}
        onClick={sync}
      >
        <IconRefresh className={isSyncing ? 'animate-spin' : undefined} stroke={1.75} />
        <span className="max-md:hidden">{isSyncing ? 'Syncing…' : 'Sync now'}</span>
      </Button>
      {installUrl && (
        <a
          href={installUrl}
          target="_blank"
          rel="noreferrer"
          aria-label="Add repositories"
          title="Choose on GitHub which repositories the App can see"
          className={cn(buttonVariants({ size: 'sm' }))}
        >
          {add}
        </a>
      )}
      {!installUrl && isLoading && (
        <Button size="sm" disabled aria-label="Add repositories">
          {add}
        </Button>
      )}
    </>
  )
}
