import {
  type AlertRuleCreate,
  type AlertRuleUpdate,
  alertFiring,
  alertRule,
  integration,
  organization,
  organizationMember,
} from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { and, desc, eq, inArray, or, sql } from 'drizzle-orm'
import { isInstallationMember } from '../queries/github'
import { realtimeBus } from '../realtime'
import { projectsInWhiskers } from '../whiskers'
import { armedOrWaiting } from './defaults'
import type {
  AlertRuleRecord,
  AlertRuleState,
  CreatedRule,
  RuleRefusal,
  StoredRuleState,
} from './types'
import { isAwaitingDestination, isProjectInInstallation, isSending, wireStateOf } from './utils'

const LAST_FIRING = db
  .select({
    id: alertFiring.id,
    title: alertFiring.title,
    status: alertFiring.status,
    deliveries: alertFiring.deliveries,
    createdAt: alertFiring.createdAt,
  })
  .from(alertFiring)
  .where(eq(alertFiring.ruleId, alertRule.id))
  .orderBy(desc(alertFiring.createdAt))
  .limit(1)
  .as('last_firing')

const RULE_COLUMNS = {
  id: alertRule.id,
  installationId: alertRule.installationId,
  organization: organization.login,
  name: alertRule.name,
  triggers: alertRule.triggers,
  projectIds: alertRule.projectIds,
  environment: alertRule.environment,
  minLevel: alertRule.minLevel,
  release: alertRule.release,
  threshold: alertRule.threshold,
  windowMinutes: alertRule.windowMinutes,
  notifyAll: alertRule.notifyAll,
  destinationIds: alertRule.destinationIds,
  actionIntervalMinutes: alertRule.actionIntervalMinutes,
  defaultFor: alertRule.defaultFor,
  state: alertRule.state,
  destinationCount: db.$count(
    integration,
    and(
      eq(integration.installationId, alertRule.installationId),
      or(alertRule.notifyAll, sql`${integration.id} = any(${alertRule.destinationIds})`),
    ),
  ),
  lastFiredAt: alertRule.lastFiredAt,
  lastFiring: {
    id: LAST_FIRING.id,
    title: LAST_FIRING.title,
    status: LAST_FIRING.status,
    deliveries: LAST_FIRING.deliveries,
    createdAt: LAST_FIRING.createdAt,
  },
  lastEvaluatedAt: alertRule.lastEvaluatedAt,
  createdAt: alertRule.createdAt,
  updatedAt: alertRule.updatedAt,
}

async function rulesForUser(userId: string, id?: string): Promise<AlertRuleRecord[]> {
  const rows = await db
    .select(RULE_COLUMNS)
    .from(alertRule)
    .innerJoin(organization, eq(organization.installationId, alertRule.installationId))
    .innerJoin(
      organizationMember,
      and(
        eq(organizationMember.installationId, alertRule.installationId),
        eq(organizationMember.userId, userId),
      ),
    )
    .leftJoinLateral(LAST_FIRING, sql`true`)
    .where(id ? eq(alertRule.id, id) : undefined)
    .orderBy(desc(alertRule.createdAt))
  return rows.map(({ lastFiring, ...row }) => {
    const rule = { ...row, ...wireStateOf(row) }
    if (!lastFiring?.id) return { ...rule, lastFiring: null }
    const { deliveries, ...firing } = lastFiring
    return { ...rule, lastFiring: { ...firing, isSending: isSending(deliveries) } }
  })
}

export const getAlertRulesForUser = (userId: string): Promise<AlertRuleRecord[]> =>
  rulesForUser(userId)

export const getAlertRuleForUser = async (
  userId: string,
  id: string,
): Promise<AlertRuleRecord | null> => {
  const [rule] = await rulesForUser(userId, id)
  return rule ?? null
}

