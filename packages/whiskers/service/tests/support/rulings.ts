import type { LlmRecheck } from '@code-whiskers/whiskers-domain'
import { CART, SKIPS, SUMS_ALL } from './cart'

type LlmRuling = LlmRecheck['rulings'][number]

/** The blockers a question is about: their numbers, by whatever its words about each say. */
const askedIn = (question: string) =>
  [
    ...question.matchAll(
      /^### Blocker (\d+)\n([\s\S]*?)(?=^### Blocker |\n\n[^\n]+ at the pull request's head:)/gm,
    ),
  ].map(([, number, words = '']) => ({ blocker: Number(number), words }))

/** A checker that finds nothing settled. */
export const allOpen = (question: string): LlmRecheck => ({
  rulings: askedIn(question).map(({ blocker }) => rulingFor(blocker)),
})

const rulingFor = (blocker: number, over: Partial<LlmRuling> = {}): LlmRuling => ({
  blocker,
  ruling: 'open',
  reason: 'Line 11 still slices the first item away.',
  file: null,
  line: null,
  evidence: null,
  ...over,
})

/** A checker that says `over` of the blockers whose words have `about`, and that the rest is open. */
export const ruleOn =
  (about: string, over: Partial<LlmRuling>) =>
  (question: string): LlmRecheck => ({
    rulings: askedIn(question).map(({ blocker, words }) =>
      rulingFor(blocker, words.includes(about) ? over : {}),
    ),
  })

/** What a checker says once the cart's first line sums every item. */
export const SUMMED: Partial<LlmRuling> = {
  ruling: 'fixed',
  reason: 'Every item is summed now.',
  file: CART,
  line: 11,
  evidence: SUMS_ALL,
}
export const skipsFixed = ruleOn(SKIPS.title, SUMMED)
