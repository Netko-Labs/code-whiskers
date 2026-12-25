import { ERROR_DESCRIPTION, ErrorDescription } from '@/components/shared/empty-state'
import { type OutageReasonProps, outageReason, useOutage } from './lib'

/** Every "did not load" inside says why, for as long as that is known. */
export function OutageReason({ children }: OutageReasonProps) {
  const outage = useOutage()

  return (
    <ErrorDescription value={outage ? outageReason(outage) : ERROR_DESCRIPTION}>
      {children}
    </ErrorDescription>
  )
}
