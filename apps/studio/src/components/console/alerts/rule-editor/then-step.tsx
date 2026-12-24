import { Segmented } from '@/components/shared/toolbar'
import { INTERVAL_OPTIONS, isThrottled, rhythmText, TRIGGER_COPY } from '../shared/rule-copy'
import { DestinationChoice } from './destination-choice'
import { EditorStep } from './editor-step'
import type { StepProps } from './lib'

export function ThenStep({ model }: StepProps) {
  const { draft, dispatch } = model
  const [trigger] = draft.triggers

  return (
    <EditorStep label="Then">
      <DestinationChoice model={model} />
      {isThrottled(draft.triggers) && trigger ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-ui">
          <span className="text-body">At most once per {TRIGGER_COPY[trigger].unit} every</span>
          <Segmented
            label="Quiet time between two alerts"
            value={draft.actionIntervalMinutes}
            onValueChange={(actionIntervalMinutes) =>
              dispatch({ kind: 'set', patch: { actionIntervalMinutes } })
            }
            options={INTERVAL_OPTIONS}
          />
        </div>
      ) : (
        <p className="m-0 text-body text-ui">{rhythmText(draft)}.</p>
      )}
    </EditorStep>
  )
}
