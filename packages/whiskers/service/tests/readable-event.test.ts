import { describe, expect, test } from 'bun:test'
import { normalizeEvent } from '../src/queries/tracker'

describe('what a reader is not shown', () => {
  test('credentials are named, never shown', () => {
    const detail = normalizeEvent({
      request: {
        url: 'https://shop.test/reset?token=s3cret&step=2',
        query_string: 'api_key=s3cret&step=2',
        headers: [
          ['Authorization', 'Bearer s3cret'],
          ['Accept', 'text/html'],
        ],
        cookies: { sid: 's3cret' },
        data: { email: 'ada@example.com', password: 's3cret' },
      },
      extra: { client: { apiKey: 's3cret', retries: 3 }, input_tokens: 512 },
      contexts: { env: { auth: ['s3cret'], DB_PASS: 's3cret', MYSQL_PWD: 's3cret', PWD: '/app' } },
    })
    expect(JSON.stringify(detail)).not.toContain('s3cret')
    expect(detail.request).toMatchObject({
      url: 'https://shop.test/reset?token=[hidden]&step=2',
      headers: { Authorization: '[hidden]', Accept: 'text/html' },
      cookies: { sid: '[hidden]' },
      data: { email: 'ada@example.com', password: '[hidden]' },
    })
    expect(detail.extra).toEqual({ client: { apiKey: '[hidden]', retries: 3 }, input_tokens: 512 })
    expect(detail.contexts.env).toMatchObject({ DB_PASS: '[hidden]', PWD: '/app' })
  })

  test.each([
    ['{"email":"ada","password":"s3cret"}', { email: 'ada', password: '[hidden]' }],
    ['[{"client":{"apiKey":"s3cret"}}]', [{ client: { apiKey: '[hidden]' } }]],
    ['email=ada&password=s3cret&cvc=123&step=2', 'email=ada&password=[hidden]&cvc=[hidden]&step=2'],
    ['{"password": "s3cret \\" two","bio":"cut by th', '{"password": [hidden],"bio":"cut by th'],
    [
      '{"cvc":123,"bio":"cut inside","password":"s3cr',
      '{"cvc":[hidden],"bio":"cut inside","password":[hidden]',
    ],
    ['user%5Bpassword%5D=s3cret&user[name]=ada', 'user%5Bpassword%5D=[hidden]&user[name]=ada'],
    ['card[number]=4242&card%5Bnumber%5D=4242', 'card[number]=[hidden]&card%5Bnumber%5D=[hidden]'],
    [
      '--x\r\nname="password"\r\n\r\ns3cret two\r\n--x--',
      '--x\r\nname="password"\r\n\r\n[hidden]\r\n--x--',
    ],
    ['hello', 'hello'],
  ])('a body sent as the text %p hides the same values', (data, shown) => {
    expect(normalizeEvent({ request: { data } }).request?.data).toEqual(shown)
  })

  test('text says who somebody was, never how they got in', () => {
    const detail = normalizeEvent({
      request: { headers: { Referer: 'https://shop.test/reset?token=s3cret&step=2' } },
      extra: { config: '{"db":"postgres://app:s3cret@db:5432/shop","secret":"s3cret"}' },
      breadcrumbs: [{ category: 'console', message: 'signed in with token=s3cret' }],
    })
    expect(JSON.stringify(detail)).not.toContain('s3cret')
    expect(detail.request?.headers?.Referer).toBe('https://shop.test/reset?token=[hidden]&step=2')
    expect(detail.extra?.config).toEqual({
      db: 'postgres://app:[hidden]@db:5432/shop',
      secret: '[hidden]',
    })
  })

  test('an error says what failed, never with what', () => {
    const cause = { type: 'Error', value: 'cannot reach redis://:s3cret@cache:6379' }
    const thrown = { type: 'DbError', value: 'cannot reach postgres://app:s3cret@db/shop' }
    const detail = normalizeEvent({
      transaction: 'GET /reset?token=s3cret',
      exception: { values: [cause, thrown] },
      tags: [
        ['api_key', 's3cret'],
        ['callback', 'https://shop.test/?token=s3cret&step=2'],
        ['max_tokens', 4096],
        ['cvc', 123],
        ['secret', ''],
        ['plan', '{"name":"pro"}'],
      ],
    })
    expect(JSON.stringify(detail)).not.toContain('s3cret')
    expect(detail.message).toBe('DbError: cannot reach postgres://app:[hidden]@db/shop')
    expect(detail.exceptions.map(({ value }) => value)).toEqual([
      'cannot reach postgres://app:[hidden]@db/shop',
      'cannot reach redis://:[hidden]@cache:6379',
    ])
    expect(detail.transaction).toBe('GET /reset?token=[hidden]')
    expect(detail.tags).toEqual({
      api_key: '[hidden]',
      callback: 'https://shop.test/?token=[hidden]&step=2',
      max_tokens: '4096',
      cvc: '[hidden]',
      secret: '',
      plan: '{"name":"pro"}',
    })
  })

  test('nor is what somebody pays with, whatever type it came as', () => {
    const { request } = normalizeEvent({
      request: {
        data: {
          payment: { cardNumber: '4242424242424242', cvc: 123 },
          card: { number: '4242424242424242', brand: 'visa' },
          order: { number: 81 },
          cvv: '',
        },
      },
    })
    expect(request?.data).toEqual({
      payment: { cardNumber: '[hidden]', cvc: '[hidden]' },
      card: { number: '[hidden]', brand: 'visa' },
      order: { number: 81 },
      cvv: '',
    })
  })

  test.each([
    ['card=4111 1111 1111 1111&step=2', 'card=[hidden]&step=2'],
    ['pan=4111111111111111', 'pan=[hidden]'],
    ['cc=4111+1111+1111+1111&dd=4111%201111%201111%201111', 'cc=[hidden]&dd=[hidden]'],
    ['charging 5555-5555-5555-4444 failed.', 'charging [hidden] failed.'],
    ['{"payment":{"account":"3782 822463 10005"}}', { payment: { account: '[hidden]' } }],
    ['{"payment":{"account":378282246310005}}', { payment: { account: '[hidden]' } }],
  ])('a card number is hidden under any name: %p', (data, shown) => {
    expect(normalizeEvent({ request: { data } }).request?.data).toEqual(shown)
  })

  test.each([
    'order=4111111111111112',
    'at 1798168352466003',
    'call +49 1512 3456 789',
    'rate 0.4111111111111111',
    'trace 4111111111111111abcdef0123456789',
    '4111111111111111-2222-3333',
  ])('a long number that is no card stays: %p', (data) => {
    expect(normalizeEvent({ request: { data } }).request?.data).toBe(data)
  })
})

