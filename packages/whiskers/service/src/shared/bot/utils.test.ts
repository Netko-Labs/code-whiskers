import { describe, expect, test } from 'bun:test'
import { isBotLogin, isBotMention, parseMention, parseRemember } from './utils'

const HANDLE = 'code-whiskers'

describe('isBotMention', () => {
  test('matches the handle word-bounded and case-insensitive', () => {
    expect(isBotMention('hey @code-whiskers fix this', 'code-whiskers')).toBe(true)
    expect(isBotMention('@Code-Whiskers please fix', 'code-whiskers')).toBe(true)
    expect(isBotMention('@code-whiskers, fix it', 'code-whiskers')).toBe(true)
  })

  test('ignores other handles and prefix collisions', () => {
    expect(isBotMention('cc @code-whiskers-dev', 'code-whiskers')).toBe(false)
    expect(isBotMention('code-whiskers without the @', 'code-whiskers')).toBe(false)
    expect(isBotMention('mail@code-whiskers2.dev', 'code-whiskers')).toBe(false)
  })

  test('ignores email addresses and npm-scope references', () => {
    expect(isBotMention('mail me@code-whiskers.io please', 'code-whiskers')).toBe(false)
    expect(isBotMention('use @code-whiskers/logger here', 'code-whiskers')).toBe(false)
    expect(isBotMention('foo@code-whiskers.dev in CI', 'code-whiskers')).toBe(false)
  })
})

describe('isBotLogin', () => {
  test('matches the bare slug and the [bot] account, case-insensitively', () => {
    expect(isBotLogin('code-whiskers[bot]', 'code-whiskers')).toBe(true)
    expect(isBotLogin('Code-Whiskers[bot]', 'code-whiskers')).toBe(true)
    expect(isBotLogin('code-whiskers', 'code-whiskers')).toBe(true)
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
    expect(isBotLogin('peje', 'code-whiskers')).toBe(false)
    expect(isBotLogin('code-whiskers-dev[bot]', 'code-whiskers')).toBe(false)
    expect(isBotLogin(undefined, 'code-whiskers')).toBe(false)
  })
})

describe('parseMention', () => {
  test('the first word after the mention picks the command', () => {
    expect(parseMention('@code-whiskers fix', HANDLE)).toEqual({ command: 'fix', text: '' })
    expect(parseMention('@Code-Whiskers review please', HANDLE)).toEqual({
      command: 'review',
      text: 'please',
    })
    expect(parseMention('@code-whiskers re-review', HANDLE).command).toBe('review')
    expect(parseMention('@code-whiskers ignore: the preview warns instead', HANDLE)).toEqual({
      command: 'ignore',
      text: ': the preview warns instead',
    })
    expect(parseMention('@code-whiskers dismiss', HANDLE).command).toBe('ignore')
  })

  test('anything else is a question, even when a command word appears later', () => {
    expect(parseMention('@code-whiskers why does this fix fail?', HANDLE)).toEqual({
      command: 'question',
      text: 'why does this fix fail?',
    })
    expect(parseMention('hey @code-whiskers, is this safe?', HANDLE).command).toBe('question')
  })

  test('a bare mention still asks something', () => {
    expect(parseMention('@code-whiskers', HANDLE)).toEqual({
      command: 'question',
      text: '@code-whiskers',
    })
  })
})

describe('parseMention commands', () => {
  test('remember and learn save a note', () => {
    expect(parseMention('@code-whiskers remember rule: cents only', HANDLE)).toEqual({
      command: 'remember',
      text: 'rule: cents only',
    })
    expect(parseMention('@code-whiskers learn this', HANDLE).command).toBe('remember')
  })

  test('inherited object keys are not commands', () => {
    for (const word of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) {
      expect(parseMention(`@code-whiskers ${word} what`, HANDLE).command).toBe('question')
    }
  })
})

describe('parseRemember', () => {
  test('a leading kind word picks the kind', () => {
    expect(parseRemember('rule: money is integer cents')).toEqual({
      kind: 'rule',
      body: 'money is integer cents',
    })
    expect(parseRemember("don't-flag icon sizes, Wallet scales them")).toEqual({
      kind: 'dont_flag',
      body: 'icon sizes, Wallet scales them',
    })
    expect(parseRemember('prefer early returns')?.kind).toBe('preference')
  })

  test('without a kind word it is context, whole text kept', () => {
    expect(parseRemember('the storefront is public')).toEqual({
      kind: 'context',
      body: 'the storefront is public',
    })
  })

  test('nothing to remember is null', () => {
    expect(parseRemember('')).toBeNull()
    expect(parseRemember('rule:')).toBeNull()
    expect(parseRemember('rule: x')).toBeNull()
  })

  test('a long note is clipped to what studio accepts', () => {
    expect(parseRemember(`context ${'a'.repeat(700)}`)?.body.length).toBe(600)
  })
})
