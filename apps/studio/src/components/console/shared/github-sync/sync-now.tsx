import { Button } from '@code-whiskers/ui/components/button'
import { IconRefresh } from '@tabler/icons-react'
import { type SyncNowProps, useGithubSyncNow } from './lib'

export function SyncNow({ title }: SyncNowProps) {
  const { sync, isPending } = useGithubSyncNow()

  return (
    <Button
      size="sm"
      variant="outline"
      aria-label="Sync now"
      title={title}
      disabled={isPending}
      onClick={sync}
    >
      <IconRefresh className={isPending ? 'animate-spin' : undefined} stroke={1.75} />
      <span className="max-md:hidden">{isPending ? 'Syncing…' : 'Sync now'}</span>
    </Button>
  )
}
