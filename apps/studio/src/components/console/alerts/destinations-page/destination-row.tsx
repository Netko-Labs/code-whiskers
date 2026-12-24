import { Button } from '@code-whiskers/ui/components/button'
import { useState } from 'react'
import {
  DataRow,
  DataRowLead,
  DataRowNote,
  DataRowTitle,
  DataRowTrail,
} from '@/components/shared/data-list'
import { countOf } from '@/components/shared/stats'
import { StateRing } from '@/components/shared/status'
import { destinationRing } from '../../shared/ring-state'
import { DestinationLine } from '../shared/destination-line'
import { DeleteDestinationDialog } from './delete-destination-dialog'
import { DestinationMenu } from './destination-menu'
import type { DestinationRowProps } from './lib'

export function DestinationRow({
  entry,
  aftermath,
  isTesting,
  isOwnerShown,
  onTest,
  onEdit,
  onDelete,
}: DestinationRowProps) {
  const [isAsked, setAsked] = useState(false)
  const { destination, rules } = entry

  return (
    <DataRow density="auto">
      <DataRowLead>
        <StateRing {...destinationRing(destination)} />
      </DataRowLead>
      <span className="flex min-w-0 flex-1 flex-col">
        <DataRowTitle>{destination.name}</DataRowTitle>
        <DestinationLine destination={destination} isOwnerShown={isOwnerShown} />
      </span>
      <DataRowTrail>
        {rules && (
          <DataRowNote isOptional>
            {rules.length === 0 ? 'no rule tells it' : countOf(rules.length, 'rule')}
          </DataRowNote>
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
          onDelete={() => setAsked(true)}
        />
        <DeleteDestinationDialog
          destination={destination}
          aftermath={aftermath}
          isOpen={isAsked}
          onOpenChange={setAsked}
          onDelete={onDelete}
        />
      </DataRowTrail>
    </DataRow>
  )
}
