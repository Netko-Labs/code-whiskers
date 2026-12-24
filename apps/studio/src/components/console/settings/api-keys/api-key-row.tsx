import { Button } from '@code-whiskers/ui/components/button'
import { cn } from '@code-whiskers/ui/lib/utils'
import { StateRing } from '@/components/shared/status'
import { ConfirmAction } from '../shared/settings-ui'
import { type ApiKeyRowProps, lastUseOf, SCOPE_LABEL } from './lib'

export function ApiKeyRow({ apiKey, onRevoke }: ApiKeyRowProps) {
  const use = lastUseOf(apiKey)

  return (
    <li className="flex items-center gap-3 border-rule-soft border-b py-3 last:border-b-0">
      <StateRing state={use.state} />
      <div className="flex min-w-0 flex-1 flex-col">
        <span
          className={cn(
            'truncate font-medium text-ui',
            apiKey.revokedAt && 'text-muted-foreground',
          )}
        >
          {apiKey.name}
        </span>
        <span className="truncate text-2xs text-muted-foreground">
          {use.text} · {SCOPE_LABEL[apiKey.scope].toLowerCase()}
        </span>
      </div>
      <span className="shrink-0 font-mono text-2xs text-muted-foreground max-sm:hidden">
        {apiKey.prefix}…
      </span>
      {onRevoke && (
        <ConfirmAction
          trigger={
            <Button
              size="sm"
              variant="ghost"
              aria-label={`Revoke ${apiKey.name}`}
              className="-mr-2.75 text-muted-foreground"
            >
              Revoke
            </Button>
          }
          title={`Revoke ${apiKey.name}?`}
          description={
            <>
              {use.text}. Whatever still sends <span className="font-mono">{apiKey.prefix}…</span>{' '}
              gets 401 from its next request on. This cannot be undone.
            </>
          }
          confirmLabel="Revoke key"
          isDestructive
          onConfirm={() => onRevoke(apiKey)}
        />
      )}
    </li>
  )
}
