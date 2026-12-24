import { Section } from '@/components/shared/page'
import { addressOf, type EventRequestProps, requestGroups } from '../lib'
import { FactGrid } from './fact-grid'

export function EventRequest({ request }: EventRequestProps) {
  const { address } = addressOf(request)

  return (
    <Section title="Request">
      {address && (
        <p className="m-0 break-all font-mono text-body text-xs leading-5">
          {request.method && (
            <span className="mr-2 font-medium text-foreground">{request.method}</span>
          )}
          {address}
        </p>
      )}
      <FactGrid groups={requestGroups(request)} />
    </Section>
  )
}
