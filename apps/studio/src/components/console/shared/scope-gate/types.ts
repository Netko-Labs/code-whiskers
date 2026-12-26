import type { ReactNode } from 'react'
import type { ShowAllRepositoriesProps } from '../scope-empty'

export type EmptyInScopeProps = ShowAllRepositoriesProps & {
  title: string
  description: string
  /** For a page of what belongs to organizations, as a plural: "Alert rules". */
  subject?: string
  /** Where no place has any: how to start, as a way to all of them would lead to nothing. */
  firstRun?: ReactNode
}

export type ScopeGateProps = {
  /** What a project would bring to this page, as a sentence. */
  reason: string
  /** The page's own loading layout, while it is not yet known what the scope covers. */
  skeleton: ReactNode
  children: ReactNode
}
