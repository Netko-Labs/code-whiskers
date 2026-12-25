import { expect, test } from 'bun:test'
import type { LlmFinding } from '@code-whiskers/whiskers-domain'
import { buildFixReply } from '../src/fix/utils'
import { inert, renderReviewBody } from '../src/review/render'
import { isSameFinding } from '../src/review/settle/similar'
import { repairJsonText } from '../src/shared/llm'

// A model that gets stuck writes one sign until its answer is full.
const LENGTH = 100_000
const stuckOn = (sign: string) => sign.repeat(LENGTH / sign.length)

/** Read again from every sign on, each of these takes seconds: the one thread all reviews share. */
function isReadAtOnce(read: () => unknown): boolean {
  const startedAt = performance.now()
  read()
  return performance.now() - startedAt < 500
}

test.each(['`', '~', '<!--', '<a ', '@a('])('stuck on %p in what it says', (sign) => {
  expect(isReadAtOnce(() => inert(stuckOn(sign)))).toBe(true)
})

test('stuck on blank lines behind an object, in a fence it never closed', () => {
  const answer = `\`\`\`json\n{"a":1}${stuckOn('\n')}`
  expect(isReadAtOnce(() => repairJsonText(answer))).toBe(true)
  expect(repairJsonText(answer)).toBe('{"a":1}')
})

test('stuck on blanks in a title, which a table shows', () => {
  const finding: LlmFinding = {
    file: 'src/a.ts',
    line: 1,
    severity: 'high',
    category: 'bug',
    title: `One${stuckOn(' ')}row`,
    body: 'It breaks.',
    suggestion: null,
    evidence: '',
  }
  const report = {
    review: { findings: [finding], summary: '', verdict: 'request_changes' as const },
    model: 'a/model',
    coverage: { reviewed: 1, total: 1, unread: [] },
  }
  const target = { owner: 'acme', repo: 'api', headSha: 'deadbeef' }
  expect(isReadAtOnce(() => renderReviewBody(report, target))).toBe(true)
})

test('stuck on blank lines in the middle of a fix', () => {
  const fix = { explanation: 'Lock first.', suggestion: `lock()${stuckOn('\n')}save()` }
  expect(isReadAtOnce(() => buildFixReply(fix, true))).toBe(true)
})

test('stuck on one letter in two titles that are held against each other', () => {
  const claim = (word: string, line: number) => ({
    file: 'src/a.ts',
    line,
    title: `${word} reads one row too many ${stuckOn('a')}`,
  })
  expect(isReadAtOnce(() => isSameFinding(claim('load', 3), claim('save', 90)))).toBe(true)
})
