import { describe, expect, test } from 'bun:test'
import type { LoopReadiness } from '@code-whiskers/studio-domain'
import type { MergeVerdict } from './types'
import { globMatches, mergeRefusal, renderDigest } from './utils'

const REVIEW = {
  pr: 'acme/shop#41',
  head: 'abcdef1234567890',
  round: 2,
  verdict: 'needs_changes',
  blockers: [
    {
      id: 'wf_7c1e',
      file: 'src/a.ts',
      line: 12,
      severity: 'high',
      title: 'The token leaks into logs\nmore detail the digest drops',
      done_when: 'the logger redacts it and a test proves it',
      evidence: 'src/a.ts:12 logs the header',
      thread: 'https://github.com/acme/shop/pull/41#discussion_r1',
    },
  ],
  suggestions: [
    {
      id: 'wf_0a2b',
      file: 'README.md',
      line: null,
      severity: 'low',
      title: 'Name the new flag',
      done_when: 'n/a',
    },
  ],
}

describe('renderDigest', () => {
  test('a header line, then one line per blocker and per suggestion', () => {
    expect(renderDigest(REVIEW)).toBe(
      [
        'needs_changes · round 2 · abcdef1 · 1 blocker · 1 suggestion',
        '',
        'Blockers:',
        '- src/a.ts:12 · high · The token leaks into logs · done when the logger redacts it and a test proves it · id wf_7c1e',
        '',
        'Suggestions:',
        '- README.md · low · Name the new flag · id wf_0a2b',
      ].join('\n'),
    )
  })

  test('a review that read too little says so, and who can fill the gap', () => {
    const gap = { skipped: 2, total: 9, files: ['src/api.ts', 'a.ts', 'b.ts', 'c.ts'] }
    const partial = { ...REVIEW, blockers: [], suggestions: [] }
    expect(renderDigest({ ...partial, incomplete: { ...gap, reason: 'no_answer' } })).toBe(
      [
        'needs_changes · round 2 · abcdef1 · 0 blockers · 0 suggestions',
        'Incomplete: 2 of 9 sections could not be reviewed (src/api.ts, a.ts, b.ts and 1 more); push again or call request_review (on GitHub: @code-whiskers review).',
      ].join('\n'),
    )
    const long = { ...gap, reason: 'too_long', files: ['src/big.ts'] }
    expect(renderDigest({ ...partial, incomplete: long })).toContain(
      'Incomplete: src/big.ts was too long to read in full; another review would leave out the same, so a person has to read it. They may then list it as not reviewed under Repositories in the console and press Re-run on the check: their decision, not yours.',
    )
    const unlisted = { ...long, files: ['files past the first 3,000'] }
    expect(renderDigest({ ...partial, incomplete: unlisted })).toEndWith('has to read it.')
    const both = { ...long, files: ['src/big.ts', 'src/huge.ts'] }
    expect(renderDigest({ ...partial, incomplete: both })).toContain(
      'Incomplete: src/big.ts, src/huge.ts were too long to read in full;',
    )
    const cut = { ...gap, reason: 'no_answer', more_files: 2_950 }
    expect(renderDigest({ ...partial, incomplete: cut })).toContain(
      '(src/api.ts, a.ts, b.ts and 2951 more)',
    )
  })

  test('what else the review went without stands above the findings', () => {
    const remarks = ['Not reviewed, as set under Repositories in CodeWhiskers: `src/schema.ts`.']
    const [head, said, , title] = renderDigest({ ...REVIEW, remarks }).split('\n')
    expect([head, said, title]).toEqual([
      'needs_changes · round 2 · abcdef1 · 1 blocker · 1 suggestion',
      ...remarks,
      'Blockers:',
    ])
  })

  test('a blocker of an earlier round says what is still missing, or that nobody could tell', () => {
    const [blocker] = REVIEW.blockers
    const digest = renderDigest({
      ...REVIEW,
      blockers: [
        { ...blocker, still_missing: 'src/b.ts:4 logs the header too' },
        { ...blocker, id: 'wf_9d3f', not_checked: 'the model did not answer in time' },
      ],
      fixed_since_last_round: ['wf_11', 'wf_12'],
      withdrawn_since_last_round: ['wf_13'],
    })
    expect(digest).toContain(' · still missing: src/b.ts:4 logs the header too · id wf_7c1e')
    expect(digest).toContain(' · not checked again: the model did not answer in time · id wf_9d3f')
    expect(digest.split('\n').slice(1, 3)).toEqual([
      '1 blocker could not be checked again: call request_review if the fix is in this commit already.',
      'Since the last round: 2 fixed (wf_11, wf_12), 1 withdrawn (wf_13).',
    ])
  })

  test('a suggestion that was disputed says why it stands', () => {
    const [suggestion] = REVIEW.suggestions
    const disputed = { ...suggestion, still_missing: 'src/b.ts:4 logs the header too' }
    expect(renderDigest({ ...REVIEW, suggestions: [disputed] })).toContain(
      ' · still missing: src/b.ts:4 logs the header too · id',
    )
  })

  test('once a person has it, an agent is not sent for a review it would be refused', () => {
    const [blocker] = REVIEW.blockers
    const digest = renderDigest({
      ...REVIEW,
      verdict: 'needs_human',
      blockers: [{ ...blocker, not_checked: 'the model did not answer in time' }],
      incomplete: { skipped: 2, total: 9, files: ['src/api.ts'], reason: 'no_answer' },
    })
    expect(digest).not.toContain('request_review')
    expect(digest.split('\n').slice(1, 3)).toEqual([
      'Incomplete: 2 of 9 sections could not be reviewed (src/api.ts); a person can ask for another review on GitHub (@code-whiskers review).',
      '1 blocker could not be checked again: a person can ask for another review on GitHub (@code-whiskers review).',
    ])
  })

  test('an instance with an App of its own is called by that name', () => {
    const [blocker] = REVIEW.blockers
    const digestOf = (verdict: string) =>
      renderDigest({
        ...REVIEW,
        verdict,
        blockers: [{ ...blocker, not_checked: 'the model did not answer in time' }],
        incomplete: { skipped: 2, total: 9, files: ['src/api.ts'], reason: 'no_answer' },
        bot_handle: 'acme-cat',
      })
    expect(digestOf('needs_changes')).toContain(
      'push again or call request_review (on GitHub: @acme-cat review).',
    )
    expect(digestOf('needs_human').match(/on GitHub \(@acme-cat review\)/g)).toHaveLength(2)
  })

  test('a clean review is one line', () => {
    expect(renderDigest({ ...REVIEW, verdict: 'mergeable', blockers: [], suggestions: [] })).toBe(
      'mergeable · round 2 · abcdef1 · 0 blockers · 0 suggestions',
    )
  })
})

