import type { ReactNode } from 'react'
import type { WhiskersProject } from '@/integrations/whiskers'

export type ProjectRead = {
  project: WhiskersProject | undefined
  /** The worker answered: there is no such project. */
  isMissing: boolean
  /** The worker did not answer, which says nothing about the project. */
  isError: boolean
  retry: () => void
}

export type ProjectGateProps = {
  projectId: string
  /** The page's own shape while the project loads. */
  skeleton: ReactNode
  children: (project: WhiskersProject) => ReactNode
}
