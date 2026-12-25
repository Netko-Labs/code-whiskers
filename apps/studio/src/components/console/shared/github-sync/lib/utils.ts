import { countOf } from '@/components/shared/stats'
import { SKIPPED_SYNC_REASONS, type SyncResult } from '@/integrations/studio-api'

export function syncMessage(result: SyncResult): string {
  if (result.skipped) return `Not synced: ${SKIPPED_SYNC_REASONS[result.skipped]}`
  const installations = countOf(result.organizations, 'account')
  const repositories = countOf(result.repositories, 'repository', 'repositories')
  return `GitHub lists ${installations} and ${repositories} for you`
}
