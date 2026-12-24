import type { ApiKey } from '@/integrations/studio-api'
import { formatAge } from '@/shared/format-date'
import type { ApiKeyGroups, ApiKeyUse } from './types'

export function groupApiKeys(keys: ApiKey[]): ApiKeyGroups {
  return {
    active: keys.filter((key) => !key.revokedAt),
    revoked: keys.filter((key) => key.revokedAt),
  }
}

/** The optimistic revoke: the row moves to Revoked before studio confirms. */
export function markRevoked(keys: ApiKey[], id: string, at: Date): ApiKey[] {
  return keys.map((key) => (key.id === id && !key.revokedAt ? { ...key, revokedAt: at } : key))
}

/** Whether anything still depends on it: the question before revoking one. */
export function lastUseOf(
  { lastUsedAt, revokedAt, createdAt }: ApiKey,
  now: Date = new Date(),
): ApiKeyUse {
  if (revokedAt) return { state: 'dashed', text: `Revoked ${formatAge(revokedAt, now)} ago` }
  if (lastUsedAt) return { state: 'closed', text: `Used ${formatAge(lastUsedAt, now)} ago` }
  return { state: 'progress', text: `Never used, created ${formatAge(createdAt, now)} ago` }
}

export function curlExample(origin: string): string {
  return `curl -H "Authorization: Bearer cw_…" ${origin}/v1/reviews`
}

/** The one line that connects Claude Code to the review loop with this key. */
export function mcpCommand(origin: string, key: string): string {
  return `claude mcp add --transport http code-whiskers ${origin}/api/mcp --header "Authorization: Bearer ${key}"`
}
