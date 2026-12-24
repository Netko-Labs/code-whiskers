import { useRef } from 'react'
import { Page } from '@/components/shared/page'
import { focusFirstProblem } from '../shared/form-field'
import { CalledStep } from './called-step'
import {
  EDITOR_GRID,
  RULE_FORM_ID,
  type RuleEditorProps,
  shapeOfDraft,
  useRuleEditor,
  useRulePreview,
} from './lib'
import { OnlyIfStep } from './only-if-step'
import { OwnerStep } from './owner-step'
import { RuleHeader } from './rule-header'
import { RuleHistory } from './rule-history'
import { RulePreview } from './rule-preview'
import { ThenStep } from './then-step'
import { WhenStep } from './when-step'

/**
 * The sentence on top, its clauses below, and last week beside them. On a phone the week sits right
 * after the condition it answers for.
 */
export function RuleEditor({ initial, rule }: RuleEditorProps) {
  const ref = useRef<HTMLFormElement>(null)
  const model = useRuleEditor(initial, rule)
  const preview = useRulePreview(model.draft)

  return (
    <Page>
      <RuleHeader model={model} rule={rule} />
      <form
        ref={ref}
        id={RULE_FORM_ID}
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          model.submit()
          focusFirstProblem(ref.current)
        }}
        className={EDITOR_GRID}
      >
        <div className="flex min-w-0 flex-col max-lg:order-1 [&>section:first-child]:pt-0">
          {!rule && model.installations.length > 1 && <OwnerStep model={model} />}
          <WhenStep model={model} />
          <OnlyIfStep model={model} />
        </div>
        <aside className="flex min-w-0 flex-col gap-8 max-lg:contents lg:sticky lg:top-6 lg:row-span-2 lg:pt-1.5">
          <div className="min-w-0 max-lg:order-2 max-lg:border-rule-soft max-lg:border-b max-lg:py-6">
            <RulePreview preview={preview} rule={shapeOfDraft(model.draft)} />
          </div>
          {rule && (
            <div className="min-w-0 max-lg:order-4 max-lg:py-6">
              <RuleHistory ruleId={rule.id} />
            </div>
          )}
        </aside>
        <div className="flex min-w-0 flex-col max-lg:order-3">
          <ThenStep model={model} />
          <CalledStep model={model} />
        </div>
      </form>
    </Page>
  )
}
