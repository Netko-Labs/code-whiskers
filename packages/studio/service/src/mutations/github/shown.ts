import {
  installationRequest,
  organization,
  organizationMember,
  repository,
} from '@code-whiskers/studio-domain'
import { eq, inArray } from 'drizzle-orm'
import type { GithubSnapshot, Transaction } from './types'

/**
 * Which accounts and repositories the consoles show of what a sync can touch, as one value to
 * compare. A sync runs on every load, so what moves by itself, such as the last push, is left out.
 */
export async function shownOf(
  tx: Transaction,
  userId: string,
  { organizations }: GithubSnapshot,
): Promise<string> {
  const ids = organizations.map((o) => o.installationId)
  const memberships = await tx
    .select({ id: organizationMember.installationId })
    .from(organizationMember)
    .where(eq(organizationMember.userId, userId))
    .orderBy(organizationMember.installationId)
  const connected = await tx
    .select({
      id: organization.installationId,
      login: organization.login,
      uninstalledAt: organization.uninstalledAt,
    })
    .from(organization)
    .where(inArray(organization.installationId, ids))
    .orderBy(organization.installationId)
  const waiting = await tx
    .select({ id: installationRequest.installationId, login: installationRequest.login })
    .from(installationRequest)
    .where(inArray(installationRequest.installationId, ids))
    .orderBy(installationRequest.installationId)
  const repositories = await tx
    .select({
      id: repository.id,
      installationId: repository.installationId,
      owner: repository.owner,
      name: repository.name,
      isPrivate: repository.isPrivate,
    })
    .from(repository)
    .where(inArray(repository.installationId, ids))
    .orderBy(repository.id)
  return JSON.stringify([memberships, connected, waiting, repositories])
}
