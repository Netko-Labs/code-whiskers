import {
  Autocomplete,
  AutocompleteContent,
  AutocompleteEmpty,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
} from '@code-whiskers/ui/components/autocomplete'
import { Switch } from '@code-whiskers/ui/components/switch'
import { cn } from '@code-whiskers/ui/lib/utils'
import { useQuery } from '@tanstack/react-query'
import { type CatalogModel, reviewerModelsQuery } from '@/integrations/studio-api'
import { FACT_DOT } from '@/shared/facts'
import { EVIDENCE_FIELD, WORDS_PLACEHOLDER } from '../../../shared/form-field'
import { SettingField } from '../../../shared/settings-ui'
import { FieldCaption } from './field-caption'
import {
  catalogProviderOf,
  isDisabledModel,
  MODEL_SEARCH_LIMIT,
  matchesModel,
  modelSummary,
  type ReviewerModelFieldProps,
} from './lib'

/** Free text with models.dev suggestions: any id still saves. Enter picks a suggestion, so it never saves. */
export function ModelField({ form, spec }: ReviewerModelFieldProps) {
  const provider = catalogProviderOf(spec, form.providers)
  const { data } = useQuery({
    ...reviewerModelsQuery(provider ?? 'openrouter'),
    enabled: provider !== null,
  })
  const value = form.draft[spec.field]
  const note = form.noteOf(spec.field)
  const inForce = note.isEdited ? null : note.origin?.value
  const models = provider ? (data?.models ?? []) : []
  const selected = models.find((model) => model.id === (value.trim() || inForce))
  const id = `reviewer-${spec.field}`
  const isOff = !!spec.offLabel && isDisabledModel(value)

  return (
    <SettingField
      id={id}
      label={spec.label}
      description={
        selected ? `${spec.description}${FACT_DOT}${modelSummary(selected)}` : spec.description
      }
      caption={<FieldCaption note={note} />}
    >
      <div className="flex w-full items-center gap-2">
        {isOff ? (
          <span className="flex h-control min-w-0 flex-1 items-center text-muted-foreground text-ui">
            {spec.offLabel}
          </span>
        ) : (
          <Autocomplete
            items={models}
            value={value}
            onValueChange={(next) => form.setField(spec.field, next)}
            itemToStringValue={(model: CatalogModel) => model.id}
            filter={matchesModel}
            limit={MODEL_SEARCH_LIMIT}
            openOnInputClick
          >
            <AutocompleteInput
              id={id}
              placeholder={typeof inForce === 'string' ? inForce : 'The provider’s default'}
              autoComplete="off"
              spellCheck={false}
              className={cn(
                EVIDENCE_FIELD,
                typeof inForce !== 'string' && WORDS_PLACEHOLDER,
                'min-w-0 flex-1',
              )}
            />
            {models.length > 0 && (
              <AutocompleteContent align="end">
                <AutocompleteEmpty>Not on models.dev. Any id still saves</AutocompleteEmpty>
                <AutocompleteList>
                  {(model: CatalogModel) => (
                    <AutocompleteItem key={model.id} value={model}>
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="truncate text-ui">{model.name}</span>
                        <span className="shrink-0 font-mono text-2xs text-muted-foreground">
                          {model.id}
                        </span>
                      </span>
                      <span className="text-2xs text-muted-foreground tabular-nums">
                        {modelSummary(model)}
                      </span>
                    </AutocompleteItem>
                  )}
                </AutocompleteList>
              </AutocompleteContent>
            )}
          </Autocomplete>
        )}
        {spec.offLabel && (
          <Switch
            checked={!isOff}
            onCheckedChange={(isOn) => form.setField(spec.field, isOn ? '' : 'off')}
            aria-label={`${spec.label} on`}
          />
        )}
      </div>
    </SettingField>
  )
}
