import { describe, expect, test } from 'bun:test'
import type { LlmFinding, LlmReview } from '@code-whiskers/whiskers-domain'
import { mergeReviews, resolveVerdict, reviewChunk } from '../src/review/llm'
import type { ReviewSession } from '../src/review/providers'
import { findingTitleOf, renderFinding } from '../src/review/render'
import { createTokenTally } from '../src/shared/llm'

const finding = (severity: LlmFinding['severity']): LlmFinding => ({
  file: 'src/app.ts',
  line: 1,
  severity,
  category: 'bug',
  title: 'a finding',
  body: 'details',
  suggestion: null,
  evidence: '',
})

const review = (verdict: LlmReview['verdict'], findings: LlmFinding[] = []): LlmReview => ({
  findings,
  summary: `summary for ${verdict}`,
  verdict,
})

describe('resolveVerdict', () => {
  test('approves when there are no findings', () => {
    expect(resolveVerdict([])).toBe('approve')
  })

  test('requests changes on any high or critical finding', () => {
    expect(resolveVerdict([finding('low'), finding('high')])).toBe('request_changes')
    expect(resolveVerdict([finding('critical')])).toBe('request_changes')
  })

  test('still approves when findings are all non-blocking nitpicks', () => {
    expect(resolveVerdict([finding('low'), finding('medium')])).toBe('approve')
  })
})

test('a finding is kept in the words it is posted with, which mention nobody', async () => {
  const diff =
    'diff --git a/src/app.ts b/src/app.ts\n--- a/src/app.ts\n+++ b/src/app.ts\n@@ -0,0 +1 @@\n+const user = load()\n'
  const raised = {
    ...finding('high'),
    title: '@Injectable() loses its Promise<void>',
    body: 'See @types/node.',
    doneWhen: 'a <T> is left',
    evidence: 'const user = load()',
  }
  const answer: LlmReview = { ...review('approve', [raised]), summary: 'Adds a <Suspense>.' }
  const session = { review: async () => answer } as Partial<ReviewSession> as ReviewSession
  const { findings, summary } = await reviewChunk(session, diff, '', createTokenTally())
  const kept = {
    ...raised,
    title: '`@Injectable()` loses its `Promise<void>`',
    body: 'See `@types/node`.',
    doneWhen: 'a `<T>` is left',
  }
  expect(findings).toEqual([kept])
  expect(summary).toBe('Adds a `<Suspense>`.')
  expect(findingTitleOf(renderFinding(kept))).toBe(kept.title)
})

describe('mergeReviews', () => {
  test('derives the verdict from merged findings, not the per-chunk verdicts', () => {
    // A chunk that hedged with "comment" despite a clean diff still approves.
    expect(mergeReviews([review('comment'), review('comment')]).verdict).toBe('approve')
    // A blocking finding in any chunk wins regardless of the chunk's own verdict.
    expect(
      mergeReviews([review('approve'), review('comment', [finding('critical')])]).verdict,
    ).toBe('request_changes')
  })

  test('concatenates findings and non-empty summaries', () => {
    const merged = mergeReviews([
      review('comment', [finding('low')]),
      { findings: [finding('medium')], summary: '', verdict: 'comment' },
    ])
    expect(merged.findings).toHaveLength(2)
    expect(merged.summary).toBe('summary for comment')
    expect(merged.verdict).toBe('approve')
  })

  test('an empty review set approves', () => {
    expect(mergeReviews([]).verdict).toBe('approve')
  })
})
