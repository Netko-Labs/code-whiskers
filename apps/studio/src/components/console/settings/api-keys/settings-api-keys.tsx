import { Button } from '@code-whiskers/ui/components/button'
import { IconPlus } from '@tabler/icons-react'
import { formatInteger } from '@/components/shared/stats'
import { TopbarActions, TopbarMeta } from '../../console-topbar'
import { SettingsPage } from '../shared/settings-ui'
import { ApiKeyCreate } from './api-key-create'
import { ApiKeyExamples } from './api-key-examples'
import { ApiKeySecretDialog } from './api-key-secret-dialog'
import { ApiKeysBody } from './api-keys-body'
import { useApiKeyCreate, useApiKeyRevoke, useApiKeys } from './lib'

export function SettingsApiKeys() {
  const keys = useApiKeys()
  const form = useApiKeyCreate()
  const { revoke } = useApiKeyRevoke()
  const isEmpty = !keys.isLoading && !keys.isError && keys.active.length === 0

  return (
    <SettingsPage>
      {keys.active.length > 0 && <TopbarMeta>{formatInteger(keys.active.length)}</TopbarMeta>}
      {!isEmpty && (
        <TopbarActions>
          <Button size="sm" disabled={form.isOpen} onClick={form.open}>
            <IconPlus stroke={1.75} />
            New key
          </Button>
        </TopbarActions>
      )}
      <div className="flex flex-col gap-5">
        <p className="m-0 text-pretty text-ui">
          A key acts as you: it sees what you see, and stops working when you lose access. Only you
          see yours.
        </p>
        {form.isOpen && <ApiKeyCreate form={form} />}
        <ApiKeysBody keys={keys} form={form} onRevoke={revoke} />
      </div>
      <ApiKeyExamples />
      <ApiKeySecretDialog secret={form.secret} onClose={form.dismissSecret} />
    </SettingsPage>
  )
}
