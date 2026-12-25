import type { ConsoleScope } from '../console-scope'

export type ScopeNotFoundProps = {
  scope: ConsoleScope
  /** No heading of the page's own stands above it. */
  isPageTitle?: boolean
}

export type NoProjectInScopeProps = Pick<ScopeNotFoundProps, 'scope'> & {
  /** What a project would bring to this page, as a sentence. */
  reason?: string
}
