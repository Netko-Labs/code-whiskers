import { expect, test } from 'bun:test'
import { join } from 'node:path'

const COMPONENTS = join(import.meta.dir, '../src/components')

test('a popup as wide as what it holds stays inside the window, however long a name in it', async () => {
  for (const name of ['autocomplete', 'dropdown-menu']) {
    const source = await Bun.file(join(COMPONENTS, `${name}.tsx`)).text()
    expect(source).toContain('max-w-(--available-width)')
  }
})
