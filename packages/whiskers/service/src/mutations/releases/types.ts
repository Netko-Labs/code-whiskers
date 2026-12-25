/** One that says how long to wait may get in when it is sent again. */
export type DeployRefusal = {
  ok: false
  status: 422 | 429 | 503
  error: string
  waitSeconds?: number
}

export type DeployOutcome =
  | { ok: true; releaseId: string; deployId: string; version: string; environment: string }
  | DeployRefusal
