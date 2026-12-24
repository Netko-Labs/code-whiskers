import { Button } from '@code-whiskers/ui/components/button'
import { useState } from 'react'
import { LoadNote } from '@/components/shared/empty-state'
import { Segmented } from '@/components/shared/toolbar'
import { useDestinationActions } from '../shared/destination-actions'
import { DestinationDialog, DIALOG_CLOSED, NEW_DESTINATION } from '../shared/destination-dialog'
import { FieldProblem } from '../shared/form-field'
import { DestinationPick } from './destination-pick'
import type { StepProps } from './lib'

/** Who hears it. A missing destination is added right here, so the draft is not left behind. */
export function DestinationChoice({ model }: StepProps) {
  const { draft, dispatch, destinations, problems } = model
  const { test, testingId } = useDestinationActions()
  const [dialog, setDialog] = useState(DIALOG_CLOSED)
  const isEmpty = destinations?.length === 0

  return (
    <div className="flex flex-col items-start gap-2 pt-0.5">
      {isEmpty ? (
        <p className="m-0 pt-1 text-pretty text-muted-foreground text-ui">
          {model.isWaiting
            ? 'There is nobody to tell yet. The rule waits muted and arms itself with the first destination.'
            : 'No destination is left, so this rule reaches nobody.'}
        </p>
      ) : (
        <Segmented
          label="Destinations"
          value={draft.notifyAll ? 'all' : 'chosen'}
          onValueChange={(value) =>
            dispatch({ kind: 'set', patch: { notifyAll: value === 'all' } })
          }
          options={[
            { value: 'all', label: 'Tell every destination' },
            { value: 'chosen', label: 'Only some' },
          ]}
        />
      )}
      {destinations && !isEmpty && (
        <ul className="m-0 flex w-full list-none flex-col divide-y divide-rule-soft p-0">
          {destinations.map((destination) => (
            <DestinationPick
              key={destination.id}
              destination={destination}
              isPickable={!draft.notifyAll}
              isChosen={draft.destinationIds.includes(destination.id)}
              isTesting={testingId === destination.id}
              hasProblem={Boolean(problems.destinations)}
              onToggle={() =>
                dispatch({ kind: 'toggle-destination', destinationId: destination.id })
              }
              onTest={() => test(destination)}
            />
          ))}
        </ul>
      )}
      {!destinations && <LoadNote onRetry={model.retry}>The destinations did not load.</LoadNote>}
      {problems.destinations && <FieldProblem>{problems.destinations}</FieldProblem>}
      {destinations && (
        <Button size="xs" variant="outline" onClick={() => setDialog(NEW_DESTINATION)}>
          Add a destination
        </Button>
      )}
      <DestinationDialog
        state={dialog}
        installations={model.installations.filter(
          (org) => org.installationId === draft.installationId,
        )}
        onOpenChange={(isOpen) => setDialog((current) => ({ ...current, isOpen }))}
        onSaved={(saved) => {
          setDialog(DIALOG_CLOSED)
          if (!draft.notifyAll) {
            dispatch({ kind: 'toggle-destination', destinationId: saved.id })
          }
          test(saved)
        }}
      />
    </div>
  )
}
