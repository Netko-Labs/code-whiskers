import { describe, expect, test } from 'bun:test'
import type { Member } from '@/integrations/studio-api'
import { assigneeAriaLabel, assigneeText, viewerFirst } from './utils'

const MARA: Member = {
  id: 'u1',
  name: 'Mara Ito',
  image: null,
  githubLogin: null,
  role: 'member',
  organizations: [],
  lastSyncedAt: new Date(0),
  lastActiveAt: null,
}

describe('assign trigger label', () => {
  test('unassigned reads Assign', () => {
    expect(assigneeText(undefined, null)).toBe('Assign')
    expect(assigneeAriaLabel(undefined, null)).toBe('Assign')
  })

  test('an assignee shows by name, and says the control changes it', () => {
    expect(assigneeText(MARA, 'u1')).toBe('Mara Ito')
    expect(assigneeAriaLabel(MARA, 'u1')).toBe('Assigned to Mara Ito — change assignee')
  })

  test('an assignee whose name has not loaded still reads as assigned', () => {
    expect(assigneeText(undefined, 'u1')).toBe('Assigned')
    expect(assigneeAriaLabel(undefined, 'u1')).toBe('Assigned to a teammate — change assignee')
  })
})

describe('viewerFirst', () => {
  const teo = { ...MARA, id: 'u2', name: 'Teo Varga' }
  const ines = { ...MARA, id: 'u3', name: 'Ines Duarte' }

  test('you come first and everyone else keeps their order', () => {
    expect(viewerFirst([MARA, teo, ines], 'u3').map(({ id }) => id)).toEqual(['u3', 'u1', 'u2'])
  })

  test('until the viewer is known the order is untouched', () => {
    expect(viewerFirst([MARA, teo], undefined).map(({ id }) => id)).toEqual(['u1', 'u2'])
  })
})
