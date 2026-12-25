import { describe, expect, test } from 'bun:test'
import type { ContractFinding } from '@code-whiskers/whiskers-domain'
import type { ThreadRoot } from '../review/github'
import { renderFindingComment } from '../review/render'
import { REQUEST_BODY_LIMIT } from './constants'
import { proposalPrompt, suggestionPrompt } from './prompt'

const finding = {
  file: 'src/cart.ts',
  line: 11,
  severity: 'high' as const,
  category: 'bug' as const,
  title: 'Totals skip the last item',
  body: 'The first item is sliced away.',
  suggestion: 'Drop the slice.',
  evidence: 'items.slice(1)',
  doneWhen: 'every item is in the total',
  fingerprint: 'wf_0a1b2c',
  sinceRound: 1,
}
const thread = (over: Partial<ThreadRoot> = {}): ThreadRoot => ({
  id: 7,
  path: finding.file,
  startLine: null,
  line: finding.line,
  isOutdated: false,
  body: renderFindingComment(finding),
  author: 'code-whiskers[bot]',
  finding: finding.title,
  ...over,
})
const request = { author: 'ana', body: '@code-whiskers fix' }
const CHANGES = 'Changed files, shown below (1):\n- src/cart.ts (+1 −0)\n'

describe('what the model is told to fix', () => {
  test('on a finding: all of it, where it is and the code there', () => {
    const prompt = suggestionPrompt({ thread: thread(), excerpt: '11: items.slice(1)', request })
    for (const told of [
      finding.title,
      finding.body,
      finding.suggestion,
      finding.doneWhen,
      'src/cart.ts:11',
      'Lines to replace: 11-11',
      '11: items.slice(1)',
      '@code-whiskers fix',
    ]) {
      expect(prompt).toContain(told)
    }
    expect(prompt).not.toContain('<!--')
    expect(prompt).not.toContain('React')
  })

  test('on a remark over several lines: their range', () => {
    const remark = thread({ startLine: 9, line: 12, author: 'ben', body: 'Extract this.' })
    const prompt = suggestionPrompt({ thread: remark, excerpt: '', request })
    expect(prompt).toContain('raised by ben on src/cart.ts:9-12:\nExtract this.')
    expect(prompt).toContain('Lines to replace: 9-12')
  })

  test('on lines that changed since: the finding, no numbers, and the changes', () => {
    const prompt = proposalPrompt({
      thread: thread({ isOutdated: true }),
      open: [],
      changes: CHANGES,
      request,
    })
    expect(prompt).toContain(finding.title)
    expect(prompt).not.toContain('src/cart.ts:11')
    expect(prompt).toContain(CHANGES)
  })

  const contracted = (over: Partial<ContractFinding> = {}): ContractFinding => ({
    id: 'wf_0a1b2c',
    since_round: 1,
    file: 'src/cart.ts',
    line: 11,
    severity: 'high',
    title: finding.title,
    done_when: finding.doneWhen,
    evidence: finding.evidence,
    explanation: `${finding.body}\nSee the cart.`,
    proposed_fix: finding.suggestion,
    thread: null,
    ...over,
  })

  test('on the pull request: every open finding, with why it is one and what was proposed', () => {
    const plain = contracted({ line: 12, explanation: undefined, proposed_fix: undefined })
    const open = [contracted(), plain]
    const prompt = proposalPrompt({ thread: null, open, changes: CHANGES, request })
    expect(prompt).toContain(
      `- high · src/cart.ts:11 · Totals skip the last item
  done when every item is in the total
  quotes: items.slice(1)
  why: The first item is sliced away.
  See the cart.
  proposed: Drop the slice.
- high · src/cart.ts:12 · Totals skip the last item
  done when every item is in the total
  quotes: items.slice(1)

`,
    )
    expect(prompt).toContain(CHANGES)
  })

  test('on the pull request: a long explanation leaves the others theirs, and the prompt its size', () => {
    const long = contracted({ explanation: 'and so on '.repeat(5_000) })
    const open = [...Array.from({ length: 9 }, () => long), contracted()]
    const prompt = proposalPrompt({ thread: null, open, changes: CHANGES, request })
    expect(prompt).toContain('See the cart.\n  proposed: Drop the slice.')
    expect(prompt.length).toBeLessThan(REQUEST_BODY_LIMIT + open.length * 200 + 500)
  })
})
