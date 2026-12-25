import { Button } from '@code-whiskers/ui/components/button'
import { Textarea } from '@code-whiskers/ui/components/textarea'
import { cn } from '@code-whiskers/ui/lib/utils'
import { EVIDENCE_FIELD, FormField } from '../../shared/form-field'
import { PATH_LIST, type PathListFormProps, usePathListDraft } from './lib'

export function PathListForm({
  list,
  repository,
  onChange,
  onClose,
  isLabelHidden,
}: PathListFormProps) {
  const { what, hint } = PATH_LIST[list]
  const draft = usePathListDraft({ list, repository, onChange, onClose })

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void draft.save()
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return
        event.stopPropagation()
        onClose()
      }}
      className="flex flex-col gap-3"
    >
      <FormField
        id={`${list}-${repository.id}`}
        label={`What ${what} in ${repository.name}`}
        isLabelHidden={isLabelHidden}
        hint={hint}
        problem={draft.problem}
      >
        <Textarea
          value={draft.text}
          onChange={(event) => draft.setText(event.target.value)}
          autoFocus
          spellCheck={false}
          autoCapitalize="none"
          rows={4}
          className={cn('max-h-60', EVIDENCE_FIELD)}
        />
      </FormField>
      <span className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" disabled={draft.isSaving}>
          {draft.isSaving ? 'Saving…' : 'Save'}
        </Button>
        <Button size="sm" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        {draft.hasDefault && (
          <Button size="sm" variant="ghost" onClick={draft.reset}>
            Use the default
          </Button>
        )}
      </span>
    </form>
  )
}
