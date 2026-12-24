import type { Installation } from '@/integrations/studio-api'
import type { InstallationGroups } from './types'

export function groupInstallations(installations: Installation[]): InstallationGroups {
  const withStatus = (status: Installation['status']) =>
    installations.filter((installation) => installation.status === status)
  return {
    approved: withStatus('approved'),
    waiting: withStatus('waiting'),
    ignored: withStatus('ignored'),
  }
}

export function accountKind({ accountType }: Pick<Installation, 'accountType'>): string {
  return accountType === 'Organization' ? 'Organization' : 'Personal account'
}
