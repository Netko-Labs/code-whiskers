import { mock, spyOn } from 'bun:test'
import * as access from '../../src/github-access/access'
import { forgetHints } from '../../src/renames/hints'
import { followNames } from '../../src/renames/look'

/** One that a test set off or left waiting must not go on in the next one. Looks take turns. */
export async function lookIsOver(): Promise<void> {
  spyOn(access, 'githubAsApp').mockReturnValue(null)
  await followNames()
  mock.restore()
  forgetHints()
}
