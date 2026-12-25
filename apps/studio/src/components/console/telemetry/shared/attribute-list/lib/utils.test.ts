import { describe, expect, test } from 'bun:test'
import { attributeEntries, nameParts } from './utils'

describe('attributeEntries', () => {
  test('sorted, with structured values as JSON that is read, not filtered by', () => {
    expect(attributeEntries({ b: 1, a: 'x', c: { d: true } })).toEqual([
      { key: 'a', value: 'x', isLong: false, isPickable: true },
      { key: 'b', value: '1', isLong: false, isPickable: true },
      { key: 'c', value: '{"d":true}', isLong: false, isPickable: false },
    ])
  })

  test('a value the worker hid is shown as that, and is no filter: no line carries it', () => {
    const entries = attributeEntries({ 'db.password': '[hidden]', 'url.query': 'token=[hidden]' })
    expect(entries.map(({ value, isPickable }) => [value, isPickable])).toEqual([
      ['[hidden]', false],
      ['token=[hidden]', false],
    ])
  })

  test('a statement or a stack is long, however few characters its lines have', () => {
    const [query, stack] = attributeEntries({
      'db.statement': `select ${'a, '.repeat(60)} from orders`,
      'exception.stacktrace': 'Error: no\n  at pay',
    })
    expect(query?.isLong).toBe(true)
    expect(stack?.isLong).toBe(true)
  })
})

test('a long name can break after its dots, and is still the same name', () => {
  const parts = nameParts('deployment.environment.name')
  expect(parts).toEqual(['deployment.', 'environment.', 'name'])
  expect(nameParts('http.request.header.user-agent').join('')).toBe(
    'http.request.header.user-agent',
  )
})
