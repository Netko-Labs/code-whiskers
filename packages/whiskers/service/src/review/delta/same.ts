import { pathOf, sectionsOf } from '../chunk'
import { movesSince, rebasedFiles } from './fingerprint'
import type { ReadChange, SameChange } from './types'

/**
 * The change that was read `then`, on commit `from`, now that it is on another commit or base branch.
 * Equal lines can stand in two places of a file, and a verdict is about one of them. In a file made
 * from the same version the line tells which. One that the base branch changed as well is to be read
 * again: its part of `diff`, which is what the change looks like now.
 */
export function sameChange(
  from: string,
  diff: string,
  then: ReadChange,
  now: ReadChange,
): SameChange | null {
  const rebased = then.fingerprint === now.fingerprint ? rebasedFiles(then, now) : null
  if (!rebased) return null
  const own = sectionsOf(diff)
    .filter((section) => rebased.includes(pathOf(section)))
    .join('')
  return { from, own, raw: null, moves: movesSince(then, now) }
}
