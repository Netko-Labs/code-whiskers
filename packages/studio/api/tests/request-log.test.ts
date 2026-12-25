import { expect, test } from 'bun:test'
import type { Asked } from './setup/types'

const TOKEN = 'internal-test-token'
const SECRET = 's3cret'

/** What studio prints in production while its database is away. */
async function printedFor(asked: Asked[]): Promise<string> {
  const headers = { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' }
  const studio = Bun.spawn([process.execPath, `${import.meta.dir}/setup/ask-app.ts`], {
    env: {
      NODE_ENV: 'production',
      AUTH_SECRET: 'secret-for-tests-of-thirty-two-characters',
      BASE_URL: 'https://studio.test',
      DATABASE_URL: 'postgres://nobody@127.0.0.1:1/none',
      INTERNAL_TOKEN: TOKEN,
    },
    stdin: new Blob([JSON.stringify(asked.map((request) => ({ headers, ...request })))]),
    stdout: 'pipe',
    stderr: 'inherit',
  })
  return new Response(studio.stdout).text()
}

test("a caller's mistake is a short warning, and only a fault of ours an error with its stack", async () => {
  const topics = JSON.stringify({ topics: SECRET })
  const large = JSON.stringify({ topics: [SECRET.repeat(200_000)] })
  const printed = await printedFor([
    { path: '/internal/installation?id=none' },
    { path: '/internal/events', method: 'POST', body: topics },
    { path: '/internal/events', method: 'POST', body: `{"topics": ${SECRET}}` },
    { path: '/internal/events', method: 'POST', body: large },
    { path: `/nowhere?key=${SECRET}` },
    { path: '/internal/installation?id=7' },
  ])
  expect(printed).not.toContain(SECRET)

  const lines = printed
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line))
  const refused = { level: 'warn', msg: 'request refused' }
  const events = { ...refused, method: 'POST', path: '/api/internal/events' }
  expect(lines).toMatchObject([
    {
      ...refused,
      method: 'GET',
      path: '/api/internal/installation',
      status: 422,
      refusal: 'query.id: Invalid input: expected number, received NaN',
    },
    {
      ...events,
      status: 422,
      refusal: 'body.topics: Invalid input: expected array, received string',
    },
    { ...events, status: 400, refusal: 'the body could not be read' },
    { ...events, status: 413, refusal: 'body over 1 MiB' },
    { ...refused, path: '/api/nowhere', status: 404, refusal: 'no such route' },
    {
      level: 'error',
      path: '/api/internal/installation',
      err: expect.stringContaining('Failed to connect'),
      stack: expect.stringMatching(/^\s+at /),
    },
  ])
})
