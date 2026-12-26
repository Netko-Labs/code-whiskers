export type { RealtimeRefusal } from '@code-whiskers/studio-service'

export type RealtimeCaller = { sessionId: string; userId: string; expiresAt: Date }

/** What srvx, under Nitro, hangs on a request in the built server and in `vite dev`. */
export type ServedRequest = Request & {
  runtime?: { bun?: { server?: { timeout(request: Request, seconds: number): void } } }
}

/** `isLong`: over 1 MiB, and still arriving. `bytes` is what it says it has, or else may have. */
export type ForwardedBody =
  | { isLong: false; body?: Buffer<ArrayBuffer> }
  | { isLong: true; bytes: number; body: ReadableStream<Uint8Array> }

export type LineName = 'github' | 'machines'

/** Who asks the worker through studio, as far as waiting for it goes. People stand in no line. */
export type Waiting = { waitMs: number; line: LineName | null }

/** What a line has, and the most it may have. */
export type LineLoad = { underWay: number; waitingBytes: number }
/** `waiting` begins what stands in line. */
export type Line = LineLoad & { waiting: (() => void)[] }

/** How often something happened again since it was told, and how the last of it is told. */
export type Untold = { times: number; tell: (times?: number) => void }
