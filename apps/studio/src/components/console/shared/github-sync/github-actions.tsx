import { Button, buttonVariants } from '@code-whiskers/ui/components/button'
import { IconPlus } from '@tabler/icons-react'
import type { GithubActionsProps } from './lib'
import { SyncNow } from './sync-now'

/** What the App sees on GitHub: ask again, or let it see more. */
export function GithubActions({
  syncTitle,
  addLabel,
  addTitle,
  installUrl,
  isLoading,
}: GithubActionsProps) {
  const add = (
    <>
      <IconPlus stroke={1.75} />
      <span className="max-md:hidden">{addLabel}</span>
    </>
  )

  return (
    <>
      <SyncNow title={syncTitle} />
      {installUrl && (
        <a
          href={installUrl}
          target="_blank"
          rel="noreferrer"
          aria-label={addLabel}
          title={addTitle}
          className={buttonVariants({ size: 'sm' })}
        >
          {add}
        </a>
      )}
      {!installUrl && isLoading && (
        <Button size="sm" disabled aria-label={addLabel}>
          {add}
        </Button>
      )}
    </>
  )
}
