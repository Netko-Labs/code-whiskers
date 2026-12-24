import { Fold, SettingsGroup } from '../../../shared/settings-ui'
import { credentialSummaries, otherKeysText, type ReviewerFormProps } from './lib'
import { ProviderKeyRow } from './provider-key-row'

/** The keys the chosen providers need come first; the rest fold away. */
export function ProviderKeys({ form }: ReviewerFormProps) {
  const summaries = credentialSummaries(
    form.record?.credentials ?? [],
    form.reviewer,
    form.providers,
  )
  const inUse = summaries.filter(({ uses }) => uses.length > 0)
  const others = summaries.filter(({ uses }) => uses.length === 0)

  return (
    <SettingsGroup
      title="Keys"
      description="Encrypted, sent only to the worker, and never shown again. One stored here wins over the worker’s env."
    >
      {inUse.map((summary) => (
        <ProviderKeyRow key={summary.credential.name} summary={summary} />
      ))}
      {others.length > 0 && (
        <Fold
          label={inUse.length > 0 ? 'Other providers' : 'All providers'}
          summary={otherKeysText(others)}
        >
          {others.map((summary) => (
            <ProviderKeyRow key={summary.credential.name} summary={summary} />
          ))}
        </Fold>
      )}
    </SettingsGroup>
  )
}
