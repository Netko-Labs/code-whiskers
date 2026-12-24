import { Button } from '@code-whiskers/ui/components/button'
import { Input } from '@code-whiskers/ui/components/input'
import { useState } from 'react'
import { KEY_LABEL_MAX, type KeyLabelFormProps } from './lib'

/** Names a key, a new one or one that exists. */
export function KeyLabelForm({
  name,
  value = '',
  placeholder,
  submitLabel,
  isPending,
  onSubmit,
  onCancel,
}: KeyLabelFormProps) {
  const [label, setLabel] = useState(value)
  const next = label.trim()
  const canSubmit = next !== '' && next !== value && !isPending

  return (
    <form
      className="flex w-full max-w-sm items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        if (canSubmit) onSubmit(next, () => setLabel(''))
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') onCancel?.()
      }}
    >
      <Input
        autoFocus={!!onCancel}
        aria-label={name}
        placeholder={placeholder}
        maxLength={KEY_LABEL_MAX}
        value={label}
        onFocus={(event) => event.target.select()}
        onChange={(event) => setLabel(event.target.value)}
        className="h-control-sm"
      />
      <Button type="submit" size="sm" variant="outline" disabled={!canSubmit}>
        {submitLabel}
      </Button>
      {onCancel && (
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      )}
    </form>
  )
}
