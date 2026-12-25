export type LogLine = { level: string; message: string; fields: string }

/** A write GitHub received: `POST /repos/acme/shop/check-runs` and its JSON body. */
export type GithubWrite = { call: string; body: Record<string, unknown> }

export type Key = { id: string; publicKey: string }
export type Project = { id: string; keys: [Key, ...Key[]] }
export type IssuePage = {
  issues: { id: string; title: string; eventCount: number }[]
  total: number
}
