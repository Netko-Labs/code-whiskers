import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import type { InstallationWebhook } from '@code-whiskers/whiskers-domain'
import { forgetAccess } from '../github-access'
import { dropStudioCache, postToStudio, readFromStudio } from '../review/studio-client'
import type { InstallationSeen, InstallationStanding } from './types'
import { installationIn } from './utils'

const lastAnswers = new Map<number, boolean>()

async function standingOf(installationId: number): Promise<InstallationStanding | null> {
  const { value } = await readFromStudio<InstallationStanding | null>(
    'installation',
    { id: String(installationId) },
    null,
  )
  // Only a yes is worth remembering: the first push after an approval has to count.
  if (!value?.isApproved) dropStudioCache('installation')
  return value
}

const announce = (seen: InstallationSeen): Promise<boolean> => postToStudio('installations', seen)

/**
 * Anyone can install a public App, so its webhooks are acted on only once a member of this instance
 * let the installation in. Studio decides, and hears here of one it does not know. While it does not
 * answer the last clear answer stands; without one the event counts, because silence must never
 * quietly switch reviews off.
 */
export async function isInstallationApproved(webhook: InstallationWebhook): Promise<boolean> {
  const seen = installationIn(webhook)
  if (!seen) return true
  let standing = await standingOf(seen.installationId)
  if (standing && !standing.isKnown && (await announce(seen))) {
    standing = await standingOf(seen.installationId)
  }
  if (!standing) return lastAnswers.get(seen.installationId) ?? true
  lastAnswers.set(seen.installationId, standing.isApproved)
  return standing.isApproved
}

/**
 * Someone installed the App or removed it; studio keeps the list a member decides on. False when it
 * did not hear: no later webhook tells it of a removal.
 */
export async function trackInstallation(webhook: InstallationWebhook): Promise<boolean> {
  forgetAccess()
  const seen = installationIn(webhook)
  if (!seen || !whiskersEnvConfig.app.internalToken) return true
  if (webhook.action === 'created') return announce(seen)
  if (webhook.action === 'deleted') {
    return postToStudio('installations/removed', { installationId: seen.installationId })
  }
  return true
}
