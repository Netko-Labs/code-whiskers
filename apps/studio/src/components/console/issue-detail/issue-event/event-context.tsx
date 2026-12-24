import { Section } from '@/components/shared/page'
import { contextGroups, type EventProps, machineGroups, missingParts } from '../lib'
import { FactGrid } from './fact-grid'
import { MachineFacts } from './machine-facts'

const LIST = new Intl.ListFormat('en-US', { type: 'disjunction' })

/** Who, with what and where it ran, as the SDK sent it; the machine folds to a line per part. */
export function EventContext({ event }: EventProps) {
  const machine = machineGroups(event)
  const missing = missingParts(event)

  return (
    <Section title="Context">
      <FactGrid groups={contextGroups(event)}>
        {machine.length > 0 && <MachineFacts groups={machine} />}
      </FactGrid>
      {missing.length > 0 && (
        <p className="m-0 text-2xs text-muted-foreground">
          The SDK sent no {LIST.format(missing)} with this event.
        </p>
      )}
    </Section>
  )
}
