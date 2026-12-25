import {
  type AlertFiringsQuery,
  alertFiring,
  alertRule,
  organization,
  organizationMember,
} from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { and, desc, eq, inArray, or, type SQL, sql } from 'drizzle-orm'
import { isAboutPullOf } from './pulls'
import type { AlertFiringRecord } from './types'
import { isSending } from './utils'

function aboutPlace({ repository, projectIds }: AlertFiringsQuery): SQL | undefined {
  return or(
    projectIds && inArray(alertFiring.projectId, projectIds),
    repository ? isAboutPullOf(repository) : undefined,
  )
}

/** Newest first, across the caller's installations, for one rule or for one place. */
export const getAlertFiringsForUser = async (
  userId: string,
  query: AlertFiringsQuery,
): Promise<AlertFiringRecord[]> => {
  const { ruleId, limit } = query
  const login = query.organization?.toLowerCase()
  const rows = await db
    .select({
      id: alertFiring.id,
      ruleId: alertFiring.ruleId,
      ruleName: alertRule.name,
      installationId: alertFiring.installationId,
      trigger: alertFiring.trigger,
      subjectKind: alertFiring.subjectKind,
      subjectRef: alertFiring.subjectRef,
      projectId: alertFiring.projectId,
      title: alertFiring.title,
      text: alertFiring.text,
      url: alertFiring.url,
      status: alertFiring.status,
      deliveries: alertFiring.deliveries,
      createdAt: alertFiring.createdAt,
    })
    .from(alertFiring)
    .innerJoin(alertRule, eq(alertRule.id, alertFiring.ruleId))
    .innerJoin(
      organizationMember,
      and(
        eq(organizationMember.installationId, alertFiring.installationId),
        eq(organizationMember.userId, userId),
      ),
    )
    .innerJoin(organization, eq(organization.installationId, alertFiring.installationId))
    .where(
      and(
        ruleId ? eq(alertFiring.ruleId, ruleId) : undefined,
        login ? eq(sql`lower(${organization.login})`, login) : undefined,
        aboutPlace(query),
      ),
    )
    .orderBy(desc(alertFiring.createdAt))
    .limit(limit)
  return rows.map((row) => ({ ...row, isSending: isSending(row.deliveries) }))
}
