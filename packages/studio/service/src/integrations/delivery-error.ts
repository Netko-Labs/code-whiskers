import type { DeliveryErrorOptions } from './types'

/** Its message follows a destination's name: "#ops answered 404: no_service". */
export class DeliveryError extends Error {
  readonly isRetryable: boolean
  readonly retryAfterMs: number | null

  constructor(message: string, { isRetryable = false, retryAfterMs = null }: DeliveryErrorOptions) {
    super(message)
    this.name = 'DeliveryError'
    this.isRetryable = isRetryable
    this.retryAfterMs = retryAfterMs
  }
}
