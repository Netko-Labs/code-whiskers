import {
  alertRule,
  DEFAULT_ACTION_INTERVAL,
  DEFAULT_RULE_ENVIRONMENT,
  organization,
  type RuleProject,
} from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { and, eq } from 'drizzle-orm'
import { hasDestination } from '../integrations'
import { isApprovedInstallation } from '../queries/installation'
import { realtimeBus } from '../realtime'
import type { Owner } from './types'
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

/**
 * "New or regressed issue in production → all destinations, once per issue per 30 min". Without a
 * destination it starts muted; the first destination arms it.
 */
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
        name: `${name}: new or regressed in ${DEFAULT_RULE_ENVIRONMENT}`.slice(0, 80),
        triggers: ['new_issue', 'issue_regressed'],
        projectIds: [projectId],
        environment: DEFAULT_RULE_ENVIRONMENT,
        notifyAll: true,
        actionIntervalMinutes: DEFAULT_ACTION_INTERVAL,
        defaultFor: projectId,
        state: (await hasDestination(installationId)) ? 'armed' : 'muted',
      })
      .onConflictDoNothing({ target: [alertRule.installationId, alertRule.defaultFor] })
      .returning({ id: alertRule.id })
    created += rows.length
  }
  if (created > 0) realtimeBus.publish(['alerts'])
  return created
}

/** Arms what waited for a destination, once there is one; see `isAwaitingDestination`. */
export const armRulesAwaitingDestination = async (installationId: number): Promise<void> => {
  if (!(await hasDestination(installationId))) return
  const armed = await db
    .update(alertRule)
    .set({ state: 'armed' })
    .where(
      and(
        eq(alertRule.installationId, installationId),
        eq(alertRule.state, 'muted'),
        eq(alertRule.updatedAt, alertRule.createdAt),
      ),
    )
    .returning({ id: alertRule.id })
  if (armed.length > 0) realtimeBus.publish(['alerts'])
}
