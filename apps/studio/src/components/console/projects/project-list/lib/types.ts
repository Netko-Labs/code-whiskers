import type { WhiskersProject } from '@/integrations/whiskers'
import type { ConsoleScope } from '../../../shared/console-scope'

export type ProjectListState = {
  /** The ones in the console's scope. */
  projects: WhiskersProject[]
  scope: ConsoleScope
  hasProjects: boolean
  isLoading: boolean
  isError: boolean
  retry: () => void
}

export type ProjectListRowProps = {
  project: WhiskersProject
}

export type ProjectListRowsProps = {
  projects: WhiskersProject[]
}

/** One thing a project can send, and when it last did. */
export type ProjectSignal = {
  label: string
  /** `null` is never; `undefined`, a worker that does not say. */
  at: Date | null | undefined
}