describe('globMatches', () => {
  test.each([
    'app/[slug]/page.tsx',
    'app/(shop)/cart/[id]/page.tsx',
    'pages/[...all].vue',
    'src/{legacy}/a.ts',
    'src/routes/$issueId.tsx',
  ])('a note saved on %s is found for that file', (file) => {
    expect(globMatches([file], ['README.md', file])).toBe(true)
    expect(globMatches([file], ['README.md', `${file}.bak`])).toBe(false)
  })

  test('globs keep their meaning, also below a folder with brackets in its name', () => {
    expect(globMatches(['app/[slug]/**'], ['app/[slug]/edit/page.tsx'])).toBe(true)
    expect(globMatches(['app/{shop,blog}/[id]/*.tsx'], ['app/blog/[id]/page.tsx'])).toBe(true)
    expect(globMatches(['src/[ab].ts'], ['src/b.ts'])).toBe(true)
    expect(globMatches(['src/[ab].ts'], ['src/c.ts'])).toBe(false)
  })

  test('the name of a folder is everything in it, however it is written', () => {
    for (const folder of ['src/billing', 'src/billing/', '/src/billing/**', './src/billing']) {
      expect(globMatches([folder], ['src/billing/eu/vat.ts'])).toBe(true)
      expect(globMatches([folder], ['src/billing-old/vat.ts'])).toBe(false)
    }
    expect(globMatches(['app/[slug]'], ['app/[slug]/edit/page.tsx'])).toBe(true)
    expect(globMatches(['src/*'], ['src/billing/vat.ts'])).toBe(false)
  })

  test('a file is the same one with ./ in front', () => {
    expect(globMatches(['src/billing'], ['./src/billing/vat.ts'])).toBe(true)
    expect(globMatches(['src/billing'], ['/src/billing/vat.ts'])).toBe(true)
  })

  test('a note for everywhere, or a question without files, matches', () => {
    expect(globMatches([], ['src/a.ts'])).toBe(true)
    expect(globMatches(['**'], ['src/a.ts'])).toBe(true)
    expect(globMatches(['src/a.ts'], [])).toBe(true)
  })
})

const READY: LoopReadiness = {
  head: 'abcdef1',
  isReady: true,
  isOpen: true,
  verdict: 'mergeable',
  ci: 'green',
  isCurrentHead: true,
}

function verdict(patch: Partial<MergeVerdict>): MergeVerdict {
  return {
    pr: 'acme/shop#41',
    readiness: READY,
    isAgentMergeAllowed: true,
    mayMerge: true,
    reason: 'mergeable',
    ...patch,
  }
}

describe('mergeRefusal', () => {
  test('mergeable where agents may merge goes ahead', () => {
    expect(mergeRefusal(verdict({}), false)).toBeNull()
  })

  test('a human merges where agents may not, auto or not', () => {
    expect(mergeRefusal(verdict({ isAgentMergeAllowed: false }), true)).toBe(
      'a person merges in this repository',
    )
  })

  test('not ready: refused with the reason, unless auto-merge may wait for it', () => {
    const waiting = verdict({
      mayMerge: false,
      reason: 'the latest push has not been reviewed yet',
      readiness: { ...READY, isReady: false, isCurrentHead: false },
    })
    expect(mergeRefusal(waiting, false)).toBe('the latest push has not been reviewed yet')
    expect(mergeRefusal(waiting, true)).toBeNull()
    expect(mergeRefusal(verdict({ mayMerge: false, readiness: null }), true)).toBeNull()
  })

  test('auto-merge never starts once the review handed the PR to a human', () => {
    const handed = verdict({
      mayMerge: false,
      readiness: { ...READY, isReady: false, verdict: 'needs_human' },
    })
    expect(mergeRefusal(handed, true)).toBe('the review handed this pull request to a person')
  })

  test('auto-merge does not start over red CI: GitHub waits for the required checks only', () => {
    const readiness: LoopReadiness = {
      ...READY,
      isReady: false,
      isCurrentHead: false,
      ci: 'failing',
      failingChecks: ['e2e'],
    }
    const red = verdict({ mayMerge: false, reason: 'the newest push is being reviewed', readiness })
    expect(mergeRefusal(red, true)).toBe('CI is failing: e2e')
    const running = { ...red, readiness: { ...readiness, ci: 'pending' as const } }
    expect(mergeRefusal(running, true)).toBeNull()
  })
})
