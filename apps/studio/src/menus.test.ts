import { expect, test } from 'bun:test'
import { readSources } from '@/shared/read-sources'

const MENU_ITEM = /<(DropdownMenu\w*Item)\b.*?<\/\1>/gs
const AVATAR = /<\w+Avatar\b/
const LABEL = /\slabel=/

/**
 * A menu compares what somebody types with an item from its first letter on, and an avatar without a
 * picture is letters. Once nothing matches the typing is over, and the next space picks an item.
 */
test('whoever stands behind an avatar in a menu is found by typing the name', async () => {
  const items = (await readSources('')).flatMap(({ path, text }) =>
    [...text.matchAll(MENU_ITEM)]
      .filter(([item]) => AVATAR.test(item))
      .map(([item]) => `${path}: ${LABEL.test(item) ? 'by name' : 'by initials'}`),
  )
  expect(items.sort()).toEqual([
    'components/console/console-nav/workspace-menu.tsx: by name',
    'components/console/shared/assign-menu/assign-menu.tsx: by name',
  ])
})