/** Only destinations on the rule's own installation; a stale or foreign id is dropped. */
async function ownDestinations(installationId: number, ids: string[]): Promise<string[]> {
  if (ids.length === 0) return []
  const rows = await db
    .select({ id: integration.id })
    .from(integration)
    .where(and(eq(integration.installationId, installationId), inArray(integration.id, ids)))
  const known = new Set(rows.map((row) => row.id))
  return ids.filter((id) => known.has(id))
}

/** Whiskers knows whose the projects are; what a rule already watched is not asked about again. */
async function refusalOf(
  installationId: number,
  projectIds: string[] = [],
  watched: string[] = [],
): Promise<RuleRefusal | null> {
  const added = projectIds.filter((id) => !watched.includes(id))
  if (added.length === 0) return null
  const [[org], projects] = await Promise.all([
    db
      .select({ login: organization.login })
      .from(organization)
      .where(eq(organization.installationId, installationId)),
    projectsInWhiskers(),
  ])
  if (!org) return 'missing'
  if (!projects) return 'worker_away'
  const own = projects.filter(({ repository }) => isProjectInInstallation(repository, org.login))
  return added.every((id) => own.some(({ projectId }) => projectId === id))
    ? null
    : 'foreign_project'
}

export const createAlertRule = async (
  userId: string,
  input: AlertRuleCreate,
): Promise<CreatedRule | RuleRefusal> => {
  if (!(await isInstallationMember(userId, input.installationId))) return 'missing'
  const refusal = await refusalOf(input.installationId, input.projectIds)
  if (refusal) return refusal
  const [row] = await db
    .insert(alertRule)
    .values({
      ...input,
      destinationIds: await ownDestinations(input.installationId, input.destinationIds),
      state: await armedOrWaiting(input.installationId),
      createdBy: userId,
    })
    .returning()
  realtimeBus.publish(['alerts'])
  return row ? { id: row.id, ...wireStateOf(row) } : 'missing'
}

async function ownedRule(userId: string, id: string) {
  const [row] = await db.select().from(alertRule).where(eq(alertRule.id, id)).limit(1)
  if (!row || !(await isInstallationMember(userId, row.installationId))) return null
  return row
}

/** `isMuted` alone is the list toggle; any other field is an edit, and re-arms a firing rule. */
async function stateAfter(
  rule: StoredRuleState & { installationId: number },
  { isMuted, ...fields }: AlertRuleUpdate,
): Promise<AlertRuleState | undefined> {
  if (isMuted) return 'muted'
  if (isMuted === false) return await armedOrWaiting(rule.installationId)
  if (isAwaitingDestination(rule)) return 'waiting'
  return rule.state === 'firing' && Object.keys(fields).length > 0 ? 'armed' : undefined
}

export const updateAlertRule = async (
  userId: string,
  id: string,
  patch: AlertRuleUpdate,
): Promise<'done' | RuleRefusal> => {
  const rule = await ownedRule(userId, id)
  if (!rule) return 'missing'
  const refusal = await refusalOf(rule.installationId, patch.projectIds, rule.projectIds)
  if (refusal) return refusal
  const { isMuted: _, destinationIds, ...fields } = patch
  const state = await stateAfter(rule, patch)
  const now = new Date()
  const isUnmuted = rule.state === 'muted' && state !== undefined && state !== 'muted'
  await db
    .update(alertRule)
    .set({
      ...fields,
      ...(destinationIds && {
        destinationIds: await ownDestinations(rule.installationId, destinationIds),
      }),
      ...(state && { state }),
      // The worker would go back over what happened while nobody wanted to hear of it.
      ...(isUnmuted && { lastEvaluatedAt: now }),
      updatedAt: now,
    })
    .where(eq(alertRule.id, id))
  realtimeBus.publish(['alerts'])
  return 'done'
}

export const deleteAlertRule = async (userId: string, id: string): Promise<boolean> => {
  if (!(await ownedRule(userId, id))) return false
  await db.delete(alertRule).where(eq(alertRule.id, id))
  realtimeBus.publish(['alerts'])
  return true
}
