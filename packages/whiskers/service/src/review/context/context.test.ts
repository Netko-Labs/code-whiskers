import { describe, expect, test } from 'bun:test'
import type { Finding } from '@code-whiskers/whiskers-domain'
import type { PrConversation } from '../github'
import type { PriorThread } from '../types'
import { buildPrContext } from './context'
import type { PrContextInput } from './types'

const EMPTY: PrConversation = { verdicts: [], discussion: [], inline: [] }

const about = (over: Partial<PrContextInput>) =>
  buildPrContext({ reviewCount: 1, conversation: EMPTY, botHandle: 'cw', ...over })

const finding = (over: Partial<Finding> = {}): Finding =>
  ({
    id: 'f1',
    reviewId: 'r1',
    file: 'src/a.ts',
    line: 12,
    severity: 'high',
    category: 'bug',
    title: 'Unbounded retry',
    body: '',
    suggestion: null,
    evidence: '',
    createdAt: new Date(),
    ...over,
  }) as Finding

const thread = (title: string, over: Partial<PriorThread> = {}): PriorThread => ({
  path: 'src/a.ts',
  line: 12,
  title,
  severity: 'high',
  isResolved: false,
  isOutdated: false,
  replies: [],
  ...over,
})

const settled = (count: number) =>
  Array.from({ length: count }, (_, at) => thread(`Settled ${at}`, { isResolved: true }))

describe('buildPrContext', () => {
  test('a first review with no conversation carries no preamble', () => {
    expect(about({ reviewCount: 0 }).text).toBe('')
  })

  test('reports prior findings and the last verdict', () => {
    const { text } = about({
      reviewCount: 2,
      previous: { headSha: 'a1f09c2abc', verdict: 'request_changes', findings: [finding()] },
    })
    expect(text).toContain('Reviewed 2 times before')
    expect(text).toContain('request_changes on a1f09c2')
    expect(text).toContain('- src/a.ts:12 [high] Unbounded retry')
  })

  test('asks for what is new alone, but not of a change that is read once more', () => {
    expect(about({}).text).toEndWith('Raise only what is new in this diff.')
    expect(about({ isReread: true }).text).toEndWith('it never waives\nwhat the code proves.')
  })

  test('keeps human comments and drops the bot its own', () => {
    const { text } = about({
      conversation: {
        verdicts: [
          { author: 'ada', state: 'CHANGES_REQUESTED', body: 'needs a test' },
          { author: 'cw[bot]', state: 'COMMENTED', body: 'I found 3 things' },
        ],
        discussion: [{ author: 'cw[bot]', body: 'beep' }],
        inline: [{ author: 'juan', path: 'src/b.ts', line: 44, body: 'use parseCursor' }],
      },
    })
    expect(text).toContain('ada (requested changes): needs a test')
    expect(text).toContain('juan on src/b.ts:44: use parseCursor')
    expect(text).not.toContain('I found 3 things')
    expect(text).not.toContain('beep')
  })

  test('flattens code fences and clips long bodies', () => {
    const body = `look:\n\`\`\`ts\nconst x = 1\n\`\`\`\n${'y'.repeat(400)}`
    const { text } = about({ conversation: { ...EMPTY, discussion: [{ author: 'ada', body }] } })
    expect(text).toContain('[code]')
    expect(text).toContain('…')
    expect(text).not.toContain('const x = 1')
    expect(text.split('\n').every((l) => l.length < 260)).toBe(true)
  })

  test('stays short when the PR is enormous, and counts what it left out', () => {
    const inline = Array.from({ length: 60 }, (_, i) => ({
      author: `dev${i}`,
      path: `src/x-${i}.ts`,
      line: i,
      body: 'please change this thing '.repeat(8),
    }))
    const threads = [
      ...settled(60),
      ...Array.from({ length: 60 }, (_, i) => thread(`Blocker number ${i} `.repeat(6))),
    ]
    const { text, left } = about({ conversation: { ...EMPTY, inline }, threads })
    expect(text.length).toBeLessThan(10_000)
    expect(left.threads).toBeGreaterThan(20)
    expect(left.comments).toBeGreaterThan(40)
    expect(text).toContain(`- …and ${left.comments} more`)
  })
})

