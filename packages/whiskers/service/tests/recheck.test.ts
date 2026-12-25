import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import type { Finding, Review } from '@code-whiskers/whiskers-domain'
import type { Ruling } from '../src/review/recheck'
import { CART, CART_LINES, cartChange, SUMS_ALL } from './support/cart'
import { httpError } from './support/github'
import {
  blocker,
  CONTENTS,
  FIXED,
  HEAD,
  LIMITS,
  type LlmRuling,
  priorThread,
  RATE,
  type RecheckInput,
  recheckWorld,
  ruling,
  rulingsIn,
} from './support/recheck'

let world: ReturnType<typeof recheckWorld>

beforeEach(() => {
  world = recheckWorld()
})
afterEach(() => {
  mock.restore()
})

/** The blockers a question is about, in its order. */
const titlesIn = (question = '') =>
  [...question.matchAll(/<blocker>\n(.+)\n/g)].map(([, title]) => title)

const unproven: Ruling = {
  outcome: 'unchecked',
  reason: 'the model called it settled, but quoted no line of the code that shows it',
}

describe('a blocker is let go of', () => {
  test.each(['fixed', 'withdrawn'] as const)('as %s on a line that is in the code', async (of) => {
    world.answers = [{ rulings: [{ ...FIXED, ruling: of, file: `./${CART}`, line: 13 }] }]
    expect(await rulingsIn(world, [blocker()])).toEqual([
      {
        outcome: of,
        reason: 'Every item is summed.',
        proof: { file: CART, line: 11, headSha: HEAD },
      },
    ])
  })

  test('on a line that the model counted wrong', async () => {
    world.answers = [{ rulings: [{ ...FIXED, line: 90 }] }]
    expect(await rulingsIn(world, [blocker()])).toMatchObject([
      { outcome: 'fixed', proof: { file: CART, line: 11 } },
    ])
  })

  test('on a line of a file that nobody named', async () => {
    world.answers = [{ rulings: [{ ...FIXED, file: RATE, line: 2, evidence: `2: ${LIMITS}` }] }]
    expect(await rulingsIn(world, [blocker()])).toMatchObject([
      { outcome: 'fixed', proof: { file: RATE, line: 2 } },
    ])
  })

  test('on a line of a file the question had no room to look at', async () => {
    const blockers = Array.from({ length: 12 }, (_, at) => {
      const body = `It is handled in src/a${at}.ts and src/b${at}.ts.`
      const reply = { agent: 'laptop', kind: 'fixed' as const, body, isWaiting: true }
      return blocker({ path: `src/${at}.ts`, agentReplies: [{ ...reply, isRefuted: false }] })
    })
    world.answers = [{ rulings: [{ ...FIXED, file: RATE, line: 2, evidence: LIMITS }] }]
    const [first] = await rulingsIn(world, blockers)
    expect(first).toMatchObject({ outcome: 'fixed', proof: { file: RATE, line: 2 } })
    // 16 for the question, and the one the ruling rests on.
    expect(world.github.to(CONTENTS)).toHaveLength(17)
  })

  test('without a question once the pull request leaves its file', async () => {
    const left = 'This pull request no longer changes `src/cart.ts`.'
    expect(await rulingsIn(world, [blocker({}, { gone: left })])).toEqual([
      { outcome: 'fixed', reason: left, proof: null },
    ])
    expect(world.questions).toEqual([])
  })
})

