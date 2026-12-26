import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseAst } from 'vite'
import { readSources } from '@/shared/read-sources'

type Syntax = { type?: unknown; name?: unknown; callee?: Syntax; property?: Syntax }

const UI = '../../../packages/shared/ui/src'
/** Told by its name, since a call may as well only make something, as `z.object()` does. */
const SETS_GOING =
  /^(?:add|fetch|init|listen|observe|on|register|set|start|subscribe|watch)(?![a-z])/

/** Whether a value sets something going while it is made. What stands in a function waits. */
function setsGoing(node: unknown): boolean {
  if (Array.isArray(node)) return node.some(setsGoing)
  if (typeof node !== 'object' || node === null) return false
  const { type, callee } = node as Syntax
  if (String(type).includes('Function')) return false
  const called = String(callee?.property?.name ?? callee?.name)
  if (type === 'AssignmentExpression' || SETS_GOING.test(called)) return true
  return Object.values(node).some(setsGoing)
}

function actsOnImport(text: string, path: string): boolean {
  const { body } = parseAst(text, { lang: path.endsWith('.tsx') ? 'tsx' : 'ts' })
  return body.some((statement) => {
    if (statement.type === 'ImportDeclaration') return statement.specifiers.length === 0
    if ('directive' in statement && statement.directive) return false
    return !statement.type.endsWith('Declaration') || setsGoing(statement)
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
  ['export const stop = store.subscribe(sync)', true],
  ['export default register()', true],
  ['export const timer = setInterval(sync, 1000)', true],
  ['export const listen = () => store.subscribe(sync)', false],
  ["'use client'\nimport { cva } from 'cva'\nexport const variants = cva('')", false],
])('%j acts: %p', (text, isActing) => {
  expect(actsOnImport(text, 'module.ts')).toBe(isActing)
})
