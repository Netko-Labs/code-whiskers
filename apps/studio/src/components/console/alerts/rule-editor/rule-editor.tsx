import { cn } from '@code-whiskers/ui/lib/utils'
import { useRef } from 'react'
import { LoadNote } from '@/components/shared/empty-state'
import { Page, RAIL_STICKY } from '@/components/shared/page'
import { focusFirstProblem } from '../../shared/form-field'
import { LeaveGuard } from '../../shared/leave-guard'
import { RuleHistory } from '../shared/rule-history'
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
    <Page className="@container">
      <RuleHeader model={model} rule={rule} />
      {model.isOwnerReadFailed && (
        <LoadNote onRetry={model.retry} className="px-gutter pb-5">
          Your organizations did not load.
        </LoadNote>
      )}
      <LeaveGuard isDirty={model.isDirty}>
        {rule ? 'The rule goes on as it was last saved.' : 'The rule has not been created yet.'}
      </LeaveGuard>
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
        <div className="flex min-w-0 flex-col @max-5xl:order-1 [&>section:first-child]:pt-0">
          {!rule && model.installations.length > 1 && <OwnerStep model={model} />}
          <WhenStep model={model} />
          <OnlyIfStep model={model} />
        </div>
        <aside
          className={cn(
            RAIL_STICKY,
            'flex min-w-0 flex-col gap-8 @max-5xl:contents @5xl:row-span-2 @5xl:pt-0.5',
          )}
        >
          <div className="min-w-0 @max-5xl:order-2 @max-5xl:border-rule-soft @max-5xl:border-b @max-5xl:py-6">
            <RulePreview preview={preview} rule={shapeOfDraft(model.draft)} />
          </div>
          {rule && (
            <div className="min-w-0 @max-5xl:order-4 @max-5xl:py-6">
              <RuleHistory ruleId={rule.id} />
            </div>
          )}
        </aside>
        <div className="flex min-w-0 flex-col @max-5xl:order-3">
          <ThenStep model={model} />
          <CalledStep model={model} />
        </div>
      </form>
    </Page>
  )
}
