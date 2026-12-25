import { expect, test } from 'bun:test'
import { dirname } from 'node:path'
import { pathsWhere } from '@/shared/read-sources'

/** Nothing is typed in these: one shows a key once, the other lists the shortcuts. */
const NOT_A_FORM = [
  'console/settings/api-keys/api-key-secret-dialog.tsx',
  'console/shortcuts-sheet/shortcuts-sheet.tsx',
]

/** The folders of what is built on a dialog of the library. */
async function homesOf(primitive: string): Promise<string[]> {
  const users = await pathsWhere('components', (text) =>
    text.includes(`ui/components/${primitive}'`),
  )
  return [...new Set(users.filter((path) => !NOT_A_FORM.includes(path)).map(dirname))]
}

test('whatever cannot be undone is asked in the same dialog', async () => {
  expect(await homesOf('alert-dialog')).toEqual(['console/shared/confirm-dialog'])
})

test('whatever is made, named or changed in a dialog has the same one, and the same two buttons', async () => {
  expect(await homesOf('dialog')).toEqual(['console/shared/form-dialog'])
})
