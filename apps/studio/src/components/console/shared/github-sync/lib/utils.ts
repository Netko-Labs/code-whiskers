import { countOf } from '@/components/shared/stats'
import type { SyncResult } from '@/integrations/studio-api'

export function syncMessage(result: SyncResult): string {
  if (result.skipped) return 'No GitHub account is linked to this sign-in'
  const installations = countOf(result.organizations, 'account')
  const repositories = countOf(result.repositories, 'repository', 'repositories')
  return `GitHub lists ${installations} and ${repositories} for you`
}
