import { Button } from '@code-whiskers/ui/components/button'
import { useState } from 'react'
import { DataRow, DataRowLead, DataRowMeta, DataRowTrail } from '@/components/shared/data-list'
import { countOf } from '@/components/shared/stats'
import { StateRing } from '@/components/shared/status'
import { destinationRing } from '../../shared/ring-state'
import { DestinationLine } from '../shared/destination-line'
import { DestinationMenu } from './destination-menu'
import type { DestinationRowProps } from './lib'
import { RemoveDestinationDialog } from './remove-destination-dialog'

export function DestinationRow({
  entry,
  aftermath,
  isTesting,
  isOwnerShown,
  onTest,
  onEdit,
  onRemove,
}: DestinationRowProps) {
  const [isRemoving, setRemoving] = useState(false)
  const { destination, rules } = entry

  return (
    <DataRow density="auto" className="py-2.5">
      <DataRowLead className="h-5 self-start">
        <StateRing {...destinationRing(destination)} />
      </DataRowLead>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate font-medium @max-2xl/list:whitespace-normal @max-2xl/list:break-words">
          {destination.name}
        </span>
        <DestinationLine destination={destination} isOwnerShown={isOwnerShown} />
      </span>
      <DataRowTrail>
        {rules && (
          <DataRowMeta isOptional>
            {rules.length === 0 ? 'no rule tells it' : countOf(rules.length, 'rule')}
          </DataRowMeta>
        )}
        <Button
          size="xs"
          variant="outline"
          disabled={isTesting}
          onClick={onTest}
          aria-label={`Send test to ${destination.name}`}
          className="@max-2xl/list:hidden"
        >
          {isTesting ? 'Sending…' : 'Send test'}
        </Button>
        <DestinationMenu
          name={destination.name}
          isTesting={isTesting}
          onTest={onTest}
          onEdit={onEdit}
          onRemove={() => setRemoving(true)}
        />
        <RemoveDestinationDialog
          destination={destination}
          aftermath={aftermath}
          isOpen={isRemoving}
          onOpenChange={setRemoving}
          onRemove={onRemove}
        />
      </DataRowTrail>
    </DataRow>
  )
}