describe('what a page cannot hold', () => {
  test('the colors of a terminal, which it would show as [31m', () => {
    const red = (text: string) => `\u001b[31m${text}\u001b[39m`
    const detail = normalizeEvent({
      exception: { values: [{ type: 'TimeoutError', value: `click: ${red('too late')}` }] },
      breadcrumbs: [{ category: 'console', message: `${red('WARN')} pool is full` }],
    })
    expect(detail.message).toBe('TimeoutError: click: too late')
    expect(detail.exceptions[0]?.value).toBe('click: too late')
    expect(detail.breadcrumbs[0]?.message).toBe('WARN pool is full')
    expect(normalizeEvent({ message: red('') }).message).toBe(normalizeEvent({}).message)
  })

  test('a value too long for a page is cut and says so', () => {
    const long = 'x'.repeat(50_000)
    const detail = normalizeEvent({
      exception: { values: [{ type: 'Error', value: long }] },
      extra: { dump: long, id: 7 },
      request: { url: long },
      breadcrumbs: [{ message: long }],
    })
    const end = '… (40000 more characters)'
    expect(String(detail.extra?.dump)).toEndWith(end)
    expect(detail.extra?.id).toBe(7)
    expect(detail.request?.url).toEndWith(end)
    expect(detail.exceptions[0]?.value).toEndWith(end)
    expect(detail.message).toEndWith('… (40007 more characters)')
    expect(detail.breadcrumbs[0]?.message).toEndWith('… (48000 more characters)')
  })

  const words = ['a', '-', 'token', '"token', 'token=', "a-token: '", '://a:', 'name="token" ']
  const tokens = ['bearer ', 'bearer+', 'eyJ-', 'eyJa.', '-----BEGIN PRIVATE KEY-----']
  test.each([...words, ...tokens])('a megabyte of %p does not keep the worker busy', (part) => {
    const long = part.repeat(1_000_000 / part.length)
    const startedAt = performance.now()
    normalizeEvent({ request: { url: long, data: long }, breadcrumbs: [{ message: long }] })
    expect(performance.now() - startedAt).toBeLessThan(2_000)
  })

  test('a value nested without end is opened as far as a page goes', () => {
    const extra = JSON.parse(`${'{"a":'.repeat(20_000)}1${'}'.repeat(20_000)}`)
    expect(JSON.stringify(normalizeEvent({ extra: { id: 7, extra } }).extra)).toStartWith(
      '{"id":7,"extra":{"a":{"a":',
    )
  })
})
