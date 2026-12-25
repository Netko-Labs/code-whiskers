import { beforeEach, describe, expect, test } from 'bun:test'
import { memoryNote, repository } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { fakeWorker, HEAD, NEWER, review, status } from './shared/fake-worker'
import { call, LOOP_KEY, PR, seedCheckout } from './shared/mcp-client'

const READY = { head: HEAD, isReady: true, isOpen: true, verdict: 'mergeable', ci: 'green' }

const worker = fakeWorker()

beforeEach(async () => {
  await seedCheckout()
  await db.update(repository).set({ isAgentMergeAllowed: true })
})

describe('the loop over MCP', () => {
  test('get_pr_context has the team notes, where the push stands and the last review', async () => {
    worker.answers('status', () => status())
    worker.answers('contract', () => review())
    const note = (body: string, uses: number) => ({
      installationId: 1,
      kind: 'rule' as const,
      body,
      source: 'human' as const,
      uses,
    })
    await db
      .insert(memoryNote)
      .values([note('Money is an integer.', 1), note('Migrations only add.', 7)])
    const { isError, json } = await call('get_pr_context')
    expect(isError).toBe(false)
    expect(json()).toMatchObject({
      memory: [{ body: 'Migrations only add.' }, { body: 'Money is an integer.' }],
      status: { state: 'running', head: HEAD },
      review: { verdict: 'needs_changes', round: 2 },
    })
  })

  test('a pull request written in another case is the same pull request', async () => {
    worker.answers('status', () => status())
    worker.answers('contract', () => review())
    worker.answers('readiness', () => ({ ...READY, isCurrentHead: true }))
    worker.answers('merge', () => ({ merged: true }))
    worker.answers('reply', () => ({ url: 'https://github.test/r1' }))
    const pr = 'Acme-Labs/CHECKOUT#418'
    await call('get_findings', { pr })
    await call('merge_pr', { pr })
    await call('reply_to_finding', { pr, id: 'wf_7c1e', kind: 'fixed', message: 'In abcdef1.' })
    const named = worker.calls.map(({ url, body }) => [
      url.searchParams.get('pr') ?? (body as { pr?: string } | null)?.pr ?? url.pathname,
    ])
    expect(new Set(named.flat())).toEqual(new Set([PR, '/v1/reviews/pr/acme-labs/checkout/418']))
  })

  test('every question to whiskers carries the token both apps share', async () => {
    worker.answers('status', () => status())
    worker.answers('contract', () => review())
    worker.answers('readiness', () => ({ ...READY, isCurrentHead: true }))
    worker.answers('brief', () => ({ head: HEAD, verdict: 'mergeable' }))
    for (const tool of ['get_findings', 'merge_readiness', 'get_merge_brief']) await call(tool)
    expect(new Set(worker.calls.map(({ route }) => route))).toEqual(
      new Set(['status', 'contract', 'readiness', 'brief']),
    )
    for (const { authorization } of worker.calls) {
      expect(authorization).toBe('Bearer internal-token')
    }
  })

  test('review_status says why a review failed, what stands and what to do', async () => {
    worker.answers('status', () =>
      status({
        state: 'failed',
        head: NEWER,
        error: 'The model did not answer in time.',
        reviewedHead: HEAD,
        verdict: 'needs_changes',
        round: 2,
        blockers: 1,
      }),
    )
    const answer = (await call('review_status')).json()
    expect(answer).toMatchObject({
      state: 'failed',
      head: NEWER,
      error: 'The model did not answer in time.',
      reviewed_head: HEAD,
      verdict: 'needs_changes',
      round: 2,
      blockers: 1,
    })
    expect(answer.next).toContain('request_review')
  })

  test('a push that failed too often is a person’s, and no tool sends an agent asking again', async () => {
    const error = 'Out of credit.'
    worker.answers('status', () => status({ state: 'failed', error, mayAskAgain: false }))
    expect((await call('review_status')).json().next).toBe(
      'abcdef1 could not be reviewed: Out of credit. Stop: it failed too often, and a person has to look at why.',
    )
    worker.answers('readiness', () => Response.json({ error: 'none' }, { status: 404 }))
    expect((await call('merge_pr')).text).toBe(
      'Not merged: the newest push could not be reviewed (Out of credit), and a person has to look at why.',
    )
  })

  test('get_findings warns when a newer push is not covered, and explains an empty hand', async () => {
    worker.answers('status', () => status({ head: NEWER }))
    worker.answers('contract', () => review())
    expect((await call('get_findings')).text).toContain('fedcba9 is being reviewed')
    expect((await call('get_findings', { detail: 'full' })).json().note).toContain('fedcba9')

    worker.answers('status', () => status({ state: 'failed', error: 'Out of credit.' }))
    worker.answers('contract', () => Response.json({ error: 'none' }, { status: 404 }))
    expect((await call('get_findings')).text).toContain('abcdef1 could not be reviewed: Out of c')
  })

  test('full says why a finding is one and what was proposed; the digest stays one line', async () => {
    const [finding] = review().blockers
    const words = { explanation: 'The handle stays open.', proposed_fix: 'Close it.' }
    worker.answers('status', () => status({ state: 'completed', reviewedHead: HEAD }))
    worker.answers('contract', () => review({ blockers: [{ ...finding, ...words }] }))
    expect((await call('get_findings', { detail: 'full' })).json().blockers).toEqual([
      { ...finding, ...words },
    ])
    expect((await call('get_findings')).text).not.toContain('handle')
  })

  test('findings of a verdict that was to be replaced say that it no longer counts', async () => {
    const replaced = { state: 'failed', error: 'Out of credit.', reviewedHead: HEAD } as const
    worker.answers('status', () => status({ reviewedHead: HEAD }))
    worker.answers('contract', () => review({ verdict: 'mergeable', blockers: [] }))
    expect((await call('get_findings')).text).toContain(
      'is being reviewed once more; wait_for_review returns the new verdict.',
    )

    worker.answers('status', () => status(replaced))
    const { text } = await call('get_findings')
    expect(text).toContain('this verdict no longer counts')
    expect(text).toContain('Out of credit')
    expect(text).toContain('request_review')
  })

  test('a merge brief says what a person has to know besides it', async () => {
    const brief = { head: HEAD, verdict: 'mergeable', markdown: '## Merge brief — Ready to merge' }
    worker.answers('brief', () => brief)
    worker.answers('status', () => status({ state: 'completed', reviewedHead: HEAD }))
    expect((await call('get_merge_brief')).json()).toEqual(brief)

    const failed = { head: NEWER, state: 'failed', error: 'Out of credit.' } as const
    worker.answers('status', () => status({ ...failed, reviewedHead: HEAD }))
    const { note, ...rest } = (await call('get_merge_brief')).json()
    expect(rest).toEqual(brief)
    expect(note).toContain('not of the newest push')
    expect(note).toContain('fedcba9 could not be reviewed: Out of credit.')

    worker.answers('status', () => Response.json({}, { status: 500 }))
    expect((await call('get_merge_brief')).json()).toEqual(brief)
  })

  test('findings are of the commit the status speaks of, not of whatever came last', async () => {
    worker.answers('status', () => status({ state: 'completed', reviewedHead: HEAD }))
    worker.answers('contract', () => review())
    for (const tool of ['get_findings', 'get_pr_context']) {
      await call(tool)
      expect(worker.calls.at(-1)).toMatchObject({ route: 'contract' })
      expect(worker.calls.at(-1)?.url.searchParams.get('sha')).toBe(HEAD)
    }
    worker.answers('status', () => Response.json({}, { status: 500 }))
    expect((await call('get_findings')).text).toStartWith('needs_changes · round 2')
  })

  test('request_review starts another attempt, or says why there is none', async () => {
    worker.answers('review', () => ({ state: 'started', message: 'Reviewing abcdef1.' }))
    expect(await call('request_review')).toMatchObject({ isError: false })
    expect(worker.calls.at(-1)?.body).toEqual({ pr: PR })

    worker.answers('review', () => Response.json({ error: 'Already reviewed' }, { status: 409 }))
    const refused = await call('request_review')
    expect(refused).toMatchObject({ isError: true, text: 'No new review: Already reviewed.' })
  })

  test('a whiskers too old to know a question is said to be updating', async () => {
    const updating = 'whiskers is being updated; try again in a few minutes'
    expect((await call('review_status')).text).toBe(updating)
    expect((await call('request_review')).text).toBe(`No new review: ${updating}.`)
  })

  test('a read-only key cannot ask for a review', async () => {
    worker.answers('review', () => ({ state: 'started', message: 'Reviewing abcdef1.' }))
    const answer = await call('request_review', {}, { ...LOOP_KEY, scope: 'read' })
    expect(answer.isError).toBe(true)
    expect(worker.calls).toHaveLength(0)
  })

  test('merge_readiness names what the newest push is waiting for', async () => {
    worker.answers('readiness', () => ({ ...READY, isReady: false, isCurrentHead: false }))
    worker.answers('status', () => status({ head: NEWER }))
    expect((await call('merge_readiness')).json()).toMatchObject({
      may_merge: false,
      reason: 'the newest push is being reviewed',
    })
    worker.answers('readiness', () => Response.json({ error: 'none' }, { status: 404 }))
    worker.answers('status', () => status({ state: 'failed', error: 'Out of credit.' }))
    expect((await call('merge_pr')).text).toBe(
      'Not merged: the newest push could not be reviewed (Out of credit); request_review asks for another attempt.',
    )
  })

  test('merge_readiness says so when the verdict is that of an earlier commit', async () => {
    const restsOn = 'The same change as in abcdef1, so it was not read again.'
    worker.answers('readiness', () => ({ ...READY, isCurrentHead: true, restsOn }))
    expect((await call('merge_readiness')).json()).toMatchObject({ may_merge: true, restsOn })
  })

  test('a merge whiskers never confirmed is not called "not merged"', async () => {
    worker.answers('readiness', () => ({ ...READY, isCurrentHead: true }))
    worker.answers('merge', () => Response.json({}, { status: 502 }))
    const { text, isError } = await call('merge_pr')
    expect(isError).toBe(true)
    expect(text).toContain('may or may not have happened')

    const error = 'set GITHUB_APP_ID on the worker'
    worker.answers('merge', () => Response.json({ error }, { status: 501 }))
    expect((await call('merge_pr')).text).toBe(`Not merged: ${error}.`)
  })

  test('a merge asked for once more, because its answer got lost, is told it happened', async () => {
    const merged = { ...READY, isReady: false, isOpen: false, pullState: 'merged' }
    for (const isCurrentHead of [true, false]) {
      worker.answers('readiness', () => ({ ...merged, isCurrentHead }))
      expect((await call('merge_readiness')).json()).toMatchObject({
        may_merge: false,
        reason: 'the pull request is merged already',
      })
      const { isError, json } = await call('merge_pr')
      expect(isError).toBe(false)
      expect(json()).toEqual({ merged: true, pr: PR, note: 'It was merged before this call.' })
    }
    expect(worker.calls.every(({ route }) => route === 'readiness')).toBe(true)

    worker.answers('readiness', () => ({ ...merged, isCurrentHead: true, pullState: 'closed' }))
    expect((await call('merge_pr', { auto: true })).text).toBe(
      'Not merged: the pull request is closed.',
    )
  })

  test('a reply whiskers never confirmed is not repeated blindly', async () => {
    worker.answers('reply', () => Response.json({}, { status: 504 }))
    const reply = { id: 'wf_7c1e', kind: 'fixed', message: 'In abcdef1.' }
    expect((await call('reply_to_finding', reply)).text).toContain('may or may not be on the')
    worker.answers('reply', () => Response.json({ error: 'No finding wf_7c1e' }, { status: 404 }))
    expect((await call('reply_to_finding', reply)).text).toBe('No finding wf_7c1e')
  })

  test('a reply that a worker being replaced left alone can be sent again', async () => {
    worker.answers('reply', () => Response.json({ error: 'shutting down' }, { status: 503 }))
    const reply = { id: 'wf_7c1e', kind: 'disagree', message: 'The caller checks it.' }
    expect(await call('reply_to_finding', reply)).toMatchObject({
      isError: true,
      text: 'whiskers is being updated; try again in a few minutes',
    })
  })

  test('a failure that may pass by itself says to try again, another what to change', async () => {
    const down = { error: 'GitHub did not say whether it can be merged (Bad Gateway)' }
    worker.answers('readiness', () => Response.json(down, { status: 502 }))
    for (const tool of ['merge_readiness', 'merge_pr']) {
      expect(await call(tool)).toMatchObject({
        isError: true,
        text: `${down.error}. Try again in a minute.`,
      })
    }
    expect(worker.calls.every(({ route }) => route === 'readiness')).toBe(true)

    worker.answers('status', () => Response.json({ error: 'unauthorized' }, { status: 401 }))
    expect((await call('review_status')).text).toBe(
      'whiskers refused the console: INTERNAL_TOKEN has to be the same in both apps',
    )

    worker.setReachable(false)
    for (const tool of ['review_status', 'get_findings', 'get_merge_brief']) {
      expect((await call(tool)).text).toBe(
        'whiskers does not answer right now. Try again in a minute.',
      )
    }
  })

  test('a merge that went by check runs alone says so', async () => {
    worker.answers('merge', () => ({ merged: true, method: 'squash', sha: NEWER }))
    worker.answers('readiness', () => ({ ...READY, isCurrentHead: true, canReadStatuses: false }))
    expect((await call('merge_readiness')).json()).toMatchObject({ may_merge: true })
    expect((await call('merge_pr')).json().note).toContain('"Commit statuses: read"')

    worker.answers('readiness', () => ({ ...READY, isCurrentHead: true, canReadStatuses: true }))
    expect((await call('merge_pr')).json()).toEqual({
      merged: true,
      method: 'squash',
      sha: NEWER,
      pr: PR,
    })
  })

  test("someone outside the repository's installation gets nothing", async () => {
    worker.answers('status', () => status())
    const { text, isError } = await call('review_status', {}, { ...LOOP_KEY, userId: 'eve' })
    expect(isError).toBe(true)
    expect(text).toStartWith('No access to acme-labs/checkout')
    expect(worker.calls).toHaveLength(0)
  })
})
