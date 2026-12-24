import { describe, expect, test } from 'bun:test'
import { READ_NEWS_MAX } from './constants'
import { parseReadNews, withReadNews } from './utils'

describe('read marks kept in the browser', () => {
  test('anything that is not a list of marks reads as none', () => {
    expect(parseReadNews(null)).toEqual([])
    expect(parseReadNews('{oops')).toEqual([])
    expect(parseReadNews('{"a":true}')).toEqual([])
    expect(parseReadNews('["a",1,null,"b"]')).toEqual(['a', 'b'])
  })

  test('the newest marks survive the cap, and marking again renews one', () => {
    const kept = Array.from({ length: READ_NEWS_MAX }, (_, index) => `news ${index}`)
    const next = withReadNews(kept, ['news 0', 'fresh'])
    expect(next).toHaveLength(READ_NEWS_MAX)
    expect(next.slice(-2)).toEqual(['news 0', 'fresh'])
    expect(next).not.toContain('news 1')
  })
})
