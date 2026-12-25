import { describe, expect, test } from 'bun:test'
import { brotliCompressSync, deflateRawSync, deflateSync, gzipSync } from 'node:zlib'
import { MAX_EVENT_NAME } from '@code-whiskers/whiskers-domain'
import {
  beginBody,
  envelopeKeyOf,
  eventItemOf,
  MAX_ENVELOPE_BYTES,
  MAX_ENVELOPE_ITEMS,
  MAX_EVENT_BYTES,
  MAX_EVENT_VALUES,
  parseStoreEvent,
  readIngestBody,
} from '../src/tracker'

const envelope = (items: Array<[Record<string, unknown>, Record<string, unknown>]>) =>
  [
    JSON.stringify({ event_id: 'abc', sent_at: '2026-08-27T00:00:00Z' }),
    ...items.flatMap(([header, payload]) => [JSON.stringify(header), JSON.stringify(payload)]),
  ].join('\n')

const bytesOf = (...parts: Array<string | Uint8Array>) =>
  Buffer.concat(parts.map((part) => (typeof part === 'string' ? Buffer.from(part) : part)))

/** As the door does it: it finds the event, and then reads it. */
function parseEnvelope(raw: string | Uint8Array) {
  const item = eventItemOf(bytesOf(raw))
  return item && parseStoreEvent(item)
}

const post = (body: Uint8Array, encoding?: string) =>
  new Request('http://whiskers.test/api/1/envelope', {
    method: 'POST',
    headers: encoding ? { 'content-encoding': encoding } : {},
    body,
  })

describe('envelopeKeyOf', () => {
  const keyIn = (header: string) => envelopeKeyOf(bytesOf(`${header}\n{"type":"event"}\n{}`))
  const keyOf = (dsn: unknown) => keyIn(JSON.stringify({ event_id: 'e1', dsn }))

  test('reads the key off the DSN, with the secret of an old one or under a path', () => {
    expect(keyOf('https://abc@errors.example/1')).toBe('abc')
    expect(keyOf('https://abc:secret@errors.example/1')).toBe('abc')
    expect(keyOf('http://abc@errors.example:4450/prefix/1')).toBe('abc')
    expect(envelopeKeyOf(bytesOf('{"dsn":"https://abc@errors.example/1"}'))).toBe('abc')
  })

  test('finds none where nobody named one, and none in a line longer than any SDK writes', () => {
    for (const dsn of [undefined, null, 7, '', 'abc', 'https://errors.example/1']) {
      expect(keyOf(dsn)).toBeUndefined()
    }
    for (const header of [
      '',
      'no json',
      '[]',
      `{"pad":"${'x'.repeat(20_000)}","dsn":"https://abc@e/1"}`,
    ]) {
      expect(keyIn(header)).toBeUndefined()
    }
  })
})

