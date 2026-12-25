import type {
  ALERT_FIRING_STATUSES,
  ALERT_RULE_STATES,
  AlertDeliveryRecord,
  AlertLevel,
  AlertSubjectKind,
  AlertTrigger,
} from '@code-whiskers/studio-domain'
import type { SendOptions } from '../integrations'

export type FiringStatus = (typeof ALERT_FIRING_STATUSES)[number]
export type AlertRuleState = (typeof ALERT_RULE_STATES)[number]
/**
 * A console from before `waiting` refuses a whole list over a state it does not know. So a waiting
 * rule is sent as `muted`, and `isWaiting` says the rest.
 */
export type WireRuleState = Exclude<AlertRuleState, 'waiting'>

export interface StoredRuleState {
  state: AlertRuleState
  createdAt: Date
  updatedAt: Date
}

export interface AlertRuleRecord {
  id: string
  installationId: number
  organization: string
  name: string
  triggers: AlertTrigger[]
  projectIds: string[]
  environment: string | null
  minLevel: AlertLevel | null
  release: string | null
  threshold: number
  windowMinutes: number
  notifyAll: boolean
  destinationIds: string[]
  actionIntervalMinutes: number
  defaultFor: string | null
  state: WireRuleState
  isWaiting: boolean
  /** How many places it reaches today; an armed rule with none tells nobody. */
  destinationCount: number
  lastFiredAt: Date | null
  lastFiring: LastFiring | null
  lastEvaluatedAt: Date | null
  createdAt: Date
  updatedAt: Date
}

/** Whether a rule's latest alert got through. */
interface LastFiring {
  id: string
  title: string
  status: FiringStatus
  isSending: boolean
  createdAt: Date
}

/** Why a rule was not saved; `missing` also stands for one that belongs to somebody else. */
export type RuleRefusal = 'missing' | 'foreign_project' | 'worker_away'

export interface CreatedRule {
  id: string
  state: WireRuleState
  isWaiting: boolean
}

/** What whiskers evaluates: the condition and the installation's login, never where it goes. */
export interface EvaluableRule {
  id: string
  name: string
  triggers: AlertTrigger[]
  projectIds: string[]
  environment: string | null
  minLevel: AlertLevel | null
  release: string | null
  threshold: number
  windowMinutes: number
  actionIntervalMinutes: number
  state: AlertRuleState
  lastEvaluatedAt: Date | null
  /** Lowercased installation login: with no project filter, only projects linked to its repos. */
  owner: string
  /** GitHub's id of that account; null until a sync brought it. */
  ownerId: number | null
  installationId: number
}

export interface AlertFiringRecord {
  id: string
  ruleId: string
  ruleName: string
  installationId: number
  trigger: AlertTrigger | null
  subjectKind: AlertSubjectKind | null
  subjectRef: string | null
  projectId: string | null
  title: string
  text: string
  url: string | null
  status: FiringStatus
  /** Attempts are still being made; `status` reads `undelivered` until they end. */
  isSending: boolean
  deliveries: AlertDeliveryRecord[]
  createdAt: Date
}

export interface FireOutcome {
  /** Null when it was throttled: nothing was recorded. */
  firingId: string | null
  isThrottled: boolean
}

export interface FireOptions extends SendOptions {
  now?: Date
}

export type ResendOutcome = 'sending' | 'missing' | 'no_destination' | 'delivered'

/** An installation, as far as owning a project's repository goes. */
export interface Owner {
  installationId: number
  login: string
}

export interface Account extends Owner {
  accountId?: number | null
}

/** An installation whose default rules are due. */
export interface Newcomer {
  installationId: number
  /** When it was disconnected. A default rule it lacks for an older project was deleted by someone. */
  awaySince?: Date | null
}

export interface ReadProjectsOptions {
  wait?: (ms: number) => Promise<unknown>
}

export interface RuleFilters {
  projectIds: string[]
  environment: string | null
  minLevel: AlertLevel | null
  release: string | null
  login: string
  accountId?: number | null
}

export interface IssueSignal {
  projectId: string
  repository: string | null | undefined
  repositoryOwnerId?: number | null
  environment: string | null | undefined
  release: string | null | undefined
  level: string | null | undefined
}
