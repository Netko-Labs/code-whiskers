import { expect, test } from 'bun:test'
import type { Finding, Review } from '@code-whiskers/whiskers-domain'
import { buildMergeBrief } from '../src/review/brief'
import { selectChanges } from '../src/review/chunk'
import { partialSummary } from '../src/review/coverage'
import { buildReviewContract } from '../src/review/loop'
import { sameChangeAs } from '../src/review/outcome'
import { remarksOf } from '../src/review/pipeline/remarks'
import { deletedReason, leftReason } from '../src/review/recheck/values'
import { restatement } from '../src/review/recompute/utils'
import { renderReviewBody } from '../src/review/render'

const PERSON = '@acme/team'
const FILE = `src/\`${PERSON}\`.ts`
const REF = { owner: 'acme', repo: 'shop', prNumber: 7 }
const FOUND = {
  file: FILE,
  line: 3,
  severity: 'high' as const,
  title: 'Refunds twice',
  threadUrl: null,
  doneWhen: null,
}
const COVERAGE = { reviewed: 1, total: 2, unread: [{ file: FILE, reason: 'too_long' as const }] }

function briefOf() {
  const review = {
    id: 'r1',
    headSha: 'aaaaaaa1',
    round: 1,
    loopVerdict: 'needs_changes',
    fixedSinceLastRound: [],
    memoryApplied: [],
    answered: [],
    summary: partialSummary('', COVERAGE),
    unreadFiles: [FILE],
  } as unknown as Review
  const rows = ['wf_a', 'wf_b'].map((fingerprint) => ({ ...FOUND, fingerprint, reviewId: 'r1' }))
  return buildMergeBrief({ pr: 'acme/shop#7', reviews: [review], findings: rows as Finding[] })
}

const SENTENCES: [string, () => string | undefined][] = [
  [
    'a review',
    () => {
      const finding = {
        ...FOUND,
        category: 'bug' as const,
        body: '',
        suggestion: null,
        evidence: '',
      }
      const review = { findings: [finding], summary: '', verdict: 'request_changes' as const }
      const target = { owner: 'acme', repo: 'shop', headSha: 'aaaaaaa1' }
      return renderReviewBody({ review, model: 'openai/gpt-6-luna', coverage: COVERAGE }, target)
    },
  ],
  ['the merge brief', () => briefOf()?.markdown],
  [
    'a verdict that changed without a review',
    () =>
      restatement(
        buildReviewContract({
          ref: REF,
          headSha: 'aaaaaaa1',
          round: 1,
          verdict: 'needs_changes',
          fixed: [],
          withdrawn: [],
          coverage: COVERAGE,
          findings: [{ ...FOUND, fingerprint: 'wf_a', sinceRound: 1 }],
          remarks: [],
        }),
      ),
  ],
  ['a rebase', () => sameChangeAs('in ccccccc', { again: [FILE], isWhole: false, settled: 0 })],
  [
    'what nobody reads',
    () =>
      remarksOf({
        isMemoryUnread: false,
        liveErrors: 0,
        conventions: [],
        isDescriptionCut: false,
        conversation: { threads: 0, comments: 0, isUnread: false },
        leftOut: Array.from({ length: 6 }, () => FILE),
        leftOutBy: [`${PERSON}/**`],
        takenForOutput: [FILE],
      }).join(),
  ],
  [
    'an answer',
    () => {
      const diff = `diff --git a/${FILE} b/${FILE}\n@@ -1,0 +1,90 @@\n${'+added\n'.repeat(90)}`
      return selectChanges(diff, { files: [], text: 'is this safe?', unreviewed: [] }, 100).note
    },
  ],
  ['a blocker of a file nobody changes', () => leftReason(FILE)],
  ['a blocker of a file that is gone', () => deletedReason(FILE)],
]

test.each(SENTENCES)('%s tells nobody a file is named after', (_, say) => {
  const said = say() ?? ''
  expect(said).toContain(PERSON)
  const linked = /\]\(https:\/\/\S+ "[^"]*"\)/g
  expect(said.replace(linked, ']').replace(/`[^`]*`/g, '')).not.toContain(PERSON)
})
