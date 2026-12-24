export interface WhiskersHealth {
  status: 'ok' | 'degraded' | 'unreachable'
  latencyMs: number | null
  checkedAt: Date
  release: string | null
}

export interface FindingDecision {
  repo: string
  file: string
  title: string
}
