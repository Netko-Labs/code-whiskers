import { Button } from '@code-whiskers/ui/components/button'
import { formatInteger } from '@/components/shared/stats'
import { NewLabel, TopbarActions, TopbarMeta } from '../../console-topbar'
import { FormDialog } from '../../shared/form-dialog'
import { SettingsPage } from '../../shared/settings-ui'
import { ApiKeyExamples } from './api-key-examples'
import { ApiKeyForm } from './api-key-form'
import { ApiKeySecretDialog } from './api-key-secret-dialog'
import { ApiKeysBody } from './api-keys-body'
import { useApiKeyRevoke, useApiKeys, useKeyDialogs } from './lib'

export function SettingsApiKeys() {
  const keys = useApiKeys()
  const dialogs = useKeyDialogs()
  const { revoke } = useApiKeyRevoke()
  const isEmpty = !keys.isLoading && !keys.isError && keys.active.length === 0

  return (
    <SettingsPage>
      {keys.active.length > 0 && <TopbarMeta>{formatInteger(keys.active.length)}</TopbarMeta>}
      {!isEmpty && (
        <TopbarActions>
          <Button ref={dialogs.addButton} size="sm" onClick={dialogs.name}>
            <NewLabel thing="key" />
          </Button>
        </TopbarActions>
      )}
      <div className="flex flex-col gap-5">
        <p className="m-0 text-pretty text-ui">
          A key acts as you: it sees what you see, and stops working when you lose access. Only you
          see yours.
        </p>
        <ApiKeysBody keys={keys} onCreate={dialogs.name} onRevoke={revoke} />
      </div>
      <ApiKeyExamples />
      <FormDialog
        isOpen={dialogs.isNaming}
        onClose={dialogs.cancel}
        title="New key"
        description="Name it after where it will live, so you know later which one to revoke."
        returnTo={dialogs.addButton}
      >
        <ApiKeyForm onCreated={dialogs.show} />
      </FormDialog>
      <ApiKeySecretDialog dialogs={dialogs} />
    </SettingsPage>
  )
}
