import { describe, expect, test } from 'bun:test'
import type { ApiKey } from '@/integrations/studio-api'
import { groupApiKeys, lastUseOf, markRevoked, mcpCommand } from './utils'
import { SCOPE_LABEL } from './values'

const key = (id: string, revokedAt: Date | null = null): ApiKey => ({
  id,
  name: id,
  prefix: 'cw_abcdefg',
  scope: 'read',
  lastUsedAt: null,
  revokedAt,
  createdAt: new Date('2026-10-01T00:00:00Z'),
})

describe('SCOPE_LABEL', () => {
  test('says that a review-loop key can merge, a read-only one cannot', () => {
    expect(SCOPE_LABEL.loop).toContain('merge')
    expect(SCOPE_LABEL.read).toStartWith('Read-only')
  })
})

describe('lastUseOf', () => {
  const now = new Date('2026-10-11T00:00:00Z')

  test('a key nobody ever sent reads differently from one in use', () => {
    expect(lastUseOf(key('a'), now)).toEqual({
      state: 'progress',
      text: 'Never used, created 10d ago',
    })
    expect(lastUseOf({ ...key('a'), lastUsedAt: new Date('2026-10-10T22:00:00Z') }, now)).toEqual({
      state: 'closed',
      text: 'Used 2h ago',
    })
  })

  test('a revoked key says when, whatever it was used for', () => {
    const revoked = { ...key('a', new Date('2026-10-08T00:00:00Z')), lastUsedAt: now }
    expect(lastUseOf(revoked, now)).toEqual({ state: 'dashed', text: 'Revoked 3d ago' })
  })
})

describe('groupApiKeys', () => {
  test('splits live keys from revoked ones, keeping order', () => {
    const groups = groupApiKeys([key('a'), key('b', new Date()), key('c')])
    expect(groups.active.map((k) => k.id)).toEqual(['a', 'c'])
    expect(groups.revoked.map((k) => k.id)).toEqual(['b'])
  })
})

describe('markRevoked', () => {
  test('revokes only the named live key', () => {
    const at = new Date('2026-10-05T00:00:00Z')
    const keys = markRevoked([key('a'), key('b')], 'a', at)
    expect(keys[0]?.revokedAt).toBe(at)
    expect(keys[1]?.revokedAt).toBeNull()
  })

  test('an already revoked key keeps its original time', () => {
    const first = new Date('2026-10-01T00:00:00Z')
    const [revoked] = markRevoked([key('a', first)], 'a', new Date())
    expect(revoked?.revokedAt).toBe(first)
  })
})

describe('mcpCommand', () => {
  test('connects Claude Code to this instance with the key', () => {
    expect(mcpCommand('https://whiskers.example', 'cw_abc')).toBe(
      'claude mcp add --transport http code-whiskers https://whiskers.example/api/mcp --header "Authorization: Bearer cw_abc"',
    )
  })
})
