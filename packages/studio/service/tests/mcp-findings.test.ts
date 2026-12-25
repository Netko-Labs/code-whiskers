import { beforeEach, describe, expect, test } from 'bun:test'
import { fakeWorker, HEAD, NEWER, review, status } from './shared/fake-worker'
import { call, seedCheckout } from './shared/mcp-client'

const worker = fakeWorker()

beforeEach(seedCheckout)

describe('the findings over MCP', () => {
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
})
