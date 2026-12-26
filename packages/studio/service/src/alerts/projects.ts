import { createLogger } from '@code-whiskers/logger'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import {
  alertFiring,
  alertRule,
  organization,
  type ProjectCreatedBody,
  type RuleProject,
} from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { and, eq, notInArray, sql } from 'drizzle-orm'
import type { Transaction } from '../mutations'
import { realtimeBus } from '../realtime'
import { projectsInWhiskers } from '../whiskers'
import { PROJECT_READ_DELAYS_MS } from './constants'
import {
  armRulesAwaitingDestination,
  getInstallations,
  giveDefaultRules,
  ownersOf,
} from './defaults'
import type { Account, Newcomer, Owner, ReadProjectsOptions } from './types'
import { isMissedProject } from './utils'

const logger = createLogger('studio-alert-projects')

/**
 * The default rule goes where its project went, with its history, and tells every destination
 * there: the old ones stay behind. One a human pointed at more than this project is theirs now,
 * and stays. So does every rule a human wrote.
 */
async function moveDefaultRules(
  projectId: string,
  owners: Owner[],
  newcomer: Owner | undefined,
  installations: Owner[],
): Promise<void> {
  const ownerIds = owners.map(({ installationId }) => installationId)
  const isDefault = eq(alertRule.defaultFor, projectId)
  const isChanged = await db.transaction(async (tx) => {
    const rules = await tx.select().from(alertRule).where(isDefault)
    const elsewhere = rules.filter(({ installationId }) => !ownerIds.includes(installationId))
    if (elsewhere.length === 0) return false
    const following = elsewhere.filter(({ projectIds }) => projectIds.join() === projectId)
    // It can have one already: studio may have been away for the link that took the others.
    const hasOwn = rules.some(({ installationId }) => installationId === newcomer?.installationId)
    const moving = newcomer && !hasOwn && following.shift()
    if (moving) {
      const { installationId } = newcomer
      const isOwnerIn = installations.some((one) => one.installationId === moving.installationId)
      await tx
        .update(alertRule)
        .set({
          installationId,
          notifyAll: true,
          destinationIds: [],
          // A disconnect muted it, which is no opinion about the project: it waits like a new one.
          ...(!isOwnerIn && { state: 'waiting' as const }),
        })
        .where(eq(alertRule.id, moving.id))
      await tx.update(alertFiring).set({ installationId }).where(eq(alertFiring.ruleId, moving.id))
    }
    for (const { id } of following) await tx.delete(alertRule).where(eq(alertRule.id, id))
    await tx
      .update(alertRule)
      .set({ defaultFor: null })
      .where(and(isDefault, notInArray(alertRule.installationId, ownerIds)))
    return true
  })
  if (!isChanged) return
  realtimeBus.publish(['alerts'])
  if (newcomer) await armRulesAwaitingDestination(newcomer.installationId)
}

/** A project was created, or linked to another repository: its default rule belongs to the owner. */
export const createDefaultRules = async (project: ProjectCreatedBody): Promise<number> => {
  const { projectId, repository, previousRepository } = project
  const installations = await getInstallations()
  const owners = ownersOf(repository, installations)
  if (previousRepository === undefined) return await giveDefaultRules(project, owners)

  // Nobody connected owns it now: whoever still hears about it had better go on hearing.
  if (owners.length === 0) return 0
  const before = ownersOf(previousRepository, installations)
  // An owner that merely keeps the project may have deleted its rule on purpose.
  const gained = owners.filter((owner) => !before.includes(owner))
  await moveDefaultRules(projectId, owners, gained[0], installations)
  return await giveDefaultRules(project, gained)
}

async function readProjects({
  wait = Bun.sleep,
}: ReadProjectsOptions): Promise<RuleProject[] | null> {
  for (const delay of [...PROJECT_READ_DELAYS_MS, null]) {
    const projects = await projectsInWhiskers()
    const isAskedInVain = !studioEnvConfig.whiskers.internalToken
    if (projects || delay === null || isAskedInVain) return projects
    await wait(delay)
  }
  return null
}

/**
 * Projects made before their installation was connected get the rule they missed; one that comes back
 * gets those of what was made, or linked to it, while it was away. What GitHub names and studio did
 * not connect has no part in it.
 */
export const welcomeInstallations = async (
  newcomers: Newcomer[],
  options: ReadProjectsOptions = {},
): Promise<number> => {
  const awaySince = new Map(newcomers.map((one) => [one.installationId, one.awaySince]))
  const connected = await getInstallations()
  const installations = connected.filter(({ installationId }) => awaySince.has(installationId))
  if (installations.length === 0) return 0
  const projects = await readProjects(options)
  if (!projects) {
    logger.warn({ installations: installations.length }, 'no default rules: whiskers is away')
    return 0
  }
  let created = 0
  for (const project of projects) {
    const owners = ownersOf(project.repository, installations).filter(({ installationId }) =>
      isMissedProject(project, awaySince.get(installationId)),
    )
    // Its own by a repository: whoever was told in its place until now gives the rule up.
    if (project.repository && owners[0]) {
      await moveDefaultRules(project.projectId, owners, owners[0], connected)
    }
    created += await giveDefaultRules(project, owners)
  }
  return created
}

/** For whoever just connected them: whiskers lists the projects, and nobody waits for that. */
export const welcomeSoon = (newcomers: Newcomer[]): void => {
  void welcomeInstallations(newcomers).catch((error) => {
    logger.warn({ err: error }, 'default alert rules were not created')
  })
}

/** The accounts studio has never seen. A reinstall is the same account under a new id. */
export const unseenInstallations = async (accounts: Account[]): Promise<Owner[]> => {
  const known = await db
    .select({
      installationId: organization.installationId,
      accountId: organization.accountId,
      login: organization.login,
    })
    .from(organization)
  return accounts.filter(
    ({ installationId, accountId, login }) =>
      !known.some(
        (row) =>
          row.installationId === installationId ||
          (row.accountId === null
            ? row.login.toLowerCase() === login.toLowerCase()
            : row.accountId === accountId),
      ),
  )
}

/**
 * Its rules go with a deleted project. One that also watches others only loses it: an emptied
 * list would mean every project.
 */
export const forgetProjectRules = async (tx: Transaction, projectId: string): Promise<void> => {
  const names = sql`${projectId} = any(${alertRule.projectIds})`
  const others = sql`array_remove(${alertRule.projectIds}, ${projectId})`
  await tx.delete(alertRule).where(and(names, sql`cardinality(${others}) = 0`))
  await tx.update(alertRule).set({ projectIds: others }).where(names)
  await tx.update(alertRule).set({ defaultFor: null }).where(eq(alertRule.defaultFor, projectId))
  await tx.delete(alertFiring).where(eq(alertFiring.projectId, projectId))
}