describe('an envelope', () => {
  test('extracts the event item and skips the rest', () => {
    const raw = envelope([
      [{ type: 'session' }, { sid: 'x' }],
      [{ type: 'event' }, { event_id: 'e1', level: 'error', message: 'boom' }],
    ])
    expect(parseEnvelope(raw)?.event_id).toBe('e1')
  })

  test('takes the one event an envelope may have, however many are in it', () => {
    const raw = envelope([
      [{ type: 'event' }, { event_id: 'e1' }],
      [{ type: 'event' }, { event_id: 'e2' }],
    ])
    expect(parseEnvelope(raw)?.event_id).toBe('e1')
    expect(parseEnvelope('{}\n{"type":"event"}\nbroken\n{"type":"event"}\n{}')).toBeUndefined()
  })

  test('takes an event as large as Sentry does, and none larger', () => {
    const eventOf = (size: number) => {
      const filler = 'x'.repeat(size - '{"message":""}'.length)
      return bytesOf(`{}\n{"type":"event"}\n{"message":"${filler}"}`)
    }
    expect(parseEnvelope(eventOf(MAX_EVENT_BYTES))).toBeDefined()
    expect(parseEnvelope(eventOf(MAX_EVENT_BYTES + 1))).toBeUndefined()
  })

  test('leaves out an event of far more objects than an SDK sends, however few bytes', () => {
    const itself = 1
    const eventOf = (values: number) =>
      parseEnvelope(`{}\n{"type":"event"}\n{"tags":[${Array(values - itself - 1).fill('[]')}]}`)
    expect(eventOf(MAX_EVENT_VALUES)).toBeDefined()
    expect(eventOf(MAX_EVENT_VALUES + 1)).toBeUndefined()
  })

  test('stops looking after more items than any SDK sends', () => {
    const behind = (lines: number) =>
      `{}\n${'x\n'.repeat(lines)}{"type":"event"}\n{"event_id":"e5"}`
    expect(parseEnvelope(behind(MAX_ENVELOPE_ITEMS - 1))?.event_id).toBe('e5')
    expect(parseEnvelope(behind(MAX_ENVELOPE_ITEMS))).toBeUndefined()
    const beside = (named: number) =>
      `{}\n{"type":"attachment","filename":"${'x'.repeat(named)}"}\n\n{"type":"event"}\n{}`
    expect(parseEnvelope(beside(1_000))).toBeDefined()
    expect(parseEnvelope(beside(100_000))).toBeUndefined()
  })

  test('resyncs past malformed lines', () => {
    expect(parseEnvelope('{}\nnot-json\n{"type":"event"}\n{"event_id":"e2"}')).toBeDefined()
    expect(parseEnvelope('')).toBeUndefined()
  })

  test('slices binary items by their declared length', () => {
    const attachment = new Uint8Array([0x0a, 0xff, 0x00, 0x7b, 0x0a, 0x0a, 0xfe])
    const event = JSON.stringify({ event_id: 'e3', message: 'after the attachment' })
    const raw = bytesOf(
      '{"event_id":"e3"}\n',
      `{"type":"attachment","length":${attachment.byteLength},"filename":"blob.bin"}\n`,
      attachment,
      '\n',
      `{"type":"event","length":${Buffer.byteLength(event)}}\n`,
      event,
    )
    expect(parseEnvelope(raw)?.event_id).toBe('e3')
  })

  test('a length-delimited payload need not end in a newline', () => {
    const event = JSON.stringify({ event_id: 'e4' })
    const session = '{"sid":"x"}'
    const raw = bytesOf(
      '{}\n',
      `{"type":"session","length":${session.length}}\n`,
      session,
      `{"type":"event","length":${event.length}}\n`,
      event,
    )
    expect(parseEnvelope(raw)?.event_id).toBe('e4')
  })

  test('text the database cannot hold is cleaned, not a reason to lose the event', () => {
    const sent = String.raw`{"message":"a\u0000b","tags":{"user":"\ud83d"}}`
    const cleaned = { message: 'ab', tags: { user: '\ufffd' } }
    expect(parseStoreEvent(bytesOf(sent))).toMatchObject(cleaned)
    expect(parseEnvelope(bytesOf(`{}\n{"type":"event"}\n${sent}`))).toMatchObject(cleaned)
  })
})

describe('parseStoreEvent', () => {
  test('invalid JSON is a malformed event, not a throw', () => {
    expect(parseStoreEvent(bytesOf('{not json'))).toBeUndefined()
    expect(parseStoreEvent(bytesOf('{"event_id":"s1"}'))?.event_id).toBe('s1')
  })

  test('loses the characters Postgres refuses, wherever they are, and nothing else', () => {
    const event = parseStoreEvent(
      bytesOf(
        String.raw`{"message":"cut\u0000 off \ud83d here","extra":{"a\u0000b":["\udc00x",1,null]},`,
        String.raw`"tags":{"kept":"\ud83d\ude00 and C:\\u0000"}}`,
      ),
    )
    expect(event).toMatchObject({
      message: 'cut off \ufffd here',
      extra: { ab: ['\ufffdx', 1, null] },
      tags: { kept: '\u{1f600} and C:\\u0000' },
    })
  })

  test('is cut where it nests deeper than Postgres can read back', () => {
    const nested = (levels: number) => `${'{"a":'.repeat(levels)}1${'}'.repeat(levels)}`
    const read = (levels: number) =>
      JSON.stringify(parseStoreEvent(bytesOf(`{"message":"m","extra":${nested(levels)}}`))?.extra)
    expect(read(20)).toBe(nested(20))
    expect(read(20_000).length).toBeLessThan(1_000)
  })

  test('is cleaned and cut in one go when it needs both', () => {
    const nested = `${'{"a":'.repeat(20_000)}1${'}'.repeat(20_000)}`
    const event = parseStoreEvent(
      bytesOf(String.raw`{"message":"a\u0000b","extra":{"deep\u0000":${nested}}}`),
    )
    expect(event).toMatchObject({ message: 'ab', extra: { deep: { a: { a: {} } } } })
  })

  test('a release cut inside an emoji is still text Postgres takes', () => {
    const release = `${'r'.repeat(MAX_EVENT_NAME - 1)}\u{1f600}`
    const event = parseStoreEvent(bytesOf(JSON.stringify({ message: 'm', release })))
    expect(event?.release?.isWellFormed()).toBe(true)
  })

  test('an odd field reads as absent instead of costing the event', () => {
    const event = parseStoreEvent(
      bytesOf(
        JSON.stringify({
          event_id: 'x'.repeat(5_000),
          level: null,
          environment: { name: 'production' },
          release: `web@${'1'.repeat(5_000)}`,
          tags: null,
          fingerprint: ['checkout', null, 7],
          exception: { values: [null, { type: 'Error', value: { code: 'E_LIMIT' } }] },
        }),
      ),
    )
    expect(event?.event_id).toBeUndefined()
    expect(event?.level).toBeUndefined()
    expect(event?.environment).toBeUndefined()
    expect(event?.release).toHaveLength(MAX_EVENT_NAME)
    expect(event?.fingerprint).toEqual(['checkout', '7'])
    expect(event?.exception).toMatchObject({ values: [{ value: '{"code":"E_LIMIT"}' }] })
  })
})

