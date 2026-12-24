import type { Review } from '@code-whiskers/whiskers-domain'
import { createTokenTally } from '../../shared/llm'
import type { PrRef } from '../github'
import type { Flight } from './types'
import { refOf } from './utils'

const flights = new Map<string, Flight>()
let isStopping = false

export function takeOff(review: Review): Flight {
  const flight: Flight = {
    review,
    ref: refOf(review),
    tokens: createTokenTally(),
    wake: () => {},
    isPosting: false,
  }
  flights.set(review.id, flight)
  return flight
}

export function land(flight: Flight): void {
  flights.delete(flight.review.id)
}

export const ownReviewIds = (): string[] => [...flights.keys()]
export const ownFlights = (): Flight[] => [...flights.values()]

/** Its review may have lost its point: one that waits to try again finds out now. */
export function wakeReviewsOf({ owner, repo, prNumber }: PrRef): void {
  for (const { ref, wake } of flights.values()) {
    if (ref.prNumber === prNumber && ref.repo === repo && ref.owner === owner) wake()
  }
}

export const isShuttingDown = (): boolean => isStopping

export function acceptReviews(): void {
  isStopping = false
}

export function refuseReviews(): void {
  isStopping = true
  for (const { wake } of flights.values()) wake()
}
