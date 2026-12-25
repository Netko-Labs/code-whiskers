import { describe, expect, test } from 'bun:test'
import type { LlmFinding, LlmReview, ReviewContract } from '@code-whiskers/whiskers-domain'
import { buildCheckOutput } from '../src/review/check-run'
import type { CheckOutput } from '../src/review/github'
import type { ReviewReport } from '../src/review/render'

const TARGET = { owner: 'o', repo: 'r', headSha: 'abc1234' }
const report = (review: LlmReview): ReviewReport => ({
  review,
  model: 'test/model',
  coverage: { reviewed: 1, total: 1, unread: [] },
})
const contractIn = ({ text }: CheckOutput): ReviewContract | null =>
  JSON.parse(text?.match(/```json\n([\s\S]+)\n```/)?.[1] ?? 'null')
const contract = (patch: Partial<ReviewContract> = {}): ReviewContract => ({
  pr: 'o/r#1',
  head: 'abc1234',
  round: 1,
  verdict: 'mergeable',
  blockers: [],
  suggestions: [],
  fixed_since_last_round: [],
  ...patch,
})

const finding = (severity: LlmFinding['severity'], line: number | null = 10): LlmFinding => ({
  file: 'src/app.ts',
  line,
  severity,
  category: 'bug',
  title: 'a finding',
  body: 'details',
  suggestion: null,
  evidence: '',
})

describe('buildCheckOutput', () => {
  test('clean approval', () => {
    const output = buildCheckOutput(
      report({ findings: [], summary: 'All good.', verdict: 'approve' }),
      TARGET,
      contract(),
    )
    expect(output.title).toBe('Ready to merge — round 1 · no findings')
    expect(output.summary).toContain('- All good.')
    expect(output.annotations).toEqual([])
  })

  test('the loop verdict leads the title, with the severity breakdown', () => {
    const output = buildCheckOutput(
      report({
        findings: [finding('critical'), finding('high'), finding('low')],
        summary: 'Blocking issues.',
        verdict: 'request_changes',
      }),
      TARGET,
      contract({ verdict: 'blocked', round: 2, fixed_since_last_round: ['wf_19ab00'] }),
    )
    expect(output.title).toBe('Blocked — round 2 · 1 critical, 1 high, 1 low')
    expect(output.summary).toStartWith(
      '**Blocked** (`blocked`) · round 2 · 0 open blockers · 1 fixed since last round',
    )
    expect(output.annotations.map((a) => a.annotation_level)).toEqual([
      'failure',
      'failure',
      'notice',
    ])
    expect(output.annotations[0]?.start_line).toBe(10)
  })

  test('the contract rides in text as a fenced JSON block', () => {
    const sent = contract({ verdict: 'needs_changes' })
    const output = buildCheckOutput(
      report({ findings: [], summary: 's', verdict: 'request_changes' }),
      TARGET,
      sent,
    )
    expect(contractIn(output)).toEqual(sent)
  })

  describe('a contract longer than GitHub takes in a check', () => {
    const entry = (i: number, severity: LlmFinding['severity'] = 'high') => ({
      id: `wf_${i}`,
      since_round: 1,
      file: 'src/app.ts',
      line: i + 1,
      severity,
      title: 't'.repeat(200),
      done_when: 'd'.repeat(300),
      evidence: 'e'.repeat(200),
      thread: null,
    })
    const entries = (count: number, severity?: LlmFinding['severity']) =>
      Array.from({ length: count }, (_, i) => entry(i, severity))
    const checkOf = (patch: Partial<ReviewContract>) =>
      buildCheckOutput(
        report({ findings: [], summary: 's', verdict: 'request_changes' }),
        TARGET,
        contract({ verdict: 'needs_changes', ...patch }),
      )

    test('goes without its suggestions, and says so', () => {
      const blockers = entries(40)
      const output = checkOf({ blockers, suggestions: entries(60, 'low') })
      expect(contractIn(output)).toMatchObject({ blockers, suggestions: [] })
      expect(output.text).toEndWith(
        'Left out to fit in a check: 60 suggestions. `get_findings` and the CodeWhiskers console have everything.',
      )
    })

    test('then without the blockers that weigh least, and without no more than it must', () => {
      const blockers = entries(900)
      const output = checkOf({ blockers, suggestions: entries(1, 'low') })
      const { length } = output.text ?? ''
      expect(length).toBeLessThanOrEqual(65_535)
      expect(length).toBeGreaterThan(55_000)
      const told = contractIn(output)?.blockers ?? []
      expect(told).toEqual(blockers.slice(0, told.length))
      expect(output.text).toContain(
        `Left out to fit in a check: ${900 - told.length} blockers, 1 suggestion.`,
      )
    })
  })

  test('files too long to read are counted, also those the contract does not name', () => {
    const files = Array.from({ length: 50 }, (_, i) => `src/${i}.sql`)
    const incomplete = {
      skipped: 90,
      total: 120,
      reason: 'too_long' as const,
      files,
      more_files: 10,
    }
    const output = buildCheckOutput(
      report({ findings: [], summary: 's', verdict: 'comment' }),
      TARGET,
      contract({ verdict: 'needs_human', incomplete }),
    )
    expect(output.title).toContain(' · 60 files not read in full · ')
  })

  test('findings without a line are excluded from annotations', () => {
    const output = buildCheckOutput(
      report({
        findings: [finding('medium', null), finding('medium')],
        summary: 's',
        verdict: 'approve',
      }),
      TARGET,
      contract(),
    )
    expect(output.annotations).toHaveLength(1)
  })
})
