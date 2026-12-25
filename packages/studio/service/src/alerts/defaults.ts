import {
  alertRule,
  DEFAULT_ACTION_INTERVAL,
  DEFAULT_RULE_ENVIRONMENT,
  integration,
  organization,
  type RuleProject,
} from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { and, eq, exists, or } from 'drizzle-orm'
import { hasDestination } from '../integrations'
import { isApprovedInstallation } from '../queries/installation'
import { realtimeBus } from '../realtime'
import type { AlertRuleState, Owner } from './types'
import { isProjectInInstallation } from './utils'

/** The approved ones: a disconnected account keeps its row and its destinations, and gets no rule. */
export const getInstallations = async (): Promise<Owner[]> =>
  await db
    .select({ installationId: organization.installationId, login: organization.login })
    .from(organization)
    .where(isApprovedInstallation(organization.installationId))

/** The installation whose account owns the repository; every one of them when there is none. */
export const ownersOf = (repository: string | null | undefined, installations: Owner[]): Owner[] =>
  installations.filter(({ login }) => isProjectInInstallation(repository, login))

/** What a rule nobody muted is on this installation, as long as nothing fires. */
export const armedOrWaiting = async (installationId: number): Promise<AlertRuleState> =>
  (await hasDestination(installationId)) ? 'armed' : 'waiting'

const NAME_END = `: new or regressed in ${DEFAULT_RULE_ENVIRONMENT}`
/** A long project's name gives way: the end says what its rule watches. */
const defaultNameOf = (project: string) => project.slice(0, 80 - NAME_END.length) + NAME_END

/** "New or regressed issue in production → all destinations, once per issue per 30 min". */
export const giveDefaultRules = async (
  { projectId, name }: Pick<RuleProject, 'projectId' | 'name'>,
  owners: Owner[],
): Promise<number> => {
  let created = 0
  for (const { installationId } of owners) {
    const rows = await db
      .insert(alertRule)
      .values({
        installationId,
        name: defaultNameOf(name),
        triggers: ['new_issue', 'issue_regressed'],
        projectIds: [projectId],
        environment: DEFAULT_RULE_ENVIRONMENT,
        notifyAll: true,
        actionIntervalMinutes: DEFAULT_ACTION_INTERVAL,
        defaultFor: projectId,
        state: await armedOrWaiting(installationId),
      })
      .onConflictDoNothing({ target: [alertRule.installationId, alertRule.defaultFor] })
      .returning({ id: alertRule.id })
    created += rows.length
  }
  if (created > 0) realtimeBus.publish(['alerts'])
  return created
}

/** `isAwaitingDestination`, for the database. */
const isAwaiting = or(
  eq(alertRule.state, 'waiting'),
  and(eq(alertRule.state, 'muted'), eq(alertRule.updatedAt, alertRule.createdAt)),
)

/** Arms what waited for a destination and has one by now: on one installation, or on all of them. */
export const armRulesAwaitingDestination = async (installationId?: number): Promise<void> => {
  const destinations = db
    .select({ id: integration.id })
    .from(integration)
    .where(eq(integration.installationId, alertRule.installationId))
  const armed = await db
    .update(alertRule)
    .set({ state: 'armed' })
    .where(
      and(
        installationId === undefined ? undefined : eq(alertRule.installationId, installationId),
        isAwaiting,
        exists(destinations),
        isApprovedInstallation(alertRule.installationId),
      ),
    )
    .returning({ id: alertRule.id })
  if (armed.length > 0) realtimeBus.publish(['alerts'])
}
