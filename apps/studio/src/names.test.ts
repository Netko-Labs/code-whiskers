import { expect, test } from 'bun:test'
import { pathsWhere } from '@/shared/read-sources'

const POPOVER = /<PopoverContent\b([^>]*)>((?:(?!<\/PopoverContent>)[\s\S])*)/g

test('a popover has a name, or a screen reader says no more than that a dialog opened', async () => {
  const nameless = await pathsWhere('components', (text) =>
    [...text.matchAll(POPOVER)].some(
      ([, props = '', content = '']) =>
        !props.includes('aria-label') && !content.includes('<PopoverTitle'),
    ),
  )
  expect(nameless).toEqual([])
})
