import { describe, expect, test } from 'bun:test'
import type { LlmFinding, LlmReview } from '@code-whiskers/whiskers-domain'
import { partialSummary } from '../src/review/coverage'
import {
  type ReviewReport,
  renderFailureComment,
  renderFinding,
  renderReviewBody,
  summaryLines,
} from '../src/review/render'

const TARGET = { owner: 'acme', repo: 'api', headSha: 'deadbeef' }

const finding = (overrides: Partial<LlmFinding> = {}): LlmFinding => ({
  file: 'src/auth.ts',
  line: 12,
  severity: 'medium',
  category: 'bug',
  title: 'A finding',
  body: 'What breaks.',
  suggestion: null,
  evidence: '',
  ...overrides,
})

const report = (
  review: Partial<LlmReview>,
  coverage: Partial<ReviewReport['coverage']> = {},
): ReviewReport => ({
  review: { findings: [], summary: '', verdict: 'approve', ...review },
  model: 'openai/gpt-6-luna',
  coverage: { reviewed: 1, total: 1, unread: [], ...coverage },
})

const EMOJI = /\p{Extended_Pictographic}/u

describe('renderReviewBody', () => {
  test('clean approval is a verdict, what changed, and a footer', () => {
    const body = renderReviewBody(report({ summary: 'Adds retries.' }), TARGET)
    expect(body).toBe(
      '**Approved** · no findings\n\n**What this changes**\n\n- Adds retries.\n\n<sub>CodeWhiskers · openai/gpt-6-luna</sub>',
    )
  })

  test('blocking rows come first and link to the head commit', () => {
    const body = renderReviewBody(
      report({
        verdict: 'request_changes',
        findings: [
          finding({ severity: 'medium', title: 'Slow loop' }),
          finding({ severity: 'critical', title: 'SQL injection', file: 'src/db.ts', line: 3 }),
        ],
      }),
      TARGET,
    )
    expect(body.startsWith('**Changes requested** · 1 blocking, 2 findings across 2 files')).toBe(
      true,
    )
    expect(body.indexOf('SQL injection')).toBeLessThan(body.indexOf('Slow loop'))
    expect(body).toContain(
      '[`src/db.ts:3`](https://github.com/acme/api/blob/deadbeef/src/db.ts#L3 "src/db.ts")',
    )
  })

  test('approval with findings says none are blocking', () => {
    const body = renderReviewBody(report({ findings: [finding()] }), TARGET)
    expect(body.split('\n')[0]).toBe('**Approved** · 1 finding across 1 file, none blocking')
  })

  test('a pipe or newline in a title cannot break the table', () => {
    const body = renderReviewBody(report({ findings: [finding({ title: 'a | b\nc' })] }), TARGET)
    expect(body).toContain('| a \\| b c |')
  })

  test('low-severity notes are collapsed, not in the main table', () => {
    const body = renderReviewBody(
      report({ findings: [finding({ severity: 'low', title: 'Nit' })] }),
      TARGET,
    )
    expect(body).toContain('<summary>1 low-severity note</summary>')
    expect(body.indexOf('| Severity')).toBeGreaterThan(body.indexOf('<details>'))
  })

  test('findings GitHub cannot anchor get full detail in a collapsed block', () => {
    const lost = finding({ line: null, title: 'Outside the diff', file: 'README.md' })
    const body = renderReviewBody(report({ findings: [lost] }), TARGET, [lost])
    expect(body).toContain('<summary>1 finding not on the diff</summary>')
    expect(body).toContain(
      '[`README.md`](https://github.com/acme/api/blob/deadbeef/README.md "README.md")',
    )
    expect(body).toContain('**Medium · bug** — Outside the diff')
  })

  test('more findings off the diff than GitHub takes: the lightest are left out, and it says so', () => {
    const lost = Array.from({ length: 120 }, (_, at) =>
      finding({ line: null, body: 'x'.repeat(900), severity: at === 119 ? 'critical' : 'medium' }),
    )
    const body = renderReviewBody(report({ findings: lost }), TARGET, lost)
    const shown = body.match(/x{900}/g)?.length ?? 0
    expect(body.length).toBeLessThan(65_000)
    expect(shown).toBeGreaterThan(40)
    expect(body).toContain('<summary>120 findings not on the diff</summary>')
    expect(body).toContain('**Critical · bug** — A finding')
    expect(body).toContain(`Plus ${120 - shown} more in the CodeWhiskers console.\n\n</details>`)
    expect(body).toEndWith('<sub>CodeWhiskers · openai/gpt-6-luna</sub>')
  })

  test('a partial review names what it did not read, once, and who has to', () => {
    const unread = [{ file: 'src/big.ts', reason: 'too_long' as const }]
    const coverage = { reviewed: 7, total: 9, unread }
    const body = renderReviewBody(
      report({ summary: partialSummary('Adds retries.', coverage), verdict: 'comment' }, coverage),
      TARGET,
    )
    expect(body).toStartWith('**Reviewed in part**')
    expect(body).toContain(
      '\n\n_Not read in full: `src/big.ts` (too long). Everything here covers the rest; a person has to read what is missing, then list it as not reviewed under [Repositories](https://studio.localhost/console/repositories) in CodeWhiskers and press Re-run on the check._',
    )
    expect(body).toContain('**What this changes**\n\n- Adds retries.')
    expect(body.match(/Not read in full/g)).toHaveLength(1)
  })

  test('a section the model never answered for says how to get it read', () => {
    const unread = [{ file: 'src/api.ts', reason: 'failed' as const }]
    const body = renderReviewBody(report({}, { reviewed: 7, total: 9, unread }), TARGET)
    expect(body).toContain(
      '_2 of 9 sections could not be reviewed. Not read in full: `src/api.ts` (no answer from the model). Everything here covers the rest; push again or comment `@code-whiskers review` to get it read._',
    )
  })

  test('team rules nobody checked are named, one line each', () => {
    const rules = (...bodies: string[]) => bodies.map((body) => ({ kind: 'rule', body }))
    const skippedNotes = rules('No @deprecated calls.', 'Never log a token.\n\nNot even hashed.')
    const body = renderReviewBody({ ...report({}), skippedNotes }, TARGET)
    expect(body).toContain('<summary>2 team rules did not fit and were not checked</summary>')
    expect(body).toContain('- No `@deprecated` calls.\n- Never log a token. Not even hashed.\n')
    const many = rules(...Array.from({ length: 12 }, (_, at) => `Rule ${at}.`))
    const long = renderReviewBody({ ...report({}), skippedNotes: many }, TARGET)
    expect(long).toContain('- Plus 2 more.')
    expect(renderReviewBody({ ...report({}), skippedNotes: [] }, TARGET)).not.toContain('did not')
  })

  test('a finding the team silenced may come back when its note was not read: it says so', () => {
    const skippedNotes = [
      { kind: 'dont_flag', body: 'Apple Wallet scales icons.' },
      { kind: 'lesson', body: 'OTP must check the owner.' },
      { kind: 'context', body: 'jobs/ runs on a cron.' },
    ]
    const body = renderReviewBody({ ...report({}), skippedNotes }, TARGET)
    expect(body).toContain(
      '<summary>1 “do not flag” note did not fit, so what it silences may come back</summary>\n\n- Apple Wallet scales icons.\n',
    )
    expect(body).toContain('<sub>2 more notes from team memory did not fit</sub>')
    expect(body).not.toContain('OTP must check')
  })

  test('long tables and long change lists are capped', () => {
    const many = Array.from({ length: 30 }, (_, i) => finding({ title: `F${i}` }))
    const summary = Array.from({ length: 12 }, (_, i) => `Change ${i}.`).join('\n')
    const body = renderReviewBody(report({ findings: many, summary }), TARGET)
    expect(body).toContain('Plus 5 more, on the diff or in the CodeWhiskers console.')
    expect(body).toContain('- Plus 4 more sections.')
  })

  test('never emits emoji', () => {
    const body = renderReviewBody(
      report(
        { verdict: 'request_changes', findings: [finding({ severity: 'high' })] },
        { reviewed: 1, total: 2 },
      ),
      TARGET,
    )
    expect(EMOJI.test(body)).toBe(false)
  })
})

