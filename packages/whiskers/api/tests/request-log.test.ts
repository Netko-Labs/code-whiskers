import { expect, test } from 'bun:test'
import type { Asked } from './setup/types'

const TOKEN = 'internal-test-token'
const SECRET = 's3cret'

/** What the worker prints and answers in production while its database is away. */
async function inProduction(asked: Asked[]): Promise<[printed: string, answers: string[]]> {
  const headers = { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' }
  const worker = Bun.spawn([process.execPath, `${import.meta.dir}/setup/ask-app.ts`], {
    env: {
      NODE_ENV: 'production',
      DATABASE_URL: 'postgres://nobody@127.0.0.1:1/none',
      INTERNAL_TOKEN: TOKEN,
    },
    stdin: new Blob([JSON.stringify(asked.map((request) => ({ headers, ...request })))]),
    stdout: 'pipe',
    stderr: 'pipe',
  })
  const [printed = '', answered = ''] = await Promise.all(
    [worker.stdout, worker.stderr].map((written) => new Response(written).text()),
  )
  return [printed, answered.trim().split('\n')]
}

test("a caller's mistake is a short warning, and only a fault of ours an error with its stack", async () => {
  const [printed] = await inProduction([
    { path: '/v1/issues?limit=lots' },
    { path: '/v1/projects', method: 'POST', body: JSON.stringify({ name: 5, note: SECRET }) },
    { path: '/v1/projects', method: 'POST', body: `{"name": ${SECRET}}` },
    { path: `/v1/nowhere?key=${SECRET}` },
    { path: '/v1/issues' },
  ])
  expect(printed).not.toContain(SECRET)

  const lines = printed
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line))
  const refused = { level: 'warn', msg: 'request refused' }
  expect(lines).toMatchObject([
    {
      ...refused,
      method: 'GET',
      path: '/v1/issues',
      status: 422,
      refusal: 'query.limit: Invalid input: expected number, received NaN',
    },
    {
      ...refused,
      method: 'POST',
      path: '/v1/projects',
      status: 422,
      refusal: 'body.name: Invalid input: expected string, received number',
    },
    { ...refused, path: '/v1/projects', status: 400, refusal: 'the body could not be read' },
    { ...refused, path: '/v1/nowhere', status: 404, refusal: 'no such route' },
    {
      level: 'error',
      path: '/v1/issues',
      err: expect.stringContaining('Failed to connect'),
      stack: expect.stringMatching(/^\s+at /),
    },
  ])
})

test('and whoever made it hears which field it is and what is wrong with it, not what they sent', async () => {
  const [, answers] = await inProduction([
    { path: '/v1/logs?attrs=http.method:GET' },
    { path: '/v1/projects', method: 'POST', body: JSON.stringify({ name: 5, note: SECRET }) },
  ])
  const refused = { type: 'validation', title: 'Validation Error', status: 422 }
  expect(answers.map((answer) => JSON.parse(answer))).toEqual([
    { ...refused, on: 'query', property: '/attrs', detail: 'attrs must be a JSON object' },
    {
      ...refused,
      on: 'body',
      property: '/name',
      detail: 'Invalid input: expected string, received number',
    },
  ])
})
