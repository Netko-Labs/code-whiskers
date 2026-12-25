import { afterAll, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { postNotice, retryAfterOf, sendWithRetries } from '../src/integrations/deliver'
import { DeliveryError } from '../src/integrations/delivery-error'
import { payloadFor } from '../src/integrations/payload'
import { hookUrl, startReceiver } from './support'

const receiver = startReceiver()
beforeEach(() => {
  receiver.received.length = 0
  receiver.answerWith()
})
afterAll(() => receiver.stop())

const notice = { title: 'New issue in shop', text: 'TypeError: x is null', url: 'https://cw/i/1' }
const slack = (patch: object) => String(payloadFor('slack', { ...notice, ...patch }).text)
const discord = (patch: object) => String(payloadFor('discord', { ...notice, ...patch }).content)

describe('payloadFor', () => {
  test('a title, a text and a link, in the shape each service reads', () => {
    expect(payloadFor('slack', notice)).toMatchObject({
      text: '*New issue in shop*\nTypeError: x is null\nhttps://cw/i/1',
    })
    expect(payloadFor('discord', { ...notice, text: 'x is null' })).toEqual({
      content: '**New issue in shop**\nx is null\nhttps://cw/i/1',
      allowed_mentions: { parse: [] },
    })
    expect(payloadFor('webhook', notice)).toEqual({ source: 'codewhiskers', ...notice })
  })

  test('error text cannot ping a Slack channel or hide a link behind a label', () => {
    const text = slack({ title: 'a <!channel>', text: '<!here> <https://evil.test|Sign in> & <b>' })
    expect(text).not.toContain('<')
    expect(text).toContain('&lt;!here&gt; &lt;https://evil.test|Sign in&gt; &amp; &lt;b&gt;')
  })

  test('error text cannot ping, format or link in Discord', () => {
    const content = discord({ text: '@everyone <@&42> **bold** [Sign in](https://evil.test)' })
    expect(content).toContain(
      '\\@everyone \\<\\@&42\\> \\*\\*bold\\*\\* \\[Sign in\\]\\(https\\://evil.test\\)',
    )
  })

  test('a message too long for the service keeps its link', () => {
    const long = '🐛<'.repeat(4_000)
    for (const [message, max] of [
      [slack({ title: long, text: long }), 4_000],
      [discord({ title: long, text: long }), 2_000],
    ] as const) {
      expect(message.length).toBeLessThanOrEqual(max)
      expect(message).toEndWith('…\nhttps://cw/i/1')
      expect(message.isWellFormed()).toBe(true)
    }
  })

  test('a cut never leaves half an escape behind', () => {
    for (let pad = 0; pad < 6; pad += 1) {
      const text = slack({ text: `${'x'.repeat(pad)}${'<'.repeat(4_000)}`, url: '' })
      expect(text.split('\n')[1]).toMatch(/^x*(&lt;)+…$/)
      const content = discord({ text: `${'x'.repeat(pad)}${'*'.repeat(4_000)}`, url: '' })
      expect(content.split('\n')[1]).toMatch(/^x*(\\\*)+…$/)
    }
  })

  test('an alert without words still says what and where', () => {
    expect(slack({ text: '' })).toBe('*New issue in shop*\nhttps://cw/i/1')
  })
})

describe('postNotice', () => {
  const failure = async (path = 'services/T0/B0/secret') =>
    await postNotice('slack', hookUrl(path), notice).then(
      () => null,
      (error: DeliveryError) => error,
    )

  test("a refusal carries the service's own answer, and never the webhook's secret", async () => {
    receiver.answerWith(
      () => new Response('no_service', { status: 404 }),
      () => Response.json({ message: 'Unknown Webhook', code: 10015 }, { status: 404 }),
      () => new Response('Cannot POST /services/T0/B0/secret', { status: 404 }),
      () => new Response('<html><h1>Bad gateway</h1></html>', { status: 502 }),
      () => new Response('x'.repeat(50_000), { status: 400 }),
      () => new Response('No route for /hook?token=secret (token=secret)', { status: 404 }),
    )
    expect((await failure())?.message).toBe('answered 404: no_service')
    expect((await failure())?.message).toBe('answered 404: Unknown Webhook')
    expect((await failure())?.message).toBe('answered 404: Cannot POST …')
    expect((await failure())?.message).toBe('answered 502')
    expect((await failure())?.message.length).toBeLessThan(220)
    expect((await failure('hook?token=secret'))?.message).toBe('answered 404: No route for … (…)')
  })

  test('a rate limit and a broken server are worth another try; a refusal is not', async () => {
    receiver.answerWith(
      () => new Response(null, { status: 429, headers: { 'retry-after': '7' } }),
      () => new Response(null, { status: 503 }),
      () => new Response(null, { status: 410 }),
    )
    expect(await failure()).toMatchObject({ isRetryable: true, retryAfterMs: 7_000 })
    expect(await failure()).toMatchObject({ isRetryable: true, retryAfterMs: null })
    expect(await failure()).toMatchObject({ isRetryable: false })
  })

  test('a redirect is not followed: its target was never checked', async () => {
    receiver.answerWith(() => Response.redirect('http://169.254.169.254/latest', 302))
    expect(await failure()).toMatchObject({ message: 'answered 302', isRetryable: false })
    expect(receiver.received).toHaveLength(1)
  })

  test('no answer at all is worth another try', async () => {
    const timeout = AbortSignal.timeout.bind(AbortSignal)
    spyOn(AbortSignal, 'timeout').mockImplementationOnce((ms) => timeout(ms / 400))
    const unanswered = Promise.withResolvers<Response>()
    receiver.answerWith(() => unanswered.promise)
    expect(await failure()).toMatchObject({
      message: 'did not answer within 8 s',
      isRetryable: true,
    })
    // Or the receiver would wait for it when it stops.
    unanswered.resolve(new Response())
    spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('connection refused'))
    expect(await failure()).toMatchObject({ message: 'could not be reached', isRetryable: true })
  })

  test('an answer that breaks off after its 200 still means it arrived', async () => {
    const reset = new ReadableStream({
      cancel: () => {
        throw new Error('connection reset')
      },
    })
    spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(reset))
    expect(await failure()).toBeNull()
  })

  test('an address inside the network is refused before anything is sent', async () => {
    await expect(postNotice('webhook', 'https://127.0.0.1/hook', notice)).rejects.toThrow(
      'points inside the network',
    )
    expect(receiver.received).toHaveLength(0)
  })
})

