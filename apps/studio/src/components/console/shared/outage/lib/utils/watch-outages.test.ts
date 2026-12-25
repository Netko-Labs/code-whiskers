import { afterEach, describe, expect, test } from 'bun:test'
import { QueryClient, QueryObserver } from '@tanstack/react-query'
import { ResponseError } from '@/integrations/observability'
import type { Outage, OutageWatch } from '../types'
import { watchOutages } from './watch-outages'

const WAIT_MS = 5
const silence = () => new ResponseError('whiskers is not answering', 503)

let watch: OutageWatch | undefined
afterEach(() => watch?.stop())

/** A console with a few reads on screen, and servers a test can take away. */
function openConsole(chancesMs: readonly number[] = [0], waitMs = WAIT_MS) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const servers = { outage: null as Outage | null, asked: 0 }
  const said: (Outage | null)[] = []
  watch = watchOutages({
    queryClient,
    ask: async () => {
      servers.asked += 1
      return servers.outage
    },
    onChange: (outage) => said.push(outage),
    waitMs: () => waitMs,
    chancesMs,
  })

  const read = (key: string, failure: () => Error | null) => {
    const seen = { times: 0 }
    const observer = new QueryObserver(queryClient, {
      queryKey: [key],
      queryFn: async () => {
        seen.times += 1
        const error = failure()
        if (error) throw error
        return key
      },
    })
    const unmount = observer.subscribe(() => {})
    return { seen, unmount, observer, status: () => observer.getCurrentResult().status }
  }
  return { queryClient, servers, said, read }
}

const isDown = (outage: Outage | null) => (outage ? silence() : null)

/** However slow the machine is: what is waited for, not a guess at how long it takes. */
async function until(isSo: () => boolean): Promise<void> {
  for (let tries = 0; !isSo(); tries += 1) {
    if (tries > 1_000) throw new Error(`never came true: ${isSo}`)
    await Bun.sleep(1)
  }
}

describe('watchOutages', () => {
  test('asks nothing while every read is answered', async () => {
    const { servers, said, read } = openConsole()
    read('issues', () => null)
    await Bun.sleep(WAIT_MS * 3)
    expect(servers.asked).toBe(0)
    expect(said).toEqual([])
  })

  test('says what is wrong, and every page recovers by itself when it is over', async () => {
    const { servers, said, read } = openConsole()
    servers.outage = 'unreachable'
    const issues = read('issues', () => isDown(servers.outage))
    const reviews = read('reviews', () => isDown(servers.outage))
    const members = read('members', () => null)
    await until(() => servers.asked > 2)
    expect(said.at(-1)).toBe('unreachable')
    expect([issues.seen.times, reviews.seen.times]).toEqual([1, 1])

    servers.outage = null
    await until(() => issues.status() === 'success' && reviews.status() === 'success')
    expect(said.at(-1)).toBeNull()
    expect(members.seen.times).toBe(1)

    const { asked } = servers
    await Bun.sleep(WAIT_MS * 4)
    expect(servers.asked).toBe(asked)
  })

  test('studio back before its worker: its own pages load at once', async () => {
    const { servers, read } = openConsole()
    servers.outage = 'away'
    const members = read('members', () => (servers.outage === 'away' ? new TypeError('x') : null))
    const issues = read('issues', () => isDown(servers.outage))
    await until(() => members.status() === 'error' && servers.asked > 0)

    servers.outage = 'unreachable'
    await until(() => members.status() === 'success')
    expect(issues.status()).toBe('error')
  })

  test('a read that fails while all is well is not asked about for ever', async () => {
    const { servers, said, read } = openConsole([0, WAIT_MS])
    const broken = read('broken', () => new ResponseError('internal error', 500))
    await until(() => broken.seen.times === 3)
    await Bun.sleep(WAIT_MS * 4)
    expect(broken.seen.times).toBe(3)
    expect(servers.asked).toBe(2)
    expect(said).toEqual([null, null])
  })

  test('a refusal is an answer', async () => {
    const { servers, read } = openConsole()
    read('gone', () => new ResponseError('it is not there any more', 404))
    await Bun.sleep(WAIT_MS * 2)
    expect(servers.asked).toBe(0)
  })

  test('whatever answers during an outage brings the next question forward', async () => {
    const { queryClient, servers, said, read } = openConsole([0], 60_000)
    servers.outage = 'unreachable'
    const issues = read('issues', () => isDown(servers.outage))
    await until(() => said.at(-1) === 'unreachable')

    servers.outage = null
    await queryClient.refetchQueries({ queryKey: ['issues'] })
    await until(() => said.at(-1) === null)
    expect(issues.status()).toBe('success')
  })

  test('stops with the console', async () => {
    const { servers, read } = openConsole()
    servers.outage = 'unreachable'
    read('issues', () => isDown(servers.outage))
    await until(() => servers.asked > 0)
    watch?.stop()
    const { asked } = servers
    await Bun.sleep(WAIT_MS * 3)
    expect(servers.asked).toBe(asked)
  })
})
