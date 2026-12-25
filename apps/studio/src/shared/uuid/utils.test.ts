import { expect, test } from 'bun:test'
import { isUuid } from '.'

test('a pasted id is one, a long word that names a page is not', () => {
  expect(isUuid('2a347428-41aa-4c55-9f1c-2b7e0d9a6c11')).toBe(true)
  expect(isUuid('2A347428-41AA-4C55-9F1C-2B7E0D9A6C11')).toBe(true)
  expect(isUuid('2a347428-41aa-4c55-9f1c-2b7e0d9a6c11-and-more')).toBe(false)
  expect(isUuid('notifications')).toBe(false)
})
