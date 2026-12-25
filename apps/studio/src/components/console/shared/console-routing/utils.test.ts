import { describe, expect, test } from 'bun:test'
import { parseConsoleScope, searchText } from './utils'

describe('searchText', () => {
  test('a numeric search value (a project id) survives the router parsing it as a number', () => {
    expect(searchText(1)).toBe('1')
    expect(searchText(' web ')).toBe('web')
    expect(searchText('')).toBeUndefined()
    expect(searchText(Number.NaN)).toBeUndefined()
    expect(searchText({})).toBeUndefined()
  })

  test('search text is trimmed and bounded', () => {
    expect(searchText('  checkout ')).toBe('checkout')
    expect(searchText('   ')).toBeUndefined()
    expect(searchText('x'.repeat(300))?.length).toBe(200)
  })
})

describe('parseConsoleScope', () => {
  test('an organization keeps its own repository, however either is spelled', () => {
    expect(parseConsoleScope({ org: 'Acme', scope: 'acme/web' } as never)).toMatchObject({
      org: 'Acme',
      scope: 'acme/web',
    })
  })

  test('a repository of another organization is dropped with the one it belongs to', () => {
    const search = parseConsoleScope({ org: 'acme', scope: 'other/web' } as never)
    expect(search).toMatchObject({ org: 'acme', scope: undefined })
  })

  test('a project says nothing about its organization here, so it stays', () => {
    expect(parseConsoleScope({ org: 'acme', scope: 'project:7' } as never).scope).toBe('project:7')
  })
})
