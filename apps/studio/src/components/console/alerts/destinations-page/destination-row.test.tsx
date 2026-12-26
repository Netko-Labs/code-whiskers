import { expect, mock, test } from 'bun:test'
import { Button } from '@code-whiskers/ui/components/button'
import { DropdownMenuItem } from '@code-whiskers/ui/components/dropdown-menu'
import type { Integration } from '@/integrations/studio-api'
import { drawnBy } from '@/shared/drawn-by'
import { ConfirmDialog } from '../../shared/confirm-dialog'
import { DeleteDestinationDialog } from './delete-destination-dialog'
import { DestinationMenu } from './destination-menu'
import { DestinationRow } from './destination-row'

const OPS: Integration = {
  id: 'ops',
  installationId: 1,
  organization: 'acme',
  kind: 'slack',
  name: '#ops',
  urlHost: 'hooks.slack.com',
  lastDeliveredAt: null,
  lastError: null,
  createdAt: new Date('2026-10-05T00:00:00Z'),
}

const drawRow = async () => {
  const presses = { onTest: mock(), onEdit: mock(), onDelete: mock() }
  const row = await drawnBy(DestinationRow, {
    entry: { destination: OPS, rules: [] },
    aftermath: { silenced: [], others: [] },
    isTesting: false,
    isOwnerShown: false,
    ...presses,
  })
  return { row, ...presses }
}

test('a destination goes with the yes to a question, not with the press that asks it', async () => {
  const { row, onDelete } = await drawRow()
  row.propsOf(DestinationMenu).onDelete()
  expect(onDelete).not.toHaveBeenCalled()

  const question = await drawnBy(DeleteDestinationDialog, row.propsOf(DeleteDestinationDialog))
  question.propsOf(ConfirmDialog).onConfirm()
  expect(onDelete).toHaveBeenCalledTimes(1)
})

test('a destination can be tried and changed from its menu', async () => {
  const { row, onTest, onEdit } = await drawRow()
  const menu = await drawnBy(DestinationMenu, row.propsOf(DestinationMenu))
  expect(menu.propsOf(DropdownMenuItem, 'Send test').onClick).toBe(onTest)
  expect(menu.propsOf(DropdownMenuItem, 'Edit').onClick).toBe(onEdit)
})

test('the test is in the menu only where the row has no room for its button', async () => {
  const { row } = await drawRow()
  const menu = await drawnBy(DestinationMenu, row.propsOf(DestinationMenu))
  expect(row.propsOf(Button, 'Send test').className).toBe('@max-2xl/list:hidden')
  expect(menu.propsOf(DropdownMenuItem, 'Send test').className).toBe('md:hidden')
})
