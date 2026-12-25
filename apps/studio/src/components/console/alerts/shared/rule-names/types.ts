import type { AlertRule } from '@/integrations/alerts-api'
import type { Integration } from '@/integrations/studio-api'
import type { WhiskersProject } from '@/integrations/whiskers'
import type { SentenceNames } from '../rule-copy'

/** The parts of a rule that point at other things by id. */
export type RuleReferences = Pick<
  AlertRule,
  'installationId' | 'projectIds' | 'notifyAll' | 'destinationIds'
> &
  Partial<Pick<AlertRule, 'destinationCount'>>

/** What decides whose errors a rule looks at; a draft may not know its organization yet. */
export type RuleWatch = Pick<AlertRule, 'projectIds'> & { organization: string | undefined }

export type RuleNames = {
  isLoading: boolean
  /** Undefined until they load, and when they did not. */
  projects: WhiskersProject[] | undefined
  destinations: Integration[] | undefined
  namesOf: (rule: RuleReferences) => SentenceNames
}
