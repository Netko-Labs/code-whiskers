import { Fold, SettingsGroup } from '../../../shared/settings-ui'
import {
  type CredentialSummary,
  credentialSummaries,
  otherKeysText,
  type ReviewerFormProps,
} from './lib'
import { ProviderKeyRow } from './provider-key-row'

/** The keys the chosen providers need come first, and any to enter again; the rest fold away. */
export function ProviderKeys({ form }: ReviewerFormProps) {
  const summaries = credentialSummaries(
    form.record?.credentials ?? [],
    form.reviewer,
    form.providers,
  )
  const isUpFront = ({ uses, state }: CredentialSummary) =>
    uses.length > 0 || state === 'unreadable'
  const upFront = summaries.filter(isUpFront)
  const others = summaries.filter((summary) => !isUpFront(summary))

  return (
    <SettingsGroup
      title="Keys"
      description="Encrypted, sent only to the worker, and never shown again. One stored here wins over the worker’s env."
    >
      {upFront.map((summary) => (
        <ProviderKeyRow key={summary.credential.name} summary={summary} />
      ))}
      {others.length > 0 && (
        <Fold
          label={upFront.length > 0 ? 'Other providers' : 'All providers'}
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
