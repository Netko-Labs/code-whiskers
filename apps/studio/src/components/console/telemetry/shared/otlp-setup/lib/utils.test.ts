import { describe, expect, test } from 'bun:test'
import type { WhiskersProject } from '@/integrations/whiskers'
import { ingestingProject } from './utils'

const project = (id: string, enabled: boolean[]): WhiskersProject => ({
  id,
  name: id,
  repository: null,
  keys: enabled.map((isEnabled, index) => ({
    id: `${id}-${index}`,
    publicKey: `key-${id}-${index}`,
    label: 'Default',
    isEnabled,
    createdAt: new Date(0),
    lastUsedAt: null,
  })),
  createdAt: new Date(0),
  issues: 0,
  lastEventAt: null,
})

describe('ingestingProject', () => {
  const projects = [project('off', [false]), project('a', [false, true]), project('b', [true])]

  test('needs a key that is switched on, inside the scope', () => {
    expect(ingestingProject(projects, undefined)?.id).toBe('a')
    expect(ingestingProject(projects, ['off', 'b'])?.id).toBe('b')
    expect(ingestingProject(projects, ['off'])).toBeNull()
  })
})
