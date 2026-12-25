import type { ConsoleScope, ScopeReach } from '../../../shared/console-scope'

export type RepositoryScope = {
  scope: ConsoleScope
  /** What to ask the worker for; nothing while every repository is meant. */
  repository: string | undefined
  /** none: a project without a repository, or a name that is none, so nothing was reviewed for it. */
  reach: ScopeReach
}

export type NoRepositoryInScopeProps = {
  /** What a repository would have brought: "Its pull requests are listed here." */
  reason: string
}
