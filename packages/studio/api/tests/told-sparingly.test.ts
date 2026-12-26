import { afterEach, describe, expect, jest, test } from 'bun:test'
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

const FIFTY_AND_TWO_PUSHES = `
  const { forwardToWhiskers } = await import('${import.meta.dir}/../src/shared/whiskers-proxy')
  const send = (path) =>
    forwardToWhiskers(new Request('https://studio.test' + path, { method: 'POST', body: '{}' }))
  const paths = [...Array(50).fill('/api/1/envelope'), ...Array(2).fill('/webhooks/github')]
  const answers = await Promise.all(paths.map(send))
  console.log(JSON.stringify(answers.map(({ status }) => status)))
`

describe('of fifty events and two pushes, studio writes down', () => {
  const written = async (worker: string) => {
    const studio = Bun.spawn([process.execPath, '-e', FIFTY_AND_TWO_PUSHES], {
      env: {
        NODE_ENV: 'production',
        AUTH_SECRET: 'secret-for-tests-of-thirty-two-characters',
        BASE_URL: 'https://studio.test',
        DATABASE_URL: 'postgres://nobody@127.0.0.1:1/none',
        INTERNAL_TOKEN: 'internal-test-token',
        WHISKERS_URL: worker,
      },
      stdout: 'pipe',
    })
    const said = (await new Response(studio.stdout).text()).trim().split('\n')
    const lines = said.map((line) => JSON.parse(line))
    return {
      answers: lines.pop(),
      lines: lines.map(({ level, msg, path }) => `${level}: ${msg} ${path}`).toSorted(),
    }
  }

  test('one line for each door, when the worker is away', async () => {
    expect(await written('http://127.0.0.1:1')).toEqual({
      answers: Array(52).fill(503),
      lines: [
        'warn: whiskers unreachable /api/1/envelope',
        'warn: whiskers unreachable /webhooks/github',
      ],
    })
  })

  test('one for the pushes, when it knows neither their signature nor the key', async () => {
    const worker = Bun.serve({ port: 0, fetch: () => new Response(null, { status: 401 }) })
    expect(await written(`http://127.0.0.1:${worker.port}`)).toEqual({
      answers: Array(52).fill(401),
      lines: ['warn: webhook with a wrong signature /webhooks/github'],
    })
    await worker.stop(true)
  })
})
