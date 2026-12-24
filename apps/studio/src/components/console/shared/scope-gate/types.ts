import type { ReactNode } from 'react'

export type EmptyInScopeProps = {
  title: string
  description: string
}

export type ScopeGateProps = {
  /** What a project would bring to this page, as a sentence. */
  reason: string
  /** The page's own loading layout, while it is not yet known what the scope covers. */
  skeleton: ReactNode
  children: ReactNode
}
