import { expect, test } from 'bun:test'
import { Glob } from 'bun'

const COMPONENTS = `${import.meta.dir}/../../..`

/** Nothing is typed in these: one shows a key once, the other lists the shortcuts. */
const NOT_A_FORM = [
  'console/settings/api-keys/api-key-secret-dialog.tsx',
  'console/shortcuts-sheet/',
]

async function usersOf(primitive: string): Promise<string[]> {
  const found: string[] = []
  for await (const path of new Glob('**/*.tsx').scan(COMPONENTS)) {
    if (path.endsWith('.test.tsx')) continue
    const source = await Bun.file(`${COMPONENTS}/${path}`).text()
    if (source.includes(`ui/components/${primitive}'`)) found.push(path)
  }
  return found
}

test('whatever cannot be undone is asked in the same dialog', async () => {
  const found = await usersOf('alert-dialog')
  expect(found.filter((path) => !path.startsWith('console/shared/confirm-dialog/'))).toEqual([])
})

test('whatever is made, named or changed in a dialog has the same one, and the same two buttons', async () => {
  const found = await usersOf('dialog')
  const own = found.filter((path) => !path.startsWith('console/shared/form-dialog/'))
  expect(own.filter((path) => !NOT_A_FORM.some((known) => path.startsWith(known)))).toEqual([])
})
