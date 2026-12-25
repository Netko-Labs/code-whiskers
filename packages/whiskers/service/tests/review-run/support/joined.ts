import { pullRequestTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { isNotNull } from 'drizzle-orm'
import { reconcilePullRequests } from '../../../src/review/run/reconcile'
import { joins } from './events'
import { github, openPull } from './github'
import { ago } from './stacks'
import type { FakePull } from './types'
import { allPulls, allQuiet, readPull } from './world'

/** What the bot said on GitHub, oldest first. */
export const states = () => github.reviews.map(({ state }) => state)
export const lastBody = () => github.reviews.at(-1)?.body ?? ''
export const dueLooks = async () =>
  (await allPulls()).filter(({ stackDueAt }) => stackDueAt !== null)

/** What the bot said last, as if that had been so many seconds ago. */
export function saidAgo(seconds: number): void {
  const last = github.reviews.at(-1)
  if (last) last.at = ago(seconds)
}

/** Reviewed 27 seconds ago; the pull request joined a stack 22 seconds later. */
export async function reviewedThenJoined(...blockers: string[]): Promise<FakePull> {
  const pull = openPull()
  await readPull(pull, ...blockers)
  saidAgo(27)
  return joins(pull, 5)
}

/** Passes of the loop, each so much later that no worker has a look to itself any more. */
export async function laterPasses(): Promise<void> {
  for (let pass = 0; pass < 3; pass += 1) {
    await db
      .update(pullRequestTable)
      .set({ stackDueAt: ago(1) })
      .where(isNotNull(pullRequestTable.stackDueAt))
    await reconcilePullRequests()
  }
  await allQuiet()
}
