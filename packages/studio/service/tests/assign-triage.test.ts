import { beforeEach, describe, expect, test } from 'bun:test'
import {
  organization,
  organizationMember,
  repository,
  setting,
  triageActivity,
  triageState,
  user,
} from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { assignTriageItem } from '../src/mutations'

const NETKO = 1
const PERSONAL = 2
const FINDING = { scope: 'netko/api', itemKind: 'finding', itemRef: 'f1' } as const
const ERROR = { scope: 'project:web', itemKind: 'issue', itemRef: 'i1' } as const

/** Two approved installations: ana belongs to both, bruno only to netko, carla to none. */
beforeEach(async () => {
  await emptyTestDatabase(db)
  await db
    .insert(user)
    .values(['ana', 'bruno', 'carla'].map((id) => ({ id, name: id, email: `${id}@netko.test` })))
  await db.insert(organization).values([
    { installationId: NETKO, accountId: 901, login: 'netko', accountType: 'Organization' },
    { installationId: PERSONAL, accountId: 902, login: 'ana', accountType: 'User' },
  ])
  await db.insert(setting).values({
    key: 'github.approved_installations',
    value: [NETKO, PERSONAL],
  })
  await db.insert(organizationMember).values([
    { installationId: NETKO, userId: 'ana' },
    { installationId: PERSONAL, userId: 'ana' },
    { installationId: NETKO, userId: 'bruno' },
  ])
  await db.insert(repository).values([
    { id: 1, installationId: NETKO, owner: 'netko', name: 'api' },
    { id: 2, installationId: PERSONAL, owner: 'ana', name: 'notes' },
  ])
})

const assignees = async () =>
  (await db.select({ to: triageState.assigneeUserId }).from(triageState)).map((row) => row.to)

describe('handing an item to someone', () => {
  test('works for whoever can open it', async () => {
    expect(await assignTriageItem('ana', { ...FINDING, assigneeUserId: 'bruno' })).toBe(true)
    expect(await assignTriageItem('ana', { ...ERROR, assigneeUserId: 'bruno' })).toBe(true)
    expect(await assignees()).toEqual(['bruno', 'bruno'])
  })

  test('leaves when and by whom it was put away', async () => {
    const decided = {
      status: 'archived',
      updatedBy: 'bruno',
      updatedAt: new Date('2026-01-05'),
    } as const
    await db.insert(triageState).values({ ...FINDING, installationId: NETKO, ...decided })
    expect(await assignTriageItem('ana', { ...FINDING, assigneeUserId: 'ana' })).toBe(true)
    expect(await db.select().from(triageState)).toMatchObject([
      { ...decided, assigneeUserId: 'ana' },
    ])
  })

  test('is refused for a finding on a repository they cannot see', async () => {
    const onNotes = { ...FINDING, scope: 'ana/notes', assigneeUserId: 'bruno' }
    expect(await assignTriageItem('ana', onNotes)).toBe(false)
    expect(await assignees()).toEqual([])
    expect(await db.select().from(triageActivity)).toEqual([])
  })

  test('is refused for someone no approved installation includes', async () => {
    for (const item of [FINDING, ERROR]) {
      expect(await assignTriageItem('ana', { ...item, assigneeUserId: 'carla' })).toBe(false)
    }
    expect(await assignees()).toEqual([])
  })
})
