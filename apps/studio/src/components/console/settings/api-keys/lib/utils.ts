import type { ApiKey } from '@/integrations/studio-api'
import { formatAgo } from '@/shared/format-date'
import type { ApiKeyGroups } from './types'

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
): string {
  if (revokedAt) return `Revoked ${formatAgo(revokedAt, now)}`
  if (lastUsedAt) return `Last used ${formatAgo(lastUsedAt, now)}`
  return `Never used, created ${formatAgo(createdAt, now)}`
}

export function curlExample(origin: string): string {
  return `curl -H "Authorization: Bearer cw_…" ${origin}/v1/reviews`
}

/** The one line that connects Claude Code to the review loop with this key. */
export function mcpCommand(origin: string, key: string): string {
  return `claude mcp add --transport http code-whiskers ${origin}/api/mcp --header "Authorization: Bearer ${key}"`
}
