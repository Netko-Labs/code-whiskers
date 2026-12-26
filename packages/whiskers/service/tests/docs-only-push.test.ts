import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import type { LlmFinding } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { applyDecision, loopReadiness } from '../src/review'
import { allReviews, endReviews } from './review-run/support'
import { CART_DIFF, cartFinding, nameOf, ROUNDS, SKIPS } from './support/cart'
import { contract } from './support/contract'
import { deliverAndWait } from './support/deliver'
import { inFile, tooLong } from './support/diff'
import { refuseCalls } from './support/github'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { ruleOn } from './support/rulings'
import { resolveAs } from './support/threads'

let pull: PullRequest

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.diff = CART_DIFF
  pull.delta = CART_DIFF
  pull.raises = () => [SKIPS]
})
afterEach(async () => {
  await endReviews()
  mock.restore()
})

const pushed = () => deliverAndWait(pull)
const docsPushed = async (head = 'bbbbbbb1') => {
  pull.settings = { isDocsOnlySkipped: true }
  pull.changedSince = ['README.md']
  pull.head = head
  pull.slices.length = 0
  await pushed()
}
const newest = async () => (await allReviews()).at(-1)
const lastCheck = () => {
  const { status, conclusion } = pull.checks.at(-1) ?? {}
  return { status, conclusion }
}
const states = () => pull.reviews.map(({ state }) => state)
const dismiss = (...findings: LlmFinding[]) => {
  pull.dismissed = findings.map(nameOf)
}
const answered = (by: string | null) => resolveAs(by, pull.threads[0])

describe('a docs-only push with blockers left', () => {
  beforeEach(async () => {
    pull.raises = () => [SKIPS, ROUNDS]
    await pushed()
    pull.delta = inFile('README.md', '@@ -1,1 +1,2 @@\n # Shop\n+Carts of one are refused.\n')
    pull.diff += pull.delta
  })

  test('is not read, but has them checked, without what was dismissed while it waited', async () => {
    dismiss(SKIPS)
    await docsPushed()
    expect(await newest()).toMatchObject({ headSha: 'bbbbbbb1', diffScope: 'delta', round: 1 })
    expect(pull.slices).toEqual([])
    expect(pull.questions).toHaveLength(1)
    expect(pull.questions[0]).toContain('+Carts of one are refused.')
    expect(pull.questions[0]).toContain(ROUNDS.title)
    expect(pull.questions[0]).not.toContain(SKIPS.title)
    expect(pull.checks.at(-1)?.output.title).toBe('Needs changes — round 1 · 1 high')

    dismiss(SKIPS, ROUNDS)
    await applyDecision(REF)
    expect(await contract()).toMatchObject({ head: 'bbbbbbb1', verdict: 'mergeable' })
    expect(lastCheck()).toEqual({ status: 'completed', conclusion: 'success' })
  })

  test('is mergeable when the docs settle the last of them', async () => {
    dismiss(ROUNDS)
    pull.files['README.md'] = '# Shop\nCarts of one are refused.'
    pull.rules = ruleOn(SKIPS.title, {
      ruling: 'fixed',
      reason: 'The README says so now.',
      file: 'README.md',
      line: 2,
      evidence: 'Carts of one are refused.',
    })
    await docsPushed()
    expect(await contract()).toMatchObject({
      head: 'bbbbbbb1',
      verdict: 'mergeable',
      fixed_since_last_round: [expect.stringMatching(/^wf_/)],
    })
    expect(pull.threads[0]).toMatchObject({ isResolved: true })
  })

  test('asks nothing once all of them were dismissed', async () => {
    dismiss(SKIPS, ROUNDS)
    await docsPushed()
    expect(await newest()).toMatchObject({ headSha: 'bbbbbbb1', diffScope: 'docs', round: 1 })
    expect(pull.questions).toEqual([])
  })
})

