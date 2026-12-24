import { describe, expect, test } from 'bun:test'
import { brotliCompressSync, deflateRawSync, deflateSync, gzipSync } from 'node:zlib'
import { MAX_EVENT_NAME } from '@code-whiskers/whiskers-domain'
import {
  MAX_COMPRESSED_BODY_BYTES,
  MAX_DECOMPRESSED_BODY_BYTES,
  parseEnvelope,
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

const post = (body: Uint8Array, encoding?: string) =>
  new Request('http://whiskers.test/api/1/envelope', {
    method: 'POST',
    headers: encoding ? { 'content-encoding': encoding } : {},
    body,
  })

describe('parseEnvelope', () => {
  test('extracts event items and skips the rest', () => {
    const raw = envelope([
      [{ type: 'session' }, { sid: 'x' }],
      [{ type: 'event' }, { event_id: 'e1', level: 'error', message: 'boom' }],
    ])
    const events = parseEnvelope(raw)
    expect(events).toHaveLength(1)
    expect(events[0]?.event_id).toBe('e1')
  })

  test('resyncs past malformed lines', () => {
    expect(parseEnvelope('{}\nnot-json\n{"type":"event"}\n{"event_id":"e2"}')).toHaveLength(1)
    expect(parseEnvelope('')).toHaveLength(0)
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
    const events = parseEnvelope(raw)
    expect(events.map((e) => e.event_id)).toEqual(['e3'])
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
    expect(parseEnvelope(raw).map((e) => e.event_id)).toEqual(['e4'])
  })

  test('text the database cannot hold is cleaned, not a reason to lose the event', () => {
    const sent = String.raw`{"message":"a\u0000b","tags":{"user":"\ud83d"}}`
    const cleaned = { message: 'ab', tags: { user: '\ufffd' } }
    expect(parseStoreEvent(bytesOf(sent))).toMatchObject(cleaned)
    expect(parseEnvelope(bytesOf(`{}\n{"type":"event"}\n${sent}`))).toMatchObject([cleaned])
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
    const huge = new Uint8Array(MAX_COMPRESSED_BODY_BYTES + 1)
    expect(await readIngestBody(post(huge))).toMatchObject({ ok: false, status: 413 })
  })

  test('decompression bombs stop at the decoded limit', async () => {
    const bomb = gzipSync(new Uint8Array(MAX_DECOMPRESSED_BODY_BYTES + 1))
    expect(bomb.byteLength).toBeLessThan(MAX_COMPRESSED_BODY_BYTES)
    expect(await readIngestBody(post(bomb, 'gzip'))).toMatchObject({ ok: false, status: 413 })
  })
})
