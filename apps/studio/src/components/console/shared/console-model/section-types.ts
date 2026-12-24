export type PillTone = 'ok' | 'warn' | 'bad' | 'info' | 'neutral'

export type SectionFilters = {
  q?: string
  service?: string
  scope?: string
  environment?: string
  /** Comma-separated project ids: the releases list's project facet. */
  project?: string
}

/** Console pages with a route of their own. */
export type ConsolePath = '/console/alerts' | '/console/alerts/destinations'

export type SectionRowLink =
  | { kind: 'triage'; itemId: string }
  | { kind: 'external'; href: string }
  | { kind: 'section'; section: SectionView; tab?: number; filters?: SectionFilters }
  | { kind: 'project-setup' }
  | { kind: 'project'; projectId: string }
  | { kind: 'path'; path: ConsolePath }

export type SectionView =
  | 'pull-requests'
  | 'repositories'
  | 'codebase-map'
  | 'memory'
  | 'issues'
  | 'regressions'
  | 'releases'
  | 'live-logs'
  | 'traces'
  | 'services'
  | 'saved-queries'
  | 'integrations'
