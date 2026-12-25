import { afterEach, describe, expect, test } from 'bun:test'
import { isBotLogin, noteAppSlug } from './login'

const HANDLE = 'code-whiskers'

afterEach(() => noteAppSlug(null))

describe('isBotLogin', () => {
  test('matches the bare slug and the [bot] account, case-insensitively', () => {
    expect(isBotLogin('code-whiskers[bot]', HANDLE)).toBe(true)
    expect(isBotLogin('Code-Whiskers[bot]', HANDLE)).toBe(true)
    expect(isBotLogin('code-whiskers', HANDLE)).toBe(true)
  })

  test('tolerates a handle configured with the [bot] suffix', () => {
    expect(isBotLogin('code-whiskers[bot]', 'code-whiskers[bot]')).toBe(true)
  })

  test('an empty or [bot]-only handle never matches', () => {
    expect(isBotLogin('[bot]', '')).toBe(false)
    expect(isBotLogin('', '')).toBe(false)
    expect(isBotLogin('[bot]', '[bot]')).toBe(false)
  })

  test('rejects other users and missing logins', () => {
    expect(isBotLogin('peje', HANDLE)).toBe(false)
    expect(isBotLogin('code-whiskers-dev[bot]', HANDLE)).toBe(false)
    expect(isBotLogin(undefined, HANDLE)).toBe(false)
  })
})

describe('an App that GitHub calls otherwise than the handle does', () => {
  test('is the bot under both names, and nobody else is', () => {
    noteAppSlug('acme-reviewer')
    for (const login of ['acme-reviewer', 'Acme-Reviewer[bot]', 'code-whiskers[bot]']) {
      expect(isBotLogin(login, HANDLE)).toBe(true)
    }
    for (const login of ['acme-reviewers', 'acme', '[bot]', '', null]) {
      expect(isBotLogin(login, HANDLE)).toBe(false)
    }
  })

  test('goes by its newest name once it is renamed again', () => {
    noteAppSlug('acme-reviewer')
    noteAppSlug('acme-cat')
    expect(isBotLogin('acme-cat[bot]', HANDLE)).toBe(true)
    expect(isBotLogin('acme-reviewer[bot]', HANDLE)).toBe(false)
  })
})
