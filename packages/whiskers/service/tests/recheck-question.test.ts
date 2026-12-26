import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import type { Finding, Review } from '@code-whiskers/whiskers-domain'
import { APICallError } from 'ai'
import type { OpenBlocker } from '../src/review/recheck'
import { MAX_CHANGE_CHARS } from '../src/review/recheck/constants'
import { CART, CART_DIFF, CART_LINES, cartChange, SUMS_ALL } from './support/cart'
import { inFile, newFile } from './support/diff'
import { fakeGithub, httpError } from './support/github'
import { timedOut } from './support/model'
import {
  blocker,
  CONTENTS,
  FIXED,
  LIMITS,
  priorThread,
  RATE,
  type RecheckInput,
  recheckWorld,
  rulingsIn,
  sessionIn,
} from './support/recheck'

let world: ReturnType<typeof recheckWorld>

beforeEach(() => {
  world = recheckWorld()
})
afterEach(() => {
  mock.restore()
})

describe('a check that breaks', () => {
  const refused = new APICallError({
    message: 'Incorrect API key provided: sk-live-1234',
    url: 'https://provider.example/v1',
    requestBodyValues: {},
    statusCode: 401,
    isRetryable: false,
  })
  const slow = timedOut()

  test('leaves them open and says why, never in the words of the provider', async () => {
    world.answers = [refused]
    expect(await rulingsIn(world, [blocker(), blocker({ line: 12 })])).toEqual(
      Array(2).fill({
        outcome: 'unchecked',
        reason: "the model's key is missing or was refused",
      }),
    )
  })

  test('is made again when a moment later may go better, as often as the provider allows', async () => {
    spyOn(Bun, 'sleep').mockResolvedValue(undefined)
    world.answers = [slow, { rulings: [FIXED] }]
    expect(await rulingsIn(world, [blocker()], {}, sessionIn(world, 2))).toMatchObject([
      { outcome: 'fixed' },
    ])
    world.answers = [slow]
    world.questions = []
    expect(await rulingsIn(world, [blocker()], {}, sessionIn(world, 2))).toEqual([
      { outcome: 'unchecked', reason: 'the model did not answer in time' },
    ])
    expect(world.questions).toHaveLength(2)
  })

  test('is not made when GitHub is down and nobody can show the code', async () => {
    world.github = fakeGithub({
      [CONTENTS]: () => {
        throw httpError(502)
      },
    })
    expect(await rulingsIn(world, [blocker()])).toEqual([
      { outcome: 'unchecked', reason: 'GitHub did not answer' },
    ])
    expect(world.questions).toEqual([])
  })

  test('takes no other ruling with it when GitHub fails over the line one rests on', async () => {
    const { files } = world
    world.github = fakeGithub({
      [CONTENTS]: ({ path }) => {
        if (path === RATE) throw httpError(502)
        return { content: Buffer.from(files[CART] ?? '').toString('base64'), encoding: 'base64' }
      },
    })
    const elsewhere = { ...FIXED, blocker: 2, file: RATE, line: 2, evidence: LIMITS }
    world.answers = [{ rulings: [FIXED, elsewhere] }]
    expect(await rulingsIn(world, [blocker(), blocker({ line: 12 })])).toMatchObject([
      { outcome: 'fixed' },
      { outcome: 'unchecked', reason: 'GitHub did not answer' },
    ])
  })

  test('changes nothing for one that the reviewer found again by itself', async () => {
    world.answers = [refused]
    const again = { ...FIXED, severity: 'high', title: priorThread.title } as never
    expect(await rulingsIn(world, [blocker({}, { raised: [again] })])).toEqual([
      { outcome: 'raised' },
    ])
  })

  test('is no reason to go on with a review that lost its point', async () => {
    const lost = new Error('a newer push')
    const isLost = () => Promise.reject(lost)
    await expect(rulingsIn(world, [blocker()], {}, undefined, isLost)).rejects.toBe(lost)
    expect(world.questions).toEqual([])
  })
})

