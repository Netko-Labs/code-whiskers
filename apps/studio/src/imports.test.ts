import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseAst } from 'vite'
import { readSources } from '@/shared/read-sources'

const UI = '../../../packages/shared/ui/src'

function actsOnImport(text: string, path: string): boolean {
  const { body } = parseAst(text, { lang: path.endsWith('.tsx') ? 'tsx' : 'ts' })
  return body.some((statement) => {
    if (statement.type === 'ImportDeclaration') return statement.specifiers.length === 0
    const isDirective = 'directive' in statement && Boolean(statement.directive)
    return !isDirective && !statement.type.endsWith('Declaration')
  })
}

async function modulesOf(folder: string) {
  const sources = await readSources(folder)
  const inBrowser = sources.filter(({ path }) => !path.startsWith('server/'))
  return inBrowser.map(({ path, text }) => ({ path: join(import.meta.dir, folder, path), text }))
}

/** By this the build leaves out of a page every module that nobody on it takes a name from. */
function inertModules(): RegExp {
  const config = readFileSync(join(import.meta.dir, '../vite.config.ts'), 'utf8')
  return new RegExp(config.match(/INERT_MODULES = \/(.+)\/$/m)?.[1] ?? 'the config names none')
}

test('only the entry acts by being imported, and the build is told so of every other', async () => {
  const modules = [...(await modulesOf('.')), ...(await modulesOf(UI))]
  const entry = [join(import.meta.dir, 'client.tsx')]
  const isInert = inertModules()
  const acting = modules.filter(({ path, text }) => actsOnImport(text, path))
  expect(acting.map(({ path }) => path)).toEqual(entry)
  expect(modules.map(({ path }) => path).filter((path) => !isInert.test(path))).toEqual(entry)
})

test.each([
  ["import './register'", true],
  ["import { register } from './register'\nregister()", true],
  ["if (typeof window === 'object') window.name = 'console'", true],
  ["'use client'\nimport { cva } from 'cva'\nexport const variants = cva('')", false],
])('%j acts: %p', (text, isActing) => {
  expect(actsOnImport(text, 'module.ts')).toBe(isActing)
})
