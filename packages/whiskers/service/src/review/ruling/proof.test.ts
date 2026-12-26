import { describe, expect, test } from 'bun:test'
import { sourceLines } from '../grounding'
import { provenAt, repositoryPath } from './proof'

const proven = (source: string, evidence: string | null, file = 'src/otp.ts', line = 1) =>
  provenAt(sourceLines(source), { file, line, evidence })

describe('provenAt', () => {
  test('finds the line where it stands, by its words and not by the number it is given', () => {
    const source = '\n\n\n  if (attempts >= 5) throw tooMany()\n'
    expect(proven(source, '  if (attempts >= 5) throw tooMany()')).toBe(4)
    expect(proven(source, '4:   if (attempts >= 5) throw tooMany()')).toBe(4)
    expect(proven(source, 'if (attempts >= 6) throw tooMany()')).toBeNull()
  })

  test.each([
    ['attempts >= 50', 2],
    ['throw tooMany()\nreturn attempts', 2],
    ['```ts\n`throw tooMany();`\n```', 2],
    ['+if (attempts >= 50) throw tooMany()\n return attempts', 2],
    ['2\tif (attempts >= 50) throw tooMany()\n3\treturn attempts', 2],
    ['2→if (attempts >= 50) throw tooMany()', 2],
    ['src/otp.ts:2:if (attempts >= 50) throw tooMany()', 2],
    ['-if (attempts >= 50) throw tooMany()', null],
    ['attempts >= 5', null],
    ['if (attempts >= 50) throw tooMany() ?? lock()', null],
    ['throw tooMany()\nreturn attempts + 1', null],
  ])('a quote is as good as what it says of its line: %j', (quote, line) => {
    const source = 'const attempts = 3.5\nif (attempts >= 50) throw tooMany()\nreturn attempts\n'
    expect(proven(source, quote)).toBe(line)
    expect(proven(source, 'const attempts = 3')).toBeNull()
  })

  test('the number only tells two places of one quote apart', () => {
    const once = `${'\n'.repeat(39)}limit(attempts, 5)\n`
    const twice = `${once}${once}`
    const at = (source: string, line: number) =>
      proven(source, 'limit(attempts, 5)', 'src/otp.ts', line)
    expect(at(once, 12)).toBe(40)
    expect(at(twice, 78)).toBe(80)
    expect(at(twice, 12)).toBeNull()
  })

  test.each([
    ['// attempts are limited', 'src/otp.ts'],
    [' * attempts are limited', 'src/otp.ts'],
    ['/* attempts are limited */', 'src/otp.css'],
    ['{/* attempts are limited */}', 'src/otp.tsx'],
    ['<!-- attempts are limited -->', 'index.html'],
    ['# attempts are limited', 'otp.py'],
    ['"""attempts are limited"""', 'otp.py'],
    ['-- attempts are limited', 'otp.sql'],
  ])('a comment proves nothing: %s', (line, file) => {
    expect(proven(line, line, file)).toBeNull()
  })

  test.each([
    ['#define MAX_ATTEMPTS 5', 'otp.c'],
    ['#[derive(Limited)]', 'otp.rs'],
    ['#!/usr/bin/env bash', 'otp.sh'],
    ['# Five attempts, then a lock', 'docs/otp.md'],
    ['* Five attempts, then a lock', 'docs/otp.md'],
    ['#attempts { color: red }', 'otp.css'],
    ['*attempts = limit;', 'otp.c'],
    ['--attempts-left: 5;', 'otp.css'],
  ])('and what only looks like one does: %s', (line, file) => {
    expect(proven(line, line, file)).toBe(1)
  })

  test('the code of a quote counts without the comment it was quoted with', () => {
    const source = '// attempts are limited\nassertAttempts(contact) // five of them\n'
    expect(proven(source, '// attempts are limited\nassertAttempts(contact)')).toBe(2)
    expect(proven(source, 'assertAttempts(contact) // five of them')).toBe(2)
  })

  test.each([
    ['// attempts are limited\ncheck(otp)', 'src/otp.ts'],
    ['check(otp) // attempts are limited', 'src/otp.ts'],
    ['check(otp) /* attempts are limited */', 'src/otp.ts'],
    ['/*\n  attempts are limited\n*/\ncheck(otp)', 'src/otp.ts'],
    ['check(otp, /* since\n  attempts are limited */ 5)', 'src/otp.ts'],
    ['<p><!--\n  attempts are limited\n--></p>', 'index.html'],
    ['check(otp)  # attempts are limited', 'otp.py'],
    ['def check(otp):\n    """Raises.\n\n    attempts are limited\n    """', 'otp.py'],
    ['select 1 -- attempts are limited', 'otp.sql'],
  ])('a comment proves nothing quoted without its marker either: %j', (source, file) => {
    expect(proven(source, 'attempts are limited', file)).toBeNull()
  })

  test.each([
    ["serve('/api/*')\nroute: /*\nlimit(attempts, 5)", 'src/otp.ts', 3],
    ["const OPEN = '<!-- otp'\nlimit(attempts, 5)\n// -->", 'src/otp.ts', 2],
    ['// opens /* here\nlimit(attempts, 5)\n/** Ends. */', 'src/otp.ts', 2],
    ['/** Five. */ limit(attempts, 5)', 'src/otp.ts', 1],
    ['run(\n  """\n  limit(attempts, 5)\n  """\n)', 'otp.py', 3],
    ['sql = """\nselect 1\n"""\nlimit(attempts, 5)', 'otp.py', 4],
    ['pages = total // size; limit(attempts, 5)', 'otp.py', 1],
  ])('code counts whatever stands around it: %j', (source, file, line) => {
    expect(proven(source, 'limit(attempts, 5)', file, line)).toBe(line)
  })

  test.each(['a /* ', '""" a ', 'a <!-- --> '])(
    'a line of nothing but %j costs no more than others',
    (text) => {
      const startedAt = performance.now()
      expect(proven(text.repeat(150_000), 'limit(attempts, 5)')).toBeNull()
      expect(performance.now() - startedAt).toBeLessThan(2_000)
    },
  )

  test('a brace is in every file', () => {
    expect(proven('}\nreturn\n', '}\nreturn')).toBeNull()
    expect(proven('}', null)).toBeNull()
  })
})

test('a path is read the way the repository names it', () => {
  for (const file of ['src/otp.ts', './src/otp.ts', '/src/otp.ts']) {
    expect(repositoryPath(file)).toBe('src/otp.ts')
  }
  expect(repositoryPath('.github/ci.yml')).toBe('.github/ci.yml')
})