describe('the question', () => {
  const answered: Finding[] = []
  const review = (id: string, headSha: string) => ({ id, headSha, answered }) as Review
  const found = (reviewId: string, fingerprint: string) => ({ reviewId, fingerprint }) as Finding
  const RateDiff = `diff --git a/${RATE} b/${RATE}\n--- a/${RATE}\n+++ b/${RATE}\n@@ -0,0 +1,2 @@\n+// verifyOtp gives up after five attempts\n+${LIMITS}\n`
  const history = {
    reviews: [review('r1', 'aaaaaaa1'), review('r2', 'bbbbbbb2')],
    findings: [found('r1', 'wf_000001'), found('r2', 'wf_000001'), found('r2', 'wf_000002')],
  }
  const asked = async (blockers: OpenBlocker[], over: Partial<RecheckInput> = {}) => {
    world.questions = []
    await rulingsIn(world, blockers, { history, diff: CART_DIFF + RateDiff, ...over })
    return world.questions[0] ?? ''
  }

  test('shows the code around the blocker, and what whoever answered it points at', async () => {
    const reply = {
      agent: 'laptop',
      kind: 'fixed' as const,
      body: 'The limit is in rate.ts:2 now, see also src/none.ts.',
      isWaiting: true,
      isRefuted: false,
    }
    const question = await asked([blocker({ agentReplies: [reply] })])
    expect(question).toContain(`${CART} at the pull request's head:\n<code-at-head>`)
    expect(question).toContain(`11:   ${SUMS_ALL}`)
    expect(question).toContain(`${RATE} at the pull request's head:\n<code-at-head>`)
    expect(question).toContain('Named above, but not in the repository now: src/none.ts')
  })

  test('leaves out a listed file both as a blocker and where another one names it', async () => {
    world.compared = { aaaaaaa1: RateDiff + CART_DIFF }
    const remarks = [{ author: 'ana', body: `See ${RATE}:2.` }]
    const hidden = blocker({ path: RATE, fingerprint: 'wf_000002', title: 'Hidden claim' })
    const question = await asked([hidden, blocker({ remarks })], { unreviewedPaths: [RATE] })
    expect(question).toContain('Blockers of earlier rounds: 1.')
    expect(question).toContain(`+++ b/${CART}`)
    expect(question).not.toContain('Hidden claim')
    expect(question).not.toContain(LIMITS)
    expect(question).not.toContain(`+++ b/${RATE}`)
    expect(question).not.toContain('not in the repository now')
    expect(world.github.to(CONTENTS).map(({ path }) => path)).not.toContain(RATE)
  })

  test('shows the file meant by a short name, also where one that nobody reviews has it too', async () => {
    const remarks = [{ author: 'ana', body: 'See rate.ts:2 and gone.ts:4.' }]
    const generated = ['gen/rate.ts', 'gen/gone.ts'].map((path) => newFile(path, 1)).join('')
    const question = await asked([blocker({ remarks })], {
      unreviewedPaths: ['gen/**'],
      diff: generated + RateDiff,
    })
    expect(question).toContain(`${RATE} at the pull request's head:\n<code-at-head>`)
    expect(question).not.toContain('gen/')
    expect(question).not.toContain('not in the repository now')
  })

  test('a line in an excluded file cannot settle a blocker in a reviewed one', async () => {
    world.answers = [{ rulings: [{ ...FIXED, file: RATE, line: 2, evidence: LIMITS }] }]
    const input = { unreviewedPaths: [RATE], diff: CART_DIFF + RateDiff }
    expect(await rulingsIn(world, [blocker()], input)).toMatchObject([{ outcome: 'unchecked' }])
    expect(world.github.to(CONTENTS).map(({ path }) => path)).toEqual([CART])
  })

  test('names a blocker in the words it was last raised with, however its rounds are stored', async () => {
    const raised = (reviewId: string, title: string) => ({ ...found(reviewId, 'wf_000001'), title })
    const findings = [raised('r2', 'Sums skip the first item'), raised('r1', 'Totals are off')]
    const question = await asked([blocker()], { history: { ...history, findings } })
    expect(question).toContain('Sums skip the first item')
    expect(question).not.toContain('Totals are off')
  })

  test('looks only for what it quotes: of a long comment the end is not there to be named', async () => {
    const remarks = [
      { author: 'ana', body: 'See src/none.ts.' },
      { author: 'ben', body: `Oh, src/gone.ts. ${'And so on. '.repeat(400)}Or src/unread.ts.` },
    ]
    const question = await asked([blocker({ remarks })])
    const [, missing] = /^Named above, but not in the repository now: (.*)$/m.exec(question) ?? []
    expect(missing).toBe('src/gone.ts, src/none.ts')
  })

  test('shows what changed since the round that raised it, in whichever file', async () => {
    world.compared = { aaaaaaa1: RateDiff, bbbbbbb2: '' }
    const question = await asked([blocker(), blocker({ fingerprint: 'wf_000002' })])
    expect(question).toContain('What changed since aaaaaaa')
    expect(question).toContain(`+${LIMITS}`)
    const later = await asked([blocker({ fingerprint: 'wf_000002' })])
    expect(later).toContain('Nothing that is reviewed changed since bbbbbbb')
  })

  test('shows the change of the file in question first, and names what has no room beside it', async () => {
    const header = inFile('src/prices.ts', '@@ -0,0 +1,1 @@\n+export const PRICES = ')
    const prices = `${header.padEnd(MAX_CHANGE_CHARS - 1, '1')}\n`
    world.compared = { aaaaaaa1: prices + cartChange(11, CART_LINES[0], SUMS_ALL) }
    const question = await asked([blocker()], { diff: prices + CART_DIFF })
    expect(question).toContain(`+  ${SUMS_ALL}`)
    expect(question).toContain('Changed as well, without room to be shown: src/prices.ts')
  })

  describe('of a file that changed in two places, one of them in the pull request no more', () => {
    const Retries = '-  while (true) await retry()'
    const FromBase = `@@ -20,2 +22,1 @@\n${Retries}\n }\n`
    const isMerge = () => {
      world.commits = [{ parents: [{}, {}] }]
    }

    test.each([
      ['a push', () => {}],
      ['a merge', isMerge],
    ])('shows both places after %s', async (_, push) => {
      push()
      world.compared = { aaaaaaa1: RateDiff + FromBase }
      const question = await asked([blocker()])
      expect(question).toContain(`+${LIMITS}`)
      expect(question).toContain(Retries)
    })

    test('shows what the author wrote before what a merge brought, and names the file for the rest', async () => {
      isMerge()
      const long = FromBase.replace(' }', ` ${'}'.repeat(MAX_CHANGE_CHARS)}`)
      world.compared = { aaaaaaa1: RateDiff + long }
      const question = await asked([blocker()])
      expect(question).toContain(`+${LIMITS}`)
      expect(question).not.toContain(Retries)
      expect(question).toContain(`Changed as well, without room to be shown: ${RATE}`)
    })
  })

  test('counts from a later round, and at last shows it all, once a force-push took the commit', async () => {
    world.compared = { aaaaaaa1: null, bbbbbbb2: RateDiff }
    const both = [blocker(), blocker({ fingerprint: 'wf_000002' })]
    expect(await asked(both)).toContain('What changed since bbbbbbb')
    world.compared = {}
    const whole = await asked(both)
    expect(whole).toContain('What changed in the whole pull request')
    expect(whole).toContain(`+  ${CART_LINES[0]}`)
  })

  test('rests on what the diff shows of a file GitHub does not hand out', async () => {
    delete world.files[CART]
    const question = await asked([blocker()])
    expect(question).toContain(`${CART} at the pull request's head:\n<code-at-head>`)
    expect(question).toContain(`11: ${CART_LINES[0]}`)
    world.answers = [{ rulings: [{ ...FIXED, evidence: CART_LINES[1], line: 12 }] }]
    expect(await rulingsIn(world, [blocker()])).toMatchObject([
      { outcome: 'fixed', proof: { line: 12 } },
    ])
  })

  test('asks GitHub for each file once', async () => {
    await asked([blocker(), blocker({ line: 12 })])
    expect(world.github.to(CONTENTS).map(({ path }) => path)).toEqual([CART])
  })
})
