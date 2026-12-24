import { expect, test } from 'bun:test'
import { hoursAgo, NOW, noteWith } from './fixtures'
import { originOf, placeOf, readsOf } from './words'

test('says where a note applies', () => {
  expect(placeOf({ organization: 'acme', repository: null })).toBe('Every repository in acme')
  expect(placeOf({ organization: 'acme', repository: 'acme/shop' })).toBe('acme/shop')
})

test('says who wrote it or what taught it', () => {
  const sourceUrl = 'https://github.com/acme/shop/pull/409#discussion_r118231'
  expect(originOf(noteWith())).toEqual({ who: 'Mina Okafor', source: null })
  expect(originOf(noteWith({ source: 'review', authorName: 'mina', sourceUrl }))).toEqual({
    who: 'mina',
    source: { label: '#409', href: sourceUrl },
  })
  expect(originOf(noteWith({ source: 'fix', authorName: 'whiskers', sourceUrl }))).toEqual({
    who: 'Whiskers',
    source: { label: 'the fix in #409', href: sourceUrl },
  })
  expect(originOf(noteWith({ authorName: null })).who).toBe('Someone who left')
})

test('says how often it was read, and that it never was', () => {
  expect(readsOf(noteWith({ uses: 31, lastUsedAt: hoursAgo(5) }), NOW)).toEqual({
    count: '31 reviews',
    last: 'last 5h ago',
  })
  expect(readsOf(noteWith({ uses: 1, lastUsedAt: null }), NOW)).toEqual({
    count: '1 review',
    last: null,
  })
  expect(readsOf(noteWith(), NOW)).toEqual({ count: 'Not read yet', last: null })
})
