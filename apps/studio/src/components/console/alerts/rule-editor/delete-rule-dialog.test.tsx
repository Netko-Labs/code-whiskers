import { expect, test } from 'bun:test'
import { drawnBy } from '@/shared/drawn-by'
import { ConfirmAction } from '../../shared/confirm-dialog'
import { ruleRow } from '../../shared/console-fixtures'
import { DeleteRuleDialog } from './delete-rule-dialog'

test('a rule goes with the yes to a question, not with the press that asks it', async () => {
  const dialog = await drawnBy(DeleteRuleDialog, { rule: ruleRow({ name: 'Checkout errors' }) })
  const { trigger, title, onConfirm } = dialog.propsOf(ConfirmAction)
  expect(trigger.props).not.toHaveProperty('onClick')
  expect(title).toContain('Checkout errors')
  expect(onConfirm).toBeFunction()
})
