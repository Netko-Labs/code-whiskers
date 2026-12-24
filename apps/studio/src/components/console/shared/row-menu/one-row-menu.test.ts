import { expect, test } from 'bun:test'
import { Glob } from 'bun'

const COMPONENTS = `${import.meta.dir}/../../..`

test('what a row offers opens from one menu, the same on every list', async () => {
  const owners: string[] = []
  for await (const path of new Glob('**/*.tsx').scan(COMPONENTS)) {
    if ((await Bun.file(`${COMPONENTS}/${path}`).text()).includes('IconDots')) owners.push(path)
  }
  expect(owners).toEqual(['console/shared/row-menu/row-menu.tsx'])
})
