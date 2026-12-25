import { expect, test } from 'bun:test'
import type { Asked } from './setup/types'

const TOKEN = 'internal-test-token'
const SECRET = 's3cret'

/** What the worker prints in production while its database is away. */
async function printedFor(asked: Asked[]): Promise<string> {
  const headers = { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' }
  const worker = Bun.spawn([process.execPath, `${import.meta.dir}/setup/ask-app.ts`], {
    env: {
      NODE_ENV: 'production',
      DATABASE_URL: 'postgres://nobody@127.0.0.1:1/none',
      INTERNAL_TOKEN: TOKEN,
    },
    stdin: new Blob([JSON.stringify(asked.map((request) => ({ headers, ...request })))]),
    stdout: 'pipe',
    stderr: 'inherit',
  })
  return new Response(worker.stdout).text()
}

test("a caller's mistake is a short warning, and only a fault of ours an error with its stack", async () => {
  const printed = await printedFor([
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
