import { Button } from '@code-whiskers/ui/components/button'
import { Input } from '@code-whiskers/ui/components/input'
import { cn } from '@code-whiskers/ui/lib/utils'
import { ConfirmAction } from '../../../shared/confirm-dialog'
import { EVIDENCE_FIELD, WORDS_PLACEHOLDER } from '../../../shared/form-field'
import { SettingField, StateText } from '../../../shared/settings-ui'
import {
  CREDENTIAL_LABEL,
  CREDENTIAL_MARK,
  credentialFieldId,
  credentialText,
  type ProviderKeyRowProps,
  useReviewerCredential,
} from './lib'

/** Write-only: a key goes in, and only whether it is there comes back. */
export function ProviderKeyRow({ summary }: ProviderKeyRowProps) {
  const { credential, state, uses } = summary
  const form = useReviewerCredential(credential.name)
  const id = credentialFieldId(credential.name)

  return (
    <SettingField
      id={id}
      label={CREDENTIAL_LABEL[credential.name]}
      description={<span className="font-mono">{credential.name}</span>}
      caption={
        <StateText state={CREDENTIAL_MARK[state].state} tone={CREDENTIAL_MARK[state].tone}>
          {credentialText(summary)}
        </StateText>
      }
    >
      <form
        tabIndex={-1}
        className="flex w-full items-center gap-2 outline-none"
        onSubmit={(event) => {
          event.preventDefault()
          form.save()
        }}
      >
        <Input
          id={id}
          type="password"
          autoComplete="off"
          spellCheck={false}
          value={form.value}
          placeholder={credential.isSet ? 'Paste to replace' : 'Paste a key'}
          onChange={(event) => form.setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') form.setValue('')
          }}
          className={cn(EVIDENCE_FIELD, WORDS_PLACEHOLDER, 'min-w-0 flex-1 scroll-mt-24')}
        />
        {form.value ? (
          <Button type="submit" size="sm" disabled={form.isPending}>
            Save
          </Button>
        ) : (
          credential.isSet && (
            <ConfirmAction
              trigger={
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={form.isPending}
                  className="text-muted-foreground"
                >
                  Remove
                </Button>
              }
              title={`Remove the ${CREDENTIAL_LABEL[credential.name]} key?`}
              confirmLabel="Remove key"
              onConfirm={form.remove}
            >
              {uses.length > 0
                ? `The worker falls back to its env. Without a key there, ${uses.join(', ')} stop.`
                : 'Nothing uses it right now.'}
            </ConfirmAction>
          )
        )}
      </form>
    </SettingField>
  )
}
