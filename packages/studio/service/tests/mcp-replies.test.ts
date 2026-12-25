import { beforeEach, describe, expect, test } from 'bun:test'
import { fakeWorker, HEAD, NEWER, status } from './shared/fake-worker'
import { callTool, LOOP_KEY, seedCheckout } from './shared/mcp-client'

const POSTED = 'https://github.test/r1'

const worker = fakeWorker()

beforeEach(async () => {
  await seedCheckout()
  worker.answers('reply', () => ({ url: POSTED }))
})

const reply = async (kind: string, message: string) =>
  (
    await callTool(
      'reply_to_finding',
      { pr: 'acme-labs/checkout#418', id: 'wf_7c1e', kind, message },
      LOOP_KEY,
    )
  ).json()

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

  test('hears that the review of the newest push it knows of still has it', async () => {
    worker.answers('status', () => status({ state: 'completed', reviewedHead: HEAD }))
    const { next } = await reply('fixed', 'Fixed, see the diff.')
    // The push may be so fresh that GitHub has not announced it.
    expect(next).toBe(
      'abcdef1 is reviewed and leaves this finding open, and no newer push has arrived: push the fix if you have not, then call wait_for_review with its commit.',
    )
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

test('any other reply is answered on the thread, not here', async () => {
  expect(await reply('disagree', 'The caller checks it.')).toEqual({ posted: POSTED })
  expect(worker.calls.map(({ route }) => route)).toEqual(['reply'])
})
