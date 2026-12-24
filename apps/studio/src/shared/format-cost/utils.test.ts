import { describe, expect, test } from 'bun:test'
import { formatCost } from '.'

describe('formatCost', () => {
  test('reads as money, and a fraction of a cent never as free', () => {
    expect(formatCost(1234.5)).toBe('$1,234.50')
    expect(formatCost(0.027)).toBe('$0.03')
    expect(formatCost(0.004213)).toBe('$0.0042')
  })
})
