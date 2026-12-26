import { movesSince, rebasedFiles } from './fingerprint'
import type { ReadChange, SameChange } from './types'

/**
 * The change that was read `then`, on commit `from`, now that it is on another commit or base branch.
 * Equal lines can stand in two places of a file, and a verdict is about one of them. In a file made
 * from the same version the line tells which. One that the base branch changed as well is to be read
 * again.
 */
export function sameChange(from: string, then: ReadChange, now: ReadChange): SameChange | null {
  const isSame = now.fingerprint !== '' && then.fingerprint === now.fingerprint
  const again = isSame ? rebasedFiles(then, now) : null
  return again && { from, own: '', raw: null, moves: movesSince(then, now), again }
}
