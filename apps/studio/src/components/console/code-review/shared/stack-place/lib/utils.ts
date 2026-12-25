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
