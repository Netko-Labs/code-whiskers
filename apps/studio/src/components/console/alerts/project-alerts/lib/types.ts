import type { AlertRule } from '@/integrations/alerts-api'
import type { Integration, Organization } from '@/integrations/studio-api'
import type { WhiskersProject } from '@/integrations/whiskers'
import type { SentencePart } from '../../shared/rule-copy'

export type WatchedProject = Pick<WhiskersProject, 'id' | 'name' | 'repository'>

export type ProjectAlertsProps = {
  project: WatchedProject
  /** Its steps send logs and traces, which no rule reads. */
  isTelemetry: boolean
}

type WatchingRule = {
  rule: AlertRule
  sentence: SentencePart[]
  /** That nothing it watches has reported the environment it waits for. */
  environmentNote: string | null
}

export type ProjectAlertsModel =
  | { status: 'loading' }
  | { status: 'failed'; retry: () => void }
  | { status: 'unconnected' }
  /** Its repository's owner is an organization the viewer is not in, whose rules only that sees. */
  | { status: 'elsewhere'; owner: string }
  | {
      status: 'ready'
      rules: WatchingRule[]
      /** Everyone those rules tell; undefined when the list did not load. */
      destinations: Integration[] | undefined
      /** Whose rules have nobody to tell yet. */
      unheard: Organization[]
      isOwnerShown: boolean
      retry: () => void
    }

export type AlertListProps = {
  model: Extract<ProjectAlertsModel, { status: 'ready' }>
}
