import { describe, expect, test } from 'bun:test'
import type { Member } from '@/integrations/studio-api'
import { filterMembers, presenceOf, sortMembers } from './utils'

const member = (id: string, name: string, patch: Partial<Member> = {}): Member => ({
  id,
  name,
  image: null,
  githubLogin: null,
  organizations: ['netko'],
  lastSyncedAt: new Date(),
  lastActiveAt: null,
  ...patch,
})

describe('sortMembers', () => {
  test('puts the viewer first, then sorts by name', () => {
    const sorted = sortMembers([member('a', 'Zoe'), member('b', 'Ana'), member('me', 'Mia')], 'me')
    expect(sorted.map((m) => m.name)).toEqual(['Mia', 'Ana', 'Zoe'])
  })
})

describe('presenceOf', () => {
  const now = new Date('2026-12-20T12:00:00Z')

  test('says when they were here, or that no browser of theirs is signed in', () => {
    expect(presenceOf({ lastActiveAt: new Date('2026-12-17T09:00:00Z') }, now)).toEqual({
      state: 'closed',
      text: 'Active 3d ago',
    })
    expect(presenceOf({ lastActiveAt: null }, now).text).toBe('Signed out')
  })

  test('a session renewed once a day does not know the hour, so none is claimed', () => {
    for (const at of ['2026-12-20T11:58:00Z', '2026-12-19T13:00:00Z']) {
      expect(presenceOf({ lastActiveAt: new Date(at) }, now).text).toBe('Active in the last day')
    }
  })
})

describe('filterMembers', () => {
  const members = [
    member('a', 'Ana', { githubLogin: 'ana-dev' }),
    member('b', 'Bo', { organizations: ['acme'] }),
  ]

  test('matches name, login or installation, case-insensitively', () => {
    expect(filterMembers(members, 'ANA-').map((m) => m.id)).toEqual(['a'])
    expect(filterMembers(members, 'acme').map((m) => m.id)).toEqual(['b'])
  })

  test('a blank query keeps everyone', () => {
    expect(filterMembers(members, '  ')).toHaveLength(2)
  })
})
