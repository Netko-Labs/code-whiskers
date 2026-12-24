import { describe, expect, test } from 'bun:test'
import type { ContractFinding } from '@code-whiskers/whiskers-domain'
import type { ThreadRoot } from '../review/github'
import { REACTION_HINT, renderFinding, renderFindingMarker } from '../review/render'
import { MAX_DIFF_CHARS } from './constants'
import { diffAbout, proposalPrompt, suggestionPrompt } from './prompt'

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
  body: `${renderFinding(finding)}\n\n${REACTION_HINT}${renderFindingMarker(finding)}`,
  author: 'code-whiskers[bot]',
  finding: finding.title,
  ...over,
})
const request = { author: 'ana', body: '@code-whiskers fix' }
const section = (file: string, line = 'added') =>
  `diff --git a/${file} b/${file}\n--- a/${file}\n+++ b/${file}\n@@ -1,0 +1,1 @@\n+${line}\n`
const DIFF = section('src/a.ts') + section('src/cart.ts')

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

  test('on lines that changed since: the finding, no numbers, its file first in the diff', () => {
    const prompt = proposalPrompt({
      thread: thread({ isOutdated: true }),
      open: [],
      diff: DIFF,
      request,
    })
    expect(prompt).toContain(finding.title)
    expect(prompt).not.toContain('src/cart.ts:11')
    expect(prompt.indexOf('b/src/cart.ts')).toBeLessThan(prompt.indexOf('b/src/a.ts'))
  })

  test('on the pull request: every open finding', () => {
    const open: ContractFinding[] = [
      {
        id: 'wf_0a1b2c',
        since_round: 1,
        file: 'src/cart.ts',
        line: 11,
        severity: 'high',
        title: finding.title,
        done_when: finding.doneWhen,
        evidence: finding.evidence,
        thread: null,
      },
    ]
    const prompt = proposalPrompt({ thread: null, open, diff: DIFF, request })
    expect(prompt).toContain(
      '- high · src/cart.ts:11 · Totals skip the last item\n  done when every item is in the total\n  quotes: items.slice(1)',
    )
    expect(prompt.indexOf('b/src/cart.ts')).toBeLessThan(prompt.indexOf('b/src/a.ts'))
  })
})

test('a diff too long to show whole still shows the file it is about', () => {
  const long = section('src/a.ts', 'x'.repeat(MAX_DIFF_CHARS)) + section('src/cart.ts')
  const shown = diffAbout(long, ['src/cart.ts'])
  expect(shown).toStartWith('diff --git a/src/cart.ts')
  expect(shown).toHaveLength(MAX_DIFF_CHARS)
})
