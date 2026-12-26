import { describe, expect, test } from 'bun:test'
import { commitSubject, deployCurl, verdictRing } from './utils'

describe('deployCurl', () => {
  test('one line, client key in the DSN header, version from the build environment', () => {
    const line = deployCurl('https://cw.example', '7', 'abc123')
    expect(line).not.toContain('\n')
    expect(line).toStartWith('curl -fsS --retry 5 -X POST https://cw.example/api/7/deploys ')
    expect(line).toContain('-H "Authorization: DSN abc123"')
    expect(line).toContain(
      '-d "{\\"version\\":\\"$SOURCE_COMMIT\\",\\"environment\\":\\"production\\"}"',
    )
  })

  test('a shell sends what the deploy API takes, and again after a 502', async () => {
    const bodies: unknown[] = []
    await using server = Bun.serve({
      port: 0,
      fetch: async (request) => {
        const status = bodies.push(await request.json()) === 1 ? 502 : 201
        return new Response(null, { status })
      },
    })
    const line = deployCurl(server.url.origin, '7', 'abc123', 'staging')
    const env = { ...process.env, SOURCE_COMMIT: 'abc1234' }
    expect(await Bun.spawn(['sh', '-c', line], { env, stderr: 'ignore' }).exited).toBe(0)
    const body = { version: 'abc1234', environment: 'staging' }
    expect(bodies).toEqual([body, body])
  })
})

describe('commits', () => {
  test('the subject is the first line', () => {
    expect(commitSubject('fix: a thing\n\nlong body')).toBe('fix: a thing')
  })

  test('a squash merge does not say its pull request twice', () => {
    expect(commitSubject('fix: a thing (#421)\n\nbody', 421)).toBe('fix: a thing')
    expect(commitSubject('fix: a thing (#421)', null)).toBe('fix: a thing (#421)')
    expect(commitSubject('revert (#420) for now', 421)).toBe('revert (#420) for now')
  })

  test('a review that failed is not a commit that failed', () => {
    expect(verdictRing({ id: 'r', status: 'failed', verdict: null }).label).toBe('Review failed')
    expect(verdictRing({ id: 'r', status: 'completed', verdict: 'approve' }).label).toBe('Approved')
  })
})
