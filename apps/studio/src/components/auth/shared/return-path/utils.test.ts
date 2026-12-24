import { describe, expect, test } from 'bun:test'
import { consolePathOf, parseSignInSearch, returnTo, signInUrl } from './utils'

describe('consolePathOf', () => {
  test.each([
    ['/console/issues/42?tab=1#trace', '/console/issues/42?tab=1#trace'],
    ['/console', '/console'],
    ['/console/releases/%40acme%2Fweb%401.2.0', '/console/releases/%40acme%2Fweb%401.2.0'],
  ])('keeps %s', (value, expected) => {
    expect(consolePathOf(value)).toBe(expected)
  })

  test.each([
    'https://evil.example/console/issues',
    '//evil.example/console/issues',
    '/\\evil.example/console',
    '/console/../api/auth/sign-out',
    '/consoles/issues',
    '/sign-in',
    'console/issues',
    'javascript:alert(1)',
    '',
    undefined,
    42,
  ])('drops %p', (value) => {
    expect(consolePathOf(value)).toBeUndefined()
  })
})

describe('coming back after a sign-in', () => {
  test('a page is remembered with its search, the front page is not', () => {
    expect(returnTo('/console/issues/42?tab=1')).toEqual({ redirect: '/console/issues/42?tab=1' })
    expect(returnTo('/console/overview')).toEqual({})
    expect(returnTo('/console')).toEqual({})
    expect(returnTo('/console/overview?range=7d')).toEqual({
      redirect: '/console/overview?range=7d',
    })
  })

  test('the address GitHub returns to carries the page through a round trip', () => {
    const search = returnTo('/console/logs?q=a%26b&service=web#line')
    const url = new URL(signInUrl(search), 'https://studio.test')
    expect(url.pathname).toBe('/sign-in')
    expect(parseSignInSearch(Object.fromEntries(url.searchParams))).toEqual(search)
    expect(signInUrl({})).toBe('/sign-in')
  })

  test('leaving for another account survives a sign-in that did not finish', () => {
    const search = { ...returnTo('/console/issues/42'), account: 'other' } as const
    const url = new URL(signInUrl(search), 'https://studio.test')
    expect(parseSignInSearch(Object.fromEntries(url.searchParams))).toEqual(search)
    expect(parseSignInSearch({ account: 'mine' })).toEqual({})
  })

  test('an address someone else wrote loses its destination and keeps its error', () => {
    expect(
      parseSignInSearch({ redirect: 'https://evil.example', error: 'access_denied', state: 'x' }),
    ).toEqual({ error: 'access_denied' })
  })
})
