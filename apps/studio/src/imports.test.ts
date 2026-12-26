import { expect, test } from 'bun:test'
import { parseAst } from 'vite'
import { pathsWhere } from '@/shared/read-sources'

const UI = '../../../packages/shared/ui/src'

function actsOnImport(text: string, path: string): boolean {
  const { body } = parseAst(text, { lang: path.endsWith('.tsx') ? 'tsx' : 'ts' })
  return body.some((statement) => {
    if (statement.type === 'ImportDeclaration') return statement.specifiers.length === 0
    const isDirective = 'directive' in statement && Boolean(statement.directive)
    return !isDirective && !statement.type.endsWith('Declaration')
  })
}

test('no module acts by being imported: the browser never gets one that nobody uses', async () => {
  const acting = await pathsWhere('.', actsOnImport)
  expect(acting.filter((path) => !path.startsWith('server/'))).toEqual(['client.tsx'])
  expect(await pathsWhere(UI, actsOnImport)).toEqual([])
})

test.each([
  ["import './register'", true],
  ["import { register } from './register'\nregister()", true],
  ["if (typeof window === 'object') window.name = 'console'", true],
  ["'use client'\nimport { cva } from 'cva'\nexport const variants = cva('')", false],
])('%j acts: %p', (text, isActing) => {
  expect(actsOnImport(text, 'module.ts')).toBe(isActing)
})