describe('a docs-only push', () => {
  test('is one by the patterns its repository has in the console', async () => {
    pull.raises = () => []
    await pushed()
    pull.settings = { isDocsOnlySkipped: true, docsPaths: ['website/**'] }
    for (const [file, head, diffScope] of [
      ['website/pricing.tsx', 'bbbbbbb1', 'docs'],
      ['README.md', 'ccccccc1', 'delta'],
    ] as const) {
      pull.changedSince = [file]
      pull.head = head
      await pushed()
      expect(await newest()).toMatchObject({ headSha: head, diffScope })
    }
  })

  test('is mergeable once the last blocker was answered on GitHub, also without a model', async () => {
    await pushed()
    answered('ana')
    await docsPushed()
    expect(pull.slices).toEqual([])
    expect(pull.questions).toEqual([])
    expect(await newest()).toMatchObject({ diffScope: 'docs', verdict: 'approve' })
    expect(await contract()).toMatchObject({ head: 'bbbbbbb1', verdict: 'mergeable', blockers: [] })
    expect(lastCheck()).toEqual({ status: 'completed', conclusion: 'success' })
    expect(states()).toEqual(['DISMISSED', 'APPROVED'])
  })

  test('never passes on a verdict somebody took the ground from', async () => {
    await pushed()
    answered('ana')
    await applyDecision(REF)
    expect(await contract()).toMatchObject({ verdict: 'mergeable' })
    answered(null)
    await docsPushed()
    expect(pull.slices).toEqual([])
    expect(pull.questions).toHaveLength(1)
    expect(await contract()).toMatchObject({
      head: 'bbbbbbb1',
      verdict: 'needs_changes',
      blockers: [{ title: SKIPS.title }],
    })
    expect(lastCheck()).toEqual({ status: 'completed', conclusion: 'failure' })
    expect(states().at(-1)).toBe('CHANGES_REQUESTED')
    expect(await loopReadiness(REF)).toMatchObject({ isReady: false })
  })

  test('has a suggestion again whose answer was taken back before it', async () => {
    const names = cartFinding(0, { severity: 'low', title: 'Name the slice' })
    pull.raises = () => [names]
    await pushed()
    answered('ana')
    await applyDecision(REF)
    expect(await contract()).toMatchObject({ suggestions: [] })
    answered(null)
    await docsPushed()
    expect(await newest()).toMatchObject({ headSha: 'bbbbbbb1', diffScope: 'docs' })
    expect(await contract()).toMatchObject({ suggestions: [{ title: names.title }] })
  })

  test('says who answered a suggestion before it, and has it again when that is taken back', async () => {
    const names = cartFinding(0, { severity: 'low', title: 'Name the slice' })
    pull.raises = () => [names]
    await pushed()
    answered('ana')
    await docsPushed()
    const answer = { how: 'resolved', by: 'ana' }
    expect(await newest()).toMatchObject({ diffScope: 'docs', answered: [{ line: 11, answer }] })
    answered(null)
    await applyDecision(REF)
    expect(await contract()).toMatchObject({
      head: 'bbbbbbb1',
      suggestions: [{ title: names.title }],
    })
  })

  test('says once that nobody read it, also when another one follows', async () => {
    pull.raises = () => []
    await pushed()
    const said = (await newest())?.summary
    await docsPushed('bbbbbbb1')
    await docsPushed('ccccccc1')
    expect(await newest()).toMatchObject({
      headSha: 'ccccccc1',
      summary: `Docs only, not reviewed. ${said}`,
    })
  })

  test('is read when GitHub does not say whose answer it was', async () => {
    await pushed()
    pull.insiders.push('juno')
    answered('juno')
    await refuseCalls((route) => route.endsWith('/permission'), 502)
    await docsPushed()
    expect(pull.slices).toHaveLength(1)
    expect(await contract()).toMatchObject({ head: 'bbbbbbb1', verdict: 'needs_changes' })
  })

  test('after a round that left something unread does not pass on it', async () => {
    pull.diff = `${CART_DIFF}${tooLong()}`
    pull.raises = () => []
    await pushed()
    await docsPushed()
    expect(pull.slices.length).toBeGreaterThan(0)
    expect(await newest()).toMatchObject({ headSha: 'bbbbbbb1', status: 'completed' })
    expect((await newest())?.diffScope).not.toBe('docs')
  })

  test('takes a blocker on its docs along, though GitHub still counts from before it', async () => {
    const said = { file: 'README.md', line: 2, evidence: 'Carts of one are refused.' }
    pull.raises = () => [cartFinding(0, said)]
    pull.diff = inFile(said.file, `@@ -1,1 +1,2 @@\n # Shop\n+${said.evidence}\n`)
    await pushed()
    pull.diff = inFile(said.file, `@@ -1,1 +1,3 @@\n # Shop\n+\n+${said.evidence}\n`)
    pull.delta = inFile(said.file, `@@ -1,2 +1,3 @@\n # Shop\n+\n ${said.evidence}\n`)
    await docsPushed()
    expect(pull.slices).toEqual([])
    expect((await contract())?.blockers).toMatchObject([{ file: said.file, line: 3 }])
  })
})
