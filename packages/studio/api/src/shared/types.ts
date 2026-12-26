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

/** Who asks the worker through studio, as far as waiting for it goes. */
export type Waiting = { waitMs: number; isMachine: boolean }
