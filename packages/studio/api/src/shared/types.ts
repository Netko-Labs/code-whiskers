export type RealtimeCaller = { userId: string; expiresAt: Date }
export type RealtimeRefusal = 'signed-out' | 'no-access'

/** What srvx, under Nitro, hangs on a request in the built server and in `vite dev`. */
export type ServedRequest = Request & {
  runtime?: { bun?: { server?: { timeout(request: Request, seconds: number): void } } }
}
