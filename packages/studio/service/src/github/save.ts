import { installationRequest } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { eq } from 'drizzle-orm'
import { type Newcomer, unseenInstallations, welcomeSoon } from '../alerts'
import {
  decideInstallation,
  type GithubSnapshot,
  type InstallationDecision,
  type SavedSnapshot,
  saveGithubSnapshot,
} from '../mutations'

/**
 * Saves what GitHub says. An installation seen for the first time gets the default alert rules of
 * the projects that were there before it, unless it still waits for a member.
 */
export async function saveAndWelcome(
  userId: string,
  snapshot: GithubSnapshot,
): Promise<SavedSnapshot> {
  const unseen = await unseenInstallations(snapshot.organizations)
  const saved = await saveGithubSnapshot(userId, snapshot)
  if (unseen.length > 0) welcomeSoon(unseen)
  return saved
}

/** Who waits behind this id; null for one that is in already, so a second approval changes nothing. */
async function newcomerBehind(installationId: number): Promise<Newcomer | null> {
  const [request] = await db
    .select()
    .from(installationRequest)
    .where(eq(installationRequest.installationId, installationId))
  if (!request) return null
  const [unseen] = await unseenInstallations([request])
  return { installationId, awaySince: unseen ? null : request.createdAt }
}

/** A member's decision. Whoever it lets in gets the default alert rules of what they missed. */
export async function decideAndWelcome(
  userId: string,
  installationId: number,
  isAllowed: boolean,
): Promise<InstallationDecision> {
  const newcomer = isAllowed ? await newcomerBehind(installationId) : null
  const decision = await decideInstallation(userId, installationId, isAllowed)
  if (decision === 'done' && newcomer) welcomeSoon([newcomer])
  return decision
}
