import { afterEach, expect, jest, test } from 'bun:test'
import { TOLD_EVERY_MS } from '../src/shared/constants'
import { tellSparingly } from '../src/shared/told-sparingly'

afterEach(() => jest.useRealTimers())

test('the first of a kind is told at once, and what follows in one line a minute', () => {
  jest.useFakeTimers()
  const told: string[] = []
  const happens = (kind: string, path: string) =>
    tellSparingly(kind, (times) => told.push(`${kind} ${path} ${times ?? 'once'}`))
  const aMinuteLater = () => {
    jest.advanceTimersByTime(TOLD_EVERY_MS)
    return told.splice(0)
  }

  for (const path of ['/a', '/b', '/c']) happens('full', path)
  happens('away', '/d')
  expect(told.splice(0)).toEqual(['full /a once', 'away /d once'])

  expect(aMinuteLater()).toEqual(['full /c 2'])
  happens('full', '/e')
  expect(aMinuteLater()).toEqual(['full /e 1'])
  expect(aMinuteLater()).toEqual([])

  happens('full', '/f')
  expect(told).toEqual(['full /f once'])
})

const FIFTY_AND_A_PUSH = `
  const { forwardToWhiskers } = await import('${import.meta.dir}/../src/shared/whiskers-proxy')
  const send = (path) =>
    forwardToWhiskers(new Request('https://studio.test' + path, { method: 'POST', body: '{}' }))
  const paths = [...Array(50).fill('/api/1/envelope'), '/webhooks/github']
  const answers = await Promise.all(paths.map(send))
  console.log(JSON.stringify(answers.map(({ status }) => status)))
`

test('fifty events for a worker that is away make one line in the log, and a push its own', async () => {
  const studio = Bun.spawn([process.execPath, '-e', FIFTY_AND_A_PUSH], {
    env: {
      NODE_ENV: 'production',
      AUTH_SECRET: 'secret-for-tests-of-thirty-two-characters',
      BASE_URL: 'https://studio.test',
      DATABASE_URL: 'postgres://nobody@127.0.0.1:1/none',
      INTERNAL_TOKEN: 'internal-test-token',
      WHISKERS_URL: 'http://127.0.0.1:1',
    },
    stdout: 'pipe',
  })
  const said = (await new Response(studio.stdout).text()).trim().split('\n')
  const lines = said.map((line) => JSON.parse(line))
  expect(lines.pop()).toEqual(Array(51).fill(503))
  expect(lines.map(({ level, msg, path }) => `${level}: ${msg} ${path}`).toSorted()).toEqual([
    'warn: whiskers unreachable /api/1/envelope',
    'warn: whiskers unreachable /webhooks/github',
  ])
})
