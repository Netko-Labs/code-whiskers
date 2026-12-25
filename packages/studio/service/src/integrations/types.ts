export interface IntegrationRecord {
  id: string
  installationId: number
  organization: string
  kind: string
  name: string
  urlHost: string
  /** False once ENCRYPTION_KEY is another one than it was stored under: only its URL again helps. */
  isReadable: boolean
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
  /** Asked before each attempt after the first. False ends it: there is nothing left to say. */
  isDue?: () => Promise<boolean>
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
