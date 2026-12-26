import type { WhiskersPull } from '@/integrations/whiskers'

/** A layer keeps its place for good. How many there are changes, so that is not said. */
export function stackWords({
  stackNumber,
  stackPosition,
}: Pick<WhiskersPull, 'stackNumber' | 'stackPosition'>): string | null {
  if (!stackNumber) return null
  return stackPosition
    ? `Layer ${stackPosition} of stack #${stackNumber}`
    : `In stack #${stackNumber}`
}

/** What GitHub merges with it, without a count: the ones below may be merged one after the other. */
export function mergedAlong({
  stackNumber,
  stackPosition,
}: Pick<WhiskersPull, 'stackNumber' | 'stackPosition'>): string | null {
  if (!stackNumber || stackPosition === 1) return null
  return `Every open layer below it in stack #${stackNumber}.`
}
