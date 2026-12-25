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

describe('a mention that only repeats one', () => {
  test.each([
    ['a quote', '> @code-whiskers fix\n\nI did that myself.'],
    ['code in a sentence', 'Say `@code-whiskers fix` for a suggestion.'],
    ['a block of code', '```\n@code-whiskers fix\n```\nis what I typed'],
  ])('in %s is none', (_, body) => {
    expect(isBotMention(body, HANDLE)).toBe(false)
  })

  test('does not hide the one somebody typed beside it', () => {
    const body = '> @code-whiskers fix\n\nThat did not help. @code-whiskers why?'
    expect(isBotMention(body, HANDLE)).toBe(true)
    expect(parseMention(body, HANDLE)).toEqual({ command: 'question', text: 'why?' })
  })

  test('is meant when it was copied with its backticks and nothing else', () => {
    expect(isBotMention('`@code-whiskers review`', HANDLE)).toBe(true)
    expect(parseMention('`@code-whiskers review`', HANDLE)).toEqual({ command: 'review', text: '' })
  })

  test('leaves the code in what a command says', () => {
    const { text } = parseMention('@code-whiskers ignore: `items[0]` is the header', HANDLE)
    expect(text).toBe('`items[0]` is the header')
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
    expect(parseMention('@code-whiskers dismiss', HANDLE).command).toBe('ignore')
  })

  test.each([
    ['ignore: the preview warns instead', 'the preview warns instead'],
    ['ignore - on purpose', 'on purpose'],
    ['ignore — on purpose', 'on purpose'],
    ['ignore\non purpose', 'on purpose'],
    ['ignore -1 is allowed here', '-1 is allowed here'],
    ['ignore .env is local', '.env is local'],
    ['ignore!', ''],
  ])('%j says %j', (typed, text) => {
    expect(parseMention(`@code-whiskers ${typed}`, HANDLE)).toEqual({ command: 'ignore', text })
  })

  test('anything else is a question, even when a command word appears later', () => {
    expect(parseMention('@code-whiskers why does this fix fail?', HANDLE)).toEqual({
      command: 'question',
      text: 'why does this fix fail?',
    })
    expect(parseMention('hey @code-whiskers, is this safe?', HANDLE).command).toBe('question')
  })

  test.each([
    '@code-whiskers',
    'What does this do, @code-whiskers?',
    'Thanks, @code-whiskers. Fix is in the next commit.',
  ])('%j is a question as a whole', (text) => {
    expect(parseMention(text, HANDLE)).toEqual({ command: 'question', text })
  })

  test('a comma or a colon after the name is no part of what is asked', () => {
    expect(parseMention('@code-whiskers, is this safe?', HANDLE)).toEqual({
      command: 'question',
      text: 'is this safe?',
    })
    expect(parseMention('@code-whiskers: fix', HANDLE)).toEqual({ command: 'fix', text: '' })
  })

  test('the longest comment GitHub takes does not hold up the worker', () => {
    const dots = '.'.repeat(65_000)
    const began = performance.now()
    expect(parseMention(`@code-whiskers ${dots}x`, HANDLE).command).toBe('question')
    expect(parseMention(`@code-whiskers fix${dots}`, HANDLE)).toEqual({ command: 'fix', text: '' })
    expect(performance.now() - began).toBeLessThan(500)
  })
})

describe('parseMention commands', () => {
  test('remember and learn save a note', () => {
    expect(parseMention('@code-whiskers remember rule: cents only', HANDLE)).toEqual({
      command: 'remember',
      text: 'rule: cents only',
    })
    expect(parseMention('@code-whiskers learn this', HANDLE).command).toBe('remember')
    const { text } = parseMention('@code-whiskers remember: rule: cents only', HANDLE)
    expect(parseRemember(text)).toEqual({ kind: 'rule', body: 'cents only' })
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

  test('a long note is kept whole: whoever saves it says when it is too long', () => {
    expect(parseRemember(`context ${'a'.repeat(700)}`)?.body.length).toBe(700)
  })
})
