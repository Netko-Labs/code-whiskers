export type RealtimeCaller = { userId: string; expiresAt: Date }

/** What srvx, under Nitro, hangs on a request in the built server and in `vite dev`. */
export type ServedRequest = Request & {
  runtime?: { bun?: { server?: { timeout(request: Request, seconds: number): void } } }
}