test('the where column shows the last two path segments, the link keeps the full path', () => {
  const body = renderReviewBody(
    report({ findings: [finding({ file: 'packages/a/src/review/index.ts', line: 7 })] }),
    TARGET,
  )
  expect(body).toContain(
    '[`review/index.ts:7`](https://github.com/acme/api/blob/deadbeef/packages/a/src/review/index.ts#L7 "packages/a/src/review/index.ts")',
  )
})

test('a # or a ? in a path does not end the link early', () => {
  const body = renderReviewBody(
    report({ findings: [finding({ file: 'src/C#/what?.cs', line: 7 })] }),
    TARGET,
  )
  expect(body).toContain('/blob/deadbeef/src/C%23/what%3F.cs#L7 "src/C#/what?.cs")')
})

test('a quote or a pipe in a name breaks neither its link nor the row it stands in', () => {
  const rowOf = (file: string) => {
    const body = renderReviewBody(report({ findings: [finding({ file, line: 7 })] }), TARGET)
    return body.split('\n').find((line) => line.startsWith('| Medium'))
  }
  expect(rowOf('src/say "hi".ts')).toBe(
    '| Medium | [`src/say "hi".ts:7`](https://github.com/acme/api/blob/deadbeef/src/say%20%22hi%22.ts#L7 "src/say \\"hi\\".ts") | A finding |',
  )
  expect(rowOf('src/a|b.ts')).toBe(
    '| Medium | [`src/a\\|b.ts:7`](https://github.com/acme/api/blob/deadbeef/src/a%7Cb.ts#L7 "src/a\\|b.ts") | A finding |',
  )
})

