import { describe, expect, test } from 'bun:test'
import { createRouter } from '@tanstack/react-router'
import { getContext } from '@/integrations/tanstack-query'
import { routeTree } from '@/routeTree.gen'
import type { PaletteCommand } from '../types'
import { fitOf, wordsOf } from './match'
import { groupCommands, pageCommands } from './pages'

/** Reached by the actions "New project" and "New alert rule". */
const MADE_BY_AN_ACTION = ['/console/alerts/new', '/console/projects/new']

describe('pageCommands', () => {
  test('leads to every page of the console that has an address of its own', () => {
    const { routesById } = createRouter({ routeTree, context: getContext() })
    const pages = Object.values(routesById)
      .filter(({ options }) => options.component)
      .map((page) => page.fullPath.replace(/\/$/, ''))
      .filter((path) => path.startsWith('/console/') && !path.includes('$'))
      .filter((path) => path !== '/console/settings' && !MADE_BY_AN_ACTION.includes(path))
    const led = pageCommands().map(({ target }) => 'to' in target && target.to)
    expect(pages.length).toBeGreaterThan(15)
    expect(pages.filter((path) => !led.includes(path))).toEqual([])
  })

  test('each once, under one name', () => {
    const pages = pageCommands()
    const twice = (values: string[]) => values.filter((it, index) => values.indexOf(it) !== index)
    expect(twice(pages.map(({ id }) => id))).toEqual([])
    expect(twice(pages.map(({ label }) => label))).toEqual([])
  })

  test('the words people bring from other tools are no dead end', () => {
    const pages = pageCommands().map(wordsOf)
    const words = ['dashboard', 'bugs', 'merge', 'deploys', 'people', 'cost', 'opentelemetry']
    expect(words.filter((word) => !pages.some((page) => fitOf(word, page) > 0))).toEqual([])
  })

  test('a page with a jump teaches it', () => {
    const issues = pageCommands().find(({ label }) => label === 'Issues')
    expect(issues?.shortcut).toEqual(['g', 'e'])
  })
})

describe('groupCommands', () => {
  test('keeps the fixed group order and drops empty groups', () => {
    const [page] = pageCommands()
    const action = { ...page, group: 'Actions' } as PaletteCommand
    expect(groupCommands([action, page as PaletteCommand]).map(({ group }) => group)).toEqual([
      'Go to',
      'Actions',
    ])
  })
})
