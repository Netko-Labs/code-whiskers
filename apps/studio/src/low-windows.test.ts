import { expect, test } from 'bun:test'
import { pathsWhere } from '@/shared/read-sources'

const PRIMITIVES = `${import.meta.dir}/../../../packages/shared/ui/src/components`
/** A page sets the height of its own menu, over the one every menu comes with. */
const OWN_HEIGHT =
  /(?:<DropdownMenuContent[^>]*|\w+_MENU =\s*'[^']*)max-h-(?!\[min\([^\]]*--available-height)/

// A phone held sideways is 390px high, less what its browser takes.
test.each(['autocomplete', 'dropdown-menu', 'popover'])(
  'a %s is never higher than the room it opens in',
  async (name) => {
    expect(await Bun.file(`${PRIMITIVES}/${name}.tsx`).text()).toContain('--available-height')
  },
)

test('neither is a menu with a height of its own', async () => {
  expect(await pathsWhere('components', (text) => OWN_HEIGHT.test(text))).toEqual([])
})

// Where it has too little room a sticky menu slides over its button, and a slow press picks from it.
test('only a menu that a key opens may leave its button', async () => {
  const wrong = await pathsWhere('components', (text) => {
    const menu = text.match(/<DropdownMenuContent[^>]*/)?.[0]
    return !!menu && menu.includes('sticky') !== text.includes('ref={triggerRef}')
  })
  expect(wrong).toEqual([])
  expect(await Bun.file(`${PRIMITIVES}/dropdown-menu.tsx`).text()).toContain('sticky={sticky}')
})
