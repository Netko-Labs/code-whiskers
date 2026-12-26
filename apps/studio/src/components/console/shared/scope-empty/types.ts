import type { ConsoleScope } from '../console-scope'

export type ShowAllRepositoriesProps = {
  /** What narrows the page, where that is not what the address has picked: `useOrganizationScope`. */
  scope?: ConsoleScope
  /** `xs` in a row, beside its text. */
  size?: 'xs' | 'sm'
}

export type ScopeNotFoundProps = {
  scope: ConsoleScope
  /** No heading of the page's own stands above it. */
  isPageTitle?: boolean
}

export type NoProjectInScopeProps = Pick<ScopeNotFoundProps, 'scope'> & {
  /** What a project would bring to this page, as a sentence. */
  reason?: string
}

export type OwnedElsewhereProps = Pick<ScopeNotFoundProps, 'scope'> & {
  /** What belongs to organizations, as a plural: "Alert rules". */
  subject: string
  /** The organization in view, which the viewer is not in: `useForeignOwner`. */
  owner: string
}
