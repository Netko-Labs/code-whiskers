import { studioEnvConfig } from '@code-whiskers/studio-config'
import {
  ALERT_TITLE_MAX,
  type AlertFire,
  alertRule,
  clip,
  type IssueTransitionBody,
  LIVE_RULE_STATES,
  organization,
} from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { and, asc, eq, inArray, sql } from 'drizzle-orm'
import { recordIssueTransition, type Transaction } from '../mutations'
import { realtimeBus } from '../realtime'
import { deliverFiring } from './delivery'
import { recordFiring } from './fire'
import { matchesIssueFilters } from './utils'

function regressionAlert(body: IssueTransitionBody): AlertFire {
  const where = [body.release && `in ${body.release}`, body.environment].filter(Boolean)
  return {
    title: clip(
      `Regressed: ${body.title || `an issue in project ${body.projectId}`}`,
      ALERT_TITLE_MAX,
    ),
    text: `Back after a resolve${where.length ? ` · ${where.join(' · ')}` : ''}.`,
    url: new URL(`/console/issues/${body.issueId}`, studioEnvConfig.app.baseUrl).toString(),
    trigger: 'issue_regressed',
    subject: { kind: 'issue', ref: body.issueId },
    projectId: body.projectId,
  }
}

/** The firings it sets off, written down and not sent yet. */
async function recordAlerts(tx: Transaction, body: IssueTransitionBody): Promise<string[]> {
  if (body.kind !== 'regressed') return []
  const rules = await tx
    .select({
      rule: alertRule,
      login: organization.login,
      accountId: organization.accountId,
    })
    .from(alertRule)
    .innerJoin(organization, eq(organization.installationId, alertRule.installationId))
    .where(
      and(
        inArray(alertRule.state, LIVE_RULE_STATES),
        sql`'issue_regressed' = any(${alertRule.triggers})`,
      ),
    )
    // Each is locked until the end: two regressions at once have to take them in one order.
    .orderBy(asc(alertRule.id))
  const signal = {
    projectId: body.projectId,
    repository: body.repository,
    repositoryOwnerId: body.repositoryOwnerId,
    environment: body.environment,
    release: body.release,
    level: body.level,
  }
  const [firings, now, alert]: [string[], Date, AlertFire] = [[], new Date(), regressionAlert(body)]
  for (const { rule, ...account } of rules) {
    if (!matchesIssueFilters({ ...rule, ...account }, signal)) continue
    const outcome = await recordFiring(tx, rule.id, alert, now)
    if (outcome?.firingId) firings.push(outcome.firingId)
  }
  return firings
}

/**
 * Whiskers posts a reopening until studio says yes, and a repeat of one that is written changes
 * nothing. So the entry on the timeline and the alerts it sets off are written together or not at
 * all: a studio that goes away in between is told again, and one that goes away afterwards finds what
 * it still has to send.
 */
export const acceptIssueTransition = async (body: IssueTransitionBody): Promise<boolean> => {
  const firings = await db.transaction(async (tx) =>
    (await recordIssueTransition(tx, body)) ? await recordAlerts(tx, body) : null,
  )
  if (!firings) return false
  realtimeBus.publish(['issues', 'triage'])
  if (firings.length > 0) realtimeBus.publish(['alerts'])
  for (const id of firings) void deliverFiring(id)
  return true
}
