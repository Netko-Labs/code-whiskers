import {
  brotliDecompressSync,
  gunzipSync,
  inflateRawSync,
  inflateSync,
  type ZlibOptions,
} from 'node:zlib'
import { EVENT_BODY_LIMITS, MAX_ENCODINGS, MIB } from './constants'
import type { BodyLimits, IngestBody } from './types'

const tooLarge = ({ sent, decoded }: BodyLimits): IngestBody => ({
  ok: false,
  status: 413,
  error: `body over ${sent / MIB} MiB sent or ${decoded / MIB} MiB decoded`,
})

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

async function readBounded(request: Request, limit: number): Promise<Uint8Array | undefined> {
  if (Number(request.headers.get('content-length') ?? 0) > limit) return
  if (!request.body) return new Uint8Array()
  const chunks: Uint8Array[] = []
  let size = 0
  for await (const chunk of request.body) {
    size += chunk.byteLength
    if (size > limit) return
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

/** Reads an ingest body: bounded on the wire, decoded in reverse `content-encoding` order. */
export async function readIngestBody(
  request: Request,
  limits: BodyLimits = EVENT_BODY_LIMITS,
): Promise<IngestBody> {
  const encodings = encodingsOf(request.headers.get('content-encoding'))
  if (encodings.length > MAX_ENCODINGS)
    return { ok: false, status: 415, error: `body encoded more than ${MAX_ENCODINGS} times` }
  const raw = await readBounded(request, limits.sent)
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
  return { ok: true, bytes }
}
