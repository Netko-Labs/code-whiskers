import { describe, expect, test } from 'bun:test'
import { inert } from './inert'

describe('a name', () => {
  test('nobody is told of an annotation or a package', () => {
    expect(inert('Add a JSDoc @param note, via @types/react.')).toBe(
      'Add a JSDoc `@param` note, via `@types/react`.',
    )
    expect(inert("@Column({unique:true}) and '@bot' ping @acme/payments")).toBe(
      "`@Column({unique:true})` and '`@bot`' ping `@acme/payments`",
    )
  })

  test('what GitHub reads as no name stays as it is', () => {
    for (const text of [
      'me@example.com, react@19 and @/components',
      'https://medium.com/@someone/post and [docs](https://npm.im/@types/node)',
    ]) {
      expect(inert(text)).toBe(text)
    }
  })
})

describe('a tag', () => {
  test('stays in the sentence', () => {
    expect(inert('The name is always \'Arm <rule>\', from <Link to="/x">.')).toBe(
      'The name is always \'Arm `<rule>`\', from `<Link to="/x">`.',
    )
    expect(inert('Promise<void> is dropped, Map<string, User> is not')).toBe(
      '`Promise<void>` is dropped, Map<string, User> is not',
    )
  })

  test('one that opens a comment or a program does not take the rest with it', () => {
    expect(inert('<!-- is never closed\n\nDone.')).toBe('`<!--` is never closed\n\nDone.')
    expect(inert('<?php is missing')).toBe('`<?php` is missing')
    expect(inert('a <!-- mark --> and <!doctype html>')).toBe(
      'a `<!-- mark -->` and `<!doctype html>`',
    )
  })

  test('a comparison, a lookbehind and an address are none', () => {
    const text = 'a < b, c > d, (?<!\\w) and <https://example.com/a>'
    expect(inert(text)).toBe(text)
  })
})

test('a name between underscores is not printed bold', () => {
  expect(inert('__init__ never calls super().__init__()')).toBe(
    '`__init__` never calls super().`__init__`()',
  )
})

test('code is left as it is, also where its fence is never closed', () => {
  for (const text of [
    'Use `@param` and ``a `<b>` c``.',
    '```ts\nconst a: Promise<void> = load() // @todo\n```\nDone.',
    '> ~~~\n> @Injectable()\n> ~~~',
    'Lock first:\n```\nnew Lock<User>()',
  ]) {
    expect(inert(text)).toBe(text)
  }
  expect(inert('A lone ` here.\n\nThen @param and `code`.')).toBe(
    'A lone ` here.\n\nThen `@param` and `code`.',
  )
})

test('a fence offers no commit', () => {
  expect(inert('```suggestion\nlock()\n```')).toBe('```\nlock()\n```')
})

test('saying it twice changes nothing more', () => {
  const once = inert('@param <T> __init__ ```suggestion')
  expect(inert(once)).toBe(once)
})
