import {
  ALERT_LEVELS,
  ALERT_REVIEW_TRIGGERS,
  type AlertDeliveryRecord,
  type AlertLevel,
  type AlertTrigger,
  LIVE_RULE_STATES,
  type RuleProject,
} from '@code-whiskers/studio-domain'
import type { Destination } from '../integrations'
import type {
  AlertRuleState,
  FiringStatus,
  IssueSignal,
  RuleFilters,
  StoredRuleState,
  WireRuleState,
} from './types'

const LEVEL_RANK = new Map<string, number>(ALERT_LEVELS.map((level, rank) => [level, rank]))

/** Sentry's `warn` and `critical` spellings rank with their canonical names. */
function levelRank(level: string | null | undefined): number {
  const normal = level?.toLowerCase()
  if (normal === 'warn') return LEVEL_RANK.get('warning') ?? -1
  if (normal === 'critical') return LEVEL_RANK.get('fatal') ?? -1
  return normal ? (LEVEL_RANK.get(normal) ?? -1) : -1
}

export function isLevelAtLeast(level: string | null | undefined, min: AlertLevel | null): boolean {
  return min === null || levelRank(level) >= levelRank(min)
}

/** `owner/name` → `owner`, lowercased: GitHub logins are case-insensitive. */
function repositoryOwner(repository: string | null | undefined): string | null {
  const owner = repository?.split('/')[0]?.trim().toLowerCase()
  return owner || null
}

/**
 * A project belongs to the installation whose account owns its linked repository. A project with
 * no repository has no owner (its triage scope is instance-wide too), so it counts everywhere.
 */
export function isProjectInInstallation(
  repository: string | null | undefined,
  installationLogin: string,
): boolean {
  const owner = repositoryOwner(repository)
  return owner === null || owner === installationLogin.toLowerCase()
}

/** Everything is news to an installation that was never here; to one that was, what came since. */
export function isMissedProject(
  { createdAt, linkedAt }: Pick<RuleProject, 'createdAt' | 'linkedAt'>,
  awaySince: Date | null | undefined,
): boolean {
  const ownedSince = linkedAt ?? createdAt
  return !awaySince || (ownedSince !== undefined && ownedSince > awaySince)
}

/** Also by GitHub's id of the account: a link can have its login from before. */
const isOwnProject = (
  { login, accountId }: RuleFilters,
  { repository, repositoryOwnerId }: IssueSignal,
): boolean =>
  isProjectInInstallation(repository, login) ||
  (Boolean(accountId) && accountId === repositoryOwnerId)

/** A filter the signal cannot answer (an older worker omits environment) does not match. */
export function matchesIssueFilters(rule: RuleFilters, signal: IssueSignal): boolean {
  if (rule.projectIds.length > 0 && !rule.projectIds.includes(signal.projectId)) return false
  if (rule.projectIds.length === 0 && !isOwnProject(rule, signal)) return false
  if (rule.environment && signal.environment !== rule.environment) return false
  if (rule.release && signal.release !== rule.release) return false
  return isLevelAtLeast(signal.level, rule.minLevel)
}

const LIVE_STATES: readonly AlertRuleState[] = LIVE_RULE_STATES

export const isLiveRule = ({ state }: Pick<StoredRuleState, 'state'>): boolean =>
  LIVE_STATES.includes(state)

/**
 * Before `waiting` was a state such a rule was saved muted, and nobody touched it since: whatever
 * mutes a rule moves its `updated_at`.
 */
export const isAwaitingDestination = ({ state, createdAt, updatedAt }: StoredRuleState): boolean =>
  state === 'waiting' || (state === 'muted' && updatedAt.getTime() === createdAt.getTime())

export const wireStateOf = (
  rule: StoredRuleState,
): { state: WireRuleState; isWaiting: boolean } => ({
  state: rule.state === 'waiting' ? 'muted' : rule.state,
  isWaiting: isAwaitingDestination(rule),
})

const ONCE_PER_SUBJECT: readonly AlertTrigger[] = ['new_issue', ...ALERT_REVIEW_TRIGGERS]

/** New issues and reviews are news once; everything else repeats after the action interval. */
export function isOncePerSubject(trigger: AlertTrigger | null | undefined): boolean {
  return ONCE_PER_SUBJECT.some((once) => once === trigger)
}

export const toPending = ({ id, name, kind }: Destination, since: Date): AlertDeliveryRecord => ({
  integrationId: id,
  name,
  kind,
  isDelivered: false,
  error: null,
  attempts: 0,
  pendingSince: since.toISOString(),
})

export const isSending = (deliveries: AlertDeliveryRecord[]): boolean =>
  deliveries.some(({ pendingSince }) => Boolean(pendingSince))

/** `undelivered` until the last destination has settled, one way or the other. */
export function firingStatusOf(deliveries: AlertDeliveryRecord[]): FiringStatus {
  if (deliveries.length === 0 || isSending(deliveries)) return 'undelivered'
  const delivered = deliveries.filter((delivery) => delivery.isDelivered).length
  if (delivered === deliveries.length) return 'delivered'
  return delivered === 0 ? 'failed' : 'partial'
}
