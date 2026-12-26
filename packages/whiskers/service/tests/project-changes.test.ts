import { afterAll, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import {
  createProject,
  createProjectKey,
  deleteProjectKey,
  updateProject,
  updateProjectKey,
} from '../src/mutations'
import * as realtime from '../src/realtime/announce'

const told = spyOn(realtime, 'announce')
const toldOnceBy = async (change: () => Promise<unknown>) => {
  told.mockClear()
  await change()
  expect(told.mock.calls).toEqual([['issues']])
}

afterAll(() => told.mockRestore())
beforeEach(() => emptyTestDatabase(db))

describe('pages that other people have open', () => {
  test('hear of a new project, its new name, and a key that is added, cut off or deleted', async () => {
    await toldOnceBy(() => createProject('shop'))
    const { id } = await createProject('docs')
    await toldOnceBy(() => updateProject(id, { name: 'handbook' }))
    await toldOnceBy(() => createProjectKey(id, 'CI'))
    const key = await createProjectKey(id, 'phones')
    await toldOnceBy(() => updateProjectKey(id, `${key?.id}`, { isEnabled: false }))
    await toldOnceBy(() => deleteProjectKey(id, `${key?.id}`))
  })

  test('hear nothing of a change that found no project and no key', async () => {
    const { id, keys } = await createProject('shop')
    told.mockClear()
    await updateProject('404', { name: 'nobody' })
    await updateProjectKey(id, crypto.randomUUID(), { label: 'nobody' })
    await deleteProjectKey(id, `${keys[0]?.id}`)
    expect(told).not.toHaveBeenCalled()
  })
})
