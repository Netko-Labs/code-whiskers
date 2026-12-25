import { expect, test } from 'bun:test'
import type { QueryKey } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { type ApiKey, apiKeysQuery, type Member, membersQuery } from '@/integrations/studio-api'
import { failRead } from '@/shared/fail-read'
import { renderPage } from '@/shared/render-page'
import { SettingsApiKeys } from './api-keys'
import { SettingsMembers } from './members'

const laptop: ApiKey = {
  id: 'key-1',
  name: 'Laptop',
  prefix: 'cw_1',
  scope: 'read',
  lastUsedAt: null,
  revokedAt: null,
  createdAt: new Date(0),
}

const ana: Member = {
  id: 'ana',
  name: 'Ana Lima',
  image: null,
  githubLogin: 'ana-dev',
  organizations: ['acme-labs'],
  lastSyncedAt: new Date(0),
  lastActiveAt: null,
}

/** The page, the read its list comes from, what that read once brought, and a word of it. */
const LISTS: [string, ReactNode, QueryKey, unknown[], string][] = [
  ['API keys', <SettingsApiKeys key="keys" />, apiKeysQuery().queryKey, [laptop], 'Laptop'],
  ['members', <SettingsMembers key="members" />, membersQuery().queryKey, [ana], 'Ana Lima'],
]

test.each(LISTS)(
  '%s stay on screen when asking again gets no answer',
  async (_, page, queryKey, read, word) => {
    const html = await renderPage(page, {
      seed: (queryClient) => {
        queryClient.setQueryData(queryKey, read)
        failRead(queryClient, queryKey)
      },
    })
    expect(html).toContain(word)
    expect(html).not.toContain('did not load')
  },
)
