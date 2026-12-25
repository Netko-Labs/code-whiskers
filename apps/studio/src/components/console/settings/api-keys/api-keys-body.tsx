import { Button } from '@code-whiskers/ui/components/button'
import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { EmptyState, ErrorState } from '@/components/shared/empty-state'
import { useMinute } from '@/shared/format-date'
import { Fold } from '../../shared/settings-ui'
import { ApiKeysList } from './api-keys-list'
import type { ApiKeysBodyProps } from './lib'

/** What exists and whether anything still uses it, before anything else. */
export function ApiKeysBody({ keys, onCreate, onRevoke }: ApiKeysBodyProps) {
  useMinute()
  if (keys.isError) {
    return (
      <ErrorState
        title="Your keys did not load"
        description="The server did not answer. The keys themselves keep working."
        onRetry={keys.retry}
      />
    )
  }
  if (keys.isLoading) {
    return (
      <div aria-hidden className="flex flex-col border-rule-soft border-t">
        {['w-40', 'w-28'].map((width) => (
          <div
            key={width}
            className="flex items-center gap-3 border-rule-soft border-b py-3 last:border-b-0"
          >
            <Skeleton className="size-4 rounded-full" />
            <div className="flex flex-1 flex-col gap-2.5">
              <Skeleton className={`h-3.5 ${width}`} />
              <Skeleton className="h-3 w-48" />
            </div>
          </div>
        ))}
      </div>
    )
  }
  return (
    <div className="flex flex-col border-rule-soft border-t">
      {keys.active.length > 0 ? (
        <ApiKeysList label="Keys in use" keys={keys.active} onRevoke={onRevoke} />
      ) : (
        <EmptyState
          size="inline"
          title={keys.revoked.length > 0 ? 'No key works right now' : 'No keys yet'}
          description="A script, a dashboard or a coding agent needs one to read this instance."
          action={
            <Button size="sm" onClick={onCreate}>
              Create a key
            </Button>
          }
        />
      )}
      {keys.revoked.length > 0 && (
        <div className="border-rule-soft border-t">
          <Fold label="Revoked" summary={`${keys.revoked.length} kept for the record`}>
            <ApiKeysList label="Revoked keys" keys={keys.revoked} />
          </Fold>
        </div>
      )}
    </div>
  )
}
