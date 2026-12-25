import { useMinute } from '@/shared/format-date'
import { SettingsSection } from '../../../shared/settings-ui'
import { DatabaseTables } from './database-tables'
import { useDatabases } from './lib'

export function InstanceStorage() {
  const { whiskers, studio } = useDatabases()
  useMinute()

  return (
    <SettingsSection
      id="storage"
      title="Storage"
      description="Whiskers keeps what machines produce, studio what people decide, each in a database of its own."
    >
      <DatabaseTables database={whiskers} isInitiallyOpen />
      <DatabaseTables database={studio} />
    </SettingsSection>
  )
}
