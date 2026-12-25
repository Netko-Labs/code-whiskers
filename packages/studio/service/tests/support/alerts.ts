import {
  type AlertFire,
  AlertFireSchema,
  alertFiring,
  alertRule,
  integration,
  organization,
  organizationMember,
  user,
} from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { eq, sql } from 'drizzle-orm'
import type { AlertRuleState } from '../../src/alerts'
import { encrypt } from '../../src/shared'
import { hookUrl } from './receiver'

export const NETKO = 1
export const MEOW = 2

/** Two organizations: juan belongs to the first, ana to the second. */
export async function addOrganizations(): Promise<void> {
  for (const [installationId, login, member] of [
    [NETKO, 'Netko', 'juan'],
    [MEOW, 'meow', 'ana'],
  ] as const) {
    await db.insert(organization).values({ installationId, login, accountType: 'Organization' })
    await db.insert(user).values({ id: member, name: member, email: `${member}@${login}.test` })
    await db.insert(organizationMember).values({ installationId, userId: member })
  }
}

export async function addDestination(name: string, installationId = NETKO): Promise<string> {
  const [row] = await db
    .insert(integration)
    .values({
      installationId,
      kind: 'webhook',
      name,
      urlEncrypted: encrypt(hookUrl(name)),
      urlHost: 'hooks.test',
    })
    .returning({ id: integration.id })
  if (!row) throw new Error('no destination was stored')
  return row.id
}

export async function addRule(patch: Partial<typeof alertRule.$inferInsert> = {}): Promise<string> {
  const [row] = await db
    .insert(alertRule)
    .values({ installationId: NETKO, name: 'New issues', triggers: ['new_issue'], ...patch })
    .returning({ id: alertRule.id })
  if (!row) throw new Error('no rule was stored')
  return row.id
}

export const alertAbout = (issueId: string, patch: Record<string, unknown> = {}): AlertFire =>
  AlertFireSchema.parse({
    title: 'New issue in shop',
    text: 'TypeError: x is null',
    url: `https://cw.test/console/issues/${issueId}`,
    trigger: 'new_issue',
    subject: { kind: 'issue', ref: issueId },
    projectId: 'p1',
    ...patch,
  })

export const firingsOf = (ruleId: string) =>
  db.select().from(alertFiring).where(eq(alertFiring.ruleId, ruleId))

export async function ruleOf(id: string): Promise<typeof alertRule.$inferSelect> {
  const [rule] = await db.select().from(alertRule).where(eq(alertRule.id, id))
  if (!rule) throw new Error('the rule is gone')
  return rule
}

export const allRules = async () =>
  (
    await db
      .select()
      .from(alertRule)
      .orderBy(alertRule.installationId, sql`${alertRule.projectIds}::text`)
  ).map(({ installationId, projectIds, defaultFor, state }) => ({
    installationId,
    projectIds,
    defaultFor,
    state,
  }))

/** What `allRules` answers for a default rule nobody touched. */
export const defaultRuleFor = (
  projectId: string,
  installationId: number,
  state: AlertRuleState = 'waiting',
) => ({
  installationId,
  projectIds: [projectId],
  defaultFor: projectId,
  state,
})
