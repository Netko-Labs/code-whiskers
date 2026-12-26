import { describe, expect, test } from 'bun:test'
import type { AnsweredFinding, Finding, Review } from '@code-whiskers/whiskers-domain'
import { buildMergeBrief } from './build'
import { BRIEF_MARKER, LEFT_NO_TITLE } from './constants'
import type { BriefInput } from './types'

const review = (id: string, round: number, over: Partial<Review> = {}) =>
  ({
    id,
    headSha: `${id}aaaaaaa`,
    round,
    loopVerdict: 'needs_changes',
    fixedSinceLastRound: [],
    memoryApplied: [],
    answered: [],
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

/** One that people answered after the round that raised it. */
const answered = (reviewId: string, fingerprint: string, over: Partial<AnsweredFinding> = {}) =>
  finding(reviewId, fingerprint, {
    threadUrl: 'https://github.com/a/b/pull/1#discussion_r2',
    ...over,
  }) as AnsweredFinding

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
          memoryApplied: [{ kind: 'rule', body: 'No @deprecated calls.' }],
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
    expect(brief?.markdown).toContain('(rule) No `@deprecated` calls.')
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

  test('of a layer says what else merging it merges, but not of the lowest', () => {
    const said = (place: BriefInput['place']) =>
      buildMergeBrief({ pr: 'a/b#1', place, reviews: [review('r1', 1)], findings: [] })?.markdown
    const others = 'merging it also merges every open layer below it.'
    expect(said({ stack: 119, layer: 3 })).toContain(`This is layer 3 of stack #119: ${others}`)
    expect(said({ stack: 119, layer: null })).toContain(`This is in stack #119: ${others}`)
    expect(said({ stack: 119, layer: 1 })).not.toContain('stack')
    expect(said(null)).not.toContain('stack')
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

  test('one that was answered in the round that raised it is named too, with by whom, once', () => {
    const at = new Date('2026-12-24T09:00:00Z')
    const byAna = { answer: { how: 'resolved', by: 'ana', at } } as const
    const brief = buildMergeBrief({
      pr: 'a/b#1',
      reviews: [
        review('r1', 1, {
          answered: [
            answered('r1', 'wf_gone', { ...byAna, severity: 'critical', doneWhen: 'it has six' }),
            answered('r1', 'wf_small', { severity: 'low' }),
            answered('r1', 'wf_deleted', { answer: { how: 'gone', by: null, at } }),
            answered('r1', 'wf_open'),
          ],
        }),
        review('r2', 2, {
          answered: [answered('r2', 'wf_wrong'), answered('r2', 'wf_back')],
          withdrawnSinceLastRound: ['wf_wrong', 'wf_untitled'],
        }),
      ],
      findings: [finding('r1', 'wf_answered'), finding('r2', 'wf_open'), finding('r2', 'wf_back')],
      dismissed: [finding('r2', 'wf_dismissed')],
    })
    expect(brief?.waived.map(({ title }) => title)).toEqual([
      'Title wf_gone',
      'Title wf_answered',
      'Title wf_deleted',
      'Title wf_dismissed',
    ])
    expect(brief?.markdown).toMatch(/wf_gone.+9` \(resolved by `@ana`\) — done when it has six\n/)
    expect(brief?.markdown).toMatch(/wf_deleted.+9` \(comment deleted\)\n/)
    expect(brief?.markdown).toContain('- **high** Title wf_dismissed `src/otp.ts:9`\n')
    expect(brief?.open.map(({ title }) => title)).toEqual(['Title wf_back', 'Title wf_open'])
    expect(brief?.rounds.at(-1)?.withdrawn).toEqual(['Title wf_wrong', LEFT_NO_TITLE])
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

  test('a verdict that went over to another commit says what it rests on', () => {
    const summary =
      'The same change as in r1aaaaa, so it was not read again; that review still stands.'
    const said = (over: Partial<Review>) =>
      buildMergeBrief({
        pr: 'a/b#1',
        reviews: [review('r1', 1), review('r2', 1, { deltaFrom: 'r1aaaaaaa', summary, ...over })],
        findings: [],
      })?.markdown
    expect(said({ loopVerdict: 'mergeable' })).toContain(` · 0 blockers open\n\n${summary}\n`)
    const missed = 'Partial review — 1 of 2 sections could not be reviewed.\n'
    expect(said({ summary: `${missed}${summary}` })).toContain(`blockers open\n\n${summary}\n`)
    expect(said({ round: 2 })).not.toContain(summary)
    expect(said({ diffScope: 'docs' })).not.toContain(summary)
  })

  test('what a round fixed is not said to be when a rebase brought it back in that round', () => {
    const brief = buildMergeBrief({
      pr: 'a/b#1',
      reviews: [
        review('r1', 1),
        review('r2', 2, {
          fixedSinceLastRound: ['wf_a', 'wf_b'],
          withdrawnSinceLastRound: ['wf_c'],
        }),
        review('r3', 2, { deltaFrom: 'r2aaaaaaa' }),
      ],
      findings: [
        ...['wf_a', 'wf_b', 'wf_c'].map((id) => finding('r1', id)),
        ...['wf_a', 'wf_c', 'wf_d'].map((id) => finding('r3', id)),
      ],
    })
    expect(brief?.rounds.at(-1)).toMatchObject({ round: 2, fixed: ['Title wf_b'], withdrawn: [] })
    expect(brief?.markdown).toContain('1 fixed along the way · 3 blockers open')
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
