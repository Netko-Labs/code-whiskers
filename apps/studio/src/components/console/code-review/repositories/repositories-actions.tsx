import { Button, buttonVariants } from '@code-whiskers/ui/components/button'
import { cn } from '@code-whiskers/ui/lib/utils'
import { IconPlus } from '@tabler/icons-react'
import { SyncNow } from '../../shared/github-sync'
import type { RepositoriesActionsProps } from './lib'

export function RepositoriesActions({ installUrl, isLoading }: RepositoriesActionsProps) {
  const add = (
    <>
      <IconPlus stroke={1.75} />
      <span className="max-md:hidden">Add repositories</span>
    </>
  )

  return (
    <>
      <SyncNow title="Ask GitHub which repositories the App can see now" />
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
