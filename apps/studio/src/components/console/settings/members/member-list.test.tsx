import { expect, test } from 'bun:test'
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterContextProvider,
} from '@tanstack/react-router'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Member } from '@/integrations/studio-api'
import type { MemberDirectory } from './lib'
import { MemberList } from './member-list'

const router = createRouter({ routeTree: createRootRoute(), history: createMemoryHistory() })
const empty: MemberDirectory = {
  members: [],
  viewerId: 'me',
  isLoading: false,
  isError: false,
  retry: () => {},
}
const list = (patch: Partial<MemberDirectory> = {}) =>
  renderToStaticMarkup(
    <RouterContextProvider router={router}>
      <MemberList directory={{ ...empty, ...patch }} />
    </RouterContextProvider>,
  )

const through = (organizations: string[]): Member => ({
  id: 'ana',
  name: 'Ana',
  image: null,
  githubLogin: 'ana-dev',
  organizations,
  lastSyncedAt: new Date(0),
  lastActiveAt: null,
})

test('someone who comes through many accounts still takes one line', () => {
  expect(list({ members: [through(['acme', 'beta'])] })).toContain('through acme and beta<')
  const many = Array.from({ length: 24 }, (_, index) => `org-${index}`)
  expect(list({ members: [through(many)] })).toContain('through org-0, org-1, and 22 more<')
})

test('nobody yet, nobody known and nobody found are three different things', () => {
  expect(list()).toContain('No members yet')
  expect(list()).not.toContain('Nobody matches')
  expect(list({ isError: true })).toContain('The members did not load')
  expect(list({ isLoading: true })).not.toContain('No members yet')
})
