import { Button } from '@code-whiskers/ui/components/button'
import { cn } from '@code-whiskers/ui/lib/utils'
import { ConfirmAction } from '../../shared/confirm-dialog'
import { keyRing } from '../../shared/ring-state'
import { SettingsRow, SettingsRowRing } from '../../shared/settings-ui'
import { type ApiKeyRowProps, lastUseOf, SCOPE_LABEL } from './lib'

export function ApiKeyRow({ apiKey, onRevoke }: ApiKeyRowProps) {
  const lastUse = lastUseOf(apiKey)

  return (
    <SettingsRow>
      <SettingsRowRing ring={keyRing({ ...apiKey, isShut: !!apiKey.revokedAt })} />
      <div className="flex min-w-0 flex-1 flex-col">
        <span
          className={cn(
            'line-clamp-2 break-words font-medium text-ui',
            apiKey.revokedAt && 'text-muted-foreground',
          )}
        >
          {apiKey.name}
        </span>
        <span className="text-pretty text-2xs text-muted-foreground">
          {lastUse} · {SCOPE_LABEL[apiKey.scope].toLowerCase()}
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
          title={`Revoke the key ${apiKey.name}?`}
          confirmLabel="Revoke key"
          onConfirm={() => onRevoke(apiKey)}
        >
          {lastUse}. Whatever still sends <span className="font-mono">{apiKey.prefix}…</span> gets
          401 from its next request on. This cannot be undone.
        </ConfirmAction>
      )}
    </SettingsRow>
  )
}
