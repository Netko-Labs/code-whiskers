import { describe, expect, test } from 'bun:test'
import { MAX_REMARKS } from '../constants'
import type { PriorThread } from '../types'
import { MAX_ARGUMENT_CHARS } from './constants'
import { threadLines } from './threads'

const REASON = 'Meant that way: the job checks it in src/jobs/run.ts.'

const blocker = (over: Partial<PriorThread>): PriorThread => ({
  path: 'src/cart.ts',
  line: 11,
  title: 'Nobody checks the total',
  severity: 'high',
  isResolved: false,
  isOutdated: false,
  replies: [],
  ...over,
})

const lineOf = (over: Partial<PriorThread>) => threadLines([blocker(over)]).pressing[0] ?? ''

const longWinded = (count: number) =>
  Array.from({ length: count }, (_, at) => ({ author: `p${at}`, body: 'and so on '.repeat(200) }))

describe('what was said under an open blocker', () => {
  test('is told with the reason, whatever somebody wrote after it', () => {
    const remarks = [
      { author: 'ana', body: REASON },
      { author: 'ben', body: '> Meant that way' },
      { author: 'ben', body: 'Thanks!' },
    ]
    expect(lineOf({ remarks })).toBe(
      `- src/cart.ts:11 Nobody checks the total — no answer yet; ana wrote: ${REASON}; ben wrote: Thanks! (settles nothing)`,
    )
    expect(lineOf({ remarks, isReopened: true })).toEndWith(
      `— opened again; ana wrote: ${REASON}; ben wrote: Thanks!`,
    )
  })

  test('is told of people as well once a coding agent has answered', () => {
    const agentReplies = [{ agent: 'laptop', kind: 'disagree' as const, body: 'It is a header.' }]
    const line = lineOf({ agentReplies, remarks: [{ author: 'ana', body: REASON }] })
    expect(line).toContain('— coding agent laptop disagreed: It is a header. (not a human decision')
    expect(line).toEndWith(`); ana wrote: ${REASON}`)
  })

  test('takes the room of one answer, and one long comment leaves the others theirs', () => {
    const reason = { author: 'ana', body: REASON }
    expect(lineOf({ remarks: [reason, ...longWinded(MAX_REMARKS - 1)] })).toContain(REASON)
    expect(lineOf({ remarks: [reason, ...longWinded(MAX_REMARKS)] })).not.toContain(REASON)
    const names = MAX_REMARKS * '; p9 wrote: '.length
    const grown = lineOf({ remarks: longWinded(50) }).length - lineOf({}).length
    expect(grown).toBeWithin(MAX_ARGUMENT_CHARS - 50, MAX_ARGUMENT_CHARS + names + 30)
  })
})