describe('renderFinding', () => {
  test('severity and category lead, fix is its own line', () => {
    expect(renderFinding(finding({ suggestion: 'Use a parameter.' }))).toBe(
      '**Medium · bug** — A finding\n\nWhat breaks.\n\n**Fix** — Use a parameter.',
    )
  })

  test('a multi-line suggestion becomes a code block', () => {
    const text = renderFinding(finding({ suggestion: 'a()\nb()' }))
    expect(text).toContain('**Fix**\n\n```\na()\nb()\n```')
  })

  test('a suggestion the model fenced itself ends where its fence does', () => {
    const text = renderFinding(
      finding({ severity: 'high', suggestion: '```ts\nlock()\n```', doneWhen: 'it is locked' }),
    )
    expect(Bun.markdown.html(text)).toEndWith(
      '<p><strong>Fix</strong></p>\n<pre><code class="language-ts">lock()\n</code></pre>\n<p><em>Done when it is locked</em></p>\n',
    )
  })

  test('its fix is no commit over the line it is on, and keeps its types', () => {
    const fixOf = (suggestion: string) => renderFinding(finding({ suggestion })).split('**Fix**')[1]
    const code = 'Lock first:\n```suggestion\nlock()\n```'
    expect(fixOf(code)).toBe(' — Lock first:\n```\nlock()\n```')
    expect(fixOf('Return Promise<void>.')).toBe(' — Return `Promise<void>`.')
    expect(fixOf('const a: Promise<void> =\n  load()')).toBe(
      '\n\n```\nconst a: Promise<void> =\n  load()\n```',
    )
  })

  test('an empty body is dropped rather than leaving a blank paragraph', () => {
    expect(renderFinding(finding({ body: '' }))).toBe('**Medium · bug** — A finding')
  })
})

describe('summaryLines', () => {
  test('strips list markers, blanks and exact repeats', () => {
    expect(summaryLines('- Adds retries.\n\n* Adds retries.\nFixes the cache.')).toEqual([
      'Adds retries.',
      'Fixes the cache.',
    ])
  })
})

describe('renderFailureComment', () => {
  test('quotes every line of the error, guesses no cause, and names both ways to ask again', () => {
    expect(renderFailureComment('abcdef123', 'one\ntwo')).toBe(
      '**Review failed** on `abcdef1`\n\n> one\n> two\n\nComment `@code-whiskers review`, or press Re-run on the check, to review this push again.',
    )
  })
})
