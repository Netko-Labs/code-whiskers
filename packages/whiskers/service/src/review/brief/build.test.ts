import { describe, expect, test } from 'bun:test'
import type { Finding, Review } from '@code-whiskers/whiskers-domain'
import { buildMergeBrief } from './build'
import { BRIEF_MARKER } from './constants'
import type { BriefInput } from './types'

const review = (id: string, round: number, over: Partial<Review> = {}) =>
  ({
    id,
    headSha: `${id}aaaaaaa`,
    round,
    loopVerdict: 'needs_changes',
    fixedSinceLastRound: [],
    memoryApplied: [],
    ...over,
  }) as Review

const finding = (reviewId: string, fingerprint: string, over: Partial<Finding> = {}) =>
  ({
    reviewId,
    fingerprint,
    file: 'src/otp.ts',
    line: 9,
    severity: 'high',
    title: `Title ${fingerprint}`,
    doneWhen: null,
    threadUrl: null,
    ...over,
  }) as Finding

/** People settled these blockers, as their conversations on GitHub tell it. */
const waived = (...ids: string[]): BriefInput['waived'] =>
  ids.map((fingerprint) => ({
    fingerprint,
    severity: fingerprint === 'wf_gone' ? 'critical' : 'high',
    title: `Title ${fingerprint}`,
    file: 'src/otp.ts',
    line: 9,
    threadUrl: 'https://github.com/a/b/pull/1#discussion_r2',
    doneWhen: null,
    recheck: null,
    recheckReason: null,
  }))

