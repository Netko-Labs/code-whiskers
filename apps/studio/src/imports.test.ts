import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseAst } from 'vite'
import { readSources } from '@/shared/read-sources'

type Syntax = {
  type?: unknown
  name?: unknown
  body?: unknown
  callee?: Syntax
  property?: Syntax
  arguments?: unknown[]
}

const UI = '../../../packages/shared/ui/src'
/** Told by its name, since a call may as well only make something, as `z.object()` does. */
const SETS_GOING =
  /^(?:add|fetch|init|listen|observe|on|register|set|start|subscribe|watch)(?![a-z])/
/** These call the function they are given before they return. */
const CALLS_AT_ONCE = /^(?:every|filter|find|flatMap|forEach|from|map|reduce|some|sort)(?![a-z])/

/** Whether a value sets something going while it is made. A function waits, unless it `isCalled`. */
function setsGoing(node: unknown, isCalled = false): boolean {
  if (Array.isArray(node)) return node.some((each) => setsGoing(each, isCalled))
  if (typeof node !== 'object' || node === null) return false
  const { type, callee, arguments: given, ...rest } = node as Syntax
  if (String(type).includes('Function')) return isCalled && setsGoing(rest.body)
  const called = String(callee?.property?.name ?? callee?.name)
  if (type === 'AssignmentExpression' || type === 'ExpressionStatement') return true
  if (SETS_GOING.test(called) || setsGoing(callee, true)) return true
  return setsGoing(given, CALLS_AT_ONCE.test(called)) || setsGoing(Object.values(rest), isCalled)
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
  ["export const name = (() => { window.name = 'console' })()", true],
  ['export const stops = names.map((name) => register(name))', true],
  ['export const listen = () => store.subscribe(sync)', false],
  ['export const listeners = names.map((name) => () => register(name))', false],
  ["'use client'\nimport { cva } from 'cva'\nexport const variants = cva('')", false],
])('%j acts: %p', (text, isActing) => {
  expect(actsOnImport(text, 'module.ts')).toBe(isActing)
})
