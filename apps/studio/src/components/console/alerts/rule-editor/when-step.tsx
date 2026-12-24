import { FieldProblem } from '../../shared/form-field'
import { RATE_TRIGGERS, TRIGGER_GROUPS } from '../shared/rule-copy'
import { EditorStep } from './editor-step'
import type { StepProps } from './lib'
import { RateFields } from './rate-fields'
import { TriggerOption } from './trigger-option'

export function WhenStep({ model }: StepProps) {
  const { draft, dispatch, problems } = model
  return (
    <EditorStep label="When">
      {TRIGGER_GROUPS.map((group) => (
        <fieldset key={group.label} className="m-0 min-w-0 border-0 p-0">
          <legend className="sr-only">{group.label}</legend>
          {group.triggers.map((trigger) => (
            <TriggerOption
              key={trigger}
              trigger={trigger}
              isCombinable={group.isCombinable}
              isChosen={draft.triggers.includes(trigger)}
              onToggle={() => dispatch({ kind: 'toggle-trigger', trigger })}
            >
              {RATE_TRIGGERS.includes(trigger) && <RateFields model={model} />}
            </TriggerOption>
          ))}
        </fieldset>
      ))}
      {problems.triggers && <FieldProblem>{problems.triggers}</FieldProblem>}
    </EditorStep>
  )
}
