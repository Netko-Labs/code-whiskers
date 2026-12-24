import { SettingsRows } from '../../shared/settings-ui'
import { ApiKeyRow } from './api-key-row'
import type { ApiKeysListProps } from './lib'

export function ApiKeysList({ label, keys, onRevoke }: ApiKeysListProps) {
  return (
    <SettingsRows label={label}>
      {keys.map((apiKey) => (
        <ApiKeyRow key={apiKey.id} apiKey={apiKey} onRevoke={onRevoke} />
      ))}
    </SettingsRows>
  )
}
