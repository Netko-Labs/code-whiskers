export interface IntegrationRecord {
  id: string
  installationId: number
  organization: string
  kind: string
  name: string
  urlHost: string
  lastDeliveredAt: Date | null
  lastError: string | null
  createdAt: Date
}

export interface Notice {
  title: string
  text: string
  url?: string
}

/** Why a webhook address is refused before anything is sent to it. */
export type AddressProblem = 'private' | 'unresolved'

export interface DeliveryResult {
  delivered: number
  failed: number
  error: string | null
}

export interface DeliveryTarget {
  notifyAll: boolean
  destinationIds: string[]
}

export interface Destination {
  id: string
  name: string
  kind: string
}

export interface SendOptions {
  maxAttempts?: number
  /** An attempt failed and another one follows. */
  onRetry?: (attempts: number, error: string) => void
  wait?: (ms: number) => Promise<unknown>
}

export interface SendOutcome {
  isDelivered: boolean
  attempts: number
  error: string | null
}

export interface DeliveryErrorOptions {
  isRetryable?: boolean
  retryAfterMs?: number | null
}
