export type LogLine = { level: string; message: string; fields: string }

/** A write GitHub received: `POST /repos/acme/shop/check-runs` and its JSON body. */
export type GithubWrite = { call: string; body: Record<string, unknown> }
