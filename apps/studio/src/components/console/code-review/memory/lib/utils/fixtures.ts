import type { MemoryActivity, MemoryNote, Repository } from '@/integrations/studio-api'
import { type ConsoleScope, UNSCOPED } from '../../../../shared/console-scope'

/** What the tests of this folder share. */
export const NOW = new Date('2026-10-06T12:00:00Z')
export const hoursAgo = (hours: number) => new Date(NOW.getTime() - hours * 3_600_000)

export const noteWith = (over: Partial<MemoryNote> = {}): MemoryNote => ({
  id: 'n1',
  installationId: 7,
  organization: 'acme',
  repositoryId: null,
  repository: null,
  kind: 'context',
  body: 'Storefront pages are public',
  paths: [],
  source: 'human',
  sourceUrl: null,
  authorName: 'Mina Okafor',
  status: 'active',
  uses: 0,
  lastUsedAt: null,
  createdAt: hoursAgo(48),
  updatedAt: hoursAgo(48),
  ...over,
})

export const entryWith = (over: Partial<MemoryActivity> = {}): MemoryActivity => ({
  id: 'e1',
  installationId: 7,
  organization: 'acme',
  noteId: 'n1',
  action: 'created',
  actorName: 'whiskers',
  before: null,
  after: { kind: 'lesson', body: 'OTP must check the owner', status: 'active' },
  undoneAt: null,
  createdAt: hoursAgo(1),
  ...over,
})

export const repositoryWith = (id: number, name: string, installationId = 7) =>
  ({ id, installationId, owner: 'acme', name }) as Repository

export const scopeOf = (repository: string | null, projectIds?: string[]): ConsoleScope =>
  repository || projectIds
    ? {
        ...UNSCOPED,
        value: repository ?? 'project:1',
        repository,
        projectIds,
        label: repository ?? 'checkout-api',
      }
    : UNSCOPED
