import { afterAll, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import dns from 'node:dns/promises'
import net from 'node:net'
import { postNotice } from '../src/integrations/deliver'
import { certificateFor, type Received } from './support'

/** Addresses for documentation: public, and nobody's. What is sent to them is brought here. */
const FIRST = '203.0.113.10'
const SECOND = '203.0.113.11'
const SIX = '2001:db8::10'

const hooks = await certificateFor('hooks.test')
const other = await certificateFor('other.test', FIRST, SIX)
const received: (Received & { host: string | null; authorization?: string })[] = []

/** Knows one name; who asks for another, or for none, is shown the certificate of `other.test`. */
const service = Bun.serve({
  port: 0,
  hostname: '127.0.0.1',
  tls: [other, { ...hooks, serverName: 'hooks.test' }],
  async fetch(request) {
    received.push({
      host: request.headers.get('host'),
      authorization: request.headers.get('authorization') ?? undefined,
      path: new URL(request.url).pathname,
      body: (await request.json()) as Record<string, unknown>,
    })
    return new Response('ok')
  },
})

let addresses: string[] = []
const lookup = spyOn(dns, 'lookup').mockImplementation((async () =>
  addresses.map((address) => ({ address }))) as unknown as typeof dns.lookup)

const sentTo: string[] = []
const certified: (string | undefined)[] = []
const send = spyOn(globalThis, 'fetch').mockImplementation((async (
  input: string | URL | Request,
  init?: BunFetchRequestInit,
) => {
  const url = new URL(input instanceof Request ? input.url : input)
  // Studio may still be asking the worker about an installation that another test file saved.
  if (url.port !== String(service.port)) throw new Error(`not from this file: ${url.host}`)
  sentTo.push(url.hostname)
  certified.push(init?.tls?.serverName)
  if (!net.isIP(url.hostname.replace(/^\[|\]$/g, ''))) throw new Error(`by name: ${url.host}`)
  url.hostname = '127.0.0.1'
  return await Bun.fetch(url, { ...init, tls: { ...init?.tls, ca: [hooks.cert, other.cert] } })
}) as typeof fetch)

const openSocket = net.connect
const connect = spyOn(net, 'connect')

beforeEach(() => {
  received.length = 0
  sentTo.length = 0
  certified.length = 0
})
afterAll(async () => {
  for (const spy of [lookup, send, connect]) spy.mockRestore()
  await service.stop(true)
})

const notice = { title: 'New issue in shop', text: 'TypeError: x is null' }
const sendTo = async (name: string, ...resolved: string[]) => {
  addresses = resolved
  await postNotice('webhook', `https://${name}:${service.port}/hook/secret`, notice)
}

describe('a webhook with a name', () => {
  test('is sent to the address that was checked, under its own name', async () => {
    await sendTo('hooks.test', FIRST)
    expect(sentTo).toEqual([FIRST])
    expect(received).toEqual([
      {
        host: `hooks.test:${service.port}`,
        path: '/hook/secret',
        body: { source: 'codewhiskers', ...notice },
      },
    ])
    expect(certified).toEqual(['hooks.test'])
  })

  test.each([
    ['50%25%3Aoff', '50%:off'],
    ['50%', '50%'],
  ])('brings the name and the password it holds: %s', async (written, password) => {
    await sendTo(`ops:${written}@hooks.test`, FIRST)
    expect(received).toMatchObject([
      {
        host: `hooks.test:${service.port}`,
        authorization: `Basic ${btoa(`ops:${password}`)}`,
      },
    ])
  })

  test('is sent to an IPv6 address too', async () => {
    await sendTo('hooks.test', SIX)
    expect(sentTo).toEqual([`[${SIX}]`])
    expect(received).toHaveLength(1)
  })

  test('is looked up again for every send', async () => {
    await sendTo('hooks.test', FIRST)
    await sendTo('hooks.test', SECOND)
    expect(sentTo).toEqual([FIRST, SECOND])
    await expect(sendTo('hooks.test', '10.0.0.8')).rejects.toThrow('points inside the network')
    expect(sentTo).toHaveLength(2)
  })

  test('is refused when one of its addresses is inside the network', async () => {
    await expect(sendTo('hooks.test', FIRST, '10.0.0.8')).rejects.toThrow(
      'points inside the network',
    )
    expect(sentTo).toEqual([])
  })

  test('is not sent to a service that holds a certificate for another name', async () => {
    await expect(sendTo('stranger.test', FIRST)).rejects.toThrow('could not be reached')
    expect(sentTo).toEqual([FIRST])
    expect(received).toEqual([])
  })
})

describe('a webhook whose URL holds an address', () => {
  test.each([FIRST, `[${SIX}]`])('is sent to %s, whose certificate is for that', async (host) => {
    await sendTo(host)
    expect(sentTo).toEqual([host])
    expect(received.map(({ host }) => host)).toEqual([`${host}:${service.port}`])
  })

  test('is not sent to a service that holds a certificate for another one', async () => {
    await expect(sendTo(SECOND)).rejects.toThrow('could not be reached')
    expect(sentTo).toEqual([SECOND])
    expect(received).toEqual([])
  })
})

describe('a webhook with several addresses', () => {
  const others = ['203.0.113.1', '203.0.113.2', '203.0.113.3']
  /** Every other address refuses, and a silent one never says anything. */
  const takingConnections = (alive: string[], silent: string[] = []) =>
    connect.mockImplementation(((options: net.TcpNetConnectOpts) => {
      const { host = '' } = options
      if (alive.includes(host)) return openSocket({ ...options, host: '127.0.0.1' })
      return silent.includes(host)
        ? new net.Socket()
        : new net.Socket().destroy(new Error('refused'))
    }) as typeof net.connect)

  test('is sent to one that takes a connection', async () => {
    takingConnections([SECOND])
    await sendTo('hooks.test', FIRST, SECOND)
    expect(sentTo).toEqual([SECOND])
    expect(received).toHaveLength(1)
  })

  test('does not wait for one that never answers', async () => {
    takingConnections([SECOND], [FIRST])
    await sendTo('hooks.test', FIRST, SECOND)
    expect(sentTo).toEqual([SECOND])
  })

  test('goes on past the first four, which refuse or say nothing', async () => {
    takingConnections([SECOND])
    await sendTo('hooks.test', FIRST, ...others, SECOND)
    expect(sentTo).toEqual([SECOND])
    takingConnections([SECOND], [FIRST])
    await sendTo('hooks.test', FIRST, ...others, SECOND)
    expect(sentTo).toEqual([SECOND, SECOND])
  })

  test('is still sent when none takes one, as behind a proxy', async () => {
    takingConnections([])
    await sendTo('hooks.test', FIRST, SECOND)
    expect(sentTo).toEqual([FIRST])
    expect(received).toHaveLength(1)
  })

  test('is still sent when none says anything in the time it has', async () => {
    connect.mockImplementation((({ timeout = 0 }: net.TcpNetConnectOpts) =>
      new net.Socket().setTimeout(timeout / 300)) as typeof net.connect)
    await sendTo('hooks.test', FIRST, SECOND)
    expect(sentTo).toEqual([FIRST])
  })
})
