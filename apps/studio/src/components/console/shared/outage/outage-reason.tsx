import { ErrorDescription } from '@/components/shared/empty-state'
import { type OutageReasonProps, useErrorReason } from './lib'

/** Every "did not load" inside says why, for as long as that is known. */
export function OutageReason({ children }: OutageReasonProps) {
  return <ErrorDescription value={useErrorReason()}>{children}</ErrorDescription>
}