describe('buildMergeBrief', () => {
  test('nothing to brief before a loop verdict exists', () => {
    expect(buildMergeBrief({ pr: 'a/b#1', reviews: [], findings: [] })).toBeNull()
  })

  test('a mergeable PR lists what the loop fixed and the memory it used', () => {
    const brief = buildMergeBrief({
      pr: 'a/b#1',
      reviews: [
        review('r1', 1),
        review('r2', 2, {
          loopVerdict: 'mergeable',
          fixedSinceLastRound: ['wf_a'],
          memoryApplied: [{ kind: 'rule', body: 'Money is integer cents.' }],
        }),
      ],
      findings: [
        finding('r1', 'wf_a'),
        finding('r2', 'wf_s', { severity: 'low', title: 'Name the constant' }),
      ],
    })
    expect(brief?.verdict).toBe('mergeable')
    expect(brief?.rounds.map((r) => r.fixed)).toEqual([[], ['Title wf_a']])
    expect(brief?.open).toEqual([])
    expect(brief?.markdown).toContain('## Merge brief — Ready to merge')
    expect(brief?.markdown).toContain('- round 2: Title wf_a')
    expect(brief?.markdown).toContain('Name the constant')
    expect(brief?.markdown).toContain('(rule) Money is integer cents.')
    expect(brief?.markdown.endsWith(BRIEF_MARKER)).toBe(true)
  })

  test('a blocker brought back in the console takes the word Ready to merge off it at once', () => {
    const brief = buildMergeBrief({
      pr: 'a/b#1',
      reviews: [review('r1', 1, { loopVerdict: 'mergeable' })],
      findings: [finding('r1', 'wf_a')],
    })
    expect(brief?.verdict).toBe('needs_changes')
    expect(brief?.markdown).toContain('## Merge brief — Needs changes')
    expect(brief?.markdown).toContain('1 blocker open')
  })

  test('a handed-over PR says why and what still blocks', () => {
    const brief = buildMergeBrief({
      pr: 'a/b#1',
      reviews: [review('r1', 1), review('r2', 2), review('r3', 3, { loopVerdict: 'needs_human' })],
      findings: [
        finding('r1', 'wf_a'),
        finding('r2', 'wf_a'),
        finding('r3', 'wf_a', { doneWhen: 'verify rejects a foreign contact' }),
      ],
    })
    expect(brief?.humanReason).toBe('stalled')
    expect(brief?.markdown).toContain(
      'Handed over because two pushes in a row left the same blockers',
    )
    expect(brief?.markdown).toContain('done when verify rejects a foreign contact')
  })

  test('of more blockers than it lists, the critical one is in the list', () => {
    const others = Array.from({ length: 8 }, (_, at) => finding('r1', `wf_${at}`))
    const brief = buildMergeBrief({
      pr: 'a/b#1',
      reviews: [review('r1', 1, { loopVerdict: 'blocked' })],
      findings: [...others, finding('r1', 'wf_worst', { severity: 'critical' })],
    })
    expect(brief?.markdown).toContain('### Still blocking\n- **critical** Title wf_worst')
  })

  test('a review that could not read a file hands over and names it', () => {
    const brief = buildMergeBrief({
      pr: 'a/b#1',
      reviews: [review('r1', 1, { loopVerdict: 'needs_human', unreadFiles: ['src/big.ts'] })],
      findings: [],
    })
    expect(brief?.humanReason).toBe('unread')
    expect(brief?.unread).toEqual(['src/big.ts'])
    expect(brief?.markdown).toContain('Handed over because the reviewer could not read all of it.')
    expect(brief?.markdown).toContain('### Not read in full\n- `src/big.ts`')
  })

  test('a blocker a person settled is named as not checked, until it is open again', () => {
    const reviews = [
      review('r1', 1),
      review('r2', 2, {
        loopVerdict: 'mergeable',
        fixedSinceLastRound: ['wf_fixed'],
        withdrawnSinceLastRound: ['wf_wrong'],
      }),
    ]
    const findings = [
      finding('r1', 'wf_fixed'),
      finding('r1', 'wf_wrong'),
      finding('r1', 'wf_answered', { threadUrl: 'https://github.com/a/b/pull/1#discussion_r1' }),
      finding('r1', 'wf_small', { severity: 'low' }),
      finding('r1', 'wf_lowered'),
      finding('r2', 'wf_lowered', { severity: 'medium' }),
    ]
    const brief = buildMergeBrief({ pr: 'a/b#1', reviews, findings })
    expect(brief?.waived.map(({ title }) => title)).toEqual(['Title wf_answered'])
    expect(brief?.markdown).toContain(
      '### Not checked for a fix (a person answered, resolved or dismissed it)\n- **high** [Title wf_answered](https://github.com/a/b/pull/1#discussion_r1)',
    )
    const again = buildMergeBrief({
      pr: 'a/b#1',
      reviews: [...reviews, review('r3', 3)],
      findings: [...findings, finding('r3', 'wf_answered')],
    })
    expect(again?.open.map(({ title }) => title)).toEqual(['Title wf_answered'])
    expect(again?.waived).toEqual([])
  })

  test('one that only its conversation still names is named too, and none of them twice', () => {
    const brief = buildMergeBrief({
      pr: 'a/b#1',
      reviews: [
        review('r1', 1),
        review('r2', 2, {
          fixedSinceLastRound: ['wf_fixed'],
          withdrawnSinceLastRound: ['wf_wrong'],
        }),
      ],
      findings: [finding('r1', 'wf_answered'), finding('r2', 'wf_open')],
      dismissed: [finding('r2', 'wf_dismissed')],
      waived: waived('wf_fixed', 'wf_wrong', 'wf_answered', 'wf_open', 'wf_dismissed', 'wf_gone'),
    })
    expect(brief?.waived.map(({ title }) => title)).toEqual([
      'Title wf_gone',
      'Title wf_answered',
      'Title wf_dismissed',
    ])
    expect(brief?.markdown).toContain(
      '- **critical** [Title wf_gone](https://github.com/a/b/pull/1#discussion_r2) `src/otp.ts:9`\n',
    )
  })

  test('the files it kept coming back to are named, and a list with nothing in it is not', () => {
    const brief = buildMergeBrief({
      pr: 'a/b#1',
      reviews: [review('r1', 1), review('r2', 2, { loopVerdict: 'mergeable' })],
      findings: [
        finding('r1', 'wf_a', { severity: 'medium' }),
        finding('r1', 'wf_b'),
        finding('r1', 'wf_c', { file: 'src/sms.ts', severity: 'medium' }),
        finding('r2', 'wf_b', { severity: 'low' }),
      ],
    })
    expect(brief?.hotspots).toEqual([{ file: 'src/otp.ts', findings: 2 }])
    expect(brief?.markdown.match(/^### .+$/gm)).toEqual([
      '### Suggestions left (non-blocking)',
      '### Where to look',
    ])
  })

  test('a push that left nothing to read moves its round to the new head, listed once', () => {
    const brief = buildMergeBrief({
      pr: 'a/b#1',
      reviews: [
        review('r1', 1),
        review('r2', 2, { fixedSinceLastRound: ['wf_a'] }),
        review('r3', 2, { loopVerdict: 'mergeable', diffScope: 'delta' }),
      ],
      findings: [finding('r1', 'wf_a')],
    })
    expect(brief?.rounds).toMatchObject([
      { round: 1, fixed: [] },
      { round: 2, head: 'r3aaaaaaa', verdict: 'mergeable', fixed: ['Title wf_a'] },
    ])
  })

  test('a docs-only pass is no round of its own, but names the head and keeps what is open', () => {
    const brief = buildMergeBrief({
      pr: 'a/b#1',
      reviews: [
        review('r1', 1),
        review('r2', 2, { loopVerdict: 'mergeable', fixedSinceLastRound: ['wf_a'] }),
        review('r3', 2, { loopVerdict: 'mergeable', diffScope: 'docs' }),
      ],
      findings: [
        finding('r1', 'wf_a'),
        finding('r2', 'wf_s', { severity: 'low' }),
        finding('r3', 'wf_s', { severity: 'low' }),
      ],
    })
    expect(brief?.rounds.map((r) => r.round)).toEqual([1, 2])
    expect(brief?.markdown).toContain('`r3aaaaa` · round 2')
    expect(brief?.markdown).toContain('Title wf_s')
  })

  test('nor is one among reviews from before rounds had numbers, which are counted', () => {
    const brief = buildMergeBrief({
      pr: 'a/b#1',
      reviews: [
        review('r1', 1, { round: null }),
        review('r2', 1, { round: null, diffScope: 'docs' }),
        review('r3', 1, { round: null, fixedSinceLastRound: ['wf_a'] }),
      ],
      findings: [finding('r1', 'wf_a')],
    })
    expect(brief?.rounds).toMatchObject([
      { round: 1, fixed: [] },
      { round: 2, fixed: ['Title wf_a'] },
    ])
  })
})
