import { Button } from '@code-whiskers/ui/components/button'
import { LoadNote } from '@/components/shared/empty-state'
import { Segmented } from '@/components/shared/toolbar'
import { FieldProblem } from '../../shared/form-field'
import { useDestinationActions } from '../shared/destination-actions'
import { DestinationDialog, useDestinationDialog } from '../shared/destination-dialog'
import { DestinationPick } from './destination-pick'
import type { StepProps } from './lib'

/** Who hears it. A missing destination is added right here, so the draft is not left behind. */
export function DestinationChoice({ model }: StepProps) {
  const { draft, dispatch, destinations, problems } = model
  const { test, testingId } = useDestinationActions()
  const dialog = useDestinationDialog()
  const isEmpty = destinations?.length === 0

  return (
    <div className="flex flex-col items-start gap-2 pt-0.5">
      {isEmpty ? (
        <p className="m-0 pt-1 text-pretty text-muted-foreground text-ui">
          {model.isWaiting
            ? 'There is nobody to tell yet. The rule waits, and arms itself with the first destination.'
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
      {destinations && model.canAddDestination && (
        <Button size="xs" variant="outline" onClick={dialog.add}>
          Add a destination
        </Button>
      )}
      <DestinationDialog
        dialog={dialog}
        installations={model.installations.filter(
          (org) => org.installationId === draft.installationId,
        )}
        onSaved={(saved) => {
          dialog.close()
          if (!draft.notifyAll) {
            dispatch({ kind: 'toggle-destination', destinationId: saved.id })
          }
          test(saved)
        }}
      />
    </div>
  )
}
