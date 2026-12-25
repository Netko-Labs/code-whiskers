import { Input } from '@code-whiskers/ui/components/input'
import { NativeSelect, NativeSelectOption } from '@code-whiskers/ui/components/native-select'
import { FormField } from '../../shared/form-field'
import { LEVEL_OPTIONS, subjectOf } from '../shared/rule-copy'
import { EditorStep } from './editor-step'
import {
  MAX_ENVIRONMENT,
  MAX_RELEASE,
  type StepProps,
  type SuggestionsProps,
  useDraftEnvironmentNote,
  useFilterSuggestions,
} from './lib'
import { ProjectPick } from './project-pick'

function Suggestions({ id, values }: SuggestionsProps) {
  return (
    <datalist id={id}>
      {values.map((value) => (
        <option key={value} value={value} />
      ))}
    </datalist>
  )
}

/** A review has a project and nothing else to filter on, so the event filters leave with it. */
export function OnlyIfStep({ model }: StepProps) {
  const { draft, dispatch } = model
  const suggestions = useFilterSuggestions(draft)
  const environmentNote = useDraftEnvironmentNote(model)
  const isReview = subjectOf(draft.triggers) === 'review'

  return (
    <EditorStep label="Only if">
      <ProjectPick model={model} />
      {isReview ? (
        <p className="m-0 text-pretty text-2xs text-muted-foreground">
          A review belongs to the projects linked to its repository.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField
            id="rule-environment"
            label="Environment"
            hint={
              environmentNote && (
                <span className="wrap-anywhere text-severity-warning-ink">{environmentNote}</span>
              )
            }
          >
            <Input
              list="rule-environments"
              placeholder="Any"
              autoComplete="off"
              maxLength={MAX_ENVIRONMENT}
              value={draft.environment}
              onChange={(event) =>
                dispatch({ kind: 'set', patch: { environment: event.target.value } })
              }
            />
          </FormField>
          <FormField id="rule-level" label="Level">
            <NativeSelect
              value={draft.minLevel ?? ''}
              onChange={(event) => {
                const option = LEVEL_OPTIONS.find(({ value }) => value === event.target.value)
                dispatch({ kind: 'set', patch: { minLevel: option?.value || null } })
              }}
              className="w-full"
            >
              {LEVEL_OPTIONS.map((option) => (
                <NativeSelectOption key={option.value} value={option.value}>
                  {option.label}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </FormField>
          <FormField id="rule-release" label="Release">
            <Input
              list="rule-releases"
              placeholder="Any"
              autoComplete="off"
              maxLength={MAX_RELEASE}
              value={draft.release}
              onChange={(event) =>
                dispatch({ kind: 'set', patch: { release: event.target.value } })
              }
            />
          </FormField>
          <Suggestions id="rule-environments" values={suggestions.environments} />
          <Suggestions id="rule-releases" values={suggestions.releases} />
        </div>
      )}
    </EditorStep>
  )
}
