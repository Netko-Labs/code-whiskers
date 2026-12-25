import { expect, test } from 'bun:test'
import { DEFAULT_DOCS_PATHS } from '@code-whiskers/studio-domain'
import { repositorySchema } from './github'

test('a setting that an older studio does not know yet is read as it starts', () => {
  const earlier = {
    id: 1,
    installationId: 1,
    owner: 'acme',
    name: 'web',
    isPrivate: true,
    isWatched: true,
    language: null,
    defaultBranch: 'main',
    pushedAt: null,
    syncedAt: '2026-10-01T09:00:00Z',
  }
  expect(repositorySchema.parse(earlier)).toMatchObject({
    isAgentMergeAllowed: false,
    isDocsOnlySkipped: true,
    docsPaths: [...DEFAULT_DOCS_PATHS],
    unreviewedPaths: [],
  })
})