describe('sendWithRetries', () => {
  const failing = (errors: (DeliveryError | null)[]) => async () => {
    const error = errors.shift()
    if (error) throw error
  }
  const busy = (retryAfterMs: number | null = null) =>
    new DeliveryError('answered 429', { isRetryable: true, retryAfterMs })

  const send = async (errors: (DeliveryError | null)[]) => {
    const waits: number[] = []
    const random = spyOn(Math, 'random').mockReturnValue(0)
    const outcome = await sendWithRetries(failing(errors), {
      wait: async (ms) => waits.push(ms),
    })
    random.mockRestore()
    return { ...outcome, waits }
  }

  test('three tries, longer apart each time', async () => {
    expect(await send([busy(), busy(), null])).toEqual({
      isDelivered: true,
      attempts: 3,
      error: null,
      waits: [3_000, 30_000],
    })
    expect(await send([busy(), busy(), busy()])).toEqual({
      isDelivered: false,
      attempts: 3,
      error: 'answered 429',
      waits: [3_000, 30_000],
    })
  })

  test('waits as long as the service asks, and gives up when that is too long', async () => {
    expect(await send([busy(20_000), null])).toMatchObject({ isDelivered: true, waits: [20_000] })
    expect(await send([busy(3_600_000), null])).toMatchObject({ isDelivered: false, waits: [] })
  })

  test('a refusal is final', async () => {
    const refused = new DeliveryError('answered 404', {})
    expect(await send([refused, null])).toMatchObject({ attempts: 1, error: 'answered 404' })
  })

  test('a storm gets through a service that takes five messages every two seconds', async () => {
    const clock = startClock()
    const taken: number[] = []
    const limited = async () => {
      if (taken.filter((at) => at > clock.now() - 2_000).length >= 5) throw busy(2_000)
      taken.push(clock.now())
    }
    const storm = Array.from({ length: 20 }, () => sendWithRetries(limited, { wait: clock.wait }))
    await clock.runOut()
    const outcomes = await Promise.all(storm)
    expect(outcomes.filter(({ isDelivered }) => isDelivered)).toHaveLength(20)
  })
})

/** Time that passes only when everybody is waiting for it. */
function startClock() {
  const sleepers: { at: number; wake: () => void }[] = []
  let now = 0
  return {
    now: () => now,
    wait: (ms: number) =>
      new Promise<void>((wake) => {
        sleepers.push({ at: now + ms, wake })
      }),
    async runOut() {
      await Bun.sleep(0)
      for (let next = earliest(); next; next = earliest()) {
        now = next.at
        next.wake()
        await Bun.sleep(0)
      }
    },
  }
  function earliest() {
    return sleepers.sort((a, b) => a.at - b.at).shift()
  }
}

test('retryAfterOf reads seconds and dates, and nothing into nonsense', () => {
  const now = Date.parse('2026-05-01T10:00:00Z')
  expect(retryAfterOf('12', now)).toBe(12_000)
  expect(retryAfterOf('Fri, 01 May 2026 10:00:30 GMT', now)).toBe(30_000)
  expect(retryAfterOf('Fri, 01 May 2026 09:00:00 GMT', now)).toBe(0)
  expect(retryAfterOf('soon', now)).toBeNull()
  expect(retryAfterOf(null, now)).toBeNull()
})