describe('readIngestBody', () => {
  const json = bytesOf('{"event_id":"z1"}')

  test.each([
    ['gzip', gzipSync(json)],
    [' GZip ', gzipSync(json)],
    ['deflate', deflateSync(json)],
    ['deflate', deflateRawSync(json)],
    ['br', brotliCompressSync(json)],
    ['gzip, br', brotliCompressSync(gzipSync(json))],
    ['identity', json],
  ])('decodes %p', async (encoding, body) => {
    const read = await readIngestBody(post(body, encoding))
    expect(read.ok && Buffer.from(read.bytes).toString()).toBe('{"event_id":"z1"}')
  })

  test('unknown encodings are refused', async () => {
    expect(await readIngestBody(post(json, 'zstd'))).toMatchObject({ ok: false, status: 415 })
  })

  test('a body packed over and over is refused before it is unpacked', async () => {
    const layers = 3
    let body: Uint8Array = json
    for (let layer = 0; layer < layers; layer += 1) body = gzipSync(body)
    const encoding = Array.from({ length: layers }, () => 'gzip').join()
    expect(await readIngestBody(post(body, encoding))).toMatchObject({ ok: false, status: 415 })
  })

  test('corrupt compressed bodies are a 400', async () => {
    expect(await readIngestBody(post(json, 'gzip'))).toMatchObject({ ok: false, status: 400 })
  })

  test('bodies over the wire limit are a 413', async () => {
    const huge = new Uint8Array(MAX_ENVELOPE_BYTES + 1)
    expect(await readIngestBody(post(huge))).toMatchObject({ ok: false, status: 413 })
  })

  test('what was read of a body beforehand counts towards its limits', async () => {
    const readOn = async (sent: number) => {
      const request = post(bytesOf('{}\n', 'x'.repeat(97)))
      return readIngestBody(request, { sent, decoded: sent }, await beginBody(request, 10))
    }
    expect(await readOn(100)).toMatchObject({ ok: true })
    expect(await readOn(99)).toMatchObject({ ok: false, status: 413 })
  })

  test('decompression bombs stop at the decoded limit', async () => {
    const bomb = gzipSync(new Uint8Array(MAX_ENVELOPE_BYTES + 1))
    expect(bomb.byteLength).toBeLessThan(MAX_ENVELOPE_BYTES)
    expect(await readIngestBody(post(bomb, 'gzip'))).toMatchObject({ ok: false, status: 413 })
  })

  test('a door that counts objects and lists refuses one too many', async () => {
    const limits = { sent: 100, decoded: 100, values: 3 }
    const read = (text: string) => readIngestBody(post(bytesOf(text)), limits)
    expect(await read('{"a":[{}]}')).toMatchObject({ ok: true })
    expect(await read('{"a":[{},{}]}')).toMatchObject({ ok: false, status: 413 })
  })
})
