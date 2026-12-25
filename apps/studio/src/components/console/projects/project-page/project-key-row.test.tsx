import { expect, mock, test } from 'bun:test'
import type { WhiskersProjectKey } from '@/integrations/whiskers'
import { drawnBy } from '@/shared/drawn-by'
import { ConfirmDialog } from '../../shared/confirm-dialog'
import { ProjectKeyMenu } from './project-key-menu'
import { ProjectKeyRow } from './project-key-row'

const KEY: WhiskersProjectKey = {
  id: 'key-1',
  publicKey: 'a1b2c3d4e5f60718a1b2c3d4e5f60718',
  label: 'browser',
  isEnabled: true,
  createdAt: new Date('2026-10-05T00:00:00Z'),
  lastUsedAt: null,
}

test('a client key goes with the yes to a question, not with the press that asks it', async () => {
  const run = mock()
  const row = await drawnBy(ProjectKeyRow, {
    projectId: '1',
    projectKey: KEY,
    isLastEnabled: false,
    actions: { isPending: false, run },
  })
  row.propsOf(ProjectKeyMenu).onDelete()
  expect(run).not.toHaveBeenCalled()

  row.propsOf(ConfirmDialog).onConfirm()
  expect(run.mock.calls.map(([change]) => change)).toEqual([{ kind: 'delete', key: KEY }])
})
