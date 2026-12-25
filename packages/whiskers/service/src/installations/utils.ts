import type { InstallationWebhook } from '@code-whiskers/whiskers-domain'
import type { InstallationSeen } from './types'

/** Null for a webhook that names no installation, or none with an account behind it. */
export function installationIn({
  action,
  installation,
  account: renamed,
  repository,
  sender,
}: InstallationWebhook): InstallationSeen | null {
  const account = installation?.account ?? renamed ?? repository?.owner
  if (!installation || !account) return null
  return {
    installationId: installation.id,
    account: {
      id: account.id,
      login: account.login,
      avatarUrl: account.avatar_url ?? null,
      type: account.type === 'Organization' ? 'Organization' : 'User',
    },
    // Whoever sent any other event is just at work there.
    installedBy: installation.account && action === 'created' ? (sender?.login ?? null) : null,
  }
}
