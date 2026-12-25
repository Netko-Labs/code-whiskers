import { beforeEach, describe, expect, test } from 'bun:test'
import type { LoopStatus } from '@code-whiskers/studio-domain'
import { fakeWorker, HEAD, review, status } from './shared/fake-worker'
import { call, seedCheckout } from './shared/mcp-client'

const incomplete = { skipped: 2, total: 9, reason: 'no_answer', files: ['src/api.ts'] }
const UNREAD = '2 of 9 sections could not be reviewed (src/api.ts)'

const worker = fakeWorker()

const reviewed = (patch: Partial<LoopStatus> = {}) =>
  worker.answers('status', () =>
    status({ state: 'completed', reviewedHead: HEAD, verdict: 'needs_changes', ...patch }),
  )
const nextStep = async () => (await call('review_status')).json().next

beforeEach(seedCheckout)

describe('a review that read only part of the change', () => {
  test('without blockers is not "nothing left to do"', async () => {
    reviewed({ incomplete })
    expect((await call('review_status')).json()).toMatchObject({ blockers: 0, incomplete })
    expect(await nextStep()).toContain(`${UNREAD}: call request_review`)
  })

  test('is a person’s to look into once it was asked for too often', async () => {
    reviewed({ incomplete, mayAskAgain: false })
    expect(await nextStep()).toEndWith(`${UNREAD}: stop, a person has to look at why.`)
  })

  test('with blockers has them fixed first, and the next push reads the rest', async () => {
    reviewed({ incomplete, blockers: 1 })
    const next = await nextStep()
    expect(next).toContain('Fix each blocker')
    expect(next).toContain(`${UNREAD}, so the next review reads everything`)
  })

  test('is a person’s to finish when another review would read no more', async () => {
    reviewed({ verdict: 'needs_human', incomplete: { ...incomplete, reason: 'too_long' } })
    expect(await nextStep()).toEndWith('Stop and hand over with get_merge_brief.')
  })

  test('says so in the findings and in why nothing merges', async () => {
    reviewed({ incomplete })
    worker.answers('contract', () => review({ blockers: [], incomplete, bot_handle: 'acme-cat' }))
    expect((await call('get_findings')).text).toContain(
      `Incomplete: ${UNREAD}; push again or call request_review (on GitHub: @acme-cat review).`,
    )

    const readiness = { head: HEAD, isReady: false, isOpen: true, isCurrentHead: true, ci: 'green' }
    worker.answers('readiness', () => ({ ...readiness, verdict: 'needs_changes', incomplete }))
    expect((await call('merge_readiness')).json()).toMatchObject({
      may_merge: false,
      reason: `the verdict is needs_changes, and ${UNREAD}`,
    })
  })
})

test('what the repository does not have reviewed is no gap, and is still told', async () => {
  const remarks = ['Not reviewed, as set under Repositories in CodeWhiskers: `src/schema.ts`.']
  reviewed({ verdict: 'mergeable', remarks })
  expect((await call('review_status')).json()).toMatchObject({ verdict: 'mergeable', remarks })
  worker.answers('contract', () => review({ verdict: 'mergeable', blockers: [], remarks }))
  expect((await call('get_findings')).text).toContain(remarks.join())
})

test('a blocker that could not be checked is not to be fixed twice', async () => {
  reviewed({ blockers: 1, mayAskAgain: true })
  expect(await nextStep()).toEndWith(
    'Fix each blocker from get_findings, then push. For one that was "not checked again", though its fix is in this commit, call request_review instead.',
  )
})

describe('the findings of a review that left something unanswered', () => {
  const unchecked = { id: 'wf_7c1e', file: 'src/a.ts', not_checked: 'the model did not answer' }
  const linesOf = async () => (await call('get_findings')).text.split('\n').slice(1, -3)

  beforeEach(() => worker.answers('contract', () => review({ blockers: [unchecked], incomplete })))

  test('leave it to a person once it was asked for too often', async () => {
    reviewed({ blockers: 1, incomplete, mayAskAgain: false })
    const ask = 'a person can ask for another review on GitHub (@code-whiskers review)'
    expect(await linesOf()).toEqual([
      `Incomplete: ${UNREAD}; ${ask}.`,
      `1 blocker could not be checked again: ${ask}.`,
    ])
  })

  test('leave what to do to the note about the review that came after it', async () => {
    reviewed({ state: 'running', incomplete, mayAskAgain: false })
    expect(await linesOf()).toEqual([
      'Note: this commit is being reviewed once more; wait_for_review returns the new verdict.',
      `Incomplete: ${UNREAD}.`,
      '1 blocker could not be checked again.',
    ])
  })
})

test('a worker that does not speak of it yet is read as before', async () => {
  reviewed()
  worker.answers('contract', () => review())
  expect((await call('review_status')).json()).not.toHaveProperty('incomplete')
  expect(await nextStep()).toEndWith('Fix each blocker from get_findings, then push.')
  expect((await call('get_findings')).text).not.toContain('Incomplete')
})
