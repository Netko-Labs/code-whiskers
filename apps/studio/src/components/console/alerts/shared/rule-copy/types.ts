import type { AlertLevel, AlertTrigger } from '@/integrations/alerts-api'

/** What a rule is about, which decides the filters that apply to it. */
export type RuleSubject = 'issue' | 'project' | 'review'

export type TriggerGroup = {
  label: string
  /** Issue events combine; a rate or review trigger replaces the selection. */
  isCombinable: boolean
  triggers: AlertTrigger[]
}

export type TriggerCopy = {
  label: string
  description: string
  /** What a rule nobody named is called. */
  name: string
  subject: RuleSubject
  /** It speaks once per this. */
  unit: string
}

export type RuleTemplateKey = 'new-issues' | 'spike' | 'regressions' | 'needs-human'

export type RuleTemplate = {
  key: RuleTemplateKey
  triggers: AlertTrigger[]
  threshold: number
  windowMinutes: number
  actionIntervalMinutes: number
  environment: string | null
}

/** The fields the copy reads; a saved rule and an editor draft both have them. */
export type RuleShape = {
  triggers: AlertTrigger[]
  projectIds: string[]
  environment: string | null
  minLevel: AlertLevel | null
  release: string | null
  threshold: number
  windowMinutes: number
  actionIntervalMinutes: number
  notifyAll?: boolean
}

export type SentencePart = {
  text: string
  /** This rule's own choice; the words around it are the same in every rule. */
  isValue?: boolean
  /** Something the rule still needs before it can do its job. */
  isMissing?: boolean
}

export type SentenceNames = {
  /** Null while someone still has to choose them: that is not the same as everywhere. */
  projects: string[] | null
  /** Who hears it today: their names, or how many when the names did not load. */
  destinations: string[] | number
}