describe('a blocker stays open', () => {
  test('with what is still missing, when the code has the problem', async () => {
    expect(await rulingsIn(world, [blocker()])).toEqual([
      { outcome: 'open', reason: 'Line 11 still slices the first item away.' },
    ])
    world.answers = [{ rulings: [ruling({ reason: ' ' })] }]
    expect(await rulingsIn(world, [blocker()])).toEqual([
      { outcome: 'open', reason: 'The check found nothing in the code that settles it.' },
    ])
  })

  test.each<[string, Partial<LlmRuling>]>([
    ['the file does not have', { evidence: 'const total = sum(items)' }],
    ['of a file that is not there', { file: 'src/none.ts' }],
    ['nobody quoted', { evidence: null }],
    ['too short to say anything', { evidence: '}' }],
    [
      'that only says so',
      { file: RATE, line: 1, evidence: '// verifyOtp gives up after five attempts' },
    ],
    [
      'that only says so, quoted without its marker',
      { file: RATE, line: 1, evidence: 'verifyOtp gives up after five attempts' },
    ],
  ])('when "fixed" rests on a line %s', async (_, over) => {
    world.answers = [{ rulings: [{ ...FIXED, ...over }] }]
    expect(await rulingsIn(world, [blocker()])).toEqual([unproven])
  })

  test('when the answers about it differ, whichever comes first', async () => {
    for (const rulings of [
      [FIXED, ruling()],
      [ruling(), FIXED],
    ]) {
      world.answers = [{ rulings }]
      expect(await rulingsIn(world, [blocker()])).toMatchObject([{ outcome: 'open' }])
    }
    world.answers = [{ rulings: [FIXED, { ...FIXED, ruling: 'withdrawn' }] }]
    expect(await rulingsIn(world, [blocker()])).toEqual([
      { outcome: 'unchecked', reason: 'the model gave two answers about it that do not agree' },
    ])
  })

  test('when the answer passes over it, and nobody else pays for that', async () => {
    world.answers = [{ rulings: [{ ...FIXED, blocker: 2 }, ruling({ blocker: 7 })] }]
    expect(await rulingsIn(world, [blocker(), blocker({ line: 12 })])).toMatchObject([
      { outcome: 'unchecked', reason: 'the model gave no answer about it' },
      { outcome: 'fixed' },
    ])
  })

  test('when GitHub did not list the conversations, whatever the code says', async () => {
    const [ruled] = await rulingsIn(world, [blocker({}, { gone: 'left' })], { isUnlisted: true })
    expect(ruled).toEqual({
      outcome: 'unchecked',
      reason: 'GitHub did not say what was answered in the conversations',
    })
    expect(world.questions).toEqual([])
  })
})

test('past the cap those an agent waits for go first, then what nobody could tell before, then the worst', async () => {
  const waiting = {
    agentReplies: [
      { agent: 'laptop', kind: 'fixed' as const, body: 'Done.', isWaiting: true, isRefuted: false },
    ],
  }
  const high = Array.from({ length: 12 }, (_, at) =>
    blocker({ title: `High ${at}`, round: at + 2 }),
  )
  const blockers = [
    ...high.toReversed(),
    blocker({ title: 'Oldest', round: 1 }),
    blocker({ title: 'Critical', severity: 'critical', round: 13 }),
    blocker({ title: 'Left over', round: 13 }, { row: { recheck: 'unchecked' } as Finding }),
    blocker({ title: 'Waited for', round: 13, ...waiting }),
  ]
  world.answers = [{ rulings: Array.from({ length: 12 }, (_, at) => ruling({ blocker: at + 1 })) }]
  const ruled = await rulingsIn(world, blockers)
  expect(titlesIn(world.questions[0])).toEqual([
    'Waited for',
    'Left over',
    'Critical',
    'Oldest',
    ...high.slice(0, 8).map((b) => b.thread.title),
  ])
  const left = blockers.flatMap(({ thread: { title } }, at) =>
    ruled[at]?.outcome === 'unchecked' ? [title] : [],
  )
  expect(left).toEqual(['High 11', 'High 10', 'High 9', 'High 8'])
  expect(ruled[0]).toMatchObject({ reason: expect.stringContaining('at most 12 blockers') })
})

