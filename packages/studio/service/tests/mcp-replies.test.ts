import { beforeEach, describe, expect, test } from 'bun:test'
import { fakeWorker, HEAD, NEWER, review, status } from './shared/fake-worker'
import { call, seedCheckout } from './shared/mcp-client'

const POSTED = 'https://github.test/r1'
/** The push may be so fresh that GitHub has not announced it. */
const PUSH =
  'and no newer push has arrived. Push the fix if you have not, then call wait_for_review with its commit.'

const worker = fakeWorker()

beforeEach(async () => {
  await seedCheckout()
  worker.answers('reply', () => ({ url: POSTED }))
})

const reply = async (kind: string, message: string) =>
  (await call('reply_to_finding', { id: 'wf_7c1e', kind, message })).json()

describe('an agent that says a finding is fixed', () => {
  test('hears where the push it names stands', async () => {
    worker.answers('status', () => status({ head: NEWER, reviewedHead: HEAD }))
    expect(await reply('fixed', 'Fixed in fedcba9.')).toEqual({
      posted: POSTED,
      next: 'Your reply closes nothing by itself; the review of the push that has the fix does. fedcba9 is being reviewed. Call wait_for_review.',
    })
    // Whiskers asks GitHub about a commit no webhook has told it of.
    const asked = worker.calls.findLast(({ route }) => route === 'status')
    expect(asked?.url.searchParams.get('sha')).toBe('fedcba9')
  })

  describe('once the newest push whiskers knows of is reviewed', () => {
    const nextWith = async (blocker: object, verdict = 'needs_changes') => {
      const [finding] = review().blockers
      worker.answers('status', () =>
        status({ state: 'completed', reviewedHead: HEAD, verdict, botHandle: 'acme-cat' }),
      )
      worker.answers('contract', () => review({ verdict, blockers: [{ ...finding, ...blocker }] }))
      return (await reply('fixed', 'Fixed, see the diff.')).next
    }

    test('hears what that review misses, and how to show it a fix it overlooked', async () => {
      expect(await nextWith({ still_missing: 'src/b.ts:4 logs the header too.' })).toBe(
        `abcdef1 is reviewed and leaves this finding open (src/b.ts:4 logs the header too), ${PUSH} If abcdef1 has the fix already, reply with kind "disagree" and name the file and line.`,
      )
    })

    test('is sent for another review when nobody could check it', async () => {
      const unchecked = { not_checked: 'the model did not answer in time' }
      expect(await nextWith(unchecked)).toBe(
        `abcdef1 is reviewed, but this finding could not be checked (the model did not answer in time), ${PUSH} If abcdef1 has the fix already, call request_review, then wait_for_review.`,
      )
      // The request would be refused by then.
      expect(await nextWith(unchecked, 'needs_human')).toEndWith(
        'If abcdef1 has the fix already, a person can ask for another review on GitHub (@acme-cat review).',
      )
    })

    test('hears as much when whiskers does not say what the review made of it', async () => {
      worker.answers('status', () => status({ state: 'completed', reviewedHead: HEAD }))
      worker.answers('contract', () => Response.json({}, { status: 500 }))
      expect((await reply('fixed', 'Fixed, see the diff.')).next).toStartWith(
        `abcdef1 is reviewed and leaves this finding open, ${PUSH}`,
      )
    })
  })

  test.each([
    ['whiskers says no more', () => Response.json({}, { status: 500 })],
    ['GitHub does not confirm the commit', () => status({ state: 'none', head: null })],
  ])('hears what closes it also when %s', async (_, answer) => {
    worker.answers('status', answer)
    expect((await reply('fixed', 'Fixed in fedcba9.')).next).toBe(
      'Your reply closes nothing by itself; the review of the push that has the fix does. Call wait_for_review with that commit.',
    )
  })
})

test('any other reply is answered later, and says where and what to look at then', async () => {
  expect(await reply('disagree', 'The caller checks it.')).toEqual({
    posted: POSTED,
    next: expect.stringMatching(
      /once a round.+ get_findings: a finding that was withdrawn is gone/,
    ),
  })
  expect(await reply('question', 'Which caller?')).toEqual({
    posted: POSTED,
    next: expect.stringMatching(/changes no verdict\. No tool here returns it: read it on GitHub/),
  })
  expect(worker.calls.map(({ route }) => route)).toEqual(['reply', 'reply'])
})