describe('a long pull request', () => {
  test('an agent’s objection reaches the review however many threads were settled before it', () => {
    const why = `${'The gateway validates it, see src/gateway.ts:40. '.repeat(8)}So the claim is wrong.`
    const { text, left } = about({
      threads: [
        ...settled(30),
        thread('The header is trusted', {
          agentReplies: [{ agent: 'laptop', kind: 'disagree', body: why }],
        }),
      ],
    })
    expect(text).toContain('The header is trusted — coding agent laptop disagreed: The gateway')
    expect(text).toContain('So the claim is wrong. (not a human decision')
    expect(text.indexOf('The header is trusted')).toBeLessThan(text.indexOf('Settled'))
    expect(left).toEqual({ threads: 0, comments: 0 })
  })

  test('unanswered objections come first, then the worst blockers, then what is over', () => {
    const said = [{ agent: 'laptop', kind: 'disagree' as const, body: 'No.' }]
    const { text } = about({
      threads: [
        thread('Old high'),
        thread('Critical one', { severity: 'critical' }),
        thread('Argued medium', { severity: 'medium', agentReplies: said }),
        thread('Checked since', { agentReplies: said.map((r) => ({ ...r, isRefuted: true })) }),
        thread('Quiet medium', { severity: 'medium' }),
        thread('Gone', { isFixed: true }),
      ],
    })
    const titles = [
      'Argued medium',
      'Critical one',
      'Checked since',
      'Old high',
      'What happened to my other comments',
      'Gone — fixed by a later push',
      'Quiet medium',
    ]
    const at = titles.map((title) => text.indexOf(title))
    expect(at).not.toContain(-1)
    expect(at).toEqual(at.toSorted((a, b) => a - b))
  })

  test('the newest of what people wrote is read first, wherever they wrote it', () => {
    const at = (day: number) => `2026-12-${String(day).padStart(2, '0')}T08:00:00Z`
    const discussion = Array.from({ length: 28 }, (_, day) => ({
      author: 'mina',
      body: `Comment of day ${day + 1}, ${'with some words to it '.repeat(6)}`,
      at: at(day + 1),
    }))
    const { text, left } = about({
      conversation: {
        discussion,
        inline: [{ author: 'ada', path: 'a.ts', line: 1, body: 'use parseCursor', at: at(29) }],
        verdicts: [
          { author: 'ben', state: 'CHANGES_REQUESTED', body: 'needs a test', at: at(30) },
          { author: 'ben', state: 'COMMENTED', body: 'looks early', at: at(1) },
        ],
      },
    })
    const lines = text.split('\n').filter((line) => /^- (ben|ada|mina)/.test(line))
    expect(lines.slice(0, 3).map((line) => line.slice(0, 40))).toEqual([
      '- ben (requested changes): needs a test',
      '- ada on a.ts:1: use parseCursor',
      expect.stringContaining('- mina: Comment of day 28,'),
    ])
    expect(text).not.toContain('Comment of day 1,')
    expect(left.comments).toBe(31 - lines.length)
  })
})

describe('buildPrContext suppressions', () => {
  const settledIn = (itemRef: string, note: string | null = null) => ({
    itemKind: 'finding',
    itemRef,
    status: 'dismissed',
    note,
  })

  test('tells the model what a human already settled', () => {
    const { text } = about({
      reviewCount: 0,
      suppressions: [settledIn('src/log/shipper.ts', 'intentional'), settledIn('src/a.ts')],
    })
    expect(text).toContain('Already settled')
    expect(text).toContain('src/log/shipper.ts — intentional')
    expect(text).toContain('src/a.ts (dismissed)')
  })

  test('the ones about files this change touches are told before the rest', () => {
    const elsewhere = Array.from({ length: 60 }, (_, at) => settledIn(`src/old-${at}.ts:A claim`))
    const { text } = about({
      changedFiles: ['src/cart.ts'],
      suppressions: [...elsewhere, settledIn('src/cart.ts:Totals drift', 'rounded on purpose')],
    })
    expect(text).toContain('- src/cart.ts:Totals drift — rounded on purpose')
    expect(text).toContain('more')
  })

  test('suppressions alone are enough to earn a preamble', () => {
    expect(about({ reviewCount: 0, suppressions: [settledIn('x.ts')] }).text).not.toBe('')
  })
})
