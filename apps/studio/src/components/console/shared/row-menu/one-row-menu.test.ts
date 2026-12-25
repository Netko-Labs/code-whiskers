import { expect, test } from 'bun:test'
import { pathsWhere } from '@/shared/read-sources'

test('what a row offers opens from one menu, the same on every list', async () => {
  const owners = await pathsWhere('components', (text) => text.includes('IconDots'))
  expect(owners).toEqual(['console/shared/row-menu/row-menu.tsx'])
})
