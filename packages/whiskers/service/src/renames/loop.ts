import { hasGithubApp } from '../github-access'
import { repeat } from '../shared/repeat'
import { FIRST_LOOK_MS, LOOK_EVERY_MS } from './constants'
import { lookSoonAt } from './hints'

/** For the repositories nobody hears of otherwise. Only the App can say what is called how. */
export function startNameLoop(): void {
  if (!hasGithubApp()) return
  const timing = { firstAfterMs: FIRST_LOOK_MS, everyMs: LOOK_EVERY_MS }
  repeat('names', async () => lookSoonAt(), timing)
}
