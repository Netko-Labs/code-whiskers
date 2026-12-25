import { findingTable, type LlmFinding } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { eq } from 'drizzle-orm'
import { opened } from './events'
import { github, openPull } from './github'
import { blocker, model } from './model'
import type { FakePull } from './types'
import { allDone, allReviews } from './world'

/** On the line `addition(name, at)` adds. */
export const found = (name: string, at: number, over: Partial<LlmFinding> = {}): LlmFinding => ({
  ...blocker(`Money in floats in ${name}`),
  file: `src/${name}.ts`,
  line: at,
  ...over,
})
export const suggested = (name: string, at: number) => found(name, at, { severity: 'low' })

/** Opens a pull request and has it read, with these findings. */
export async function readWith(
  patch: Partial<FakePull>,
  ...findings: LlmFinding[]
): Promise<FakePull> {
  const pull = openPull(patch)
  model.findings = findings
  await opened(pull)
  await allDone()
  return pull
}

export const last = async () => (await allReviews()).at(-1)

/** The files each reading was shown, oldest first. */
export const filesShown = (): string[][] =>
  model.prompts.map((prompt) =>
    [...prompt.matchAll(/diff --git a\/(\S+) b/g)].map(([, file = '']) => file),
  )

/** What the newest review has open, and where. */
export async function openNow(): Promise<string[]> {
  const id = (await last())?.id ?? ''
  const rows = await db.select().from(findingTable).where(eq(findingTable.reviewId, id))
  return rows.map(({ severity, file, line }) => `${severity} ${file}:${line}`)
}

/** The bot's verdicts on a pull request, each with its commit. */
export const said = ({ number }: FakePull): string[] =>
  github.reviews
    .filter((review) => review.number === number)
    .map(({ state, commit }) => `${state} ${commit[0]}`)
