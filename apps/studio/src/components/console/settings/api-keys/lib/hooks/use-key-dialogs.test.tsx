import { expect, test } from 'bun:test'
import { walkHook } from '@/shared/walk-hook'
import type { KeyDialogs } from '../types'
import { useKeyDialogs } from './use-key-dialogs'

const name = (dialogs: KeyDialogs) => dialogs.name()

test('the focus stays with the new key: it is shown once, and Enter behind it would replace it', () => {
  const secret = { name: 'CI', key: 'cw_1', scope: 'read' as const }
  const shown = walkHook(useKeyDialogs, name, (dialogs) => dialogs.show(secret))
  expect(shown).toMatchObject({ isNaming: false, returnTo: false, secret: { isOpen: true } })
})

test('a name given up leads back to the button', () => {
  const given = walkHook(useKeyDialogs, name, (dialogs) => dialogs.cancel())
  expect(given.isNaming).toBe(false)
  expect(given.returnTo).toBe(given.addButton)
})
