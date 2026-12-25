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

/** Files to read. None at all is a mistake in the pattern, and would pass every test here. */
function find(pattern: string): string[] {
  const files = [...new Glob(pattern).scanSync({ cwd: rootDir })]
  if (files.length === 0) throw new Error(`nothing matches ${pattern}`)
  return files
}

const DOCS = [
  'README.md',
  'CLAUDE.md',
  'docs/**/*.md',
  'packages/shared/cli/README.md',
  'packages/shared/cli/src/commands/generate.ts',
  'apps/*/package.json',
  'packages/*/*/package.json',
  'turbo/generators/**/*.{ts,hbs}',
].flatMap(find)

test('every command the docs and package scripts tell you to run exists', () => {
  const unknown = DOCS.flatMap((file) =>
    [...namesIn(read(file), `(?:bun |bun run |--cwd \\S+ |")repo (${COMMAND})`)]
      .filter((name) => !commands[name as string])
      .map((name) => `${file}: ${name}`),
  )
  expect(unknown).toEqual([])
})

test('the scripts of an app reach the CLI from its own folder', () => {
  for (const file of find('apps/*/package.json')) {
    const { scripts } = JSON.parse(read(file)) as { scripts: Record<string, string> }
    const calls = Object.values(scripts).flatMap(
      (script) => script.match(/^(.*\brepo) /)?.[1] ?? [],
    )
    expect({ file, calls }).not.toEqual({ file, calls: [] })
    for (const call of new Set(calls)) {
      const { exitCode, stderr } = Bun.spawnSync(['sh', '-c', `${call} help`], {
        cwd: path.join(rootDir, path.dirname(file)),
      })
      expect({ file, exitCode, stderr: stderr.toString() }).toMatchObject({ file, exitCode: 0 })
    }
  }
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
