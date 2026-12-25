import {
  brotliDecompressSync,
  gunzipSync,
  inflateRawSync,
  inflateSync,
  type ZlibOptions,
} from 'node:zlib'
import {
  EVENT_BODY_LIMITS,
  MAX_ENCODINGS,
  MIB,
  NEWLINE,
  OPEN_BRACE,
  OPEN_BRACKET,
} from './constants'
import type { BegunBody, BodyLimits, IngestBody } from './types'

const tooLarge = ({ sent, decoded }: BodyLimits): IngestBody => ({
  ok: false,
  status: 413,
  error: `body over ${sent / MIB} MiB sent or ${decoded / MIB} MiB decoded`,
})

const tooMany = (values: number): IngestBody => ({
  ok: false,
  status: 413,
  error: `body of more than ${values.toLocaleString('en')} objects and lists`,
})

/** Objects and lists, read off the bytes, because parsing is what costs. Those in a text count too. */
export function valuesIn(bytes: Uint8Array, limit: number): number {
  let found = 0
  for (let i = 0; i < bytes.length && found <= limit; i += 1) {
    if (bytes[i] === OPEN_BRACE || bytes[i] === OPEN_BRACKET) found += 1
  }
  return found
}

function inflate(bytes: Uint8Array, options: ZlibOptions): Uint8Array {
  try {
    return inflateSync(bytes, options)
  } catch (error) {
    if (error instanceof RangeError) throw error
    // HTTP `deflate` should be zlib-wrapped, but some clients send it raw.
    return inflateRawSync(bytes, options)
  }
}

function decompress(
  encoding: string,
  bytes: Uint8Array,
  options: ZlibOptions,
): Uint8Array | undefined {
  switch (encoding) {
    case 'gzip':
    case 'x-gzip':
      return gunzipSync(bytes, options)
    case 'deflate':
      return inflate(bytes, options)
    case 'br':
      return brotliDecompressSync(bytes, options)
    default:
      return undefined
  }
}

function encodingsOf(header: string | null): string[] {
  return (header ?? '')
    .split(',')
    .map((encoding) => encoding.trim().toLowerCase())
    .filter((encoding) => encoding && encoding !== 'identity')
}

export const isPacked = (request: Request): boolean =>
  encodingsOf(request.headers.get('content-encoding')).length > 0

/**
 * Takes a body's first line off the wire, or `limit` bytes without one, and leaves the rest there
 * for `readIngestBody`. A body that breaks off this early ends there.
 */
export async function beginBody(request: Request, limit: number): Promise<BegunBody | undefined> {
  if (!request.body) return undefined
  const rest = request.body[Symbol.asyncIterator]()
  const chunks: Uint8Array[] = []
  let size = 0
  while (size <= limit && !chunks.at(-1)?.includes(NEWLINE)) {
    const { value } = await rest.next().catch(() => ({ value: undefined }))
    if (!value) break
    size += value.byteLength
    chunks.push(value)
  }
  return { head: Buffer.concat(chunks), rest }
}

async function* chunksOf(request: Request, begun?: BegunBody): AsyncGenerator<Uint8Array> {
  if (begun) yield begun.head
  if (request.body) yield* begun?.rest ?? request.body
}

async function readBounded(
  request: Request,
  limit: number,
  begun?: BegunBody,
): Promise<Uint8Array | undefined> {
  if (Number(request.headers.get('content-length') ?? 0) > limit) return
  const chunks: Uint8Array[] = []
  let size = 0
  for await (const chunk of chunksOf(request, begun)) {
    size += chunk.byteLength
    if (size > limit) return
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

/**
 * Reads an ingest body, or what is left of one that was `begun`: bounded on the wire, decoded in
 * reverse `content-encoding` order.
 */
export async function readIngestBody(
  request: Request,
  limits: BodyLimits = EVENT_BODY_LIMITS,
  begun?: BegunBody,
): Promise<IngestBody> {
  const encodings = encodingsOf(request.headers.get('content-encoding'))
  if (encodings.length > MAX_ENCODINGS)
    return { ok: false, status: 415, error: `body encoded more than ${MAX_ENCODINGS} times` }
  const raw = await readBounded(request, limits.sent, begun)
  if (!raw) return tooLarge(limits)
  // `maxOutputLength` makes zlib throw a RangeError instead of inflating a bomb.
  const options: ZlibOptions = { maxOutputLength: limits.decoded }
  let bytes = raw
  try {
    for (const encoding of encodings.reverse()) {
      const decoded = decompress(encoding, bytes, options)
      if (!decoded) return { ok: false, status: 415, error: `unsupported encoding ${encoding}` }
      bytes = decoded
    }
  } catch (error) {
    if (error instanceof RangeError) return tooLarge(limits)
    return { ok: false, status: 400, error: 'body could not be decompressed' }
  }
  const values = limits.values ? valuesIn(bytes, limits.values) : 0
  if (limits.values && values > limits.values) return tooMany(limits.values)
  return { ok: true, bytes, values }
}