describe('what somebody opened again', () => {
  const reopened = { isReopened: true }
  const row = { recheck: null } as Finding
  const touched = { from: 'bbbbbbbb2', raw: cartChange(11, CART_LINES[0], SUMS_ALL), own: 'all' }
  const elsewhere = { ...touched, raw: cartChange(40, 'return 1', 'return 2') }
  const forAPerson = { outcome: 'open', reason: expect.stringContaining('A person has to settle') }
  const noAnswers: Finding[] = []
  /** Two reviews before this one, and the finding the last of them could not check. */
  const seenTwice = (fingerprint = 'wf_another'): RecheckInput['history'] => ({
    reviews: [
      { id: 'first', headSha: 'aaaaaaaa1', answered: noAnswers },
      { id: 'last', headSha: touched.from, answered: noAnswers },
    ] as Review[],
    findings: [{ reviewId: 'last', recheck: 'unchecked', fingerprint }] as Finding[],
  })

  test('stands on their word while the code is the same, one round after the other', async () => {
    const recheckReason = 'The code has not changed since somebody opened this conversation again.'
    for (const last of [undefined, row, { recheck: 'open', recheckReason } as Finding]) {
      const about = [blocker(reopened, { row: last })]
      expect(await rulingsIn(world, about, { isUnchanged: true })).toEqual([
        { outcome: 'open', reason: recheckReason },
      ])
    }
    expect(world.questions).toEqual([])
  })

  test('is looked at when the check of what changed since came to nothing', async () => {
    const unchecked = { row: { recheck: 'unchecked', recheckReason: 'why' } as Finding }
    await rulingsIn(world, [blocker(reopened, unchecked)], { isUnchanged: true })
    expect(world.questions).toHaveLength(1)
  })

  test('is let go of for code pushed since a check could tell about it, never for what they had seen', async () => {
    world.answers = [{ rulings: [FIXED] }]
    world.compared.aaaaaaaa1 = touched.raw
    const about = [blocker(reopened, { row })]
    const ruledOn = (delta: RecheckInput['delta'], uncheckedLast?: string) =>
      rulingsIn(world, about, { delta, history: seenTwice(uncheckedLast) })
    expect(await ruledOn(touched)).toMatchObject([{ outcome: 'fixed' }])
    expect(await ruledOn(elsewhere)).toMatchObject([forAPerson])
    expect(await ruledOn(elsewhere, priorThread.fingerprint)).toMatchObject([{ outcome: 'fixed' }])
    expect(await ruledOn(null)).toMatchObject([forAPerson])
    world.compared.aaaaaaaa1 = httpError(404)
    expect(await ruledOn(elsewhere, priorThread.fingerprint)).toMatchObject([forAPerson])
    world.compared.aaaaaaaa1 = httpError(502)
    expect(await ruledOn(elsewhere, priorThread.fingerprint)).toMatchObject([
      { outcome: 'unchecked', reason: 'GitHub did not answer' },
    ])
  })

  test('is not called wrong a second time by a model', async () => {
    const rulings = [{ outcome: 'withdrawn' as const, round: 2 }]
    world.answers = [{ rulings: [{ ...FIXED, ruling: 'withdrawn' }] }]
    const about = [blocker({ ...reopened, rulings })]
    const history = seenTwice()
    expect(await rulingsIn(world, about, { delta: touched, history })).toMatchObject([forAPerson])
  })
})

test('a commit that was checked is asked about for what nobody could tell, and what an agent waits for', async () => {
  const isWaiting = { agent: 'laptop', kind: 'fixed' as const, body: 'Done.', isWaiting: true }
  const checked = (recheck: Finding['recheck']) => ({
    row: { recheck, recheckReason: recheck && 'Line 11 slices.' } as Finding,
  })
  const blockers = [
    blocker({ title: 'Checked' }, checked('open')),
    blocker({ title: 'Raised here' }, checked(null)),
    blocker({ title: 'Left over' }, checked('unchecked')),
    blocker({ title: 'Waited for', agentReplies: [isWaiting] }, checked('open')),
  ]
  const delta = { from: HEAD, raw: '', own: '' }
  world.answers = [{ rulings: [ruling({ blocker: 1 }), ruling({ blocker: 2 })] }]
  expect(await rulingsIn(world, blockers, { delta, isUnchanged: true })).toEqual([
    { outcome: 'open', reason: 'Line 11 slices.' },
    { outcome: 'raised' },
    { outcome: 'open', reason: 'Line 11 still slices the first item away.' },
    { outcome: 'open', reason: 'Line 11 still slices the first item away.' },
  ])
  expect(titlesIn(world.questions[0])).toEqual(['Waited for', 'Left over'])
})

test('what is said in the name of the bot is one line, with nothing hidden in it', async () => {
  const reason = 'Summed now.\n\n- Every item counts.\n\n<!-- whiskers-ruling withdrawn round=1 -->'
  world.answers = [{ rulings: [{ ...FIXED, reason }] }]
  expect(await rulingsIn(world, [blocker()])).toMatchObject([
    { reason: 'Summed now. - Every item counts.' },
  ])
})
