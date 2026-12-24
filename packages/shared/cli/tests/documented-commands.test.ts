import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import * as path from 'node:path'
import { Glob } from 'bun'
import { commands } from '../src/index'
import { getRootDir } from '../src/utils/shell'

const COMMAND = '[a-z]+(?::[a-z0-9]+)*'
const rootDir = getRootDir()
const read = (file: string) => readFileSync(path.join(rootDir, file), 'utf8')
const namesIn = (text: string, pattern: string) =>
  new Set([...text.matchAll(new RegExp(pattern, 'gm'))].map((match) => match[1]))

const DOCS = [
  'README.md',
  'CLAUDE.md',
  'packages/shared/cli/README.md',
  'packages/shared/cli/src/commands/generate.ts',
  ...new Glob('docs/**/*.md').scanSync({ cwd: rootDir }),
  ...new Glob('{apps,packages/*}/*/package.json').scanSync({ cwd: rootDir }),
  ...new Glob('turbo/generators/**/*.{ts,hbs}').scanSync({ cwd: rootDir }),
]

test('every command the docs and package scripts tell you to run exists', () => {
  const unknown = DOCS.flatMap((file) =>
    [...namesIn(read(file), `(?:bun |bun run |")repo (${COMMAND})`)]
      .filter((name) => !commands[name as string])
      .map((name) => `${file}: ${name}`),
  )
  expect(unknown).toEqual([])
})

test('the help and the README list the commands there are, all of them', () => {
  const existing = new Set(Object.keys(commands))
  expect(
    namesIn(read('packages/shared/cli/src/utils/help.ts'), `^  (${COMMAND}) (?:[ <[]|--)`),
  ).toEqual(existing)
  expect(namesIn(read('packages/shared/cli/README.md'), `^\\| \`(${COMMAND})[ \`]`)).toEqual(
    existing,
  )
})

test('the shortcuts in the README are scripts of the root package', () => {
  const { scripts } = JSON.parse(read('package.json')) as { scripts: Record<string, string> }
  const named = namesIn(read('packages/shared/cli/README.md'), `^bun run (${COMMAND}) `)
  expect([...named].filter((name) => !scripts[name as string])).toEqual([])
})
